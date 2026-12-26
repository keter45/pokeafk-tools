// Base compartilhada de vendas do mercado (Cloudflare Worker + D1). Recebe as vendas que os jogadores
// abriram no Histórico geral (src/market/price-share.js) e devolve a lista para o script e para a página.
//   POST /v1/vendas {v: 1, vendas: [linha…]}  até 200 por vez → {novas, conhecidas: [id…]}
//   GET  /v1/vendas            últimas vendas de todas as espécies (cache de 1 h)
//   GET  /v1/vendas?dex=94     vendas de uma espécie (cache de 5 min)
// O formato da linha está em modelo/precos.mjs. Nada aqui consulta o servidor do jogo.
import { pricePack, priceUnpack } from '../../modelo/precos.mjs';

const MAX_BATCH = 200;
const MAX_BODY = 100_000;
const ALL_LIMIT = 20_000;
const SPECIES_LIMIT = 1_000;
const CHUNK = 7; // o D1 aceita até 100 valores por consulta, e uma venda usa 14

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff', ...headers },
});
const fail = (status, erro) => json({ erro }, status, { 'Cache-Control': 'no-store' });
const hex = buffer => [...new Uint8Array(buffer)].map(byte => byte.toString(16).padStart(2, '0')).join('');

/** Código da conexão: HMAC do IP com um segredo do servidor. O IP em si não é gravado. */
async function connectionCode(request, env) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.SEGREDO), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(request.headers.get('CF-Connecting-IP') ?? ''))).slice(0, 24);
}

// Tudo o que identifica a venda, menos os 6 IVs: só quem abre os detalhes os envia.
const versionOf = sale => [sale.dex, sale.form, Number(sale.shiny), sale.at, sale.money, sale.gems, sale.iv, sale.level, sale.boost, sale.star].join(':');

async function receive(request, env) {
  if (!env.SEGREDO) return fail(500, 'Servidor sem segredo configurado.');
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return fail(415, 'Envie JSON.');
  const connection = await connectionCode(request, env);
  if (env.LIMITE && !(await env.LIMITE.limit({ key: connection })).success) return fail(429, 'Muitos envios seguidos.');
  const text = await request.text();
  if (text.length > MAX_BODY) return fail(413, 'Envio grande demais.');
  let body;
  try { body = JSON.parse(text); } catch { return fail(400, 'JSON inválido.'); }
  if (body?.v !== 1 || !Array.isArray(body.vendas) || body.vendas.length > MAX_BATCH) return fail(400, `Envie até ${MAX_BATCH} vendas.`);
  const sales = [...new Map(body.vendas.map(row => priceUnpack(row)).filter(Boolean).map(sale => [sale.id, sale])).values()];
  if (!sales.length) return json({ novas: 0, conhecidas: [] });

  const known = new Set();
  const now = Math.floor(Date.now() / 1000);
  const statements = [];
  const lookups = [];
  for (let start = 0; start < sales.length; start += 90) {
    const ids = sales.slice(start, start + 90).map(sale => sale.id);
    lookups.push(env.DB.prepare(`SELECT DISTINCT id FROM vendas WHERE id IN (${ids.map(() => '?').join()})`).bind(...ids));
  }
  for (const { results } of await env.DB.batch(lookups)) for (const { id } of results) known.add(id);
  for (let start = 0; start < sales.length; start += CHUNK) {
    const chunk = sales.slice(start, start + CHUNK);
    statements.push(env.DB.prepare(`INSERT INTO vendas (id, versao, dex, forma, shiny, em, ouro, gemas, iv, nivel, boost, estrela, ivs, criada)
      VALUES ${chunk.map(() => '(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').join()}
      ON CONFLICT (id, versao) DO UPDATE SET ivs = excluded.ivs WHERE vendas.ivs IS NULL AND excluded.ivs IS NOT NULL`)
      .bind(...chunk.flatMap(sale => [sale.id, versionOf(sale), sale.dex, sale.form, Number(sale.shiny), sale.at, sale.money, sale.gems,
        sale.iv, sale.level, sale.boost, sale.star, sale.ivs ? sale.ivs.join() : null, now])));
  }
  for (let start = 0; start < sales.length; start += 30) {
    const chunk = sales.slice(start, start + 30);
    statements.push(env.DB.prepare(`INSERT OR IGNORE INTO votos (id, conexao, versao) VALUES ${chunk.map(() => '(?,?,?)').join()}`)
      .bind(...chunk.flatMap(sale => [sale.id, connection, versionOf(sale)])));
  }
  await env.DB.batch(statements);
  return json({ novas: sales.length - known.size, conhecidas: [...known] }, 200, { 'Cache-Control': 'no-store' });
}

async function list(url, env, context) {
  const raw = url.searchParams.get('dex');
  const dex = raw === null ? null : Number(raw);
  if (raw !== null && !(Number.isInteger(dex) && dex > 0 && dex <= 2000)) return fail(400, 'Número de espécie inválido.');
  // Endereço próprio para o cache: parâmetros a mais não contornam a cópia guardada.
  const cacheKey = new Request(`${url.origin}/v1/vendas${dex === null ? '' : `?dex=${dex}`}`);
  const cached = await caches.default.match(cacheKey);
  if (cached) return cached;
  // Versões diferentes da mesma venda (até com outra espécie): vale a mais confirmada; no empate, a que chegou antes.
  const { results } = await env.DB.prepare(`SELECT * FROM vendas AS v WHERE ${dex === null ? '' : 'dex = ?1 AND '}NOT EXISTS (
      SELECT 1 FROM vendas AS w WHERE w.id = v.id AND (w.votos, -w.criada, w.versao) > (v.votos, -v.criada, v.versao)
    ) ORDER BY em DESC LIMIT ${dex === null ? ALL_LIMIT : SPECIES_LIMIT}`).bind(...(dex === null ? [] : [dex])).all();
  const vendas = results.map(row => pricePack({
    id: row.id, dex: row.dex, form: row.forma, shiny: row.shiny, at: row.em, money: row.ouro, gems: row.gemas, iv: row.iv,
    level: row.nivel, boost: row.boost, star: row.estrela, ivs: row.ivs ? row.ivs.split(',').map(Number) : 0, votes: row.votos,
  }));
  const response = json({ v: 1, em: Math.floor(Date.now() / 1000), vendas }, 200, { 'Cache-Control': `public, max-age=${dex === null ? 3600 : 300}` });
  context.waitUntil(caches.default.put(cacheKey, response.clone()));
  return response;
}

export default {
  async fetch(request, env, context) {
    const url = new URL(request.url);
    if (url.pathname !== '/v1/vendas') return fail(404, 'Endereço desconhecido.');
    try {
      if (request.method === 'GET') return await list(url, env, context);
      if (request.method === 'POST') return await receive(request, env);
      return fail(405, 'Use GET ou POST.');
    } catch (error) {
      console.error(error);
      return fail(500, 'Erro no servidor.');
    }
  },
};
