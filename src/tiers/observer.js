// Sincronização com a tela do jogo: um único MutationObserver para mercado, MAPA, ficha e PC.
function syncAll() {
  if (document.querySelector('.mk, .modal .mx-row, .modal .mx-card, .mc-hunts, .mc-kept, .mc-capxs, .lab[data-lab-dex], .t5-pc')) ensureStyles();
  decorateMap();
  decorateSheet();
  decorateNatures();
  decoratePc();
  syncLeagueExport();
  decorateHuntGuide();
  decorateCapture();
  syncMarket();
}

// O jogo redesenha a janela inteira (`modal.innerHTML`) a cada atualização, inclusive a cada
// Pokémon derrotado na hunt em segundo plano. Antes guarda o scroll de cada `[data-scroll-key]` e
// `.body` e, depois, devolve o mesmo valor (wEe/yEe em main-*.js, vistas em 2026-12-05), já sem o
// conteúdo do script. Sem ele a janela fica mais curta, e o navegador corta o scroll: perto do fim
// da ficha, do mercado ou do PC a tela voltava para cima a cada kill. Por isso: quando uma dessas
// áreas foi trocada, o observador sincroniza na hora (antes de a tela ser pintada) e o scroll cortado
// volta ao último valor do jogador; a ancoragem de scroll do navegador fica desligada nelas (styles.js),
// senão pôr o conteúdo de volta acima do ponto visível empurraria a tela.
const SCROLLERS = ':is(.modal, .mk) :is([data-scroll-key], .body)';
const scrollMemory = new Map(); // área de scroll já sincronizada -> { key, top }
const scrollerKey = element => element.dataset.scrollKey ?? 'body';
document.addEventListener('scroll', ({ target }) => {
  const memory = scrollMemory.get(target);
  if (memory && target.isConnected) memory.top = target.scrollTop;
}, { capture: true, passive: true });

function scrollerReplaced() {
  for (const element of scrollMemory.keys()) if (!element.isConnected) return true;
  return false;
}

function syncKeepingScroll() {
  const replaced = [...scrollMemory].filter(([element]) => !element.isConnected);
  const rescue = [];
  if (replaced.length) {
    for (const element of document.querySelectorAll(SCROLLERS)) {
      if (scrollMemory.has(element)) continue;
      const key = scrollerKey(element);
      const index = replaced.findIndex(([, memory]) => memory.key === key);
      if (index < 0) continue;
      const [[, memory]] = replaced.splice(index, 1);
      const restored = element.scrollTop;
      if (restored < memory.top && restored >= element.scrollHeight - element.clientHeight - 1) {
        rescue.push([element, memory.top]);
      }
    }
  }
  syncAll();
  for (const [element, top] of rescue) element.scrollTop = top;
  for (const element of scrollMemory.keys()) if (!element.isConnected) scrollMemory.delete(element);
  for (const element of document.querySelectorAll(SCROLLERS)) {
    if (!scrollMemory.has(element)) scrollMemory.set(element, { key: scrollerKey(element), top: element.scrollTop });
  }
}

function syncMarket() {
  syncMarketView(document.querySelector('.mk > .mk-main'));
}

function syncMarketView(main) {
  const mk = document.querySelector('.mk');
  if (mk) {
    ensureStyles();
    decorateTierBadges();
    decorateMarketGemValues(mk);
  }
  if (main) decorateMarketOffers(main);
  const speciesTools = main?.querySelector(':scope > .mk-offer-tools');
  const species = main?.querySelector(':scope > .mk-spec');
  const market = main?.parentElement;
  const isPokemonBrowse = market?.matches('[data-page="mons"]')
    && market.querySelector('[data-tkind="mons"][aria-pressed="true"]');
  const browseTools = isPokemonBrowse && main.querySelector(':scope > .mk-tools-bar');
  const dex = species?.querySelector('.mk-dexno')?.textContent.trim().match(/^#(\d+)$/)?.[1];
  const isSpecies = Boolean(speciesTools && dex);
  if (!isSpecies && !browseTools) {
    scope = null;
    recommendationDex = null;
    tierDialog?.close();
    panel.remove();
    return;
  }

  const grouped = browseTools && market.querySelector('[data-grouped][aria-pressed="true"]');
  const view = isSpecies ? 'species' : grouped ? 'grouped' : 'offers';
  const nextScope = isSpecies ? `species:${Number(dex)}` : (grouped ? null : 'all');

  if (isSpecies) {
    if (species.previousElementSibling !== panel) species.before(panel);
  } else if (browseTools.nextElementSibling !== panel) {
    browseTools.after(panel);
  }
  if (scope !== nextScope) {
    scope = nextScope;
    filters = nextScope ? readFilters(nextScope) : emptyFilters();
    loadForm(form, filters);
  }
  const nextDex = isSpecies ? Number(dex) : null;
  if (recommendationDex !== nextDex) {
    recommendationDex = nextDex;
    updateRecommendation(nextDex);
  }

  const speciesName = species?.querySelector('h2')?.textContent.trim();
  const heading = speciesName ? `Filtros de ${speciesName}` : 'Filtros de Pokémon';
  if (title.textContent !== heading) title.textContent = heading;
  form.hidden = !scope;
  const count = (isSpecies ? 0 : speciesFilterCount())
    + (grouped ? 0 : offerFilterCount() + Number(marketSearch.potential));
  const summary = `${count} ${count === 1 ? 'filtro ativo' : 'filtros ativos'}`;
  if (marketFilterSummary.textContent !== summary) marketFilterSummary.textContent = summary;
  marketFilterSummary.hidden = count === 0;
  const nativeNature = speciesTools?.querySelector('[aria-label="Natureza"]')?.textContent.trim();
  syncMarketSearch(view);
  showMarketResults(main, view, nativeNature);
}

// Market, MAPA and FICHA DO POKÉMON all live in game windows (.mk inside .modal).
const WATCHED = '.mk, .modal';
const observer = new MutationObserver(records => {
  const relevant = records.some(({ target, addedNodes, removedNodes }) => {
    const element = target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement;
    if (panel.contains(element) || tierDialog?.contains(element)) return false;
    if (element?.closest(`[data-pafk], .${TIER_BADGE}`)) return false;
    const changed = [...addedNodes, ...removedNodes];
    if (changed.length && changed.every(node => node.nodeType === Node.ELEMENT_NODE
      && (node.hasAttribute('data-pafk') || node.classList.contains(TIER_BADGE)))) return false;
    if (element?.closest(WATCHED)) return true;
    return changed.some(node => node.nodeType === Node.ELEMENT_NODE
      && (node.matches(WATCHED) || node.querySelector(WATCHED)));
  });
  if (!relevant) return;
  // O jogo trocou uma área de scroll: pôr o conteúdo do script de volta antes de a tela ser pintada.
  if (scrollerReplaced()) {
    syncKeepingScroll();
    return;
  }
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    syncKeepingScroll();
  });
});
observer.observe(document.body, {
  subtree: true, childList: true, characterData: true, attributes: true,
  attributeFilter: ['aria-pressed', 'data-page'],
});
syncKeepingScroll();

// A base e o comparador de preços saíram na 2.11.0 (pedido do usuário): apaga o que eles guardavam.
try { localStorage.removeItem('pokeafk-market-filtros:price-history'); } catch {}
try { indexedDB.deleteDatabase('pokeafk-tools-prices'); } catch {}
