// Vendas do mercado: formato das linhas, junção das bases e preço de vendas parecidas.
// Sem imports nem APIs do Node ou do navegador. Usado por três lugares: a página (web/src/features/prices/), o servidor
// da base compartilhada (servidor/precos/worker.mjs) e o userscript (scripts/build-userscript.mjs
// põe este arquivo no grupo "tiers" sem a palavra `export`, e por isso os nomes começam com "price").

/** Endereço da base compartilhada (servidor/precos/). Vazio = tudo fica só no navegador de cada um. */
export const PRICE_SERVER = '';

export const PRICE_IV_MAX = 186;
const PRICE_DAY = 86400; // segundos

// Uma venda é uma lista, para ocupar pouco no armazenamento e na rede. As datas são em segundos.
// [id, dex, forma, shiny, data, ₽, gemas, IV total, nível, Boost, Star Sign, IVs ou 0, confirmações]
export const PRICE_FIELDS = ['id', 'dex', 'form', 'shiny', 'at', 'money', 'gems', 'iv', 'level', 'boost', 'star', 'ivs', 'votes'];

export function pricePack(sale) {
  return [sale.id, sale.dex, sale.form || '', sale.shiny ? 1 : 0, sale.at, sale.money || 0, sale.gems || 0, sale.iv,
    sale.level || 0, sale.boost || 0, sale.star || 0, sale.ivs || 0, sale.votes || 0];
}

const priceInt = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;

/** Lê uma linha e devolve a venda, ou null se algo estiver fora do que o jogo permite. */
export function priceUnpack(row, now = Date.now() / 1000) {
  if (!Array.isArray(row)) return null;
  const [id, dex, form, shiny, at, money, gems, iv, level, boost, star, ivs, votes = 0] = row;
  if (typeof id !== 'string' || !/^[\w-]{1,64}$/.test(id)) return null;
  if (!priceInt(dex, 1, 2000) || typeof form !== 'string' || !/^[a-z0-9-]{0,20}$/.test(form)) return null;
  if (!priceInt(at, 1735689600, Math.ceil(now) + 600)) return null; // de 2025 até agora
  if (!priceInt(money, 0, 1e13) || !priceInt(gems, 0, 1e9) || !(money || gems)) return null;
  if (!priceInt(iv, 0, PRICE_IV_MAX) || !priceInt(level, 0, 1000) || !priceInt(boost, 0, 50) || !priceInt(star, 0, 50)) return null;
  // Os IVs só entram se baterem com o total mostrado na mesma linha.
  const exact = Array.isArray(ivs) && ivs.length === 6 && ivs.every(value => priceInt(value, 0, 31))
    && ivs.reduce((sum, value) => sum + value, 0) === iv;
  return { id, dex, form, shiny: Boolean(shiny), at, money, gems, iv, level, boost, star, ivs: exact ? ivs : null, votes: priceInt(votes, 0, 1e6) ? votes : 0 };
}

/** Junta listas de vendas pelo id. A cópia com os 6 IVs ou com mais confirmações completa a outra. */
export function priceMerge(...lists) {
  const byId = new Map();
  for (const sale of lists.flat()) {
    const known = byId.get(sale.id);
    byId.set(sale.id, known ? { ...known, ivs: known.ivs ?? sale.ivs, votes: Math.max(known.votes, sale.votes) } : sale);
  }
  return [...byId.values()].sort((a, b) => b.at - a.at);
}

export function priceQuantile(sorted, fraction) {
  const position = (sorted.length - 1) * fraction;
  const low = Math.floor(position);
  return sorted[low] + ((sorted[low + 1] ?? sorted[low]) - sorted[low]) * (position - low);
}

/** Mediana e meio da faixa (do 1º ao 3º quarto): um preço absurdo não muda o resultado. */
export function priceSummary(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return { count: sorted.length, median: Math.round(priceQuantile(sorted, 0.5)), low: Math.round(priceQuantile(sorted, 0.25)), high: Math.round(priceQuantile(sorted, 0.75)) };
}

/** Valor numa moeda só: vendas pagas em ₽ + gemas ao mesmo tempo não entram em nenhuma das duas. */
export const priceIn = (sale, currency) => (currency === 'gems' ? (sale.money ? 0 : sale.gems) : (sale.gems ? 0 : sale.money));

/** Num anúncio, ₽ e gemas são alternativas: valem as duas. */
export const priceAsked = (ask, currency) => (currency === 'gems' ? ask.gems : ask.money);

export const priceSameKind = (a, b) => a.dex === b.dex && a.form === b.form && a.shiny === b.shiny && a.boost === b.boost && a.star === b.star;

// Da comparação mais justa para a mais folgada; para na primeira com vendas suficientes.
const PRICE_STEPS = [[5, 30], [10, 30], [10, 90], [20, 90], [20, 0]];
export const PRICE_ENOUGH = 5;

/**
 * Preço de vendas parecidas: mesma espécie, forma, shiny, Boost e Star Sign, com IV total próximo.
 * `ivGap` e `days` dizem quanto a comparação foi afrouxada (days 0 = todo o período).
 */
export function priceEstimate(target, sales, currency = 'money', { now = Date.now() / 1000, value = priceIn } = {}) {
  const pool = sales.filter(sale => priceSameKind(sale, target) && value(sale, currency));
  let best = null;
  for (const [ivGap, days] of PRICE_STEPS) {
    const found = pool.filter(sale => Math.abs(sale.iv - target.iv) <= ivGap && (!days || now - sale.at <= days * PRICE_DAY));
    if (!found.length || found.length <= (best?.count ?? 0)) continue;
    best = { ...priceSummary(found.map(sale => value(sale, currency))), ivGap, days, latest: Math.max(...found.map(sale => sale.at)) };
    if (best.count >= PRICE_ENOUGH) break;
  }
  return best;
}

export const PRICE_DEAL_OFF = 0.3;
const PRICE_DEAL_GAP = 10;

/**
 * Compara um anúncio com as vendas parecidas, na moeda em que ele sai mais barato. Devolve null sem vendas suficientes com
 * IV próximo. `deal` = bem abaixo do normal: 30% ou mais abaixo do preço típico e fora da faixa comum das vendas.
 * O IV 100% custa muitas vezes mais, então só se compara com outros IV 100%.
 */
export function priceCompare(ask, sales, { now = Date.now() / 1000 } = {}) {
  const perfect = ask.iv === PRICE_IV_MAX;
  const pool = sales.filter(sale => (sale.iv === PRICE_IV_MAX) === perfect);
  let best = null;
  for (const currency of ['money', 'gems']) {
    const asked = priceAsked(ask, currency);
    const normal = asked ? priceEstimate(ask, pool, currency, { now }) : null;
    if (!normal || normal.count < PRICE_ENOUGH || normal.ivGap > PRICE_DEAL_GAP) continue;
    const off = 1 - asked / normal.median;
    if (!best || off > best.off) best = { ...normal, currency, asked, off, deal: off >= PRICE_DEAL_OFF && asked < normal.low };
  }
  return best;
}

/** O anúncio já aparece entre as vendas gravadas? */
export const priceSold = (ask, sales) => sales.some(sale => priceSameKind(sale, ask) && sale.iv === ask.iv && sale.level === ask.level
  && sale.at >= ask.at && (sale.money ? sale.money === ask.money : sale.gems === ask.gems));
