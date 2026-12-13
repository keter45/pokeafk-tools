// Captura o que as janelas abertas pelo jogador efetivamente mostram (PC, ficha, Ginásios, Mecânicas,
// mercado e bolsa), mas só o PC e a ficha ganham botões. O que foi lido fica guardado
// por conta no armazenamento do Tampermonkey (o jogo não vê), sobrevive ao recarregar a página e é
// entregue ao Guia da Liga por src/league-bridge.js, na página do guia.
const LEAGUE_EXPORT_PC = '.t5-pc [data-pc-zone] .t5-mon.pcx[data-pc]';
const LEAGUE_STORE_PREFIX = 'liga:';
const LEAGUE_STORE_PING = 'liga-at';
const COTACAO_STORE_KEY = 'cotacao';
const COTACAO_STORE_PING = 'cotacao-at';
let lastCotacaoKey = '';
const leagueStoreReady = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
const leagueExportCache = new Map();
const leagueExportSaved = new Map();
const leagueExportNames = ['kanto', 'johto', 'hoenn'];
const leagueExportInt = value => {
  const digits = String(value ?? '').match(/\d[\d.]*/)?.[0];
  return digits === undefined ? undefined : Number(digits.replace(/\./g, ''));
};
const leagueExportText = (root, selector) => root?.querySelector(selector)?.textContent.trim();
const leagueExportAccount = hud => leagueExportText(hud, '.hud-trainer-name [translate="no"]')
  ?? leagueExportText(hud, '.hud-trainer-name');
const leagueExportXp = node => leagueExportInt(node?.title.match(/XP total:\s*([\d.]+)/i)?.[1]);
const leagueSameObservedMon = (a, b) => a.dex === b.dex && a.level === b.level && a.shiny === b.shiny;

function leagueExportCard(card) {
  const asset = card.querySelector('.pcx-spr')?.getAttribute('src') ?? '';
  const dex = Number(asset.match(/\/assets\/mon\/(?:icon|front)\/(\d+)/)?.[1]);
  const level = leagueExportInt(leagueExportText(card, '.pcx-lv'));
  if (!dex || !level) return null;
  const ivs = [...card.querySelectorAll('.pcx-ivc b')].map(node => leagueExportInt(node.textContent));
  const nature = leagueExportText(card, '.pcx-nat');
  const candy = [...card.querySelectorAll('[title]')].some(node => /Doce Dourado.*sobe até/i.test(node.title));
  return {
    id: card.dataset.pc, dex, level, shiny: card.classList.contains('shiny'), seen: Date.now(),
    ...(ivs.length === 6 && ivs.every(value => value >= 0 && value <= 31) ? { ivs } : {}),
    ...(nature ? { nature } : {}), ...(candy || level > 100 ? { candy: true } : {}),
  };
}

function leagueExportSheet(sheet) {
  const dex = Number(sheet.dataset.labDex);
  const level = leagueExportInt(leagueExportText(sheet, '.lab-level'));
  if (!dex || !level) return null;
  const stats = readSheetStats(sheet);
  const ivs = readSheetIvs(sheet);
  const nature = readSheetNature(sheet);
  const names = [...sheet.querySelectorAll('section[data-lab-section="golpes"] .mv-name')].map(node => node.textContent.trim());
  const action = sheet.querySelector('.lab-foot-btns :is([data-tobox], [data-lead])');
  return {
    id: action?.dataset.tobox ?? action?.dataset.lead,
    dex, level, shiny: sheet.classList.contains('lab-shiny'), xp: leagueExportInt(leagueExportText(sheet, '.lab-xp strong')),
    ...(stats ? { stats } : {}),
    ...(ivs ? { ivs } : {}),
    ...(nature ? { nature } : {}),
    ...(names.length ? { moves: names.slice(0, 4) } : {}),
    ...(level > 100 ? { candy: true } : {}),
  };
}

function leagueExportOffer(row) {
  const sprite = potentialSprite(row.querySelector('img.mk-front'));
  const dex = Number(row.querySelector('[data-species]')?.dataset.species ?? sprite?.[1]);
  const level = leagueExportInt(leagueExportText(row, '.mk-lv'));
  const price = leagueExportInt(row.querySelector('.mk-coin-n[title]')?.title);
  if (!dex || !level || !price || sprite?.[2]) return null;
  const { nature, ivs: byStat } = readOffer(row);
  const ivs = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].map(stat => byStat[stat]);
  return { dex, level, price, shiny: !!row.querySelector('.mk-badge.is-shiny'), ...(nature ? { nature } : {}),
    ...(ivs.every(Number.isInteger) ? { ivs } : {}), ...(level > 100 ? { candy: true } : {}) };
}

function leagueReadProgress(cache) {
  const gyms = document.querySelector('.modal.open .gy-shell');
  if (gyms) {
    for (const node of gyms.querySelectorAll('.gy-region[data-gyr]')) {
      const region = node.dataset.gyr;
      if (!leagueExportNames.includes(region)) continue;
      const row = cache.progress[region] ??= {};
      const label = leagueExportText(node, '.gy-region-t small') ?? '';
      if (/Hall da Fama/i.test(label)) row.won = true;
      // Other regions only show how many badges they have; the gyms are won in order.
      const count = leagueExportInt(leagueExportText(node, '.gy-region-n'));
      if (count !== undefined && count <= 8 && row.badges?.length !== count) row.badges = Array.from({ length: count }, (_, i) => i + 1);
      if (node.getAttribute('aria-pressed') !== 'true') continue;
      const badges = [...gyms.querySelectorAll('.gy-badges .gy-slot')];
      if (badges.length === 8) row.badges = badges.flatMap((slot, index) => slot.classList.contains('got') ? [index + 1] : []);
    }
  }
  const league = document.querySelector('.modal.open .mc-e4');
  const panel = league?.parentElement;
  const region = panel?.querySelector('[data-mc-region][aria-selected="true"]')?.dataset.mcRegion;
  if (leagueExportNames.includes(region)) {
    const row = cache.progress[region] ??= {};
    const stages = league.querySelectorAll(':scope > li');
    if (stages.length === 5) row.attempt = Math.min(4, league.querySelectorAll(':scope > li.is-won').length);
    const prize = panel.querySelector('.mc-prizes article em.is-ok');
    if (prize && /Recebido/i.test(prize.textContent)) row.won = true;
  }
  for (const region of ['johto', 'hoenn']) if (document.querySelector('.modal.open .bag-card[data-card="' + region + '-pass"]')) {
    (cache.progress[region] ??= {}).pass = true;
  }
}

function leagueObserveVisible() {
  const hud = document.querySelector('.hud.world-hud');
  const account = leagueExportAccount(hud);
  if (account === undefined || !account) return null;
  const cache = leagueExportCache.get(account) ?? leagueLoadStored(account);
  leagueExportCache.set(account, cache);
  const trainerNode = hud.querySelector('.hud-trainer-level');
  const trainer = leagueExportInt(trainerNode?.getAttribute('aria-label') ?? trainerNode?.textContent);
  if (trainer) cache.trainer = trainer;
  const xp = leagueExportXp(hud.querySelector('.hud-trainer-xp'));
  if (xp !== undefined) cache.trainerXp = xp;
  const wallet = hud.querySelector('.hud-wallet');
  const gold = leagueExportInt(wallet?.title.match(/Dinheiro:\s*₽\s*([\d.]+)/i)?.[1]);
  if (gold !== undefined) cache.budget = gold;
  const balls = [...hud.querySelectorAll('.capture-ball[data-capture-ball]')].flatMap(button => {
    const count = leagueExportInt(leagueExportText(button, 'span'));
    return count === undefined ? [] : [[button.dataset.captureBall, count]];
  });
  if (balls.length) cache.balls = Object.fromEntries(balls);
  const vip = hud.querySelector('.hud-vip-status');
  if (vip) cache.vip = /^VIP\b/i.test(vip.getAttribute('aria-label') ?? '');
  const candy = leagueExportInt(leagueExportText(document, '.modal.open [data-card="golden-candy"] .bag-n'));
  if (candy !== undefined) cache.candies = candy;
  const vote = hud.querySelector('.hud-pm-vote[data-act="vote"].active');
  const bonus = leagueExportInt(leagueExportText(vote, '.hud-pm-vote-top em'));
  if (bonus !== undefined) cache.bonus = bonus;
  const party = [];
  for (const zone of ['party', 'box']) {
    const size = leagueExportInt(document.querySelector('.modal.open .t5-pc [data-pc-zone="' + zone + '"] .t5-count')?.textContent);
    if (size !== undefined) cache[zone + 'Size'] = size;
  }
  for (const card of document.querySelectorAll(LEAGUE_EXPORT_PC)) {
    if (card.closest('.modal') && !card.closest('.modal.open')) continue;
    const mon = leagueExportCard(card);
    if (!mon) continue;
    if (card.closest('[data-pc-zone="party"]')) {
      party.push(mon);
      cache.box.delete(mon.id);
    } else cache.box.set(mon.id, mon);
  }
  if (party.length) cache.party = party.slice(0, 6);
  for (const sheet of document.querySelectorAll('.modal.open .lab.lab-own[data-lab-dex]')) {
    const mon = leagueExportSheet(sheet);
    if (!mon) continue;
    const known = [...(cache.party ?? []), ...cache.box.values()];
    const matches = known.filter(item => mon.id ? item.id === mon.id : leagueSameObservedMon(item, mon));
    if (matches.length === 1 && leagueSameObservedMon(matches[0], mon)) {
      mon.id ??= matches[0].id;
      Object.assign(matches[0], mon);
    }
    cache.sheets.set(mon.id ?? [mon.dex, mon.level, mon.shiny].join(':'), mon);
  }
  const offers = [...document.querySelectorAll('.modal.open .mk :is(article.mk-offer, article.mk-lr)')]
    .filter(row => !row.hidden && !row.classList.contains('pafk-filtered')).map(leagueExportOffer).filter(Boolean);
  if (offers.length) cache.offers = offers.slice(0, 60);
  leagueReadProgress(cache);
  observeGemMarketQuote();
  return cache;
}

// Passive read of the Gem Market tiles (Mercado → Gemas) for the Cotação tab (v2.11.6).
function observeGemMarketQuote() {
  if (!leagueStoreReady) return;
  const tiles = [...document.querySelectorAll('.modal.open .mk .gm-tiles .mk-tile')];
  if (!tiles.length) return;
  const quote = {};
  for (const tile of tiles) {
    const label = tile.querySelector('small')?.textContent ?? '';
    const value = leagueExportInt(tile.querySelector('b')?.textContent);
    if (!value) continue;
    if (/menor pre[çc]o de venda/i.test(label)) quote.lowSell = value;
    else if (/maior pre[çc]o de compra/i.test(label)) quote.highBuy = value;
    else if (/pre[çc]o m[ée]dio/i.test(label)) quote.avg24h = value;
    else if (/gemas [àa] venda/i.test(label)) quote.onSale = value;
  }
  if (!quote.lowSell && !quote.highBuy && !quote.avg24h) return;
  const key = [quote.lowSell, quote.highBuy, quote.avg24h, quote.onSale].join(':');
  if (key === lastCotacaoKey) return;
  lastCotacaoKey = key;
  const at = Date.now();
  const saved = { ...quote, at };
  GM_setValue(COTACAO_STORE_KEY, saved);
  GM_setValue(COTACAO_STORE_PING, at);
  if (typeof setGemQuoteCache === 'function') setGemQuoteCache(saved);
}

function leagueObservedPokemon(hud, id, current) {
  const account = leagueExportAccount(hud);
  if (!account) return {};
  let cache = leagueExportCache.get(account);
  if (!cache) {
    cache = leagueLoadStored(account);
    leagueExportCache.set(account, cache);
  }
  const card = cache.party?.find(mon => mon.id === id) ?? cache.box.get(id);
  const sheet = cache.sheets.get(id) ?? cache.sheets.get([current.dex, current.level, current.shiny].join(':'));
  const sameIdentity = mon => mon && mon.dex === current.dex && mon.shiny === current.shiny;
  const sameLevel = mon => sameIdentity(mon) && mon.level === current.level;
  // IVs, nature and moves stay valid even if the Pokémon leveled up since the PC/sheet was last opened;
  // exact stats require the exact same level.
  const ivs = (sameIdentity(sheet) ? sheet.ivs : undefined) ?? (sameIdentity(card) ? card.ivs : undefined);
  const nature = (sameIdentity(sheet) ? sheet.nature : undefined) ?? (sameIdentity(card) ? card.nature : undefined);
  const stats = sameLevel(sheet) ? sheet.stats : undefined;
  const moves = (sameIdentity(sheet) ? sheet.moves : undefined) ?? (sameIdentity(card) ? card.moves : undefined);
  return {
    ...(ivs ? { ivs } : {}),
    ...(nature ? { nature } : {}),
    ...(stats ? { stats } : {}),
    ...(moves ? { moves } : {}),
  };
}

function leagueExportData(cache) {
  if (!cache) return { v: 1, type: 'pokeafk-liga' };
  const { box, sheets, offers, ...summary } = cache;
  const known = new Map([...(summary.party ?? []).map(mon => [mon.id, mon]), ...box]);
  // Released or traded Pokémon are never seen again: with the box size known, keep the most recently seen.
  let stored = [...box.values()];
  if (summary.boxSize !== undefined && stored.length > summary.boxSize) {
    stored = stored.sort((a, b) => (b.seen ?? 0) - (a.seen ?? 0)).slice(0, summary.boxSize);
  }
  return { ...summary,
    ...(stored.length ? { box: stored.slice(0, 600) } : {}),
    ...(offers ? { offers } : {}),
    sheets: [...sheets.values()].filter(sheet => !known.has(sheet.id) || leagueSameObservedMon(known.get(sheet.id), sheet)).slice(-120),
  };
}

// The link only names the account: the guide page receives the data from the userscript itself,
// so nothing about the account goes into the address or the browser history.
function leagueExportUrl(cache) {
  if (!cache) return HUNT_PAGE + '#liga';
  leagueSaveStored(cache, true);
  return HUNT_PAGE + '#liga?' + new URLSearchParams({ conta: cache.account }).toString();
}

function leagueLoadStored(account) {
  const cache = { account, v: 1, type: 'pokeafk-liga', box: new Map(), sheets: new Map(), progress: {} };
  let saved = null;
  try { saved = leagueStoreReady ? GM_getValue(LEAGUE_STORE_PREFIX + account, null) : null; } catch {}
  if (!saved || saved.type !== 'pokeafk-liga' || saved.account !== account) return cache;
  const { box, sheets, at, ...summary } = saved;
  Object.assign(cache, summary, { progress: summary.progress ?? {} });
  for (const mon of box ?? []) if (mon.id) cache.box.set(mon.id, mon);
  for (const sheet of sheets ?? []) cache.sheets.set(sheet.id ?? [sheet.dex, sheet.level, sheet.shiny].join(':'), sheet);
  leagueExportSaved.set(account, { text: JSON.stringify(leagueExportData(cache)), at: 0 });
  return cache;
}

// Saves at most every 3 s while the player browses the PC; opening the guide saves at once.
function leagueSaveStored(cache, now = false) {
  if (!leagueStoreReady) return;
  const data = leagueExportData(cache);
  const text = JSON.stringify(data);
  const last = leagueExportSaved.get(cache.account);
  if (last?.text === text) return;
  if (!now && last && Date.now() - last.at < 3000) {
    clearTimeout(last.timer);
    last.timer = setTimeout(() => leagueSaveStored(cache, true), 3000);
    return;
  }
  clearTimeout(last?.timer);
  const at = Date.now();
  leagueExportSaved.set(cache.account, { text, at });
  GM_setValue(LEAGUE_STORE_PREFIX + cache.account, { ...data, at });
  GM_setValue(LEAGUE_STORE_PING, at);
}

// What the guide already has and what is still missing, next to the buttons.
function leagueExportSummary(cache) {
  const party = cache.party ?? [];
  const hasMoves = mon => mon.moves?.length || [...cache.sheets.values()].some(sheet => sheet.moves?.length
    && (!sheet.id || !mon.id || sheet.id === mon.id) && leagueSameObservedMon(sheet, mon));
  const noMoves = party.filter(mon => !hasMoves(mon)).map(mon => DEX[mon.dex]?.split(':')[0] || '#' + mon.dex);
  const region = leagueExportNames.find(id => cache.progress[id]?.badges?.length && !cache.progress[id].won)
    ?? leagueExportNames.findLast(id => cache.progress[id]?.won) ?? (cache.progress.kanto?.badges ? 'kanto' : undefined);
  const parts = [
    party.length ? 'Time ' + party.length : 'Time: abra o PC',
    cache.boxSize !== undefined ? 'PC ' + Math.min(cache.box.size, cache.boxSize) + '/' + cache.boxSize : '',
    party.length ? (noMoves.length ? 'Golpes: falta ' + noMoves.length : 'Golpes ✓') : '',
    region ? region[0].toUpperCase() + region.slice(1) + ' ' + (cache.progress[region].won ? '✓' : cache.progress[region].badges.length + '/8')
      : 'Insígnias: abra os Ginásios',
  ].filter(Boolean);
  const tips = [
    noMoves.length ? 'Abra a ficha de ' + noMoves.join(', ') + ' para o guia saber os golpes.' : '',
    cache.boxSize !== undefined && cache.box.size < cache.boxSize ? 'Passe pelas páginas da caixa para incluir o PC inteiro.' : '',
    'Os dados ficam salvos neste navegador e chegam ao Guia da Liga quando ele é aberto.',
  ].filter(Boolean);
  return { text: parts.join(' · '), title: tips.join(' ') };
}

// The link saves what was read and opens the guide on this account.
function leagueGuideLink(label, title) {
  const open = document.createElement('a');
  open.className = 'mw-btn small';
  open.textContent = label;
  if (title) open.title = title;
  open.target = '_blank';
  open.rel = 'noopener noreferrer';
  open.href = HUNT_PAGE + '#liga';
  const refreshLink = () => { open.href = leagueExportUrl(leagueObserveVisible()); };
  for (const event of ['click', 'auxclick', 'contextmenu']) open.addEventListener(event, refreshLink);
  return open;
}

// Gyms, Mecânicas, the market and the bag are read without changing anything on screen. Only the PC
// (buttons and summary) and the sheet (one export button) get something (user's request: keep the game's windows clean).
function syncLeagueExport() {
  const pc = document.querySelector('.modal.open .t5-pc');
  const sheet = document.querySelector('.modal.open .lab.lab-own[data-lab-dex]');
  if (!pc && !sheet && !document.querySelector('.modal.open :is(.gy-shell, .mc-e4, .mk .mk-main, .bag-card[data-card])')) return;
  const cache = leagueObserveVisible();
  if (!cache) return;
  leagueSaveStored(cache);
  const foot = sheet?.querySelector('.lab-foot-btns');
  if (foot && ![...foot.children].some(node => node.hasAttribute('data-pafk-league-export'))) {
    const open = leagueGuideLink('Exportar para a Liga', 'Salva os golpes e os atributos deste Pokémon e abre o Guia da Liga');
    open.dataset.pafk = '';
    open.dataset.pafkLeagueExport = '';
    foot.append(open);
  }
  const target = pc?.querySelector('.t5-sec-h');
  if (!target) return;
  let actions = [...target.children].find(node => node.hasAttribute('data-pafk-league-export'));
  if (!actions) {
    actions = document.createElement('span');
    actions.dataset.pafk = '';
    actions.dataset.pafkLeagueExport = '';
    actions.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;margin:3px 0';
    const open = leagueGuideLink('Abrir Guia da Liga');
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'mw-btn small';
    copy.textContent = 'Copiar para Liga';
    const status = document.createElement('small');
    status.setAttribute('role', 'status');
    copy.addEventListener('click', async () => {
      try {
        const visible = leagueObserveVisible();
        if (!visible) { status.textContent = 'Nenhum treinador encontrado na aba.'; return; }
        await navigator.clipboard.writeText(JSON.stringify(leagueExportData(visible)));
        status.dataset.message = 'Dados copiados';
      } catch (error) {
        status.dataset.message = 'Falha ao copiar: ' + error.message;
      }
      status.textContent = status.dataset.message;
      setTimeout(() => { delete status.dataset.message; }, 2500);
    });
    actions.append(open, copy, status);
    target.append(actions);
  }
  const status = actions.querySelector('small');
  if (status.dataset.message) return;
  const summary = leagueExportSummary(cache);
  if (status.textContent !== summary.text) status.textContent = summary.text;
  if (status.title !== summary.title) status.title = summary.title;
}

addEventListener('pagehide', () => { for (const cache of leagueExportCache.values()) leagueSaveStored(cache, true); });

function openLeagueGuideTab() {
  const url = leagueExportUrl(leagueObserveVisible());
  if (typeof GM_openInTab === 'function') GM_openInTab(url, { active: true });
  else window.open(url, '_blank', 'noopener');
}

registerSettingsHook('tiers', { openLeagueGuide: openLeagueGuideTab });

if (typeof GM_registerMenuCommand === 'function' && typeof GM_openInTab === 'function') {
  GM_registerMenuCommand('Abrir Guia da Liga', openLeagueGuideTab);
}
