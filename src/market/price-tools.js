// ---- Preços na tela do mercado ----
// Quatro coisas, todas pequenas: a faixa do Histórico (o que já foi gravado), a marca "daqui para baixo já está
// gravado", o preço de vendas parecidas acima do campo de preço do anúncio novo e o selo das ofertas bem abaixo do preço.
const PRICE_KNOWN_ATTR = 'data-pafk-price-known';
const priceStrip = document.createElement('div');
priceStrip.className = 'pafk-price-strip';
priceStrip.dataset.pafk = '';
const priceBox = document.createElement('div');
priceBox.className = 'pafk-price-box';
priceBox.dataset.pafk = '';
let priceStripKey = '';
let priceBoxKey = '';

const pricePlural = (count, one, many) => `${count.toLocaleString('pt-BR')} ${count === 1 ? one : many}`;
const pricePageLink = (query = '') => `${PAFK_TIERLIST_URL}#precos${query}`;

function syncPrices() {
  const market = document.querySelector('.mk');
  const main = market?.querySelector(':scope > .mk-main');
  if (!main) return;
  ensureStyles();
  if (market.dataset.page === 'history') syncPriceHistory(main);
  else if (market.dataset.page === 'create') syncPriceSuggestion(main);
  else {
    observePriceAsks(main);
    markPriceDeals(main);
  }
}

function syncPriceHistory(main) {
  const filters = main.querySelector('.mk-history-filters');
  if (!filters || !main.querySelector('[data-hist-scope="general"][aria-pressed="true"]')) {
    priceStrip.remove();
    return;
  }
  const all = [...main.querySelectorAll('.mk-history-rows > .mk-public-sale')];
  observePriceSales(all);
  const rows = all.filter(row => priceSeen.has(row.dataset.historyId));

  // Do fim da lista para cima: a partir de onde não há mais nada novo.
  let first = rows.length;
  while (first > 0 && priceSeen.get(rows[first - 1].dataset.historyId).known) first--;
  for (const [index, row] of rows.entries()) row.toggleAttribute(PRICE_KNOWN_ATTR, index === first);

  if (filters.nextElementSibling !== priceStrip) filters.after(priceStrip);
  const saved = countPrices();
  const state = !priceShareReady() ? 'local' : !priceSharing() ? 'off' : priceShareError ? 'error' : 'on';
  const mixed = all.length > rows.length;
  const key = [saved, priceAdded, state, mixed].join('|');
  if (key === priceStripKey) return;
  priceStripKey = key;
  priceStrip.innerHTML = `
    <b>${pricePlural(saved, 'venda gravada', 'vendas gravadas')}</b>
    ${priceAdded ? `<span class="is-new">+${priceAdded.toLocaleString('pt-BR')} agora</span>` : ''}
    ${mixed ? '<span>Escolha Tipo: Pokémon para gravar mais rápido</span>' : ''}
    <i></i>
    ${state === 'off' ? '<button type="button" data-price-settings title="Junta as suas vendas com as de outros jogadores">Compartilhar</button>' : ''}
    ${state === 'on' ? '<span class="is-shared">✓ Compartilhando</span>' : ''}
    ${state === 'error' ? `<span class="is-error" title="${priceShareError}">Envio falhou, nova tentativa em breve</span>` : ''}
    <a href="${pricePageLink()}" target="_blank" rel="noopener">Ver preços ↗</a>`;
}
priceStrip.addEventListener('click', event => {
  if (event.target.closest('[data-price-settings]')) openSettingsDialog();
});

function readPriceTarget(main) {
  const grid = main.querySelector('.mk-ivs-pv, .mk-pv-as .mk-ivs');
  const ivs = priceIvList(grid);
  const kind = ivs && priceKind(grid.closest('.mk-pv-as') ?? grid.parentElement);
  return kind ? { ...kind, iv: ivs.reduce((sum, value) => sum + value, 0) } : null;
}

const PRICE_FORMAT = { money: value => formatGoldCompact(value), gems: value => pricePlural(value, 'gema', 'gemas') };

function priceSuggestionLine(target, currency, sales, asks) {
  const format = PRICE_FORMAT[currency];
  const sold = priceEstimate(target, sales, currency);
  if (sold) {
    const range = sold.count > 1 ? `${format(sold.low)} a ${format(sold.high)}` : '';
    const ivs = `IV ${Math.max(0, target.iv - sold.ivGap)} a ${Math.min(PRICE_IV_MAX, target.iv + sold.ivGap)}`;
    return `<p><small>Vendas parecidas</small><b>${format(sold.median)}</b><span>${range}</span></p>
      <p class="pafk-price-note">${sold.count < PRICE_ENOUGH ? '<em>Poucas vendas</em> · ' : ''}${pricePlural(sold.count, 'venda', 'vendas')} · ${ivs} · última ${pafkFormatAge(sold.latest * 1000)}</p>`;
  }
  const asked = priceEstimate(target, asks, currency, { value: priceAsked });
  if (!asked) return '';
  return `<p><small>Anúncios parecidos</small><b>${format(asked.median)}</b></p>
    <p class="pafk-price-note"><em>Preço pedido, não vendido</em> · ${pricePlural(asked.count, 'anúncio', 'anúncios')} · visto ${pafkFormatAge(asked.latest * 1000)}</p>`;
}

function syncPriceSuggestion(main) {
  const field = main.querySelector('.mk-conf :is([data-price], [data-gems])')?.closest('.mk-field');
  const target = field && readPriceTarget(main);
  if (!target) {
    priceBox.remove();
    return;
  }
  const local = pricesOf(target.dex);
  const sales = priceMerge(local.sales, remotePrices(target.dex, syncPrices));
  const currencies = ['money', 'gems'].filter((_, index) => main.querySelector(['.mk-conf [data-price]', '.mk-conf [data-gems]'][index]));
  const lines = currencies.map(currency => priceSuggestionLine(target, currency, sales, local.asks)).filter(Boolean);
  const name = pafkSpeciesName(target.dex) ?? 'este Pokémon';
  const html = `${lines.join('') || `<p class="pafk-price-note">Nenhuma venda parecida gravada. Busque ${name} no Histórico geral do mercado para gravar.</p>`}
    <a href="${pricePageLink(`?dex=${target.dex}&shiny=${Number(target.shiny)}&iv=${target.iv}`)}" target="_blank" rel="noopener">Ver todas ↗</a>`;
  if (field.previousElementSibling !== priceBox) field.before(priceBox);
  if (html === priceBoxKey) return;
  priceBoxKey = html;
  priceBox.innerHTML = html;
}

// Pedido do usuário (2026-12-26): achar ofertas bem abaixo do preço normal. Compara só os anúncios que o jogador abriu
// com as vendas gravadas (priceCompare em modelo/precos.mjs) e põe um selo junto do preço. Não percorre páginas nem compra.
const PRICE_DEAL_ATTR = 'data-pafk-deal';
const priceDeals = new Map(); // id do anúncio -> { key, deal }

function priceDealOf(ask) {
  const sales = priceBase(ask.dex).sales;
  const key = `${ask.money}|${ask.gems}|${sales.size}`;
  const known = priceDeals.get(ask.id);
  if (known?.key === key) return known.deal;
  const result = priceCompare(ask, [...sales.values()]);
  const deal = result?.deal ? result : null;
  priceDeals.set(ask.id, { key, deal });
  return deal;
}

function markPriceDeals(main) {
  for (const row of main.querySelectorAll(OFFER_ROW)) {
    const ask = priceSeenAsks.get(row.querySelector('[data-buy]')?.dataset.buy)?.ask;
    const deal = ask ? priceDealOf(ask) : null;
    const key = deal ? `${ask.id}|${deal.asked}|${deal.median}` : null;
    if (row.getAttribute(PRICE_DEAL_ATTR) === key) continue;
    row.querySelector('.pafk-deal')?.remove();
    if (!deal) {
      row.removeAttribute(PRICE_DEAL_ATTR);
      continue;
    }
    const normal = PRICE_FORMAT[deal.currency](deal.median);
    const badge = document.createElement('span');
    badge.className = 'pafk-deal';
    badge.dataset.pafk = '';
    badge.innerHTML = `<b>−${Math.round(deal.off * 100)}%</b> normal ${normal}`;
    badge.title = `${Math.round(deal.off * 100)}% abaixo do preço típico de ${pricePlural(deal.count, 'venda parecida', 'vendas parecidas')}`
      + ` (IV ${Math.max(0, ask.iv - deal.ivGap)} a ${Math.min(PRICE_IV_MAX, ask.iv + deal.ivGap)}, última ${pafkFormatAge(deal.latest * 1000)}).`
      + ' Não considera natureza nem nível.';
    row.querySelector('.mk-offer-prices, .mk-price-choice')?.append(badge);
    row.setAttribute(PRICE_DEAL_ATTR, key);
  }
}
