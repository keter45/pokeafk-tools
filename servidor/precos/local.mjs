// Servidor local da base de preços, sem instalar nada: roda worker.mjs com o SQLite do próprio Node no
// lugar do D1. Os dados ficam só na memória. Uso: node servidor/precos/local.mjs [porta]
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import worker from './worker.mjs';

const port = Number(process.argv[2]) || 8791;
const database = new DatabaseSync(':memory:');
database.exec(readFileSync(new URL('./esquema.sql', import.meta.url), 'utf8'));
const statement = (sql, values = []) => ({
  bind: (...next) => statement(sql, next),
  all: async () => ({ results: database.prepare(sql).all(...values) }),
});
const env = {
  SEGREDO: 'local',
  DB: { prepare: sql => statement(sql), batch: list => Promise.all(list.map(item => item.all())) },
};
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };

createServer(async (request, response) => {
  // As páginas de teste usam fetch no lugar de GM_xmlhttpRequest, que não passa por esta checagem do navegador.
  if (request.method === 'OPTIONS') {
    response.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, x-teste-ip' });
    response.end();
    return;
  }
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  // x-teste-ip só existe aqui, para simular jogadores diferentes.
  const answer = await worker.fetch(new Request(`http://127.0.0.1:${port}${request.url}`, {
    method: request.method, headers: { ...request.headers, 'CF-Connecting-IP': request.headers['x-teste-ip'] ?? '127.0.0.1' },
    ...(chunks.length ? { body: Buffer.concat(chunks) } : {}),
  }), env, { waitUntil: () => {} });
  response.writeHead(answer.status, Object.fromEntries(answer.headers));
  response.end(Buffer.from(await answer.arrayBuffer()));
}).listen(port, '127.0.0.1', () => console.log(`Base de preços local em http://127.0.0.1:${port}`));
