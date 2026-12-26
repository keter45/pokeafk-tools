// ---- Base de preços compartilhada ----
// Desligada até o jogador ligar em ⚙ Configurações. Fala só com o servidor do projeto (servidor/precos/),
// nunca com o do jogo: envia as vendas já lidas da tela e busca as da espécie que está sendo vendida.
const PRICE_SHARE_KEY = 'precos:compartilhar';
const PRICE_QUEUE_KEY = 'precos:fila';
const PRICE_BATCH = 200;
const PRICE_REMOTE_TTL = 5 * 60 * 1000;
const priceRemote = new Map(); // dex -> { at, sales }
let priceShareError = '';
let priceShareFailures = 0;
let priceSendTimer = 0;
let priceSending = false;

const priceShareReady = () => Boolean(PRICE_SERVER) && priceStoreReady && typeof GM_xmlhttpRequest === 'function';
const priceSharing = () => priceShareReady() && GM_getValue(PRICE_SHARE_KEY, false) === true;
const readPriceQueue = () => {
  const saved = GM_getValue(PRICE_QUEUE_KEY, []);
  return Array.isArray(saved) ? saved : [];
};

function setPriceSharing(on) {
  if (!priceShareReady()) return;
  GM_setValue(PRICE_SHARE_KEY, on);
  priceShareError = '';
  priceShareFailures = 0;
  if (on) {
    countPrices(); // carrega todas as espécies gravadas
    sharePrices([...priceBases.values()].flatMap(base => [...base.sales.values()]));
  } else {
    clearTimeout(priceSendTimer);
    GM_setValue(PRICE_QUEUE_KEY, []);
  }
  syncPrices();
}

function priceRequest(path, body) {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error('Sem resposta da base compartilhada. As vendas continuam salvas aqui.'));
    GM_xmlhttpRequest({
      method: body ? 'POST' : 'GET', url: PRICE_SERVER + path, timeout: 15000, anonymous: true,
      ...(body ? { headers: { 'Content-Type': 'application/json' }, data: JSON.stringify(body) } : {}),
      onload: response => {
        if (response.status !== 200) return fail();
        try { resolve(JSON.parse(response.responseText)); } catch { fail(); }
      },
      onerror: fail, ontimeout: fail,
    });
  });
}

function sharePrices(sales) {
  if (!priceSharing()) return;
  const queue = new Map(readPriceQueue().map(row => [row[0], row]));
  for (const sale of sales) queue.set(sale.id, pricePack({ ...sale, votes: 0 }));
  GM_setValue(PRICE_QUEUE_KEY, [...queue.values()]);
  schedulePriceSend(2000);
}

function schedulePriceSend(delay) {
  clearTimeout(priceSendTimer);
  priceSendTimer = setTimeout(sendPrices, delay);
}

async function sendPrices() {
  if (priceSending || !priceSharing()) return;
  const batch = readPriceQueue().slice(0, PRICE_BATCH);
  if (!batch.length) return;
  priceSending = true;
  let delay = 7000; // o servidor aceita 10 envios por minuto
  try {
    const reply = await priceRequest('/v1/vendas', { v: 1, vendas: batch });
    const sent = new Set(batch.map(row => JSON.stringify(row)));
    GM_setValue(PRICE_QUEUE_KEY, readPriceQueue().filter(row => !sent.has(JSON.stringify(row))));
    // O que alguém já tinha enviado conta como gravado no aviso "daqui para baixo".
    for (const id of Array.isArray(reply.conhecidas) ? reply.conhecidas : []) {
      const seen = priceSeen.get(id);
      if (seen) seen.known = true;
    }
    priceShareFailures = 0;
    priceShareError = '';
  } catch (error) {
    priceShareFailures++;
    priceShareError = error.message;
    delay = Math.min(30, 2 ** priceShareFailures) * 60 * 1000;
  } finally {
    priceSending = false;
  }
  syncPrices();
  if (readPriceQueue().length) schedulePriceSend(delay);
}

/** Vendas enviadas por outros para a espécie; chama `done` quando chegarem. */
function remotePrices(dex, done) {
  if (!priceSharing()) return [];
  const saved = priceRemote.get(dex);
  if (saved && Date.now() - saved.at < PRICE_REMOTE_TTL) return saved.sales;
  const entry = { at: Date.now(), sales: saved?.sales ?? [] };
  priceRemote.set(dex, entry);
  priceRequest(`/v1/vendas?dex=${dex}`).then(reply => {
    entry.sales = [...priceRows(reply.vendas).values()];
    done();
  }, error => { priceShareError = error.message; });
  return entry.sales;
}

if (priceSharing() && readPriceQueue().length) schedulePriceSend(5000);
