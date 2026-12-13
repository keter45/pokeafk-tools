// Pedido do usuário (2026-12-13): mostrar de forma bem compacta quanto as gemas no Mercado da
// Comunidade valem em dólar (USDT, paridade oficial 100 gemas = $1) e em gold (₽, usando a
// cotação lida passivamente de Mercado → Gemas e salva em GM_getValue('cotacao')).
// Somente leitura: apenas insere um selo discreto após .mk-gem-n (e no saldo .mk-chip.mk-gems).
const GEM_USD_RATE = 100;         // 100 gemas = 1 USDT
const GEM_MARKET_BUY_FEE = 0.10;  // comprador de gemas paga 10% em gemas
const GEM_MARKET_SELL_FEE = 0.05; // vendedor de gemas paga 5% em ₽
const GEM_WITHDRAW_FEE = 0.10;    // saque de gemas em USDT paga 10%
const GEM_EQ_CLASS = 'pafk-gem-eq';
const GEM_EQ_STAMP = 'data-pafk-gem-eq';

let cachedGemQuote = null;
let cachedGemQuoteLoaded = false;

function readGemQuote() {
  if (!cachedGemQuoteLoaded) {
    cachedGemQuoteLoaded = true;
    try {
      cachedGemQuote = typeof GM_getValue === 'function' ? GM_getValue(COTACAO_STORE_KEY, null) : null;
    } catch {
      cachedGemQuote = null;
    }
  }
  return cachedGemQuote && typeof cachedGemQuote === 'object' ? cachedGemQuote : null;
}

function setGemQuoteCache(quote) {
  cachedGemQuote = quote;
  cachedGemQuoteLoaded = true;
}

function refreshGemQuoteFromStore() {
  cachedGemQuoteLoaded = false;
  readGemQuote();
  const market = document.querySelector('.mk');
  if (market) decorateMarketGemValues(market);
}

if (typeof GM_addValueChangeListener === 'function') {
  try {
    GM_addValueChangeListener(COTACAO_STORE_PING, () => refreshGemQuoteFromStore());
  } catch {}
}

function gemQuoteBasis(quote) {
  if (!quote) return null;
  if (quote.lowSell > 0) return { price: quote.lowSell, label: 'menor venda' };
  if (quote.avg24h > 0) return { price: quote.avg24h, label: 'média 24h' };
  if (quote.highBuy > 0) return { price: quote.highBuy, label: 'maior compra' };
  return null;
}

function parseGemAmount(raw) {
  const text = String(raw ?? '').trim();
  if (!text || text === '—') return 0;
  const abbr = text.match(/(\d+(?:[.,]\d+)?)\s*([KMBT])\b/i);
  if (abbr) {
    const base = Number(abbr[1].replace(',', '.'));
    const mult = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[abbr[2].toUpperCase()] ?? 1;
    return Number.isFinite(base) ? Math.round(base * mult) : 0;
  }
  const digits = text.match(/\d[\d.]*/)?.[0];
  if (!digits) return 0;
  const value = Number(digits.replace(/\./g, ''));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function formatUsdCompact(usd) {
  if (!Number.isFinite(usd) || usd <= 0) return '';
  if (usd >= 1e3) {
    return '$' + (usd / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'K';
  }
  if (usd >= 100) {
    return '$' + usd.toLocaleString('pt-BR', { maximumFractionDigits: usd % 1 === 0 ? 0 : 1 });
  }
  return '$' + usd.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatGoldCompact(gold) {
  if (!Number.isFinite(gold) || gold <= 0) return '';
  if (gold >= 1e9) {
    return '₽' + (gold / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + 'B';
  }
  if (gold >= 1e6) {
    const millions = gold / 1e6;
    return '₽' + millions.toLocaleString('pt-BR', { maximumFractionDigits: millions >= 100 ? 0 : 1 }) + 'M';
  }
  if (gold >= 1e3) {
    const thousands = gold / 1e3;
    return '₽' + thousands.toLocaleString('pt-BR', { maximumFractionDigits: thousands >= 100 ? 0 : 1 }) + 'K';
  }
  return '₽' + Math.round(gold).toLocaleString('pt-BR');
}

function gemQuoteAge(at) {
  if (!at) return '';
  const mins = Math.max(0, Math.round((Date.now() - at) / 60000));
  if (mins < 1) return 'agora';
  if (mins < 60) return `há ${mins} min`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `há ${hours} h`;
  return `há ${Math.round(hours / 24)} d`;
}

function gemValueTitle(gems, basis, quote) {
  const usd = gems / GEM_USD_RATE;
  const usdNet = usd * (1 - GEM_WITHDRAW_FEE);
  const fmtUsd = value => '$' + value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtGold = value => '₽' + Math.round(value).toLocaleString('pt-BR');
  const lines = [
    `${gems.toLocaleString('pt-BR')} ${gems === 1 ? 'gema' : 'gemas'}`,
    `Dólar (100 = $1): ${fmtUsd(usd)} (saque −10%: ${fmtUsd(usdNet)})`,
  ];
  if (basis) {
    const grossGold = gems * basis.price;
    const buyGold = grossGold / (1 - GEM_MARKET_BUY_FEE);
    const sellGold = grossGold * (1 - GEM_MARKET_SELL_FEE);
    const age = gemQuoteAge(quote?.at);
    lines.push(
      `Gold (cotação): ${fmtGold(grossGold)}`,
      `Comprando gemas com ₽ (−10%): ${fmtGold(buyGold)}`,
      `Vendendo gemas por ₽ (−5%): ${fmtGold(sellGold)}`,
      `Ref.: ${fmtGold(basis.price)}/gema (${basis.label}${age ? ` · ${age}` : ''})`,
    );
  } else {
    lines.push('Gold: abra Mercado → Gemas uma vez para ler a cotação atual.');
  }
  return lines.join('\n');
}

function buildGemEqNode(gems, basis, quote, extraClass) {
  const usd = gems / GEM_USD_RATE;
  const node = document.createElement('span');
  node.className = extraClass ? `${GEM_EQ_CLASS} ${extraClass}` : GEM_EQ_CLASS;
  node.dataset.pafk = '';
  node.setAttribute('translate', 'no');
  node.title = gemValueTitle(gems, basis, quote);

  const usdEl = document.createElement('span');
  usdEl.className = 'pafk-gem-usd';
  usdEl.textContent = formatUsdCompact(usd);
  node.append(usdEl);

  const sep = document.createElement('span');
  sep.className = 'pafk-gem-sep';
  sep.textContent = '·';
  sep.setAttribute('aria-hidden', 'true');
  node.append(sep);

  const goldEl = document.createElement('span');
  if (basis) {
    goldEl.className = 'pafk-gem-gold';
    goldEl.textContent = formatGoldCompact(gems * basis.price);
  } else {
    goldEl.className = 'pafk-gem-gold is-missing';
    goldEl.textContent = '₽?';
  }
  node.append(goldEl);
  return node;
}

function decorateGemPriceNode(node, basis, quote) {
  // Skip gem-market order book tables (already priced in ₽ per gem) and form calculators.
  if (node.closest('.gm-book, .gm-mine, .gm-row, .mk-calc-row')) return;
  const raw = node.getAttribute('title') || node.querySelector('b')?.textContent || node.textContent;
  const gems = parseGemAmount(raw);
  const stamp = `${gems}:${basis?.price ?? 0}`;
  const existing = node.nextElementSibling?.classList.contains(GEM_EQ_CLASS) ? node.nextElementSibling : null;
  if (!gems) {
    existing?.remove();
    node.removeAttribute(GEM_EQ_STAMP);
    return;
  }
  if (existing && node.getAttribute(GEM_EQ_STAMP) === stamp) return;
  existing?.remove();
  const inline = Boolean(node.closest('.mk-offer-prices, .mk-sp-prices, .mk-bs-from, .mk-history-amt, .mk-pay-btn'));
  const badge = buildGemEqNode(gems, basis, quote, inline ? 'is-inline' : '');
  node.after(badge);
  node.setAttribute(GEM_EQ_STAMP, stamp);
}

function decorateGemWalletChip(chip, basis, quote) {
  const b = chip.querySelector('b');
  if (!b) return;
  const gems = parseGemAmount(b.textContent);
  const stamp = `${gems}:${basis?.price ?? 0}`;
  const existing = chip.querySelector(`:scope > .${GEM_EQ_CLASS}`);
  if (!gems) {
    existing?.remove();
    chip.removeAttribute(GEM_EQ_STAMP);
    return;
  }
  if (existing && chip.getAttribute(GEM_EQ_STAMP) === stamp) return;
  existing?.remove();
  chip.append(buildGemEqNode(gems, basis, quote, 'is-chip'));
  chip.setAttribute(GEM_EQ_STAMP, stamp);
}

function decorateMarketGemValues(market) {
  if (!market) return;
  const quote = readGemQuote();
  const basis = gemQuoteBasis(quote);

  for (const chip of market.querySelectorAll('.mk-chip.mk-gems')) {
    decorateGemWalletChip(chip, basis, quote);
  }
  if (market.dataset.page === 'gems') return;
  for (const node of market.querySelectorAll('.mk-gem-n:not(.mk-dia-n)')) {
    decorateGemPriceNode(node, basis, quote);
  }
}
