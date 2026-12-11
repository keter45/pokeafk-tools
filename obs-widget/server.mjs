// Servidor local do widget do OBS (sem dependências).
//
//   node obs-widget/server.mjs            (porta 8790)
//   node obs-widget/server.mjs 8791       (outra porta)
//
// O userscript (módulo "Widget do OBS") manda o estado de cada conta para POST /api/state.
// A fonte de navegador do OBS abre http://127.0.0.1:8790/ e recebe as mudanças por SSE
// (/api/events). Só escuta em 127.0.0.1: nada sai da máquina.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';

const PORT = Number(process.argv[2] || process.env.PORT || 8790);
const HOST = '127.0.0.1';
const DIR = new URL('./', import.meta.url);
const SAVED = new URL('./.estado.json', import.meta.url);
const MAX_BODY = 256 * 1024;

// Último estado de cada conta, guardado em disco para o widget não ficar vazio ao reiniciar.
let accounts = {};
try {
  accounts = JSON.parse(await readFile(SAVED, 'utf8')) || {};
} catch {
  accounts = {};
}

let saveTimer = null;
function saveSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    writeFile(SAVED, JSON.stringify(accounts)).catch(error => console.error('Não deu para salvar o estado:', error.message));
  }, 2000);
}

const clients = new Set();
function broadcast() {
  const payload = `data: ${JSON.stringify({ accounts, now: Date.now() })}\n\n`;
  for (const res of clients) res.write(payload);
}

const STATIC = {
  '/': ['widget.html', 'text/html; charset=utf-8'],
  '/widget.html': ['widget.html', 'text/html; charset=utf-8'],
};

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
  res.end(body);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  try {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, POST, DELETE',
        'access-control-allow-headers': 'content-type',
      });
      return res.end();
    }

    if (url.pathname === '/api/state' && req.method === 'POST') {
      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_BODY) return send(res, 413, '{"error":"grande demais"}');
        chunks.push(chunk);
      }
      const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const name = String(data?.account ?? '').trim();
      if (!name) return send(res, 400, '{"error":"falta account"}');
      accounts[name] = { ...data, receivedAt: Date.now() };
      broadcast();
      saveSoon();
      return send(res, 200, '{"ok":true}');
    }

    if (url.pathname === '/api/state' && req.method === 'GET') {
      return send(res, 200, JSON.stringify({ accounts, now: Date.now() }));
    }

    // Tira uma conta do widget: DELETE /api/state?conta=Nome
    if (url.pathname === '/api/state' && req.method === 'DELETE') {
      delete accounts[url.searchParams.get('conta') ?? ''];
      broadcast();
      saveSoon();
      return send(res, 200, '{"ok":true}');
    }

    if (url.pathname === '/api/events') {
      res.writeHead(200, {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-store',
        connection: 'keep-alive',
        'access-control-allow-origin': '*',
      });
      res.write(`retry: 2000\ndata: ${JSON.stringify({ accounts, now: Date.now() })}\n\n`);
      clients.add(res);
      const ping = setInterval(() => res.write(': ping\n\n'), 15000);
      req.on('close', () => {
        clearInterval(ping);
        clients.delete(res);
      });
      return;
    }

    const file = STATIC[url.pathname];
    if (file && req.method === 'GET') {
      return send(res, 200, await readFile(new URL(file[0], DIR)), file[1]);
    }
    send(res, 404, '{"error":"não encontrado"}');
  } catch (error) {
    send(res, 400, JSON.stringify({ error: error.message }));
  }
});

server.on('error', error => {
  if (error.code === 'EADDRINUSE') {
    console.error(`A porta ${PORT} está ocupada. Rode com outra: node obs-widget/server.mjs ${PORT + 1}`);
    console.error('(e troque a porta em ⚙ Configurações → Widget do OBS → Avançado: servidor próprio)');
  } else {
    console.error(error);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`Widget do OBS: http://${HOST}:${PORT}/`);
  console.log(`  Uma conta:   http://${HOST}:${PORT}/?conta=NomeDaConta`);
  console.log(`  Exemplo:     http://${HOST}:${PORT}/?demo=1`);
  console.log('Deixe esta janela aberta durante a live. Ctrl+C para parar.');
});
