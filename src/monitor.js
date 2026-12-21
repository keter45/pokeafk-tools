// ---- Monitor de contas ----
// Each game tab reads its own HUD (DOM only) and saves a small record in the userscript manager's
// storage, which every tab shares, even across Firefox containers (localStorage and
// BroadcastChannel are split per container). Every tab then shows all records in the panel.

// ---- Settings ----
const PREFIX = 'acct:';
const NICKS_KEY = 'nicks';
const HEARTBEAT = 20 * 1000;     // rewrite even without changes, so others know the tab is alive
// No record for this long: "sem sinal". Chrome may run timers of a long-hidden tab only once a
// minute; HUD changes still write right away.
const STALE_AFTER = 150 * 1000;
const LOW_BALLS = 50;
const LOW_POTIONS = 20;
const SUPPLY_WARN_MS = 2 * 3600 * 1000;
const SUPPLY_CRIT_MS = 30 * 60 * 1000;
const POSITION_STORAGE = 'pokeafk-monitor:pos';
const OPEN_STORAGE = 'pokeafk-monitor:open';
const COMPACT_KEY = 'ui:compact';   // shared by every tab, like the records
const SPRITE_GEN_KEY = 'ui:spriteGen';
const DEFAULT_SPRITE_GEN = 'gen5-gif';
// A phone on its side (the game asks for landscape) fits the four accounts only in the compact list.
const SHORT_SCREEN = matchMedia('(max-height: 500px)');

// Game images (same origin as the game) + PokeAPI/sprites repository (GIFs & sprites by generation).
const POKEAPI_BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';
const POKEAPI_MEGA = {
  '3-mega': 10033, '6-mega-x': 10034, '6-mega-y': 10035, '9-mega': 10036, '15-mega': 10090,
  '18-mega': 10073, '65-mega': 10037, '80-mega': 10071, '94-mega': 10038, '115-mega': 10039,
  '127-mega': 10040, '130-mega': 10041, '142-mega': 10042, '181-mega': 10045, '208-mega': 10072,
  '212-mega': 10046, '214-mega': 10047, '229-mega': 10048, '248-mega': 10049, '254-mega': 10065,
  '257-mega': 10050, '260-mega': 10064, '282-mega': 10051, '302-mega': 10066, '303-mega': 10052,
  '306-mega': 10053, '308-mega': 10054, '310-mega': 10055, '319-mega': 10070, '323-mega': 10087,
  '334-mega': 10067, '354-mega': 10056, '359-mega': 10057, '362-mega': 10074, '373-mega': 10089,
  '376-mega': 10076,
};
const SPRITE_GENS = [
  { id: 'gen5-gif', label: 'Gen V · GIF 2D', smooth: false },
  { id: 'showdown', label: 'Gen VI+ · GIF 3D', smooth: false },
  { id: 'gen4', label: 'Gen IV · HG/SS', smooth: false },
  { id: 'gen3-em', label: 'Gen III · Emerald', smooth: false },
  { id: 'gen3-frlg', label: 'Gen III · FR/LG', smooth: false },
  { id: 'gen2', label: 'Gen II · Crystal', smooth: false },
  { id: 'gen1', label: 'Gen I · Yellow', smooth: false },
  { id: 'gen6', label: 'Gen VI · X/Y', smooth: true },
  { id: 'artwork', label: 'Arte oficial', smooth: true },
  { id: 'game', label: 'Padrão do jogo', smooth: false },
];
const SPRITE_GEN_IDS = new Set(SPRITE_GENS.map(g => g.id));
const spriteGen = () => {
  const saved = store.get(SPRITE_GEN_KEY, DEFAULT_SPRITE_GEN);
  return SPRITE_GEN_IDS.has(saved) ? saved : DEFAULT_SPRITE_GEN;
};

const IMG = {
  ball: '/assets/ui/hud-icons/24-poke-ball.png',
  afk: '/assets/items/afk-ball.png',
  potion: '/assets/ui/hud-icons/29-super-pocao.png',
  xp: '/assets/ui/v5/icones/experiencia.png',
  frame: '/assets/ui/hud-frame-a1.svg',
  front: dex => `/assets/mon/front/${dex}.png`,
  icon: dex => `/assets/mon/icon/${dex}.png`, // two 32×32 frames, one above the other
};

function spriteInfo(src, fallbackName = '') {
  const parsed = pafkSpriteInfo(src);
  if (parsed) return parsed;
  const byName = fallbackName ? speciesByName(fallbackName) : null;
  return byName ? { dex: byName.dex, shiny: false, form: null } : null;
}

function pokeapiIdOf(dex, form) {
  if (!dex) return null;
  if (form) {
    const megaKey = `${dex}-${form.toLowerCase()}`;
    if (POKEAPI_MEGA[megaKey]) return POKEAPI_MEGA[megaKey];
  }
  return dex;
}

function spriteChain(info, gameFront, genId = spriteGen()) {
  const urls = [];
  const push = url => { if (url && !urls.includes(url)) urls.push(url); };
  const dex = info?.dex || null;
  const shiny = Boolean(info?.shiny);
  const sh = shiny ? 'shiny/' : '';
  const apiId = pokeapiIdOf(dex, info?.form);
  const isMega = Boolean(apiId && apiId !== dex);

  if (genId === 'game') {
    push(gameFront);
    if (dex) push(`${IMG.front(`${dex}${shiny ? 's' : ''}`)}`);
    return urls;
  }

  if (apiId) {
    if (genId === 'gen5-gif') {
      if (!isMega && dex <= 649) push(`${POKEAPI_BASE}/versions/generation-v/black-white/animated/${sh}${dex}.gif`);
      push(`${POKEAPI_BASE}/other/showdown/${sh}${apiId}.gif`);
    } else if (genId === 'showdown') {
      push(`${POKEAPI_BASE}/other/showdown/${sh}${apiId}.gif`);
      if (!isMega && dex <= 649) push(`${POKEAPI_BASE}/versions/generation-v/black-white/animated/${sh}${dex}.gif`);
    } else if (genId === 'gen4') {
      if (!isMega && dex <= 493) push(`${POKEAPI_BASE}/versions/generation-iv/heartgold-soulsilver/${sh}${dex}.png`);
      push(`${POKEAPI_BASE}/other/showdown/${sh}${apiId}.gif`);
    } else if (genId === 'gen3-em') {
      if (!isMega && dex <= 386) push(`${POKEAPI_BASE}/versions/generation-iii/emerald/${sh}${dex}.png`);
      if (isMega) push(`${POKEAPI_BASE}/other/showdown/${sh}${apiId}.gif`);
      else if (dex <= 649) push(`${POKEAPI_BASE}/versions/generation-v/black-white/animated/${sh}${dex}.gif`);
    } else if (genId === 'gen3-frlg') {
      if (!isMega && dex <= 151) push(`${POKEAPI_BASE}/versions/generation-iii/firered-leafgreen/${sh}${dex}.png`);
      if (!isMega && dex <= 386) push(`${POKEAPI_BASE}/versions/generation-iii/emerald/${sh}${dex}.png`);
    } else if (genId === 'gen2') {
      if (!isMega && dex <= 251) push(`${POKEAPI_BASE}/versions/generation-ii/crystal/transparent/${sh}${dex}.png`);
      if (!isMega && dex <= 386) push(`${POKEAPI_BASE}/versions/generation-iii/emerald/${sh}${dex}.png`);
    } else if (genId === 'gen1') {
      if (!isMega && dex <= 151) push(`${POKEAPI_BASE}/versions/generation-i/yellow/transparent/${dex}.png`);
      if (!isMega && dex <= 251) push(`${POKEAPI_BASE}/versions/generation-ii/crystal/transparent/${sh}${dex}.png`);
    } else if (genId === 'gen6') {
      push(`${POKEAPI_BASE}/versions/generation-vi/x-y/${sh}${apiId}.png`);
      push(`${POKEAPI_BASE}/other/showdown/${sh}${apiId}.gif`);
    } else if (genId === 'artwork') {
      push(`${POKEAPI_BASE}/other/official-artwork/${sh}${apiId}.png`);
      push(`${POKEAPI_BASE}/${sh}${apiId}.png`);
    }
    push(`${POKEAPI_BASE}/${sh}${apiId}.png`);
  }
  push(gameFront);
  if (dex) push(`/assets/mon/front/${dex}${shiny ? 's' : ''}.png`);
  return urls;
}

// Species by dex number, "Name:firstType": the DEX table in src/data/dex.js (build-data.mjs).
// The HUD shows the wild Pokémon only by name, so its sprite comes from here.
const nameKey = pafkNameKey;
let dexByName = null;
function speciesByName(name) {
  if (!dexByName) {
    dexByName = new Map();
    DEX.forEach((entry, dex) => {
      if (!entry) return;
      const [species, type] = entry.split(':');
      dexByName.set(nameKey(species), { dex, type });
    });
  }
  return dexByName.get(nameKey(name)) ?? null;
}

// Storage: the manager's shared storage; without grants, localStorage (this container only).
const hasGM = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
const store = hasGM
  ? {
    get: (key, fallback) => GM_getValue(key, fallback),
    set: (key, value) => GM_setValue(key, value),
    del: key => GM_deleteValue(key),
    keys: () => GM_listValues(),
  }
  : {
    get: (key, fallback) => {
      try {
        const raw = localStorage.getItem(`pokeafk-monitor:${key}`);
        return raw === null ? fallback : JSON.parse(raw);
      } catch {
        return fallback;
      }
    },
    set: (key, value) => {
      try {
        localStorage.setItem(`pokeafk-monitor:${key}`, JSON.stringify(value));
      } catch {
        // Lost for this page only.
      }
    },
    del: key => {
      try {
        localStorage.removeItem(`pokeafk-monitor:${key}`);
      } catch {
        // Nothing to forget.
      }
    },
    keys: () => Object.keys(localStorage)
      .filter(key => key.startsWith('pokeafk-monitor:'))
      .map(key => key.slice('pokeafk-monitor:'.length)),
  };

// ---- States ----
// Color always comes with a text label (title emoji + word in the panel).
const STATES = {
  battle: { label: 'Em batalha', dot: '🟣', color: '#7048e8' },
  hunting: { label: 'Caçando', dot: '🟢', color: '#2f9e44' },
  fishing: { label: 'Pescando', dot: '🟢', color: '#1098ad' },
  idle: { label: 'Parado', dot: '🟡', color: '#e8890c' },
  out: { label: 'Fora do jogo', dot: '⚪', color: '#868e96' },
  stale: { label: 'Sem sinal', dot: '⚪', color: '#868e96' },
  closed: { label: 'Aba fechada', dot: '⚪', color: '#adb5bd' },
};

// ---- Reading the HUD ----
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const text = element => element?.textContent.replace(/\s+/g, ' ').trim() ?? '';
const count = value => Number(String(value ?? '').replace(/\D/g, '')) || 0;
const parseCompactNum = pafkParseCompactNum;

function isOn(button) {
  if (!button || button.hidden) return false;
  return button.classList.contains('on') || button.getAttribute('aria-pressed') === 'true'
    || /^parar/i.test(button.getAttribute('aria-label') ?? '') || /^parar/i.test(text($('.hud-act-l', button)));
}

// Potions last seen in the Bag, for accounts whose HUD has no automation panel.
const AFK_BALL = 'afk-ball';
let bagPotions = null;
let lastFoe = null;

function readHud() {
  const hud = $('.hud.world-hud');
  const name = pafkReadAccountName(hud);
  if (!hud || !name) return null;

  const balls = $$('.capture-ball[data-capture-ball]').map(button => ({
    id: button.dataset.captureBall,
    label: button.getAttribute('title') || button.dataset.captureBall,
    n: count(text($('span', button))),
    auto: $(`.ax-pick[data-ball="${button.dataset.captureBall}"]`)?.classList.contains('on') ?? null,
  }));

  let heal = $$('.ax-pick[data-heal]').map(button => ({
    id: button.dataset.heal,
    label: text($('.ax-pick-n', button)) || button.dataset.heal,
    n: count(text($('b', button))),
  }));
  const bagCards = $$('.bag-card[data-card$="potion"]');
  if (bagCards.length) {
    bagPotions = bagCards.map(card => ({
      id: card.dataset.card, label: text($('.bag-nm', card)), n: count(text($('.bag-n', card))),
    }));
  }
  let potionsFrom = 'hud';
  if (!heal.length && bagPotions) {
    heal = bagPotions;
    potionsFrom = 'bag';
  }
  const potions = heal.filter(item => item.id !== 'berry');

  const hp = text($('.hud-hp-numbers')).match(/(\d+)\s*\/\s*(\d+)/);
  const activeButton = $('button.hud-active-button');
  const active = activeButton?.getAttribute('aria-label')?.match(/(?:Resumo|Ver equipe da guerra) de (.+), nível (\d+)/i);
  const portrait = $('.hud-mon-portrait', activeButton ?? document);
  const frontSrc = $('img.front', portrait ?? document)?.getAttribute('src') ?? null;
  const activeInfo = active ? spriteInfo(frontSrc, active[1]) : null;
  const isShiny = Boolean(activeInfo?.shiny || $('.hud-mon-name .red', activeButton ?? document));
  const ivTierMatch = text($('.hud-mon-tier', portrait ?? document)).match(/\d+/);

  // Trainer level, channel, VIP, exact wallet money, gems and party health.
  const trainerLvNode = $('.hud-trainer-level', hud);
  const trainerLv = count(trainerLvNode?.getAttribute('aria-label') || text(trainerLvNode)) || null;
  const canalNode = $('.hud-canal', hud);
  const canal = canalNode?.dataset.n || text($('.hud-canal-t', canalNode ?? hud)) || null;
  const vipNode = $('.hud-vip-status', hud);
  const vipLabel = vipNode?.getAttribute('aria-label') ?? '';
  const vip = vipNode ? {
    on: /^VIP\b/i.test(vipLabel),
    title: vipNode.getAttribute('title') || vipLabel,
  } : null;

  // Exact money from .hud-wallet[title] ("Dinheiro: ₽1.234.567"), falling back to compact .hud-amt.
  const wallet = $('.hud-wallet', hud);
  const walletTitle = wallet?.getAttribute('title')?.match(/Dinheiro:\s*₽?\s*([\d.]+)/i);
  const money = walletTitle ? count(walletTitle[1]) : (parseCompactNum(text($('.hud-amt', wallet ?? hud))) ?? null);
  const gemsNode = $('.hud-gems.hud-gemas', hud);
  const gemsTitle = gemsNode?.getAttribute('title')?.match(/Gemas:\s*([\d.]+)/i);
  const gems = gemsNode ? (gemsTitle ? count(gemsTitle[1]) : parseCompactNum(text($('.hud-amt', gemsNode)))) : null;

  // Party slots (fainted count warns if reserves are dropping).
  const partySlots = $$('.hud-party-slot', hud);
  const partyFainted = partySlots.filter(slot => slot.classList.contains('fainted')).length;

  // Hunt analyzer (passive read only while the game's own pane is open).
  let analyzer = null;
  const haPane = $('.ha-pane');
  if (haPane && !haPane.hidden) {
    const place = $('.ha-where', haPane)?.getAttribute('title') || text($('.ha-where', haPane)) || null;
    const shinyTitle = $('.ha-shiny', haPane)?.getAttribute('title') ?? '';
    const shinySeen = shinyTitle ? parseCompactNum(shinyTitle.match(/Shiny:\s*([^·]+)vistos/i)?.[1]) : null;
    const shinyCaught = shinyTitle ? parseCompactNum(shinyTitle.match(/·\s*([^·]+)capturados/i)?.[1]) : null;
    const killsRate = text($('.ha-kills-rate b', haPane)) || null;
    const netH = text($('.ha-profit-rate b', haPane)) || null;
    if (place || netH || shinySeen !== null) {
      analyzer = { place, shinySeen, shinyCaught, killsRate, netH };
    }
  }

  let state = 'idle';
  if ($('.in-arena') || $('.ah-result[data-result]')) state = 'battle';
  else if (isOn($('.hud-act.hunt[data-act="hunt"]')) || hud.classList.contains('hunting')) state = 'hunting';
  else if (isOn($('.hud-act.fish[data-act="fish"]')) || hud.classList.contains('fishing')) state = 'fishing';

  // The wild Pokémon on screen. Between fights the box goes away, so the last one is kept
  // while the account keeps hunting.
  const foeBox = $('.gba-healthbox.opponent');
  const foeName = foeBox ? ($('.name', foeBox)?.getAttribute('title') || text($('.name', foeBox))) : '';
  if (foeName) {
    const species = speciesByName(foeName);
    lastFoe = {
      name: foeName.charAt(0) + foeName.slice(1).toLowerCase(),
      level: Number(text($('.lv', foeBox)).match(/\d+/)?.[0] ?? 0) || null,
      dex: species?.dex ?? null,
    };
  }
  if (state !== 'hunting' && state !== 'fishing') lastFoe = null;

  return {
    v: 1,
    name,
    state,
    trainerLv,
    canal,
    vip,
    balls,
    // Poké, Great, Super and Ultra Ball count as balls; the AFK Ball (kept for shinies) apart.
    ballsTotal: balls.filter(ball => ball.id !== AFK_BALL).reduce((sum, ball) => sum + ball.n, 0),
    afkBalls: balls.find(ball => ball.id === AFK_BALL)?.n ?? null,
    potions: heal.length ? potions : null,
    potionsTotal: heal.length ? potions.reduce((sum, item) => sum + item.n, 0) : null,
    potionsFrom,
    money,
    gems: gems || null,
    party: partySlots.length ? { total: partySlots.length, fainted: partyFainted } : null,
    analyzer,
    main: active ? {
      name: active[1].charAt(0) + active[1].slice(1).toLowerCase(),
      level: Number(active[2]),
      dex: activeInfo?.dex ?? null,
      shiny: isShiny,
      form: activeInfo?.form ?? null,
      tier: ivTierMatch ? Number(ivTierMatch[0]) : null,
      hp: hp ? Number(hp[1]) : null,
      hpMax: hp ? Number(hp[2]) : null,
      // Sprite and type color exactly as the HUD shows them.
      front: frontSrc,
      color: portrait?.style.getPropertyValue('--tc').trim() || null,
    } : null,
    foe: lastFoe,
    xp: {
      trainer: readXp($('.hud-trainer-xp')),
      mon: readXp($('.hud-xp-line')),
    },
  };
}

// Exact XP from the HUD bars' tooltips, e.g. "511.795 / 549.646 XP de treinador neste nível.
// XP total: 6.681.268." The total keeps growing across level-ups, so rates use it.
function readXp(bar) {
  const title = bar?.getAttribute('title') ?? '';
  const level = title.match(/([\d.]+)\s*\/\s*([\d.]+)/);
  const total = title.match(/XP total(?: preservada)?:\s*([\d.]+)/i);
  if (!total) return null;
  return {
    total: count(total[1]),
    cur: level ? count(level[1]) : null,
    max: level ? count(level[2]) : null,
    locked: /Aguarda o treinador subir/i.test(title),
    atCap: /Limite(?: atual| de treinador)?:|Limite de treinador atingido/i.test(title),
    rate: null,
  };
}

// ---- Daily checks: Indigo League, guild raid and vote bonus ----
// The vote item lives in the trainer menu (#hud-pmenu), which stays in the DOM even closed, so it
// is read live. The League and the raid only show inside game windows (Mecânicas → Indigo
// Plateau, Guilda), so the last reading is kept in the account record with the game day.
// The game's day turns at midnight in Brasília (UTC−3, no daylight saving), like its own clock.
const gameDay = (ms = Date.now()) => new Date(ms - 3 * 3600 * 1000).toISOString().slice(0, 10);
let checks = {};
let checksFor = null;

function parseRaid(label, sub) {
  const time = label.match(/(\d{1,2}:\d{2})/)?.[1] ?? sub.match(/Começa às (\d{1,2}:\d{2})/i)?.[1] ?? null;
  let status = 'none';
  if (/tranc/i.test(label)) status = 'locked';
  else if (/derrotad|venceu/i.test(label)) status = 'won';
  else if (/resist/i.test(label)) status = 'lost';
  else if (/em luta|acontecendo/i.test(label)) status = 'live';
  else if (/toca/i.test(label) && /abert/i.test(label)) status = 'lobby';
  else if (time) status = 'set';
  return { status, time };
}

function readChecks(name) {
  if (checksFor !== name) {
    checksFor = name;
    checks = { ...(store.get(PREFIX + name, null)?.checks ?? {}) };
  }
  const now = Date.now();
  const day = gameDay(now);

  // League: the "Indigo Plateau" line of the Mecânicas window ("Kanto: amanhã" = won today).
  const league = $('.mc-rail-i[data-mc-go="league"] small');
  if (league) {
    const label = text(league);
    checks.league = {
      day,
      done: league.classList.contains('is-wait') || /amanh/i.test(label),
      locked: league.classList.contains('is-lock') || /bloquead/i.test(label),
      label,
      seen: now,
    };
  }

  // Raid: the card on the guild's first tab, or the header of the Raid tab.
  let raid = null;
  const card = $('.gdz-card.is-raid');
  const stage = $('.gdz-gmax-stage');
  if (card) {
    const sub = text($('.gdz-card-x em', card));
    raid = parseRaid(text($('.gdz-card-x b', card)), sub);
    raid.boss = text($('.gdz-card-x small', card)).replace(/^Raid de hoje\s*·\s*/i, '');
    if (raid.status === 'set') raid.going = /você também/i.test(sub);
  } else if (stage) {
    raid = parseRaid(text($('.gdz-gmax-tag .mw-chip', stage)), '');
    raid.boss = text($('.gdz-gmax-name', stage)).replace(/★.*$/, '').trim();
  }
  if (raid) {
    const old = checks.raid?.day === day ? checks.raid : null;
    // The contributor list starts over after each raid won: an older reading no longer counts.
    if (raid.status === 'won' && old?.status !== 'won') checks.raidWonAt = now;
    checks.raid = {
      day,
      status: raid.status,
      time: raid.time ?? old?.time ?? null,
      // The Raid tab shows only "Lapras"; keep the card's "Lapras Gigantamax".
      boss: old?.boss && old.boss.startsWith(raid.boss) ? old.boss : raid.boss || old?.boss || '',
      going: raid.going ?? old?.going ?? null,
      seen: now,
    };
  }

  // Donation: the "Preparação da raid" panel of the Raid tab. ".grs-donors.is-on" = only
  // contributors (at least 1 Baú in the box) enter the Toca.
  const prep = $('.grs-prep');
  if (prep) {
    const donors = $('.grs-donors', prep);
    const me = name.toLowerCase();
    checks.donor = {
      need: !!donors?.classList.contains('is-on'),
      in: $$('.grs-by li b', prep).some(b => text(b).toLowerCase() === me),
      freeDay: /grátis/i.test(text(donors) + text($('.grs-goal', prep))) ? day : null,
      seen: now,
    };
  }

  // Vote on TopIdle: "+5% de XP ativo: faltam 9 h", "Vote e ganhe…", "Próximo voto em 3 h".
  const vote = $('#hud-pmenu .hud-pm-vote[data-act="vote"]');
  if (vote) {
    const label = text($('small', vote));
    const left = label.match(/faltam\s+(\d+)\s*(h|min)/i);
    const next = label.match(/Próximo voto em\s+(\d+)\s*(h|min)/i);
    const ms = match => (match ? Number(match[1]) * (/h/i.test(match[2]) ? 3600 : 60) * 1000 : null);
    checks.vote = {
      on: vote.classList.contains('active'),
      ready: vote.classList.contains('ready'),
      label,
      pct: text($('.hud-pm-vote-top em', vote)).match(/\d+/)?.[0] ?? null,
      // The game rounds up ("9 h" = up to 9 h), so this is the latest it can end.
      until: ms(left) !== null ? now + ms(left) : null,
      nextAt: ms(next) !== null ? now + ms(next) : null,
      seen: now,
    };
  }
  return checks;
}

// ---- Invasão Lendária (semanal fixa às quartas 20:00 BRT + invasões extras no HUD/janelas) ----
const INVASION_KEY = 'invasion';
const INVASION_ANCHOR = Date.UTC(2026, 10, 25, 23); // 2026-11-25 20:00 Brasília (UTC-3)
const INVASION_WEEK = 7 * 24 * 3600 * 1000;
const INVASION_FIGHT_MS = 30 * 60 * 1000;
const INVASION_DAYS_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
let sawExtraBubble = false;

function nextWeeklyInvasion(now) {
  const k = Math.floor((now - INVASION_ANCHOR) / INVASION_WEEK);
  const cur = INVASION_ANCHOR + k * INVASION_WEEK;
  return now < cur + INVASION_FIGHT_MS ? cur : cur + INVASION_WEEK;
}

function isWeeklyInvasion(at) {
  return Number.isFinite(at) && (((at - INVASION_ANCHOR) % INVASION_WEEK) + INVASION_WEEK) % INVASION_WEEK === 0;
}

function brtClock(ms) {
  const d = new Date(ms - 3 * 3600 * 1000);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

function brtDayShort(ms) {
  return INVASION_DAYS_SHORT[new Date(ms - 3 * 3600 * 1000).getUTCDay()];
}

function parseShortDuration(raw) {
  if (!raw) return null;
  const hm = raw.match(/(\d+)\s*h\s*(\d+)/i);
  if (hm) return (Number(hm[1]) * 60 + Number(hm[2])) * 60 * 1000;
  const h = raw.match(/(\d+)\s*h\b/i);
  if (h) return Number(h[1]) * 3600 * 1000;
  const m = raw.match(/(\d+)\s*m\b/i);
  if (m) return Number(m[1]) * 60 * 1000;
  return null;
}

// Snaps an approximate timestamp (from the bubble's rounded countdown) to the exact HH:MM in Brasília.
function snapBrtTime(approxMs, hh, mm) {
  const hhStr = String(hh).padStart(2, '0');
  const mmStr = String(mm).padStart(2, '0');
  const baseDay = gameDay(approxMs);
  const baseMid = Date.parse(`${baseDay}T00:00:00-03:00`);
  let best = null;
  let bestDiff = Infinity;
  for (const offset of [-1, 0, 1]) {
    const day = gameDay(baseMid + offset * 24 * 3600 * 1000);
    const candidate = Date.parse(`${day}T${hhStr}:${mmStr}:00-03:00`);
    const diff = Math.abs(candidate - approxMs);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = candidate;
    }
  }
  return bestDiff <= 2 * 3600 * 1000 ? best : null;
}

function saveInvasionIfChanged(next, prev) {
  if (!next || !Number.isFinite(next.at)) return;
  const same = prev
    && prev.at === next.at
    && Boolean(prev.extra) === Boolean(next.extra)
    && prev.phase === next.phase
    && (prev.boss || '') === (next.boss || '')
    && (prev.name || '') === (next.name || '')
    && Math.abs((prev.deadline ?? 0) - (next.deadline ?? 0)) < 60 * 1000;
  if (!same) store.set(INVASION_KEY, next);
}

// Reads Invasão Lendária from BOSSES → RAIDS (.mr-event), EVENTOS ([data-ev-id="invasion"]) and
// the live HUD bubble (#world-buff [data-event="raidExtra"]) for extra invasions.
function readInvasion(now = Date.now()) {
  const saved = store.get(INVASION_KEY, null);
  let observed = null;

  const mr = $('.mr-event');
  if (mr) {
    if (mr.classList.contains('is-soon')) {
      const at = Number($('[data-mr-count]', mr)?.dataset.mrCount);
      if (Number.isFinite(at) && at > 0) {
        const extra = !isWeeklyInvasion(at) || /invas[ãa]o extra/i.test(text(mr));
        observed = { at, extra, phase: 'soon', boss: '', name: saved?.at === at ? (saved.name ?? '') : '', deadline: null, seen: now };
      }
    } else if (mr.classList.contains('is-live')) {
      const rawDeadline = Number($('.mr-live-clock [data-mr-count]')?.dataset.mrCount);
      const deadline = Number.isFinite(rawDeadline) && rawDeadline > 0 ? rawDeadline : null;
      const boss = text($('.mrb-title', mr));
      const weeklyAt = nextWeeklyInvasion(now);
      const at = deadline
        ? deadline - INVASION_FIGHT_MS
        : (saved?.at && now >= saved.at && now < saved.at + INVASION_FIGHT_MS ? saved.at : weeklyAt);
      observed = { at, extra: !isWeeklyInvasion(at), phase: 'live', boss, name: saved?.at === at ? (saved.name ?? '') : '', deadline, seen: now };
    } else if (mr.classList.contains('is-over')) {
      const weeklyAt = nextWeeklyInvasion(now);
      const overAt = saved?.at && now >= saved.at && now < (saved.deadline ?? saved.at + INVASION_FIGHT_MS)
        ? saved.at
        : (now >= weeklyAt && now < weeklyAt + INVASION_FIGHT_MS ? weeklyAt : null);
      if (overAt) {
        observed = { at: overAt, extra: !isWeeklyInvasion(overAt), phase: 'over', boss: '', name: '', deadline: null, seen: now };
      }
    }
  }

  if (!observed) {
    const ev = $('[data-ev-id="invasion"][data-invasion-at]');
    if (ev) {
      const at = Number(ev.dataset.invasionAt);
      if (Number.isFinite(at) && at > 0) {
        const extra = !isWeeklyInvasion(at) || /extra/i.test(text($('.ev-eyebrow', ev)));
        const rawTitle = ev.getAttribute('aria-label')?.trim() || '';
        const name = extra && !/^invas[ãa]o lend[áa]ria$/i.test(rawTitle) ? rawTitle : '';
        const phase = now >= at && now < at + INVASION_FIGHT_MS ? 'live' : 'soon';
        observed = { at, extra, phase, boss: saved?.at === at ? (saved.boss ?? '') : '', name, deadline: saved?.at === at ? (saved.deadline ?? null) : null, seen: now };
      }
    }
  }

  const bubble = $('#world-buff [data-event="raidExtra"]');
  if (bubble) {
    sawExtraBubble = true;
    if (!observed) {
      const label = bubble.getAttribute('aria-label') || text($('.wb-more', bubble));
      const coreTime = text($('.wb-core span', bubble));
      const name = label.match(/^(.+?):\s*Invas[ãa]o Lend[áa]ria extra/i)?.[1]?.trim() || '';
      if (/acontecendo agora/i.test(label)) {
        const leftMs = parseShortDuration(label.match(/termina em\s+([^,.\s]+)/i)?.[1] || coreTime);
        const deadline = leftMs !== null ? now + leftMs : now + INVASION_FIGHT_MS;
        const prevAt = saved?.extra && Number.isFinite(saved.at) && Math.abs(saved.at + INVASION_FIGHT_MS - deadline) < 5 * 60 * 1000
          ? saved.at : null;
        const at = prevAt ?? Math.round((deadline - INVASION_FIGHT_MS) / 60000) * 60000;
        observed = { at, extra: true, phase: 'live', boss: saved?.at === at ? (saved.boss ?? '') : '', name, deadline, seen: now };
      } else if (/come[çc]a em/i.test(label)) {
        const leftMs = parseShortDuration(label.match(/come[çc]a em\s+([^,.\s]+)/i)?.[1] || coreTime);
        const hm = label.match(/[àa]s\s+(\d{1,2}):(\d{2})/i);
        const at = leftMs !== null && hm
          ? snapBrtTime(now + leftMs, Number(hm[1]), Number(hm[2]))
          : (leftMs !== null ? Math.round((now + leftMs) / 60000) * 60000 : null);
        if (at) observed = { at, extra: true, phase: 'soon', boss: '', name, deadline: null, seen: now };
      }
    }
  } else if (!observed && sawExtraBubble && saved?.extra && saved.phase === 'live' && now >= saved.at + 15000 && now < (saved.deadline ?? saved.at + INVASION_FIGHT_MS)) {
    sawExtraBubble = false;
    observed = { ...saved, phase: 'over', seen: now };
  }

  if (observed) saveInvasionIfChanged(observed, saved);
}

function currentInvasion(now = Date.now()) {
  const weeklyAt = nextWeeklyInvasion(now);
  const saved = store.get(INVASION_KEY, null);
  let inv = { at: weeklyAt, extra: false, name: '', boss: '', phase: 'soon', deadline: null };
  if (saved && Number.isFinite(saved.at)) {
    const savedEnd = saved.deadline ?? saved.at + INVASION_FIGHT_MS;
    if (now < savedEnd) {
      if (saved.extra && saved.at <= weeklyAt) inv = { ...inv, ...saved };
      else if (!saved.extra && saved.at === weeklyAt) inv = { ...inv, ...saved };
    }
  }
  const endAt = inv.deadline ?? inv.at + INVASION_FIGHT_MS;
  const status = inv.phase === 'over' ? 'over' : (now >= inv.at && now < endAt ? 'live' : 'soon');
  return { ...inv, endAt, status };
}

// ---- XP per hour ----
// Like the game's hunt analyzer ("ritmo atual"): XP gained over the last 10 minutes. Samples
// stay in sessionStorage, so a reload of the tab does not start over.
const XP_WINDOW = 10 * 60 * 1000;
// Less history than this: still measuring. XP also arrives in bursts (mission rewards, +20 mil
// at once), which would swing a one-minute rate.
const XP_MIN_SPAN = 3 * 60 * 1000;
const XP_SAMPLE_EVERY = 10 * 1000;
const XP_STORAGE = 'pokeafk-monitor:xp';
let xpSeries = {};
try {
  xpSeries = JSON.parse(sessionStorage.getItem(XP_STORAGE) ?? '{}') ?? {};
} catch {
  xpSeries = {};
}

// Adds a sample and returns XP per hour, or null while there is not enough history.
function xpRate(name, key, total) {
  const now = Date.now();
  let series = xpSeries[name];
  const last = series?.samples.at(-1);
  // Another account, another main Pokémon or a total that went down: start over.
  if (!series || series.key !== key || (last && total < last[1])) {
    series = xpSeries[name] = { key, samples: [] };
  }
  const samples = series.samples;
  if (!samples.length || now - samples.at(-1)[0] >= XP_SAMPLE_EVERY) samples.push([now, total]);
  // Keep one sample at or just before the window start.
  while (samples.length > 2 && now - samples[1][0] >= XP_WINDOW) samples.shift();
  const first = samples[0];
  const span = now - first[0];
  if (span < XP_MIN_SPAN) return null;
  return Math.max(0, Math.round((total - first[1]) / span * 3600 * 1000));
}

function trackXp(record) {
  const { trainer, mon } = record.xp;
  if (trainer) trainer.rate = xpRate('trainer', record.name, trainer.total);
  if (mon) mon.rate = xpRate('mon', `${record.name}|${record.main?.name}|${record.main?.front}`, mon.total);
  try {
    sessionStorage.setItem(XP_STORAGE, JSON.stringify(xpSeries));
  } catch {
    // The rate starts over after a reload.
  }
}

// ---- Supply burn rate (balls, potions and AFK Balls per hour) ----
// Tracks cumulative decreases while hunting/fishing over a sliding window, so restocking
// (buying balls/potions) or small loot drops do not break or reset the measured rate.
const SUPPLY_CFG = {
  balls: {
    window: 15 * 60 * 1000, pauseReset: 15 * 60 * 1000, sampleEvery: 10 * 1000,
    fastUsed: 15, fastSpan: 60 * 1000, minUsed: 2, minSpan: 3 * 60 * 1000, zeroSpan: 5 * 60 * 1000,
  },
  potions: {
    window: 15 * 60 * 1000, pauseReset: 15 * 60 * 1000, sampleEvery: 10 * 1000,
    fastUsed: 15, fastSpan: 60 * 1000, minUsed: 2, minSpan: 3 * 60 * 1000, zeroSpan: 5 * 60 * 1000,
  },
  // AFK Ball is thrown mostly at shinies (~1.4/h normally, more with boosts), so it needs
  // a wider sliding window (4 h) to stay accurate between shinies.
  afk: {
    window: 4 * 3600 * 1000, pauseReset: 60 * 60 * 1000, sampleEvery: 30 * 1000,
    fastUsed: 2, fastSpan: 5 * 60 * 1000, minUsed: 1, minSpan: 15 * 60 * 1000, zeroSpan: 60 * 60 * 1000,
  },
};
const SUPPLY_MAX_STEP = 120 * 1000;
const SUPPLY_STORAGE = 'pokeafk-monitor:supply';
let supplySeries = {};
try {
  supplySeries = JSON.parse(sessionStorage.getItem(SUPPLY_STORAGE) ?? '{}') ?? {};
} catch {
  supplySeries = {};
}

function supplyRate(kind, account, total, active, now = Date.now()) {
  if (total === null || total === undefined) return null;
  const cfg = SUPPLY_CFG[kind];
  let series = supplySeries[kind];
  if (!series || series.key !== account || !Array.isArray(series.samples)) {
    series = supplySeries[kind] = {
      key: account,
      lastVal: total,
      lastAt: now,
      wasActive: active,
      used: 0,
      activeMs: 0,
      samples: active ? [[now, 0, 0]] : [],
    };
  } else if (active) {
    if (series.wasActive) {
      const dt = Math.max(0, Math.min(now - series.lastAt, SUPPLY_MAX_STEP));
      series.activeMs += dt;
      if (total < series.lastVal) series.used += series.lastVal - total;
    }
    series.lastVal = total;
    series.lastAt = now;
    series.wasActive = true;
    const samples = series.samples;
    if (samples.length && now - samples.at(-1)[0] > cfg.pauseReset) samples.length = 0;
    if (!samples.length || now - samples.at(-1)[0] >= cfg.sampleEvery) {
      samples.push([now, series.used, series.activeMs]);
    }
    while (samples.length > 2 && now - samples[1][0] >= cfg.window) samples.shift();
  } else {
    series.wasActive = false;
    series.lastVal = total;
    series.lastAt = now;
  }

  const samples = series.samples;
  if (!samples.length || now - samples.at(-1)[0] > cfg.pauseReset) return { rate: null, spanMs: 0 };
  const first = samples[0];
  const spanMs = series.activeMs - first[2];
  const usedDelta = series.used - first[1];
  const ready = (usedDelta >= cfg.fastUsed && spanMs >= cfg.fastSpan)
    || (usedDelta >= cfg.minUsed && spanMs >= cfg.minSpan)
    || spanMs >= cfg.zeroSpan;
  if (!ready || spanMs <= 0) return { rate: null, spanMs };
  if (usedDelta <= 0) return { rate: 0, spanMs };
  const raw = usedDelta / spanMs * 3600 * 1000;
  const rate = raw >= 10 ? Math.round(raw) : Math.max(0.1, Math.round(raw * 10) / 10);
  return { rate, spanMs };
}

function trackSupply(record, now = Date.now()) {
  const active = record.state === 'hunting' || record.state === 'fishing';
  const balls = supplyRate('balls', record.name, record.ballsTotal, active, now);
  const potions = record.potionsFrom === 'hud'
    ? supplyRate('potions', record.name, record.potionsTotal, active, now)
    : null;
  const afk = supplyRate('afk', record.name, record.afkBalls, active, now);
  record.supply = { balls, potions, afk };
  try {
    sessionStorage.setItem(SUPPLY_STORAGE, JSON.stringify(supplySeries));
  } catch {
    // The rate starts over after a reload.
  }
}

// Remaining time (ms) until a supply runs out at its current burn rate, or null if not depleting.
function supplyLeftMs(total, info, active, recordAt, now) {
  if (!active || !total || !info?.rate || info.rate <= 0) return null;
  const elapsed = Math.max(0, now - (recordAt ?? now));
  return Math.max(0, total / info.rate * 3600 * 1000 - elapsed);
}

function supplyShort(ms) {
  const mins = Math.ceil(ms / 60000);
  if (mins <= 1) return '<1m';
  if (mins < 60) return `${mins}m`;
  const totalHours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (totalHours < 10) return remMins ? `${totalHours}h${String(remMins).padStart(2, '0')}` : `${totalHours}h`;
  if (totalHours < 24) return `${totalHours}h`;
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  if (days < 4) return remHours ? `${days}d ${remHours}h` : `${days}d`;
  if (days < 100) return `${days}d`;
  return '99d+';
}

function supplyTone(ms) {
  if (ms === null) return '';
  if (ms < SUPPLY_CRIT_MS) return 'crit';
  if (ms < SUPPLY_WARN_MS) return 'warn';
  return '';
}

function supplyAlert(record, state, now) {
  const active = state === 'hunting' || state === 'fishing';
  const bMs = supplyLeftMs(record.ballsTotal, record.supply?.balls, active, record.at, now);
  const pMs = supplyLeftMs(record.potionsTotal, record.supply?.potions, active, record.at, now);
  const aMs = supplyLeftMs(record.afkBalls, record.supply?.afk, active, record.at, now);
  return (bMs !== null && bMs < SUPPLY_CRIT_MS)
    || (pMs !== null && pMs < SUPPLY_CRIT_MS)
    || (aMs !== null && aMs < SUPPLY_CRIT_MS);
}

// ---- Formatting ----
const nf = new Intl.NumberFormat('pt-BR');
const fmt = n => (n === null || n === undefined ? '—' : nf.format(n));
// Short numbers for the tab title.
const short = n => {
  if (n === null || n === undefined) return '?';
  if (n < 10000) return String(n);
  return `${Math.round(n / 1000)}k`;
};
function ago(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 5) return 'agora';
  if (s < 60) return `há ${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h} h${m % 60 ? ` ${m % 60} min` : ''}`;
  return `há ${Math.floor(h / 24)} d`;
}
const nicks = () => store.get(NICKS_KEY, {}) ?? {};
const displayName = name => nicks()[name] || name;
const lowBalls = record => record.ballsTotal !== null && record.ballsTotal < LOW_BALLS;
const lowPotions = record => record.potionsTotal !== null && record.potionsTotal < LOW_POTIONS;

// What the viewer should see for a record, counting age and closed tabs.
function viewState(record, now = Date.now()) {
  if (record.closed) return 'closed';
  if (now - record.at > STALE_AFTER) return 'stale';
  return record.state;
}

// ---- This tab: record, title and icon ----
let me = null;           // last record read here
let myName = null;       // account in this tab
let stateSince = Date.now();
let lastWrite = 0;
let lastSaved = '';
let wantedTitle = '';

function compare(record) {
  // Fields that matter for "changed". HP counts in steps of 10%, so a fight does not write on
  // every hit; the heartbeat carries the exact value.
  const hpStep = record.main?.hpMax ? Math.round(record.main.hp / record.main.hpMax * 10) : null;
  const { league, raid, donor, vote } = record.checks ?? {};
  return JSON.stringify([record.state, record.trainerLv, record.canal, record.vip?.on,
    record.ballsTotal, record.potionsTotal, record.afkBalls,
    record.money !== null && record.money !== undefined ? Math.round(record.money / 1000) : null,
    record.gems, record.party?.fainted, record.analyzer?.netH, record.analyzer?.shinySeen, record.analyzer?.shinyCaught,
    record.main?.level, record.main?.name, record.main?.front, record.main?.shiny, hpStep, record.foe?.name,
    record.xp?.mon?.locked, record.xp?.mon?.atCap,
    Math.round((record.xp?.trainer?.rate ?? -1) / 5000), Math.round((record.xp?.mon?.rate ?? -1) / 5000),
    Math.round((record.supply?.balls?.rate ?? -1) / 50), Math.round((record.supply?.potions?.rate ?? -1) / 5),
    Math.round((record.supply?.afk?.rate ?? -1) * 10),
    league && [league.day, league.done, league.locked], raid && [raid.day, raid.status, raid.time, raid.going],
    donor && [donor.need, donor.in, donor.freeDay], vote && [vote.on, vote.ready, vote.label]]);
}

function save(record, force = false) {
  const key = compare(record);
  const now = Date.now();
  if (!force && key === lastSaved && now - lastWrite < HEARTBEAT) return;
  lastSaved = key;
  lastWrite = now;
  store.set(PREFIX + record.name, { ...record, since: stateSince, at: now, closed: false });
}

function titleFor(record) {
  const state = STATES[record.state];
  const warn = lowBalls(record) || lowPotions(record) || supplyAlert(record, record.state, Date.now()) ? '⚠' : '';
  const doing = record.state === 'idle' || record.state === 'battle' ? ` · ${state.label.toLowerCase()}` : '';
  return `${state.dot}${warn} ${displayName(record.name)}${doing} · ◓${short(record.ballsTotal)} ✚${short(record.potionsTotal)}`;
}

function iconFor(stateKey, name) {
  const color = STATES[stateKey]?.color ?? '#868e96';
  const letter = (name || '?').trim().charAt(0).toUpperCase().replace(/[<>&"']/g, '?');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">`
    + `<circle cx="32" cy="32" r="30" fill="${color}" stroke="#fff" stroke-width="4"/>`
    + `<text x="32" y="44" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" `
    + `font-size="34" fill="#fff">${letter}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

let iconLink = null;
let wantedIcon = '';
function applyTab() {
  if (wantedTitle && document.title !== wantedTitle) document.title = wantedTitle;
  if (!wantedIcon) return;
  // The game's own icon links are put aside while ours is set, and come back on reload.
  for (const link of $$('link[rel~="icon"]')) {
    if (link !== iconLink) link.remove();
  }
  if (!iconLink) {
    iconLink = document.createElement('link');
    iconLink.rel = 'icon';
    iconLink.type = 'image/svg+xml';
    iconLink.dataset.pafk = '';
  }
  if (iconLink.getAttribute('href') !== wantedIcon) iconLink.setAttribute('href', wantedIcon);
  if (!iconLink.isConnected) document.head.append(iconLink);
}

function tick() {
  const record = readHud();
  if (record) {
    if (!me) {
      // After a reload, keep counting from the saved record if the account is doing the same.
      const old = store.get(PREFIX + record.name, null);
      // A reload marks the tab closed for a moment; a tab closed for longer starts over.
      const recent = old && Date.now() - old.at < (old.closed ? 30 * 1000 : STALE_AFTER);
      stateSince = recent && old.state === record.state && old.since ? old.since : Date.now();
    } else if (me.state !== record.state) {
      stateSince = Date.now();
    }
    record.checks = readChecks(record.name);
    readInvasion();
    trackXp(record);
    trackSupply(record);
    me = record;
    if (myName && myName !== record.name) {
      // Another account logged in on this tab.
      const old = store.get(PREFIX + myName, null);
      if (old) store.set(PREFIX + myName, { ...old, closed: true, at: Date.now() });
    }
    myName = record.name;
    try {
      sessionStorage.setItem('pokeafk-monitor:name', myName);
    } catch {
      // Only used to label the tab while logged out.
    }
    save(record);
    wantedTitle = titleFor(record);
    wantedIcon = iconFor(record.state, displayName(record.name));
  } else {
    // Login screen, loading or another page of the site.
    let known = myName;
    try {
      known ||= sessionStorage.getItem('pokeafk-monitor:name');
    } catch {
      // Unknown account.
    }
    // Keep the account's record alive as "fora do jogo" (also right after a reload).
    if (me) {
      me = null;
      stateSince = Date.now();
      lastWrite = 0;
    }
    const now = Date.now();
    if (known && now - lastWrite >= HEARTBEAT) {
      const old = store.get(PREFIX + known, null);
      if (old) {
        if (old.state !== 'out') stateSince = now;
        lastWrite = now;
        lastSaved = '';
        store.set(PREFIX + known, { ...old, state: 'out', since: old.state === 'out' ? old.since : stateSince, at: now, closed: false });
      }
    }
    wantedTitle = known ? `${STATES.out.dot} ${displayName(known)} · fora do jogo` : '';
    wantedIcon = known ? iconFor('out', displayName(known)) : '';
  }
  applyTab();
  renderChip();
  raidAlarm();
}

// ---- Sound 5 minutes before the raid ----
// One alarm per raid time for all tabs: the first tab that can play claims it in the shared
// storage. Browsers only let a page play sound after the player clicked or typed in it, so the
// audio starts at the first real click or key in each tab (listening only; nothing is sent).
const RAID_WARN = 5 * 60 * 1000;
const SOUND_KEY = 'ui:raidSound';
const ALARM_KEY = 'raidAlarm';
let audio = null;
const soundOn = () => store.get(SOUND_KEY, true) !== false;

function unlockAudio() {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
  } catch {
    audio = null;
  }
}
for (const type of ['pointerdown', 'keydown']) {
  addEventListener(type, event => {
    if (event.isTrusted) unlockAudio();
  }, { capture: true, passive: true });
}

// Three rising double beeps, about 2.5 s.
function playAlarm() {
  if (!audio || audio.state !== 'running') return false;
  const start = audio.currentTime + 0.05;
  for (let i = 0; i < 6; i += 1) {
    const at = start + Math.floor(i / 2) * 0.8 + (i % 2) * 0.22;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'square';
    osc.frequency.value = i % 2 ? 1175 : 880;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.12, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + 0.2);
  }
  return true;
}

function alarmClaimed(key, now) {
  const saved = store.get(ALARM_KEY, null);
  if (!saved) return false;
  if (saved.key === key) return true;
  const ts = saved.keys?.[key];
  return Number.isFinite(ts) && now - ts < 24 * 3600 * 1000;
}

function claimAlarm(key, now) {
  const saved = store.get(ALARM_KEY, null);
  const keys = {};
  for (const [k, ts] of Object.entries(saved?.keys ?? {})) {
    if (Number.isFinite(ts) && now - ts < 24 * 3600 * 1000) keys[k] = ts;
  }
  keys[key] = now;
  store.set(ALARM_KEY, { key, keys, at: now });
}

// Raid times (Brasília) still ahead today: guild raids from every account + global Invasão Lendária.
function raidAlarm() {
  if (!soundOn() || !audio || audio.state !== 'running') return;
  const now = Date.now();
  const day = gameDay(now);
  for (const record of records()) {
    const raid = record.checks?.raid;
    if (raid?.day !== day || raid.status !== 'set' || !raid.time) continue;
    const at = Date.parse(`${day}T${raid.time.padStart(5, '0')}:00-03:00`);
    if (now < at - RAID_WARN || now >= at) continue;
    const key = `${day} ${raid.time}`;
    if (alarmClaimed(key, now)) continue;
    claimAlarm(key, now);
    playAlarm();
    return;
  }
  const inv = currentInvasion(now);
  if (inv.status === 'soon' && now >= inv.at - RAID_WARN && now < inv.at) {
    const key = `invasion:${inv.at}`;
    if (!alarmClaimed(key, now)) {
      claimAlarm(key, now);
      playAlarm();
    }
  }
}

// The game may set its own title or icon; put ours back right away.
new MutationObserver(applyTab).observe(document.head, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['href'] });

// HUD changes trigger a read soon after; the interval covers anything missed and the heartbeat.
// Background tabs keep receiving DOM updates (checked in the game), and their timers still run
// at least about once a second.
let pending = 0;
function soon() {
  if (pending) return;
  pending = setTimeout(() => {
    pending = 0;
    tick();
  }, 400);
}
new MutationObserver(mutations => {
  if (mutations.every(m => (m.target instanceof Element ? m.target : m.target.parentElement)?.closest('#pafk-monitor, #pafk-settings-dialog'))) return;
  soon();
}).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'data-running', 'aria-label'] });
setInterval(tick, 5000);

addEventListener('pagehide', () => {
  let name = myName;
  try {
    name ||= sessionStorage.getItem('pokeafk-monitor:name');
  } catch {
    // Unknown account.
  }
  if (!name) return;
  const old = store.get(PREFIX + name, null);
  if (old) store.set(PREFIX + name, { ...old, closed: true, at: Date.now() });
});
addEventListener('pageshow', event => {
  if (!event.persisted) return;
  lastSaved = '';
  tick();
});

// ---- Panel ----
// Visual language of the game's HUD: the same pixel frame (hud-frame-a1.svg), "HUD Pixel" font,
// navy text, hard 2–3 px shadow and pixelated sprites on the type background. Each state keeps
// one color and always comes with its name (color is never the only cue).
const box = document.createElement('section');
box.id = 'pafk-monitor';
box.dataset.pafk = '';
box.dataset.mode = 'full';
box.setAttribute('aria-label', 'Monitor de contas');
const SPRITE_OPTIONS = SPRITE_GENS.map(g => `<option value="${g.id}">${g.label}</option>`).join('');
box.innerHTML = `
  <button type="button" class="pafk-mon-chip" aria-expanded="false" data-mon-toggle title="Contas abertas (arraste para mover)">
    <span>CONTAS</span><span class="pafk-mon-dots" data-mon-dots></span>
  </button>
  <div class="pafk-mon-body" hidden data-mon-body>
    <header>
      <strong title="Arraste para mover; clique duas vezes para voltar ao lugar">CONTAS <small data-mon-count></small></strong>
      <div class="pafk-mon-seg" role="group" aria-label="Modo de exibição">
        <button type="button" data-mon-mode="full" aria-pressed="true">Completo</button>
        <button type="button" data-mon-mode="compact" aria-pressed="false">Compacto</button>
      </div>
      <button type="button" class="pafk-mon-x" aria-label="Fechar" data-mon-toggle>✕</button>
    </header>
    <div class="pafk-mon-bar">
      <div class="pafk-mon-sum" data-mon-summary></div>
      <label class="pafk-mon-gen" title="Geração dos GIFs e sprites (PokeAPI/sprites)">
        <span class="pafk-mon-sr">Geração dos sprites</span>
        <select data-mon-sprite-gen aria-label="Geração dos sprites e GIFs">${SPRITE_OPTIONS}</select>
      </label>
    </div>
    <ul class="pafk-mon-list" data-mon-list></ul>
    <p class="pafk-mon-empty" hidden data-mon-empty>Nenhuma conta ainda. Abra o jogo em outras abas com este script ligado.</p>
    <p class="pafk-mon-foot pafk-mon-sound"><button type="button" data-mon-sound aria-pressed="true"></button><button type="button" data-mon-sound-test>Testar</button></p>
  </div>`;
const body = $('[data-mon-body]', box);
const list = $('[data-mon-list]', box);
const empty = $('[data-mon-empty]', box);
const dots = $('[data-mon-dots]', box);
const countEl = $('[data-mon-count]', box);
const summaryEl = $('[data-mon-summary]', box);
const genSelect = $('[data-mon-sprite-gen]', box);
genSelect.value = spriteGen();

const NAVY = '#14206b';
const MUTED = '#55638f';
const style = document.createElement('style');
style.dataset.pafk = '';
style.textContent = `
  #pafk-monitor {
    position: fixed; right: 170px; top: 72px; z-index: 41;
    display: flex; flex-direction: column; align-items: flex-end;
    font: 12px/1.35 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: ${NAVY};
    -webkit-font-smoothing: antialiased;
  }
  #pafk-monitor [hidden] { display: none !important; }
  #pafk-monitor button {
    font: inherit; color: inherit; cursor: pointer;
    transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease, transform 90ms ease;
  }
  #pafk-monitor button:active:not(:disabled) { transform: scale(0.96); }
  #pafk-monitor img, #pafk-monitor .pafk-mon-foe-ic { image-rendering: pixelated; }
  #pafk-monitor img[data-smooth] { image-rendering: auto; }
  #pafk-monitor .pafk-mon-pixel, #pafk-monitor .pafk-mon-chip, #pafk-monitor header strong,
  #pafk-monitor .pafk-mon-name b, #pafk-monitor .pafk-mon-pill, #pafk-monitor .pafk-mon-n,
  #pafk-monitor .pafk-mon-foe-n, #pafk-monitor .pafk-mon-monname { font-family: "HUD Pixel", system-ui, sans-serif; }
  #pafk-monitor .pafk-mon-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

  /* Chip, framed like the game's AUTO button */
  #pafk-monitor .pafk-mon-chip {
    display: flex; align-items: center; gap: 8px; height: 34px; box-sizing: border-box; padding: 0 10px 0 11px;
    border: 4px solid transparent; border-image: url("${IMG.frame}") 10 fill / 4px; background: none;
    box-shadow: 2px 3px 0 rgb(7 26 63 / .33); font-size: 15px; letter-spacing: .02em;
  }
  #pafk-monitor .pafk-mon-dots { display: flex; gap: 4px; }
  #pafk-monitor .pafk-mon-dots i {
    width: 9px; height: 9px; border-radius: 2px; display: block; box-shadow: inset 0 0 0 1px rgb(0 0 0 / .22);
  }
  #pafk-monitor .pafk-mon-dots i[data-warn] { outline: 2px solid #d9480f; outline-offset: 1px; }
  #pafk-monitor :is(.pafk-mon-chip, .pafk-mon-body > header) { cursor: grab; touch-action: none; user-select: none; }
  #pafk-monitor[data-dragging] :is(.pafk-mon-chip, .pafk-mon-body > header) { cursor: grabbing; }

  /* Panel */
  #pafk-monitor .pafk-mon-body {
    box-sizing: border-box; width: min(418px, calc(100vw - 12px)); margin-top: 6px;
    border: 6px solid transparent; border-image: url("${IMG.frame}") 10 fill / 6px;
    box-shadow: 2px 3px 0 rgb(7 26 63 / .33); padding: 5px 6px 6px; display: grid; gap: 5px;
    max-height: calc(100vh - 54px); overflow: auto; overscroll-behavior: contain;
  }
  #pafk-monitor[data-mode="compact"] .pafk-mon-body { width: min(376px, calc(100vw - 12px)); }
  #pafk-monitor header { display: flex; align-items: center; gap: 8px; padding: 0 2px; }
  #pafk-monitor header strong { font-size: 16px; font-weight: 400; margin-right: auto; letter-spacing: .02em; }
  #pafk-monitor header strong small { font-size: 13px; color: ${MUTED}; font-variant-numeric: tabular-nums; }
  #pafk-monitor .pafk-mon-seg { display: flex; border: 1px solid #b7c6db; border-radius: 6px; overflow: hidden; }
  #pafk-monitor .pafk-mon-seg button { border: 0; background: #fff; padding: 2px 8px; font-size: 11px; font-weight: 600; }
  #pafk-monitor .pafk-mon-seg button + button { border-left: 1px solid #b7c6db; }
  #pafk-monitor .pafk-mon-seg button[aria-pressed="true"] { background: ${NAVY}; color: #fff; }
  #pafk-monitor .pafk-mon-x { border: 0; background: none; color: ${MUTED}; padding: 2px 5px; border-radius: 4px; }
  #pafk-monitor .pafk-mon-x:hover { background: #e9eef8; color: ${NAVY}; }

  /* Toolbar: aggregate status summary + sprite generation selector */
  #pafk-monitor .pafk-mon-bar {
    display: flex; align-items: center; justify-content: space-between; gap: 6px;
    padding: 3px 6px; border-radius: 6px; background: #f2f6fd; border: 1px solid #d5deee;
  }
  #pafk-monitor .pafk-mon-sum {
    display: flex; align-items: center; gap: 5px; flex-wrap: wrap; min-width: 0;
    font-size: 11px; color: ${MUTED}; font-variant-numeric: tabular-nums;
  }
  #pafk-monitor .pafk-mon-sum b { color: ${NAVY}; font-weight: 700; }
  #pafk-monitor .pafk-mon-sum-tag {
    display: inline-flex; align-items: center; gap: 3px; padding: 0 5px; height: 17px;
    border-radius: 4px; background: #fff; border: 1px solid #cfd9ec; color: ${NAVY}; font-weight: 600;
  }
  #pafk-monitor .pafk-mon-sum-tag[data-t="info"] { color: #2459aa; border-color: #b7cef0; background: #eef4ff; }
  #pafk-monitor .pafk-mon-sum-tag[data-t="warn"] { color: #b75b00; border-color: #f0c36d; background: #fff7e6; }
  #pafk-monitor .pafk-mon-sum-tag[data-t="crit"] { color: #c92a2a; border-color: #f0b4ae; background: #fff0f0; }
  #pafk-monitor .pafk-mon-gen { flex: none; display: inline-flex; align-items: center; }
  #pafk-monitor .pafk-mon-gen select {
    height: 21px; padding: 0 4px; border: 1px solid #b7c6db; border-radius: 5px;
    background: #fff; color: ${NAVY}; font: 600 11px/1 system-ui, sans-serif; cursor: pointer;
    max-width: 138px;
  }
  #pafk-monitor .pafk-mon-gen select:hover { border-color: #7c96c7; }

  #pafk-monitor p { margin: 0; }
  #pafk-monitor .pafk-mon-foot, #pafk-monitor .pafk-mon-empty { color: ${MUTED}; font-size: 11px; padding: 0 2px; }
  #pafk-monitor .pafk-mon-list { margin: 0; padding: 0; list-style: none; display: grid; gap: 5px; }
  #pafk-monitor[data-mode="compact"] .pafk-mon-list { gap: 0; border: 1px solid #d5deee; border-radius: 8px; background: #fff; overflow: hidden; }

  /* Shared pieces */
  #pafk-monitor .pafk-mon-pic {
    position: relative; display: block; overflow: hidden; border-radius: 6px;
    background: radial-gradient(circle at 50% 58%, color-mix(in srgb, var(--tc, #9eb4dc) 15%, #fff) 0%, color-mix(in srgb, var(--tc, #9eb4dc) 5%, #f7f9fe) 100%);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tc, #b7c6db) 22%, #e3eaf6);
  }
  #pafk-monitor .pafk-mon-pic img {
    position: absolute; inset: 0; width: 100%; height: 100%;
    object-fit: contain; box-sizing: border-box; padding: 2px;
    filter: drop-shadow(0 1px 1px rgb(20 32 107 / .16));
  }
  #pafk-monitor .pafk-mon-pic-star {
    position: absolute; top: 2px; right: 3px; z-index: 2; font-size: 11px; line-height: 1;
    color: #e6a100; text-shadow: 0 1px 0 rgb(255 255 255 / .9); pointer-events: none;
  }
  #pafk-monitor .pafk-mon-pic-tier {
    position: absolute; left: 2px; bottom: 2px; z-index: 2; padding: 0 3px; border-radius: 3px;
    background: rgb(255 255 255 / .88); color: ${NAVY}; border: 1px solid #cfd9ec;
    font: 700 8.5px/12px system-ui, sans-serif; letter-spacing: .02em; pointer-events: none;
  }
  #pafk-monitor .pafk-mon-name { display: flex; align-items: baseline; gap: 5px; min-width: 0; }
  #pafk-monitor .pafk-mon-name b { font-weight: 400; flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #pafk-monitor .pafk-mon-name small { color: ${MUTED}; font-size: 11px; flex: 0 99 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #pafk-monitor .pafk-mon-canal {
    flex: none; padding: 0 4px; border-radius: 3px; background: #eaf0fb; border: 1px solid #c9d7ef;
    color: ${NAVY}; font: 700 9.5px/14px system-ui, sans-serif; align-self: center;
  }
  #pafk-monitor .pafk-mon-age { color: ${MUTED}; font-size: 10.5px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  #pafk-monitor .pafk-mon-pill {
    display: inline-flex; align-items: center; gap: 4px; padding: 1px 6px 1px 5px; border-radius: 99px;
    color: var(--c); background: color-mix(in srgb, var(--c) 13%, #fff); font-size: 12.5px; white-space: nowrap;
  }
  #pafk-monitor .pafk-mon-pill i { width: 6px; height: 6px; border-radius: 2px; background: var(--c); }
  #pafk-monitor .pafk-mon-muted { color: ${MUTED}; }
  #pafk-monitor .pafk-mon-n { display: inline-flex; align-items: center; gap: 3px; font-size: 13px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  #pafk-monitor .pafk-mon-n img { width: 16px; height: 16px; flex: none; }
  #pafk-monitor .pafk-mon-n[data-low] { color: #c92a2a; }
  #pafk-monitor .pafk-mon-supply { display: inline-flex; flex-direction: column; align-items: flex-end; gap: 0; line-height: 1.15; }
  #pafk-monitor .pafk-mon-nv { display: inline-flex; align-items: center; gap: 3px; min-width: 0; }
  #pafk-monitor .pafk-mon-eta {
    font-family: system-ui, sans-serif; font-size: 10px; font-weight: 600;
    color: ${MUTED}; line-height: 1.1; font-variant-numeric: tabular-nums; white-space: nowrap;
  }
  #pafk-monitor .pafk-mon-eta[data-t="warn"] { color: #b75b00; font-weight: 700; }
  #pafk-monitor .pafk-mon-eta[data-t="crit"] { color: #c92a2a; font-weight: 800; }
  #pafk-monitor .pafk-mon-money { font-size: 12px; color: ${NAVY}; line-height: 16px; }
  #pafk-monitor .pafk-mon-foe { display: inline-flex; align-items: center; gap: 4px; min-width: 0; }
  #pafk-monitor .pafk-mon-foe-n { font-size: 12.5px; color: ${NAVY}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #pafk-monitor .pafk-mon-foe small { color: ${MUTED}; font-size: 10.5px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  #pafk-monitor .pafk-mon-foe-ic {
    --s: 26px; flex: none; width: var(--s); height: var(--s); margin: -3px -1px;
    background: 0 0 / var(--s) calc(var(--s) * 2) no-repeat; animation: pafk-mon-bob .6s infinite;
  }
  #pafk-monitor .pafk-mon-foe-img {
    flex: none; width: 24px; height: 24px; margin: -3px 0; object-fit: contain;
  }
  @keyframes pafk-mon-bob { 0%, 49.9% { background-position: 0 0; } 50%, 100% { background-position: 0 calc(var(--s) * -1); } }
  @media (prefers-reduced-motion: reduce) { #pafk-monitor .pafk-mon-foe-ic { animation: none; } }
  /* On a phone the game's windows (market, MAPA, ficha) fill the screen; stay under them. */
  @media (max-height: 500px) { body:has(.hud .modal.open) #pafk-monitor { display: none; } }
  #pafk-monitor .pafk-mon-hp {
    position: relative; flex: 1; min-width: 38px; height: 6px; border-radius: 99px;
    background: #e6edf6; box-shadow: inset 0 0 0 1px #b7c6db; overflow: hidden;
  }
  #pafk-monitor .pafk-mon-hp i { position: absolute; inset: 0 auto 0 0; border-radius: 99px; background: #2fb344; transition: width 180ms ease; }
  #pafk-monitor .pafk-mon-hp i[data-mid] { background: #f2b705; }
  #pafk-monitor .pafk-mon-hp i[data-low] { background: #e03131; }
  #pafk-monitor :is(.pafk-mon-card, .pafk-mon-row):is([data-state="stale"], [data-state="closed"]) :is(.pafk-mon-pic, .pafk-mon-foe-ic, .pafk-mon-foe-img) { filter: grayscale(1); opacity: .6; }
  #pafk-monitor .pafk-mon-meta { display: flex; align-items: center; gap: 1px; flex: none; }
  #pafk-monitor .pafk-mon-meta .pafk-mon-age { margin-right: 2px; }
  #pafk-monitor .pafk-mon-meta button { border: 0; background: none; color: ${MUTED}; padding: 0 4px; font-size: 12px; border-radius: 4px; line-height: 19px; }
  #pafk-monitor .pafk-mon-meta button:hover { background: #e9eef8; color: ${NAVY}; }
  #pafk-monitor .pafk-mon-name input {
    width: 100%; box-sizing: border-box; font: 13px system-ui, sans-serif; font-weight: 700; color: ${NAVY};
    border: 1px solid #b7c6db; border-radius: 6px; padding: 1px 6px;
  }
  #pafk-monitor :focus-visible { outline: 2px solid #2459aa; outline-offset: 1px; }

  /* Full mode: compact-rich card with zero wasted space (3 aligned zones) */
  #pafk-monitor .pafk-mon-card {
    display: flex; flex-direction: column; gap: 4px;
    padding: 6px 8px 5px 10px; background: #fff; border: 1px solid #d5deee; border-radius: 8px;
    box-shadow: inset 3px 0 0 var(--c);
  }
  #pafk-monitor .pafk-mon-card[data-me] { border-color: #8fa6d6; background: #fbfdff; }
  #pafk-monitor .pafk-mon-top {
    display: grid; grid-template-columns: 58px minmax(0, 1fr); gap: 0 9px; align-items: stretch;
  }
  #pafk-monitor .pafk-mon-card .pafk-mon-pic { width: 58px; height: 58px; }
  #pafk-monitor .pafk-mon-topinfo {
    display: flex; flex-direction: column; justify-content: space-between; gap: 2px; min-width: 0;
  }
  #pafk-monitor .pafk-mon-headrow { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-width: 0; }
  #pafk-monitor .pafk-mon-card .pafk-mon-name b { font-size: 15.5px; }
  #pafk-monitor .pafk-mon-actrow {
    display: flex; align-items: center; justify-content: space-between; gap: 6px; min-width: 0;
  }
  #pafk-monitor .pafk-mon-status { display: flex; align-items: center; gap: 5px; min-width: 0; flex: none; }
  #pafk-monitor .pafk-mon-status small { color: ${MUTED}; font-size: 10.5px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  #pafk-monitor .pafk-mon-doing {
    display: flex; align-items: center; justify-content: flex-end; gap: 4px; min-width: 0; overflow: hidden; font-size: 11px;
  }
  #pafk-monitor .pafk-mon-mon {
    display: flex; align-items: center; gap: 5px; min-width: 0; font-size: 11px; color: ${MUTED};
    font-variant-numeric: tabular-nums;
  }
  #pafk-monitor .pafk-mon-monname { font-size: 13px; color: ${NAVY}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #pafk-monitor .pafk-mon-shiny { color: #d98200; font-size: 11px; margin-left: 1px; }

  /* Full mode XP row: two balanced cells with progress bar & ETA */
  #pafk-monitor .pafk-mon-xp {
    display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px;
  }
  #pafk-monitor .pafk-mon-xp:empty { display: none; }
  #pafk-monitor .pafk-mon-xpbox {
    display: flex; flex-direction: column; gap: 3px; min-width: 0;
    padding: 3px 6px 4px; border-radius: 5px; background: #f4f7fd; border: 1px solid #e1e9f6;
  }
  #pafk-monitor .pafk-mon-xpbox[data-locked] { background: #fff8eb; border-color: #f0d08a; }
  #pafk-monitor .pafk-mon-xptop {
    display: flex; align-items: baseline; justify-content: space-between; gap: 4px; min-width: 0;
    font-size: 10.5px; color: ${MUTED}; font-variant-numeric: tabular-nums;
  }
  #pafk-monitor .pafk-mon-xptop-l { display: inline-flex; align-items: center; gap: 3px; min-width: 0; overflow: hidden; }
  #pafk-monitor .pafk-mon-xptop-l img { width: 12px; height: 12px; flex: none; }
  #pafk-monitor .pafk-mon-xptop-l span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #pafk-monitor .pafk-mon-xptop-l em { font-style: normal; font-weight: 700; color: ${NAVY}; white-space: nowrap; }
  #pafk-monitor .pafk-mon-xptop-r { display: inline-flex; align-items: baseline; gap: 4px; flex: none; }
  #pafk-monitor .pafk-mon-xptop-r b { font-weight: 400; font-size: 12.5px; color: ${NAVY}; }
  #pafk-monitor .pafk-mon-xptop-r small { font-size: 10px; font-weight: 600; color: ${MUTED}; }
  #pafk-monitor .pafk-mon-xptop-r small[data-lock] { color: #b75b00; font-weight: 700; }
  #pafk-monitor .pafk-mon-xpbar {
    position: relative; height: 3px; border-radius: 99px; background: #dce5f4; overflow: hidden;
  }
  #pafk-monitor .pafk-mon-xpbar i {
    position: absolute; inset: 0 auto 0 0; border-radius: 99px; background: #2b6cb0; transition: width 220ms ease;
  }
  #pafk-monitor .pafk-mon-xpbox[data-kind="mon"] .pafk-mon-xpbar i { background: #3b9c5c; }
  #pafk-monitor .pafk-mon-xpbox[data-locked] .pafk-mon-xpbar i { background: #d98200; }

  /* Full mode supplies & currency: 4 uniform columns aligned across every card */
  #pafk-monitor .pafk-mon-card .pafk-mon-counts {
    display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px;
  }
  #pafk-monitor .pafk-mon-card .pafk-mon-cell {
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
    padding: 2px 4px; border-radius: 5px; background: #f8faff; border: 1px solid #e3eaf6;
    min-width: 0; min-height: 28px; box-sizing: border-box;
  }
  #pafk-monitor .pafk-mon-card .pafk-mon-cell[data-t="warn"] { background: #fff8eb; border-color: #f0cc7a; }
  #pafk-monitor .pafk-mon-card .pafk-mon-cell[data-t="crit"],
  #pafk-monitor .pafk-mon-card .pafk-mon-cell[data-low] { background: #fff2f2; border-color: #f1b5b5; }
  #pafk-monitor .pafk-mon-card .pafk-mon-cell .pafk-mon-nv { font-size: 13px; max-width: 100%; }
  #pafk-monitor .pafk-mon-card .pafk-mon-cell .pafk-mon-nv span { overflow: hidden; text-overflow: ellipsis; }
  #pafk-monitor .pafk-mon-card .pafk-mon-cell .pafk-mon-n { width: 100%; align-items: center; justify-content: center; }
  #pafk-monitor .pafk-mon-money-sub {
    font-family: system-ui, sans-serif; font-size: 9.5px; font-weight: 600; color: ${MUTED};
    line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%;
    font-variant-numeric: tabular-nums;
  }
  #pafk-monitor .pafk-mon-money-sub[data-pos] { color: #2b8a3e; }

  /* Compact mode: one line per account */
  #pafk-monitor .pafk-mon-row {
    display: grid; grid-template-columns: 36px minmax(0, 1fr) auto; gap: 0 9px; align-items: center;
    padding: 4px 8px; box-shadow: inset 3px 0 0 var(--c);
  }
  #pafk-monitor .pafk-mon-row + .pafk-mon-row { border-top: 1px solid #e3e9f4; }
  #pafk-monitor .pafk-mon-row[data-me] { background: #f5f8fe; }
  #pafk-monitor .pafk-mon-row .pafk-mon-pic { width: 36px; height: 36px; border-radius: 5px; }
  #pafk-monitor .pafk-mon-row .pafk-mon-pic-tier { display: none; }
  #pafk-monitor .pafk-mon-row .pafk-mon-name b { font-size: 14px; }
  #pafk-monitor .pafk-mon-row .pafk-mon-name .pafk-mon-age { margin-left: auto; padding-left: 6px; }
  #pafk-monitor .pafk-mon-row .pafk-mon-foe small { display: none; }
  #pafk-monitor .pafk-mon-line { display: flex; align-items: center; gap: 5px; min-width: 0; font-size: 11px; color: ${MUTED}; white-space: nowrap; }
  #pafk-monitor .pafk-mon-line .pafk-mon-dot { width: 7px; height: 7px; border-radius: 2px; background: var(--c); flex: none; }
  #pafk-monitor .pafk-mon-line b { font-weight: 600; color: var(--c); }
  #pafk-monitor .pafk-mon-row .pafk-mon-foe-ic { --s: 22px; margin: -3px -1px; }
  #pafk-monitor .pafk-mon-row .pafk-mon-foe-img { width: 19px; height: 19px; margin: -2px 0; }
  #pafk-monitor .pafk-mon-row .pafk-mon-foe-n { font-size: 12px; color: ${NAVY}; }
  #pafk-monitor .pafk-mon-row .pafk-mon-counts { display: grid; grid-template-columns: auto auto; justify-items: end; align-items: start; gap: 2px 8px; }
  #pafk-monitor .pafk-mon-row .pafk-mon-xpn { font-size: 12px; }
  #pafk-monitor .pafk-mon-afk[data-zero] { color: ${MUTED}; }
  #pafk-monitor .pafk-mon-afk[data-zero] img { opacity: .55; }
  #pafk-monitor .pafk-mon-row .pafk-mon-n { font-size: 13px; }
  #pafk-monitor .pafk-mon-row .pafk-mon-n img { width: 15px; height: 15px; }

  #pafk-monitor .pafk-mon-sound { display: flex; gap: 6px; align-items: center; }
  #pafk-monitor .pafk-mon-sound button {
    border: 1px solid #b7c6db; background: #fff; border-radius: 5px; padding: 1px 7px; font-size: 11px; color: ${NAVY};
  }
  #pafk-monitor .pafk-mon-sound button[aria-pressed="false"] { color: ${MUTED}; }
  #pafk-monitor .pafk-mon-sound button:hover { background: #e9eef8; }

  /* Daily checks + contextual badges (party, analyzer, VIP) */
  #pafk-monitor .pafk-mon-checks { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 4px; min-width: 0; }
  #pafk-monitor .pafk-mon-checks:empty { display: none; }
  #pafk-monitor .pafk-mon-card .pafk-mon-checks { padding-top: 4px; border-top: 1px dashed #d5deee; }
  #pafk-monitor .pafk-mon-row .pafk-mon-checks { grid-column: 2 / 4; margin-top: 2px; }
  #pafk-monitor .pafk-mon-chk {
    --k: #868e96; display: inline-flex; align-items: center; gap: 4px; height: 18px; box-sizing: border-box;
    padding: 0 6px; border-radius: 4px; border: 1px solid color-mix(in srgb, var(--k) 45%, #fff);
    background: color-mix(in srgb, var(--k) 10%, #fff); color: var(--k);
    font-size: 10.5px; font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums; cursor: default;
  }
  #pafk-monitor .pafk-mon-chk[data-t="ok"] { --k: #2b8a3e; }
  #pafk-monitor .pafk-mon-chk[data-t="todo"] { --k: #c76a00; }
  #pafk-monitor .pafk-mon-chk[data-t="alert"] { --k: #c92a2a; background: color-mix(in srgb, var(--k) 14%, #fff); }
  #pafk-monitor .pafk-mon-chk[data-t="info"] { --k: #2459aa; }
  #pafk-monitor .pafk-mon-chk[data-t="shiny"] { --k: #9c6500; background: #fff6d6; border-color: #e8c35a; }
  #pafk-monitor .pafk-mon-chk[data-t="off"] { --k: #6b7590; font-weight: 600; }
  #pafk-monitor .pafk-mon-chk[data-t="unknown"] { --k: #868e96; border-style: dashed; background: #fff; font-weight: 600; }
  #pafk-monitor .pafk-mon-chk-r { margin-left: auto; }
  #pafk-monitor .pafk-mon-sq {
    position: relative; flex: none; width: 10px; height: 10px; box-sizing: border-box;
    border: 1.5px solid currentColor; border-radius: 2px; background: #fff;
  }
  #pafk-monitor .pafk-mon-chk[data-t="unknown"] .pafk-mon-sq { border-style: dashed; }
  #pafk-monitor .pafk-mon-sq[data-on] { background: currentColor; }
  #pafk-monitor .pafk-mon-sq[data-on]::after {
    content: ""; position: absolute; left: 2px; top: 0; width: 3px; height: 5px;
    border: solid #fff; border-width: 0 1.5px 1.5px 0; transform: rotate(45deg);
  }
`;
document.head.append(style);
document.body.append(box);

// Fallback chain for PokeAPI sprites/GIFs: if a Pokémon is missing in the chosen generation, try the next URL.
box.addEventListener('error', event => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement) || !img.dataset.next) return;
  let next = [];
  try { next = JSON.parse(img.dataset.next); } catch {}
  if (!next.length) {
    delete img.dataset.next;
    img.style.visibility = 'hidden';
    return;
  }
  img.dataset.next = JSON.stringify(next.slice(1));
  img.src = next[0];
}, true);

// Typing a nickname or using the sprite selector must not reach the game's hotkeys.
for (const type of ['keydown', 'keyup', 'keypress']) {
  box.addEventListener(type, event => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) event.stopPropagation();
  });
}

function records() {
  return store.keys()
    .filter(key => key.startsWith(PREFIX))
    .map(key => store.get(key, null))
    .filter(record => record && record.name);
}

function renderChip() {
  const now = Date.now();
  const all = records().sort(byName);
  dots.replaceChildren(...all.map(record => {
    const state = viewState(record, now);
    const dot = document.createElement('i');
    dot.style.background = STATES[state]?.color ?? '#868e96';
    const warn = state !== 'closed' && state !== 'stale' && (lowBalls(record) || lowPotions(record) || supplyAlert(record, state, now));
    if (warn) dot.dataset.warn = '';
    dot.title = `${displayName(record.name)}: ${STATES[state]?.label ?? state}${warn ? ' (reabastecer em breve)' : ''}`;
    return dot;
  }));
  if (!body.hidden) renderList(all, now);
}

function byName(a, b) {
  return displayName(a.name).localeCompare(displayName(b.name), 'pt-BR', { sensitivity: 'base' });
}

// ---- Pieces of a row (HTML strings; values escaped) ----
const esc = value => String(value).replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
const clock = ms => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

function spriteTag(urls, genId, className = '') {
  if (!urls.length) return '';
  const smooth = SPRITE_GENS.find(g => g.id === genId)?.smooth ? ' data-smooth' : '';
  const cls = className ? ` class="${className}"` : '';
  const next = urls.length > 1 ? ` data-next="${esc(JSON.stringify(urls.slice(1)))}"` : '';
  return `<img src="${esc(urls[0])}"${cls}${next}${smooth} alt="" draggable="false" referrerpolicy="no-referrer">`;
}

function picHtml(main, genId) {
  const tint = main?.color ? `--tc:${esc(main.color)};` : '';
  const info = main ? (main.dex ? { dex: main.dex, shiny: main.shiny, form: main.form } : spriteInfo(main.front, main.name)) : null;
  const img = main ? spriteTag(spriteChain(info, main.front, genId), genId) : '';
  const star = main?.shiny ? '<span class="pafk-mon-pic-star" title="Shiny" aria-hidden="true">★</span>' : '';
  const tier = main?.tier ? `<span class="pafk-mon-pic-tier" title="Classe de IV: Tier ${main.tier}">T${main.tier}</span>` : '';
  const title = main ? `${main.name}${main.shiny ? ' ★' : ''} Nv. ${main.level}${main.tier ? ` · Tier ${main.tier}` : ''}` : '';
  return `<span class="pafk-mon-pic" style="${tint}" title="${esc(title)}">${img}${star}${tier}</span>`;
}

function foeHtml(foe, genId) {
  if (!foe) return '';
  let icon = '';
  if (foe.dex) {
    if (genId === 'game') {
      icon = `<i class="pafk-mon-foe-ic" style="background-image:url('${IMG.icon(foe.dex)}')" aria-hidden="true"></i>`;
    } else {
      icon = spriteTag(spriteChain({ dex: foe.dex, shiny: false, form: null }, null, genId), genId, 'pafk-mon-foe-img');
    }
  }
  return `<span class="pafk-mon-foe" title="Pokémon selvagem na tela">${icon}`
    + `<span class="pafk-mon-foe-n">${esc(foe.name)}</span>${foe.level ? `<small>Nv. ${foe.level}</small>` : ''}</span>`;
}

// What the account is doing, besides the state name.
function doingHtml(record, state, compact, genId) {
  if (state === 'closed') return `<span class="pafk-mon-muted">Fechada ${clock(record.at)}</span>`;
  if (state === 'stale') return `<span class="pafk-mon-muted">Visto ${clock(record.at)}</span>`;
  if ((state === 'hunting' || state === 'fishing') && record.foe) return foeHtml(record.foe, genId);
  if (state === 'hunting' || state === 'fishing') return '<span class="pafk-mon-muted">Procurando…</span>';
  if (state === 'battle') return '<span>Luta em andamento</span>';
  if (state === 'out') return '<span class="pafk-mon-muted">Tela de entrada</span>';
  return compact ? '' : '<span class="pafk-mon-muted">Parado</span>';
}

function supplyTip(unit, total, info, active, recordAt, now) {
  const leftMs = supplyLeftMs(total, info, active, recordAt, now);
  if (info?.rate > 0) {
    const rateLine = `Consumo: ~${fmt(info.rate)} ${unit}/h`;
    if (leftMs === null) return rateLine;
    const endAt = now + leftMs;
    const when = leftMs >= 24 * 3600 * 1000
      ? new Date(endAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
      : clock(endAt);
    return `${rateLine}\nReabastecer em ~${supplyShort(leftMs)} (por volta de ${when})`;
  }
  if (info?.rate === 0) return `Sem consumo de ${unit} nos últimos minutos`;
  if (active && info) return `Medindo consumo de ${unit}/h…`;
  return '';
}

function moneyShort(n) {
  if (n === null || n === undefined) return '—';
  if (n >= 100000) return `₽${nfc.format(n)}`;
  return `₽${fmt(n)}`;
}

function countsHtml(record, full, state, now) {
  const active = state === 'hunting' || state === 'fishing';
  const ballList = (record.balls ?? []).filter(ball => ball.id !== AFK_BALL && (ball.n > 0 || ball.auto))
    .map(ball => `${ball.label}: ${fmt(ball.n)}${ball.auto ? ' (captura automática)' : ''}`).join('\n');
  const potionList = (record.potions ?? []).map(potion => `${potion.label}: ${fmt(potion.n)}`).join('\n');
  const supplyCell = (img, total, n, unit, baseTitle, low, info, extraClass = '', extraAttr = '') => {
    const leftMs = supplyLeftMs(total, info, active, record.at, now);
    const tone = supplyTone(leftMs);
    const tipParts = [baseTitle];
    const burnTip = supplyTip(unit, total, info, active, record.at, now);
    if (burnTip) tipParts.push(burnTip);
    if (low) tipParts.push(`⚠ Menos de ${unit === 'bolas' ? LOW_BALLS : LOW_POTIONS} ${unit}`);
    const etaBadge = leftMs !== null
      ? `<span class="pafk-mon-eta"${tone ? ` data-t="${tone}"` : ''}>${tone === 'crit' ? '⚠ ' : '~'}${supplyShort(leftMs)}</span>`
      : (full && active && info?.rate === 0 ? '<span class="pafk-mon-eta">sem uso</span>' : '');
    const inner = `<span class="pafk-mon-n pafk-mon-supply${extraClass ? ` ${extraClass}` : ''}" title="${esc(tipParts.join('\n'))}"${low ? ' data-low' : ''}${extraAttr}>`
      + `<span class="pafk-mon-nv"><img src="${img}" alt="" draggable="false"><span>${low ? '⚠' : ''}${n}</span></span>`
      + `${etaBadge}<span class="pafk-mon-sr"> ${unit}${leftMs !== null ? `, acaba em ${supplyShort(leftMs)}` : ''}</span></span>`;
    if (!full) return inner;
    return `<div class="pafk-mon-cell"${tone ? ` data-t="${tone}"` : ''}${low ? ' data-low' : ''}>${inner}</div>`;
  };
  const cell = (img, n, unit, title, low) => {
    const inner = `<span class="pafk-mon-n" title="${esc(title)}"${low ? ' data-low' : ''}>`
      + `<img src="${img}" alt="" draggable="false"><span>${low ? '⚠' : ''}${n}</span><span class="pafk-mon-sr"> ${unit}</span></span>`;
    return full ? `<div class="pafk-mon-cell"${low ? ' data-low' : ''}>${inner}</div>` : inner;
  };
  const balls = supplyCell(IMG.ball, record.ballsTotal, fmt(record.ballsTotal), 'bolas', ballList || 'Sem bolas', lowBalls(record), record.supply?.balls);
  const potions = record.potionsTotal === null
    ? cell(IMG.potion, '?', 'poções', 'O HUD desta conta não mostra as poções; abra a Bolsa uma vez.', false)
    : supplyCell(IMG.potion, record.potionsTotal, fmt(record.potionsTotal), 'poções', potionList || 'Sem poções', lowPotions(record), record.supply?.potions);
  const afk = record.afkBalls === null || record.afkBalls === undefined
    ? (full ? `<div class="pafk-mon-cell">${cell(IMG.afk, '—', 'AFK Balls', 'AFK Ball indisponível nesta leitura', false)}</div>` : '')
    : supplyCell(
      IMG.afk, record.afkBalls, fmt(record.afkBalls), 'AFK Balls',
      'AFK Ball (separada das outras bolas; costuma ser usada nos shinies)', false, record.supply?.afk,
      'pafk-mon-afk', record.afkBalls ? '' : ' data-zero',
    );
  if (!full) return `${balls}${potions}${afk}`;

  const moneyTips = [];
  if (record.money !== null && record.money !== undefined) moneyTips.push(`Dinheiro: ₽${fmt(record.money)}`);
  if (record.gems) moneyTips.push(`Gemas: ${fmt(record.gems)}`);
  if (record.analyzer?.netH) moneyTips.push(`Saldo da hunt (Analisador): ${record.analyzer.netH}`);
  const subMoney = record.analyzer?.netH
    ? `<span class="pafk-mon-money-sub"${/^-/.test(record.analyzer.netH) ? '' : ' data-pos'}>${esc(record.analyzer.netH)}</span>`
    : record.gems
      ? `<span class="pafk-mon-money-sub">💎 ${fmt(record.gems)}</span>`
      : '';
  const moneyCell = `<div class="pafk-mon-cell" title="${esc(moneyTips.join('\n') || 'Dinheiro')}">`
    + `<span class="pafk-mon-money pafk-mon-pixel">${esc(moneyShort(record.money))}</span>${subMoney}</div>`;
  return `${balls}${potions}${afk}${moneyCell}`;
}

const nfc = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
function etaShort(xp) {
  if (!xp?.rate || xp.max === null || xp.cur === null) return '';
  const minutes = Math.ceil((xp.max - xp.cur) / xp.rate * 60);
  if (minutes <= 0 || minutes > 99 * 60) return '';
  return minutes < 60 ? `~${minutes}m` : `~${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`;
}
function eta(xp) {
  const shortVal = etaShort(xp);
  return shortVal ? `próximo nível em ${shortVal}` : '';
}
// One XP rate: "348 mil/h", "medindo…" or "—" (old record).
function rateText(xp, live) {
  if (!xp) return '—';
  if (!live) return '—';
  return xp.rate === null ? 'medindo…' : `${nfc.format(xp.rate)}/h`;
}
function rateTitle(label, xp, live) {
  if (!xp) return `${label}: sem dados`;
  const parts = [`${label}: ${live && xp.rate !== null ? `${fmt(xp.rate)} XP/h nos últimos 10 min` : 'XP/h ainda sem medida'}`];
  if (xp.max !== null) {
    const pct = xp.max > 0 ? Math.min(100, Math.round(xp.cur / xp.max * 100)) : 0;
    parts.push(`${fmt(xp.cur)} / ${fmt(xp.max)} XP neste nível (${pct}%)`);
  }
  if (xp.locked) parts.push('Travado: aguarda o treinador subir de nível.');
  else if (xp.atCap) parts.push('Limite de nível atingido.');
  const next = live && !xp.locked && !xp.atCap ? eta(xp) : '';
  if (next) parts.push(next);
  return parts.join('\n');
}

function xpHtml(record, state, compact) {
  const live = state !== 'stale' && state !== 'closed' && state !== 'out';
  const trainer = record.xp?.trainer;
  const mon = record.xp?.mon;
  if (!trainer && !mon) return '';
  const icon = `<img src="${IMG.xp}" alt="" draggable="false">`;
  if (compact) {
    const title = [rateTitle('Treinador', trainer, live), rateTitle(record.main?.name ?? 'Pokémon', mon, live)].join('\n\n');
    return `<span class="pafk-mon-n pafk-mon-xpn" title="${esc(title)}">${icon}${esc(rateText(trainer, live))}<span class="pafk-mon-sr"> XP do treinador</span></span>`;
  }
  const boxCell = (kind, label, lv, xp) => {
    const pct = xp?.max > 0 && xp.cur !== null ? Math.max(0, Math.min(100, Math.round(xp.cur / xp.max * 100))) : 0;
    const locked = Boolean(xp?.locked);
    const rightSub = locked
      ? '<small data-lock>teto</small>'
      : xp?.atCap
        ? '<small>MAX</small>'
        : (live && etaShort(xp))
          ? `<small>${esc(etaShort(xp))}</small>`
          : (xp?.max > 0 ? `<small>${pct}%</small>` : '');
    const lvTag = lv ? `<em>Nv.${lv}</em>` : '';
    return `<div class="pafk-mon-xpbox" data-kind="${kind}"${locked ? ' data-locked' : ''} title="${esc(rateTitle(label, xp, live))}">`
      + `<div class="pafk-mon-xptop">`
      + `<span class="pafk-mon-xptop-l">${kind === 'trainer' ? icon : ''}<span>${esc(label)}</span>${lvTag}</span>`
      + `<span class="pafk-mon-xptop-r"><b class="pafk-mon-pixel">${esc(rateText(xp, live))}</b>${rightSub}</span>`
      + `</div>`
      + `<div class="pafk-mon-xpbar"><i style="width:${pct}%"></i></div>`
      + `</div>`;
  };
  return boxCell('trainer', record.trainerLv ? 'Tr.' : 'Treinador', record.trainerLv, trainer)
    + boxCell('mon', record.main?.name ?? 'Pokémon', null, mon);
}

function hpHtml(main) {
  if (!main) return '';
  const star = main.shiny ? '<span class="pafk-mon-shiny" aria-hidden="true">★</span>' : '';
  const name = `<span class="pafk-mon-monname">${esc(main.name)}${star}</span><span>Nv. ${main.level}</span>`;
  if (main.hp === null || !main.hpMax) return name;
  const ratio = Math.max(0, Math.min(1, main.hp / main.hpMax));
  const level = ratio <= 0.2 ? ' data-low' : ratio <= 0.5 ? ' data-mid' : '';
  return `${name}<span class="pafk-mon-hp" title="HP ${main.hp}/${main.hpMax} (${Math.round(ratio * 100)}%)"><i${level} style="width:${Math.round(ratio * 100)}%"></i></span>`
    + `<span>${main.hp}/${main.hpMax}</span>`;
}

// Daily checks line. Tones: ok (done or active), todo (still to do today), alert (act now),
// info (scheduled), off (nothing to do) and unknown (not seen yet). Each always has a word.
const leftText = ms => (ms >= 3600 * 1000 ? `${Math.ceil(ms / 3600 / 1000)} h` : `${Math.max(1, Math.ceil(ms / 60 / 1000))} min`);
const seenText = ms => `visto ${ago(Date.now() - ms)} (${new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })})`;

function checkPill(tone, html, title, extra = '') {
  return `<span class="pafk-mon-chk" data-t="${tone}" title="${esc(title)}">${extra}${html}</span>`;
}

function leagueCheck(league, day) {
  const box = on => `<i class="pafk-mon-sq"${on ? ' data-on' : ''} aria-hidden="true"></i>`;
  if (!league) {
    return checkPill('unknown', 'Liga ?', 'Liga Indigo: ainda não vista nesta conta.\nAbra Mecânicas → Indigo Plateau uma vez.', box(false));
  }
  const when = seenText(league.seen);
  if (league.locked) return checkPill('off', 'Liga', `Liga Indigo bloqueada (faltam insígnias).\n${when}`, box(false));
  if (league.done && league.day === day) {
    return checkPill('ok', 'Liga', `Liga Indigo vencida hoje (${league.label}).\n${when}`, box(true));
  }
  const why = league.done ? 'Vencida em outro dia; o dia virou à meia-noite de Brasília.' : `Aberta (${league.label}).`;
  return checkPill('todo', 'Liga', `Liga Indigo: ainda não vencida hoje.\n${why}\n${when}`, box(false));
}

function raidCheck(checksOf, day, now) {
  const { raid, donor, raidWonAt } = checksOf;
  const parts = [];
  let tone = 'unknown';
  let label = 'Raid ?';
  const today = raid?.day === day ? raid : null;
  if (!raid) parts.push('Raid da guilda: ainda não vista nesta conta. Abra a Guilda uma vez.');
  else if (!today) parts.push('Horário de hoje ainda não visto. Abra a Guilda.', `Última leitura: ${seenText(raid.seen)}`);
  else {
    const boss = today.boss ? ` (${today.boss})` : '';
    const at = today.time ? Date.parse(`${day}T${today.time.padStart(5, '0')}:00-03:00`) : null;
    if (today.status === 'won') [tone, label] = ['ok', 'Raid ✓'];
    else if (today.status === 'lost') [tone, label] = ['off', 'Raid ✗'];
    else if (today.status === 'locked') [tone, label] = ['off', 'Raid trancada'];
    else if (today.status === 'live') [tone, label] = ['alert', 'Raid agora'];
    else if (today.status === 'lobby') [tone, label] = ['alert', `Toca ${today.time ?? 'aberta'}`];
    else if (today.status === 'set') {
      // The last half hour before the raid counts as "now".
      [tone, label] = [at && now >= at - 30 * 60 * 1000 ? 'alert' : 'info', `Raid ${today.time}`];
    } else [tone, label] = ['off', 'Raid sem horário'];
    const what = { won: 'derrotado hoje', lost: 'resistiu hoje', locked: 'trancada', live: 'em luta agora',
      lobby: 'a Toca está aberta', set: `hoje às ${today.time}`, none: 'sem horário ainda' }[today.status];
    parts.push(`Raid da guilda${boss}: ${what}.`);
    if (today.going !== null) parts.push(today.going ? 'Você marcou que vai.' : 'Você não marcou que vai.');
    parts.push(seenText(today.seen));
  }

  // Donation only matters while the raid is still ahead.
  let gift = '';
  const ahead = !today || ['set', 'lobby', 'none', 'live'].includes(today.status);
  if (ahead && donor) {
    const valid = donor.seen > (raidWonAt ?? 0);
    if (donor.freeDay === day) gift = checkPill('ok', 'grátis', 'Hoje a raid é grátis: todo membro entra na Toca.');
    else if (!donor.need) {
      gift = donor.in && valid ? checkPill('ok', 'doou', 'Você está na lista de contribuidores (a guilda não exige).') : '';
    } else if (!valid) gift = checkPill('unknown', 'doação ?', `Uma raid foi vencida depois da última leitura e a lista recomeçou.\nAbra a aba Raid da guilda.\n${seenText(donor.seen)}`);
    else if (donor.in) gift = checkPill('ok', 'doou', `Na lista de contribuidores: pode entrar na Toca.\n${seenText(donor.seen)}`);
    else gift = checkPill('alert', 'doar', `Só quem contribuiu entra na Toca: ponha pelo menos 1 Baú na caixa.\n${seenText(donor.seen)}`);
  } else if (ahead && raid) {
    gift = checkPill('unknown', 'doação ?', 'Abra a aba Raid da guilda para ver se você está entre os contribuidores.');
  }
  return checkPill(tone, esc(label), parts.join('\n')) + gift;
}

function voteCheck(vote, now) {
  if (!vote) return '';
  const pct = vote.pct ? `+${vote.pct}%` : 'XP';
  const when = seenText(vote.seen);
  if (vote.on && (!vote.until || vote.until > now)) {
    const left = vote.until ? leftText(vote.until - now) : '';
    return checkPill('ok', `${pct}${left ? ` ${left}` : ''}`, `Bônus do voto ativo${left ? `: faltam até ${left}` : ''}.\n${vote.label}\n${when}`);
  }
  if (vote.ready || (vote.nextAt && vote.nextAt <= now) || (vote.on && vote.until <= now)) {
    return checkPill('todo', `Votar ${pct}`, `Voto no TopIdle disponível (menu do treinador).\n${when}`);
  }
  const left = vote.nextAt ? ` ${leftText(vote.nextAt - now)}` : '';
  return checkPill('off', `Voto${left}`, `${vote.label}\n${when}`);
}

function extraChecksHtml(record) {
  const pills = [];
  if (record.party?.fainted > 0) {
    pills.push(checkPill('alert', `⚠ ${record.party.fainted}/${record.party.total} desm.`,
      `${record.party.fainted} de ${record.party.total} Pokémon reservas estão desmaiados.`));
  }
  const an = record.analyzer;
  if (an) {
    if (an.shinySeen !== null || an.shinyCaught !== null) {
      const lbl = `★ ${an.shinyCaught ?? 0}/${an.shinySeen ?? 0}`;
      const tip = `Analisador de caça${an.place ? ` (${an.place})` : ''}\nShinies: ${an.shinyCaught ?? 0} capturados de ${an.shinySeen ?? 0} vistos`;
      pills.push(checkPill('shiny', esc(lbl), tip));
    }
    if (an.killsRate) {
      pills.push(checkPill('info', esc(an.killsRate), `Ritmo de abates${an.place ? ` em ${an.place}` : ''}: ${an.killsRate}`));
    }
  }
  if (record.vip) {
    pills.push(checkPill(record.vip.on ? 'info' : 'off', record.vip.on ? 'VIP' : 'FREE', record.vip.title || (record.vip.on ? 'VIP ativo' : 'Conta gratuita')));
  }
  if (!pills.length) return '';
  return pills.map((pill, i) => (i === 0 ? pill.replace('class="pafk-mon-chk"', 'class="pafk-mon-chk pafk-mon-chk-r"') : pill)).join('');
}

function checksHtml(record, now, compact) {
  const checksOf = record.checks;
  const day = gameDay(now);
  const daily = checksOf ? (leagueCheck(checksOf.league, day) + raidCheck(checksOf, day, now) + voteCheck(checksOf.vote, now)) : '';
  return compact ? daily : daily + extraChecksHtml(record);
}

function invasionTagHtml(now) {
  const inv = currentInvasion(now);
  if (inv.status === 'over') return '';
  const day = gameDay(now);
  const invDay = gameDay(inv.at);
  const sameDay = invDay === day;
  if (!sameDay && !inv.extra) return '';

  const time = brtClock(inv.at);
  const kind = inv.extra ? 'Invasão Lendária extra' : 'Invasão Lendária';
  const titleName = inv.boss || inv.name;
  const named = titleName ? ` (${titleName})` : '';

  if (inv.status === 'live') {
    const left = leftText(Math.max(0, inv.endAt - now));
    const label = inv.boss ? `★ ${inv.boss} agora` : (inv.extra ? '★ Invasão extra agora' : '★ Invasão agora');
    const tip = `${kind}${named}: acontecendo agora!${left ? ` Termina em ${left}.` : ''}\nAbra BOSSES → RAIDS para entrar ou assistir.`;
    return `<span class="pafk-mon-sum-tag" data-t="crit" title="${esc(tip)}">${esc(label)}</span>`;
  }

  const until = inv.at - now;
  const left = leftText(until);
  const soon = until <= 30 * 60 * 1000;
  const tone = soon ? 'crit' : 'info';
  const label = sameDay
    ? `${soon ? '★ ' : ''}${inv.extra ? 'Invasão extra' : 'Invasão'} ${time}`
    : `Invasão extra ${brtDayShort(inv.at)} ${time}`;
  const when = sameDay ? `hoje às ${time}` : `${brtDayShort(inv.at)} às ${time}`;
  const tip = `${kind}${named}: ${when} (Brasília)${left ? ` · falta ${left}` : ''}.\nAlerta sonoro 5 min antes (se o som estiver ligado).`;
  return `<span class="pafk-mon-sum-tag" data-t="${tone}" title="${esc(tip)}">${esc(label)}</span>`;
}

function summaryHtml(all, now) {
  const invasion = invasionTagHtml(now);
  if (!all.length) return invasion || '<span>Sem contas abertas</span>';
  const day = gameDay(now);
  let active = 0;
  let idle = 0;
  let totalXp = 0;
  let warnSupply = 0;
  let todoDaily = 0;
  for (const record of all) {
    const state = viewState(record, now);
    if (state === 'hunting' || state === 'fishing') active += 1;
    else if (state === 'idle') idle += 1;
    if (state !== 'stale' && state !== 'closed' && state !== 'out') {
      if (record.xp?.trainer?.rate > 0) totalXp += record.xp.trainer.rate;
      if (lowBalls(record) || lowPotions(record) || supplyAlert(record, state, now) || record.party?.fainted > 0) warnSupply += 1;
    }
    const lg = record.checks?.league;
    if (lg && !lg.locked && !(lg.done && lg.day === day)) todoDaily += 1;
  }
  const parts = [];
  if (totalXp > 0) parts.push(`<span class="pafk-mon-sum-tag" title="Soma do XP/h de treinador das contas ativas">Σ <b>${esc(nfc.format(totalXp))}/h</b></span>`);
  else parts.push(`<span class="pafk-mon-sum-tag">${active}/${all.length} ativas</span>`);
  if (warnSupply > 0) parts.push(`<span class="pafk-mon-sum-tag" data-t="crit" title="Contas com suprimento baixo/crítico ou reservas desmaiados">⚠ ${warnSupply}</span>`);
  if (idle > 0) parts.push(`<span class="pafk-mon-sum-tag" data-t="warn" title="Contas paradas">${idle} parada${idle > 1 ? 's' : ''}</span>`);
  if (todoDaily > 0) parts.push(`<span class="pafk-mon-sum-tag" data-t="warn" title="Contas que ainda não venceram a Liga hoje">Liga: ${todoDaily}</span>`);
  if (invasion) parts.push(invasion);
  return parts.join('');
}

function setHtml(element, html) {
  if (element && element.dataset.html !== html) {
    element.dataset.html = html;
    element.innerHTML = html;
  }
}

// ---- Rows ----
// Rows are kept per account and updated in place, so the buttons keep working while the
// numbers change every second.
const rows = new Map();
let shownMode = null;
let editing = null;
const mode = () => (store.get(COMPACT_KEY, SHORT_SCREEN.matches) ? 'compact' : 'full');

function makeRow(name, compact) {
  const item = document.createElement('li');
  if (compact) {
    item.className = 'pafk-mon-row';
    item.innerHTML = `
      <span data-f="pic"></span>
      <div style="min-width: 0">
        <div class="pafk-mon-name"><b data-f="name"></b><small data-f="sub"></small><span class="pafk-mon-age" data-f="age"></span></div>
        <div class="pafk-mon-line" data-f="line"></div>
      </div>
      <div class="pafk-mon-counts" data-f="counts"></div>
      <div class="pafk-mon-checks" data-f="checks"></div>`;
    return item;
  }
  item.className = 'pafk-mon-card';
  item.innerHTML = `
    <div class="pafk-mon-top">
      <span data-f="pic"></span>
      <div class="pafk-mon-topinfo">
        <div class="pafk-mon-headrow">
          <div class="pafk-mon-name"><b data-f="name"></b><small data-f="sub"></small><span class="pafk-mon-canal" data-f="canal" hidden></span></div>
          <div class="pafk-mon-meta">
            <span class="pafk-mon-age" data-f="age"></span>
            <button type="button" data-mon-rename title="Dar um apelido" aria-label="Dar um apelido a ${esc(name)}">✎</button>
            <button type="button" data-mon-forget title="Tirar da lista (volta quando a aba da conta atualizar)" aria-label="Tirar ${esc(name)} da lista">✕</button>
          </div>
        </div>
        <div class="pafk-mon-actrow">
          <div class="pafk-mon-status" data-f="status"></div>
          <div class="pafk-mon-doing" data-f="doing"></div>
        </div>
        <div class="pafk-mon-mon" data-f="mon"></div>
      </div>
    </div>
    <div class="pafk-mon-xp" data-f="xp"></div>
    <div class="pafk-mon-counts" data-f="counts"></div>
    <div class="pafk-mon-checks" data-f="checks"></div>`;
  $('[data-mon-rename]', item).addEventListener('click', () => startRename(item, name));
  $('[data-mon-forget]', item).addEventListener('click', () => {
    store.del(PREFIX + name);
    if (name === myName) lastSaved = '';
    rows.delete(name);
    item.remove();
    renderChip();
  });
  return item;
}

function renderList(all, now) {
  const current = mode();
  const genId = spriteGen();
  if (genSelect.value !== genId) genSelect.value = genId;
  if (current !== shownMode) {
    shownMode = current;
    box.dataset.mode = current;
    rows.clear();
    list.replaceChildren();
    for (const button of $$('[data-mon-mode]', box)) {
      button.setAttribute('aria-pressed', String(button.dataset.monMode === current));
    }
  }
  const compact = current === 'compact';
  empty.hidden = all.length > 0;
  countEl.textContent = all.length ? `(${all.length})` : '';
  setHtml(summaryEl, summaryHtml(all, now));
  const allNicks = nicks();
  const seen = new Set();
  all.forEach((record, index) => {
    seen.add(record.name);
    let item = rows.get(record.name);
    if (!item) {
      item = makeRow(record.name, compact);
      rows.set(record.name, item);
    }
    if (list.children[index] !== item) list.insertBefore(item, list.children[index] ?? null);
    const state = viewState(record, now);
    const info = STATES[state] ?? STATES.stale;
    item.dataset.state = state;
    item.style.setProperty('--c', info.color);
    item.toggleAttribute('data-me', record.name === myName);

    const nick = allNicks[record.name];
    if (editing !== record.name) {
      $('[data-f="name"]', item).textContent = nick || record.name;
      $('[data-f="sub"]', item).textContent = [nick ? record.name : '', record.name === myName ? 'esta aba' : '']
        .filter(Boolean).join(' · ');
    }
    const canalEl = $('[data-f="canal"]', item);
    if (canalEl) {
      canalEl.hidden = !record.canal;
      if (record.canal) {
        canalEl.textContent = record.canal;
        canalEl.title = `Canal ${record.canal}`;
      }
    }
    setHtml($('[data-f="pic"]', item), picHtml(record.main, genId));
    const age = $('[data-f="age"]', item);
    age.textContent = ago(now - record.at);
    age.title = `Última leitura: ${new Date(record.at).toLocaleString('pt-BR')}`;
    const since = state !== 'closed' && state !== 'stale' && record.since ? ago(now - record.since) : '';
    setHtml($('[data-f="counts"]', item), countsHtml(record, !compact, state, now) + (compact ? xpHtml(record, state, true) : ''));
    setHtml($('[data-f="checks"]', item), checksHtml(record, now, compact));

    if (compact) {
      const doing = doingHtml(record, state, true, genId);
      setHtml($('[data-f="line"]', item), `<i class="pafk-mon-dot"></i><b>${esc(info.label)}</b>`
        + (doing ? ` · ${doing}` : since ? ` · ${esc(since)}` : ''));
      return;
    }
    setHtml($('[data-f="status"]', item), `<span class="pafk-mon-pill"><i></i>${esc(info.label)}</span>`
      + (since ? `<small>${esc(since)}</small>` : ''));
    setHtml($('[data-f="mon"]', item), hpHtml(record.main));
    setHtml($('[data-f="xp"]', item), xpHtml(record, state, false));
    setHtml($('[data-f="doing"]', item), doingHtml(record, state, false, genId));
  });
  for (const [name, item] of rows) {
    if (!seen.has(name)) {
      rows.delete(name);
      item.remove();
    }
  }
  if (!('dragging' in box.dataset)) placeBox();
}

for (const button of $$('[data-mon-mode]', box)) {
  button.addEventListener('click', () => {
    store.set(COMPACT_KEY, button.dataset.monMode === 'compact');
    renderChip();
  });
}
genSelect.addEventListener('change', () => {
  if (!SPRITE_GEN_IDS.has(genSelect.value)) return;
  store.set(SPRITE_GEN_KEY, genSelect.value);
  renderChip();
});

const soundButton = $('[data-mon-sound]', box);
function showSound() {
  const on = soundOn();
  soundButton.textContent = on ? '🔔 Som 5 min antes das raids: ligado' : '🔕 Som 5 min antes das raids: desligado';
  soundButton.title = 'Toca um aviso sonoro 5 min antes da Raid da Guilda e da Invasão Lendária (semanal e extra)';
  soundButton.setAttribute('aria-pressed', String(on));
}
soundButton.addEventListener('click', () => {
  store.set(SOUND_KEY, !soundOn());
  showSound();
});
$('[data-mon-sound-test]', box).addEventListener('click', () => {
  unlockAudio();
  // resume() may take a moment right after the click.
  if (!playAlarm()) setTimeout(playAlarm, 150);
});
showSound();

function startRename(item, name) {
  editing = name;
  const target = $('.pafk-mon-name', item);
  const input = document.createElement('input');
  input.value = nicks()[name] ?? '';
  input.placeholder = name;
  input.maxLength = 24;
  input.setAttribute('aria-label', `Apelido de ${name} (vazio volta ao nome da conta)`);
  for (const child of target.children) child.hidden = true;
  target.append(input);
  input.focus();
  input.select();
  let done = false;
  const finish = keep => {
    if (done) return;
    done = true;
    input.remove();
    for (const child of target.children) child.hidden = false;
    if (keep) saveNick(name, input.value);
    editing = null;
    tick();
  };
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') finish(true);
    if (event.key === 'Escape') finish(false);
  });
  input.addEventListener('blur', () => finish(true));
}

// Changes from other tabs: listen to each account key as it appears.
const listening = new Set();
function listen() {
  if (typeof GM_addValueChangeListener !== 'function') return;
  for (const key of [NICKS_KEY, COMPACT_KEY, SPRITE_GEN_KEY, ...store.keys().filter(key => key.startsWith(PREFIX))]) {
    if (listening.has(key)) continue;
    listening.add(key);
    GM_addValueChangeListener(key, (_key, _old, _value, remote) => {
      if (!remote) return;
      if (key === NICKS_KEY && me) {
        wantedTitle = titleFor(me);
        wantedIcon = iconFor(me.state, displayName(me.name));
        applyTab();
      }
      renderChip();
    });
  }
}
listen();
setInterval(listen, 5000);
// While the panel is open, refresh the ages every second.
setInterval(() => {
  if (!body.hidden) renderChip();
}, 1000);

// ---- Opening, position and dragging ----
const EDGE_MARGIN = 6;
function setOpen(open) {
  body.hidden = !open;
  $('.pafk-mon-chip', box).setAttribute('aria-expanded', String(open));
  try {
    localStorage.setItem(OPEN_STORAGE, open ? '1' : '0');
  } catch {
    // Remembered for this page only.
  }
  if (open) renderChip();
  if (!('dragging' in box.dataset)) placeBox();
}

let saved = null;
try {
  saved = JSON.parse(localStorage.getItem(POSITION_STORAGE) ?? 'null');
} catch {
  saved = null;
}
function clampPosition({ right, top }) {
  const vw = document.documentElement.clientWidth || innerWidth;
  const vh = document.documentElement.clientHeight || innerHeight;
  const chip = $('.pafk-mon-chip', box);
  const chipW = chip?.offsetWidth || 96;
  const chipH = chip?.offsetHeight || 34;
  // Cap the panel's scrollable body so the whole container always fits inside the viewport height.
  if (!body.hidden) {
    body.style.maxHeight = `${Math.max(160, vh - chipH - EDGE_MARGIN * 2 - 8)}px`;
  }
  const boxW = Math.max(chipW, body.hidden ? 0 : body.offsetWidth, box.offsetWidth || 0);
  const boxH = Math.max(chipH, box.offsetHeight || 0);
  const maxRight = Math.max(EDGE_MARGIN, vw - boxW - EDGE_MARGIN);
  const maxTop = Math.max(EDGE_MARGIN, vh - boxH - EDGE_MARGIN);
  return {
    right: Math.round(Math.min(Math.max(EDGE_MARGIN, right), maxRight)),
    top: Math.round(Math.min(Math.max(EDGE_MARGIN, top), maxTop)),
  };
}
// Until dragged, it sits left of the game's AUTO button, over the map (the column under AUTO
// holds the quick actions and the XP boost). Always clamped so it never leaves the viewport.
function placeBox() {
  if ('dragging' in box.dataset) return;
  let position = saved ? clampPosition(saved) : null;
  if (!position) {
    const auto = $('.hud.world-hud .hud-auto-toggle')?.getBoundingClientRect();
    const raw = auto && auto.width > 0
      ? { top: Math.round(auto.top), right: Math.round((document.documentElement.clientWidth || innerWidth) - auto.left + 8) }
      : { top: 72, right: 170 };
    position = clampPosition(raw);
  }
  box.style.top = `${position.top}px`;
  box.style.right = `${position.right}px`;
}
placeBox();
setInterval(placeBox, 1000);
addEventListener('resize', placeBox);

let dragged = false;
for (const handle of $$('.pafk-mon-chip, .pafk-mon-body > header', box)) {
  handle.addEventListener('pointerdown', event => {
    // Interactive controls inside the header (mode, close, select, input) are not drag handles.
    const interactive = event.target.closest('button, select, input, option, label');
    if (event.button !== 0 || (interactive && interactive !== handle)) return;
    const start = { x: event.clientX, y: event.clientY };
    const origin = { right: parseFloat(box.style.right) || EDGE_MARGIN, top: parseFloat(box.style.top) || EDGE_MARGIN };
    let moving = false;
    dragged = false;
    handle.setPointerCapture(event.pointerId);
    const move = moveEvent => {
      const dx = moveEvent.clientX - start.x;
      const dy = moveEvent.clientY - start.y;
      if (!moving && Math.hypot(dx, dy) < 5) return;
      moving = true;
      box.dataset.dragging = '';
      saved = clampPosition({ right: origin.right - dx, top: origin.top + dy });
      box.style.top = `${saved.top}px`;
      box.style.right = `${saved.right}px`;
    };
    const end = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      delete box.dataset.dragging;
      if (!moving) return;
      dragged = true;
      try {
        localStorage.setItem(POSITION_STORAGE, JSON.stringify(saved));
      } catch {
        // The position lasts only for this page.
      }
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  });
}
function saveNick(accountName, raw) {
  const all = nicks();
  const cleaned = String(raw ?? '').trim().slice(0, 24);
  if (cleaned) all[accountName] = cleaned;
  else delete all[accountName];
  store.set(NICKS_KEY, all);
  return Boolean(cleaned);
}

function resetMonitorPosition() {
  saved = null;
  try {
    localStorage.removeItem(POSITION_STORAGE);
  } catch {
    // Nothing to forget.
  }
  if (!('dragging' in box.dataset)) placeBox();
}

$('.pafk-mon-body > header', box).addEventListener('dblclick', resetMonitorPosition);
for (const toggle of $$('[data-mon-toggle]', box)) {
  toggle.addEventListener('click', () => {
    if (dragged) {
      dragged = false;
      return;
    }
    setOpen(body.hidden);
  });
}
try {
  if (localStorage.getItem(OPEN_STORAGE) === '1') setOpen(true);
} catch {
  // Starts closed.
}

// Hooks for the unified settings dialog (src/settings-dialog.js).
registerSettingsHook('monitor', {
  getState: () => ({
    name: myName || '',
    nick: myName ? (nicks()[myName] ?? '') : '',
    panelOpen: !body.hidden,
  }),
  setNick: value => {
    if (!myName) return false;
    const savedNick = saveNick(myName, value);
    tick();
    return savedNick;
  },
  togglePanel: () => {
    setOpen(body.hidden);
    return !body.hidden;
  },
  resetPosition: resetMonitorPosition,
});

tick();
