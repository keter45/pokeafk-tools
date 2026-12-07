// Captura o que as janelas abertas pelo jogador efetivamente mostram.
const LEAGUE_EXPORT_PC = '.t5-pc [data-pc-zone] .t5-mon.pcx[data-pc]';
const leagueExportCache = new Map();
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
    id: card.dataset.pc, dex, level, shiny: card.classList.contains('shiny'),
    ...(ivs.length === 6 && ivs.every(value => value >= 0 && value <= 31) ? { ivs } : {}),
    ...(nature ? { nature } : {}), ...(candy || level > 100 ? { candy: true } : {}),
  };
}

function leagueExportSheet(sheet) {
  const dex = Number(sheet.dataset.labDex);
  const level = leagueExportInt(leagueExportText(sheet, '.lab-level'));
  if (!dex || !level) return null;
  const stats = [...sheet.querySelectorAll('.lab-stats .lab-stat .lab-stat-n strong')]
    .map(node => leagueExportInt(node.textContent));
  const names = [...sheet.querySelectorAll('section[data-lab-section="golpes"] .mv-name')].map(node => node.textContent.trim());
  const action = sheet.querySelector('.lab-foot-btns :is([data-tobox], [data-lead])');
  return {
    id: action?.dataset.tobox ?? action?.dataset.lead,
    dex, level, shiny: sheet.classList.contains('lab-shiny'), xp: leagueExportInt(leagueExportText(sheet, '.lab-xp strong')),
    ...(stats.length === 6 && stats.every(value => value > 0) ? { stats } : {}),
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
    if (/Você já venceu hoje/i.test(panel.textContent)) row.today = new Intl.DateTimeFormat('en-CA',
      { timeZone: 'America/Sao_Paulo' }).format(new Date());
  }
  for (const region of ['johto', 'hoenn']) if (document.querySelector('.modal.open .bag-card[data-card="' + region + '-pass"]')) {
    (cache.progress[region] ??= {}).pass = true;
  }
}

function leagueObserveVisible() {
  const hud = document.querySelector('.hud.world-hud');
  const account = leagueExportAccount(hud);
  if (account === undefined || !account) return null;
  const cache = leagueExportCache.get(account) ?? { account, v: 1, type: 'pokeafk-liga', box: new Map(), sheets: new Map(), progress: {} };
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
  return cache;
}

function leagueObservedPokemon(hud, id, current) {
  const cache = leagueExportCache.get(leagueExportAccount(hud));
  const card = cache?.party?.find(mon => mon.id === id) ?? cache?.box.get(id);
  const sheet = cache?.sheets.get(id);
  return {
    ...(card && leagueSameObservedMon(card, current) ? { ivs: card.ivs, nature: card.nature } : {}),
    ...(sheet && leagueSameObservedMon(sheet, current) ? { stats: sheet.stats, moves: sheet.moves } : {}),
  };
}

function leagueExportData(cache) {
  if (!cache) return { v: 1, type: 'pokeafk-liga' };
  const { box, sheets, offers, ...summary } = cache;
  const known = new Map([...(summary.party ?? []).map(mon => [mon.id, mon]), ...box]);
  return { ...summary,
    ...(box.size ? { box: [...box.values()].slice(0, 600) } : {}),
    ...(offers ? { offers } : {}),
    sheets: [...sheets.values()].filter(sheet => !known.has(sheet.id) || leagueSameObservedMon(known.get(sheet.id), sheet)).slice(-120),
  };
}

function leagueExportUrl(cache) {
  if (!cache) return HUNT_PAGE + '#liga';
  const params = new URLSearchParams({ dados: JSON.stringify(leagueExportData(cache)) });
  return HUNT_PAGE + '#liga?' + params.toString();
}

function syncLeagueExport() {
  const host = document.querySelector('.modal.open :is(.t5-pc, .gy-shell)');
  const sheet = document.querySelector('.modal.open .lab.lab-own[data-lab-dex]');
  const mechanics = document.querySelector('.modal.open .mc-e4');
  const market = document.querySelector('.modal.open .mk .mk-main');
  if (!host && !sheet && !mechanics && !market && !document.querySelector('.modal.open .bag-card[data-card]')) return;
  const cache = leagueObserveVisible();
  if (!cache) return;
  const target = host?.querySelector('.t5-sec-h, .gy-case') ?? sheet?.querySelector('.lab-foot-btns') ?? mechanics?.parentElement
    ?? market?.querySelector('.mk-tools-bar, .mk-spec');
  if (!target) return;
  let actions = [...target.children].find(node => node.hasAttribute('data-pafk-league-export'));
  if (!actions) {
    actions = document.createElement('span');
    actions.dataset.pafk = '';
    actions.dataset.pafkLeagueExport = '';
    actions.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;margin:3px 0';
    const open = document.createElement('a');
    open.className = 'mw-btn small';
    open.textContent = 'Abrir Guia da Liga';
    open.target = '_blank';
    open.rel = 'noopener noreferrer';
    open.href = HUNT_PAGE + '#liga';
    const refreshLink = () => { open.href = leagueExportUrl(leagueObserveVisible()); };
    for (const event of ['click', 'auxclick', 'contextmenu']) open.addEventListener(event, refreshLink);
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
        status.textContent = 'Dados copiados';
      } catch (error) {
        status.textContent = 'Falha ao copiar: ' + error.message;
      }
    });
    actions.append(open, copy, status);
    target.append(actions);
  }
}

if (typeof GM_registerMenuCommand === 'function' && typeof GM_openInTab === 'function') {
  GM_registerMenuCommand('Abrir Guia da Liga', () => GM_openInTab(leagueExportUrl(leagueObserveVisible()), { active: true }));
}
