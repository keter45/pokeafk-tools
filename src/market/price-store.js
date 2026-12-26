// ---- Base de preços ----
// Guarda o que o jogador abre no mercado: vendas do Histórico geral e anúncios das espécies. Só leitura.
// Uma chave por espécie no armazenamento do Tampermonkey (`preco:<dex>`), que todas as contas abertas no
// navegador dividem. O formato das linhas está em modelo/precos.mjs. Nomes de jogadores não são lidos.
const { PRECO_PREFIX: PRICE_PREFIX, PRECO_PING: PRICE_PING } = PAFK_BRIDGE_KEYS;
const PRICE_SALES_KEPT = 1500; // por espécie
const PRICE_ASKS_KEPT = 200;
const PRICE_ASK_DAYS = 14;
const priceStoreReady = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
const priceBases = new Map(); // dex -> { sales: Map, asks: Map }, lido do armazenamento
const pricePending = new Map(); // dex -> { sales: Map, asks: Map }, visto e ainda não gravado
const priceSeen = new Map(); // id da venda -> { known, exact }: já estava na base antes de aparecer nesta aba?
const priceSeenAsks = new Map(); // id do anúncio -> { price, ask }, a última leitura
const PRICE_ASK_REFRESH = 600; // segundos: anúncio ainda na tela tem a data de “visto” renovada
let priceAllLoaded = false;
let priceAdded = 0;
let priceTimer = 0;

const priceSeconds = () => Math.floor(Date.now() / 1000);
const priceRows = (rows, now) => new Map((Array.isArray(rows) ? rows : [])
  .map(row => priceUnpack(row, now)).filter(Boolean).map(sale => [sale.id, sale]));

function readPriceEntry(dex) {
  let saved = null;
  try { saved = priceStoreReady ? GM_getValue(PRICE_PREFIX + dex, null) : null; } catch {}
  return { sales: priceRows(saved?.sales), asks: priceRows(saved?.asks) };
}

function priceBase(dex) {
  if (!priceBases.has(dex)) priceBases.set(dex, readPriceEntry(dex));
  return priceBases.get(dex);
}

/** Vendas e anúncios conhecidos da espécie, incluindo os que ainda não foram gravados. */
function pricesOf(dex) {
  const base = priceBase(dex);
  const pending = pricePending.get(dex);
  return {
    sales: priceMerge([...base.sales.values()], [...pending?.sales.values() ?? []]),
    asks: [...new Map([...base.asks, ...pending?.asks ?? []]).values()],
  };
}

function countPrices() {
  if (!priceAllLoaded && typeof GM_listValues === 'function') {
    priceAllLoaded = true;
    for (const key of GM_listValues()) {
      const dex = key.startsWith(PRICE_PREFIX) ? key.slice(PRICE_PREFIX.length) : '';
      if (/^\d+$/.test(dex)) priceBase(Number(dex));
    }
  }
  let total = 0;
  for (const base of priceBases.values()) total += base.sales.size;
  for (const [dex, pending] of pricePending) for (const id of pending.sales.keys()) total += Number(!priceBase(dex).sales.has(id));
  return total;
}

function queuePrice(kind, sale) {
  if (!pricePending.has(sale.dex)) pricePending.set(sale.dex, { sales: new Map(), asks: new Map() });
  pricePending.get(sale.dex)[kind].set(sale.id, sale);
  clearTimeout(priceTimer);
  priceTimer = setTimeout(flushPrices, 1000);
}

// Lê de novo antes de gravar: outra aba pode ter gravado a mesma espécie nesse meio-tempo.
function flushPrices() {
  clearTimeout(priceTimer);
  if (!pricePending.size || !priceStoreReady) return;
  const fresh = [];
  const now = priceSeconds();
  for (const [dex, pending] of pricePending) {
    const saved = readPriceEntry(dex);
    const sales = priceMerge([...saved.sales.values()], [...pending.sales.values()]).slice(0, PRICE_SALES_KEPT);
    const asks = [...new Map([...saved.asks, ...pending.asks]).values()]
      .filter(ask => now - ask.at < PRICE_ASK_DAYS * 86400).sort((a, b) => b.at - a.at).slice(0, PRICE_ASKS_KEPT);
    GM_setValue(PRICE_PREFIX + dex, { sales: sales.map(pricePack), asks: asks.map(pricePack) });
    priceBases.set(dex, { sales: new Map(sales.map(sale => [sale.id, sale])), asks: new Map(asks.map(ask => [ask.id, ask])) });
    fresh.push(...pending.sales.values());
  }
  pricePending.clear();
  GM_setValue(PRICE_PING, Date.now());
  if (fresh.length) sharePrices(fresh);
}

if (typeof GM_addValueChangeListener === 'function') {
  GM_addValueChangeListener(PRICE_PING, (_key, _old, _next, remote) => {
    if (!remote) return;
    priceBases.clear();
    priceAllLoaded = false;
  });
}
addEventListener('pagehide', flushPrices);

// ---- Leitura da tela ----
const priceTextNumber = node => {
  const digits = (node?.title || node?.textContent || '').replace(/[^\d]/g, '');
  return digits ? Number(digits) : 0;
};
const priceMark = (root, selector) => Number(root?.querySelector(selector)?.textContent.match(/\d+/)?.[0] ?? 0);
const priceLevel = text => Number(text?.match(/Nv\.\s*([\d.]+)/)?.[1].replace(/\./g, '') ?? 0);

function priceIvList(grid) {
  const ivs = readIVs(grid);
  const list = STATS.map(([stat]) => ivs[stat]);
  return list.every(validIV) ? list : null;
}

/** Espécie, forma, shiny, Boost e Star Sign de um trecho da tela com o sprite e o nome. */
function priceKind(root) {
  const sprite = pafkSpriteInfo(root?.querySelector('img')?.getAttribute('src'));
  if (!sprite) return null;
  return { dex: sprite.dex, form: sprite.form ?? '', shiny: sprite.shiny, boost: priceMark(root, '.lab-refinement'), star: priceMark(root, '.star-sign-mark') };
}

function readPriceSale(row) {
  const target = row.querySelector('.mk-history-target');
  const iv = target?.textContent.match(/IV\s+(\d+)\/186/);
  const kind = iv && priceKind(target);
  const value = row.querySelector('.mk-history-value');
  if (!kind || !value || value.querySelector('.mk-dia-n')) return null; // itens, gemas e vendas antigas em diamantes
  const gems = [...value.children].find(node => node.matches('.mk-gem-n'));
  return priceUnpack(pricePack({
    ...kind, id: row.dataset.historyId, at: Math.floor(Date.parse(row.querySelector('time')?.dateTime) / 1000),
    money: priceTextNumber([...value.children].find(node => node.matches('.mk-coin-n'))), gems: priceTextNumber(gems),
    iv: Number(iv[1]), level: priceLevel(target.textContent), ivs: priceIvList(row.querySelector('.mk-history-detail .mk-ivs')),
  }));
}

function readPriceAsk(row) {
  const id = row.querySelector('[data-buy]')?.dataset.buy;
  const ivs = priceIvList(row.querySelector('.mk-ivs'));
  const kind = id && id !== 'preview' && ivs && priceKind(row);
  if (!kind) return null;
  return priceUnpack(pricePack({
    ...kind, id, at: priceSeconds(), money: priceTextNumber(row.querySelector('.mk-coin-n')), gems: priceTextNumber(row.querySelector('.mk-gem-n')),
    iv: ivs.reduce((sum, value) => sum + value, 0), level: priceLevel(row.querySelector('.mk-lv')?.textContent), ivs,
  }));
}

function observePriceSales(rows) {
  for (const row of rows) {
    const seen = priceSeen.get(row.dataset.historyId);
    if (seen && (seen.exact || !row.classList.contains('open'))) continue;
    const sale = readPriceSale(row);
    if (!sale) continue;
    const known = priceBase(sale.dex).sales.get(sale.id);
    if (!seen && !known) priceAdded++;
    priceSeen.set(sale.id, { known: seen?.known ?? Boolean(known), exact: Boolean(sale.ivs ?? known?.ivs) });
    if (!known || (sale.ivs && !known.ivs)) queuePrice('sales', sale);
  }
}

function observePriceAsks(main) {
  for (const row of main.querySelectorAll(OFFER_ROW)) {
    const id = row.querySelector('[data-buy]')?.dataset.buy;
    const price = `${priceTextNumber(row.querySelector('.mk-coin-n'))}|${priceTextNumber(row.querySelector('.mk-gem-n'))}`;
    const seen = priceSeenAsks.get(id);
    if (!id || (seen?.price === price && priceSeconds() - seen.ask.at < PRICE_ASK_REFRESH)) continue;
    const ask = readPriceAsk(row);
    if (!ask) continue;
    priceSeenAsks.set(id, { price, ask });
    queuePrice('asks', ask);
  }
}
