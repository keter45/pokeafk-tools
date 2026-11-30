// Sincronização com a tela do jogo: um único MutationObserver para mercado, MAPA e ficha.
function syncAll() {
  if (document.querySelector('.mk, .modal .mx-row, .modal .mx-card, .lab[data-lab-dex]')) ensureStyles();
  decorateMap();
  decorateSheet();
  decorateNatures();
  decoratePc();
  syncMarket();
}

// O jogo redesenha a janela inteira (`modal.innerHTML`) a cada atualização, inclusive a cada
// Pokémon derrotado na hunt em segundo plano, e devolve o scroll de `.mk-main` na mesma hora
// (funções HAe/zAe de main-*.js, vistas em 2026-11-30), já sem o painel do script. Sem o painel a
// lista fica mais curta, e perto do fim o navegador corta o scroll. Por isso: o observador
// sincroniza na hora quando a lista foi trocada (antes de a tela ser pintada), a ancoragem de
// scroll fica desligada em `.mk-main` (styles.js) e o scroll cortado volta ao último valor do jogador.
let syncedMarketMain = null;
let marketScroll = null;
document.addEventListener('scroll', ({ target }) => {
  if (target === syncedMarketMain && target.isConnected) {
    marketScroll = { key: target.dataset.scrollKey, top: target.scrollTop };
  }
}, { capture: true, passive: true });

function syncMarket() {
  const main = document.querySelector('.mk > .mk-main');
  const fresh = Boolean(main) && main !== syncedMarketMain;
  const restored = fresh ? main.scrollTop : 0;
  const clamped = fresh && restored >= main.scrollHeight - main.clientHeight - 1;
  syncMarketView(main);
  syncedMarketMain = main;
  if (clamped && marketScroll?.key === main.dataset.scrollKey && marketScroll.top > restored) {
    main.scrollTop = marketScroll.top;
  }
}

function syncMarketView(main) {
  if (document.querySelector('.mk')) {
    ensureStyles();
    decorateTierBadges();
  }
  if (main) decorateMarketOffers(main);
  syncPriceComparison(main);
  syncPriceBook(main);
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
    offerFilterDetails.open = isSpecies;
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
  const count = offerFilterCount();
  const summary = count ? `· ${count} ${count === 1 ? 'filtro ativo' : 'filtros ativos'}` : '';
  if (offerFilterSummary.textContent !== summary) offerFilterSummary.textContent = summary;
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
  // The game replaced the market window: put the panel back before the next paint.
  if (syncedMarketMain && !syncedMarketMain.isConnected) {
    syncAll();
    return;
  }
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    syncAll();
  });
});
observer.observe(document.body, {
  subtree: true, childList: true, characterData: true, attributes: true,
  attributeFilter: ['aria-pressed', 'data-page'],
});
syncAll();
