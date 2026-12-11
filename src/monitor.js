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
// A phone on its side (the game asks for landscape) fits the four accounts only in the compact list.
const SHORT_SCREEN = matchMedia('(max-height: 500px)');

// Game images (same origin as the game).
const IMG = {
  ball: '/assets/ui/hud-icons/24-poke-ball.png',
  afk: '/assets/items/afk-ball.png',
  potion: '/assets/ui/hud-icons/29-super-pocao.png',
  xp: '/assets/ui/v5/icones/experiencia.png',
  frame: '/assets/ui/hud-frame-a1.svg',
  front: dex => `/assets/mon/front/${dex}.png`,
  icon: dex => `/assets/mon/icon/${dex}.png`, // two 32×32 frames, one above the other
  typeBg: type => `/assets/ui/v5/fundos/${type}.webp`,
};

// Species by dex number, "Name:firstType": the DEX table in src/data/dex.js (build-data.mjs).
// The HUD shows the wild Pokémon only by name, so its sprite comes from here.
const nameKey = value => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toUpperCase().replace(/[^A-Z0-9♀♂]/g, '');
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
  const name = text($('.hud-trainer-name [translate="no"]')) || text($('.hud-trainer-name'));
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
  const active = activeButton?.getAttribute('aria-label')?.match(/Resumo de (.+), nível (\d+)/i);
  const portrait = $('.hud-mon-portrait', activeButton ?? document);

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
      type: species?.type ?? null,
    };
  }
  if (state !== 'hunting' && state !== 'fishing') lastFoe = null;

  return {
    v: 1,
    name,
    state,
    balls,
    // Poké, Great, Super and Ultra Ball count as balls; the AFK Ball (kept for shinies) apart.
    ballsTotal: balls.filter(ball => ball.id !== AFK_BALL).reduce((sum, ball) => sum + ball.n, 0),
    afkBalls: balls.find(ball => ball.id === AFK_BALL)?.n ?? null,
    potions: heal.length ? potions : null,
    potionsTotal: heal.length ? potions.reduce((sum, item) => sum + item.n, 0) : null,
    potionsFrom,
    money: count(text($('.hud-wallet .hud-amt'))) || null,
    main: active ? {
      name: active[1].charAt(0) + active[1].slice(1).toLowerCase(),
      level: Number(active[2]),
      hp: hp ? Number(hp[1]) : null,
      hpMax: hp ? Number(hp[2]) : null,
      // Sprite, type background and type color exactly as the HUD shows them.
      front: $('img.front', portrait ?? document)?.getAttribute('src') ?? null,
      bg: $('img.hud-mon-bg', portrait ?? document)?.getAttribute('src') ?? null,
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
  const total = title.match(/XP total:\s*([\d.]+)/i);
  if (!total) return null;
  return {
    total: count(total[1]),
    cur: level ? count(level[1]) : null,
    max: level ? count(level[2]) : null,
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
  return JSON.stringify([record.state, record.ballsTotal, record.potionsTotal,
    record.afkBalls, record.money, record.main?.level, record.main?.name, record.main?.front, hpStep, record.foe?.name,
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

// Raid times (Brasília) still ahead today, from every account's record.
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
    if (store.get(ALARM_KEY, null)?.key === key) return;
    store.set(ALARM_KEY, { key, at: now });
    playAlarm();
    return;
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
    <ul class="pafk-mon-list" data-mon-list></ul>
    <p class="pafk-mon-empty" hidden data-mon-empty>Nenhuma conta ainda. Abra o jogo em outras abas com este script ligado.</p>
    <p class="pafk-mon-foot pafk-mon-sound"><button type="button" data-mon-sound aria-pressed="true"></button><button type="button" data-mon-sound-test>Testar</button></p>
  </div>`;
const body = $('[data-mon-body]', box);
const list = $('[data-mon-list]', box);
const empty = $('[data-mon-empty]', box);
const dots = $('[data-mon-dots]', box);
const countEl = $('[data-mon-count]', box);

const NAVY = '#14206b';
const MUTED = '#55638f';
const style = document.createElement('style');
style.dataset.pafk = '';
style.textContent = `
  #pafk-monitor {
    position: fixed; right: 170px; top: 72px; z-index: 41;
    display: flex; flex-direction: column; align-items: flex-end;
    font: 12px/1.35 system-ui, sans-serif; color: ${NAVY};
  }
  #pafk-monitor [hidden] { display: none !important; }
  #pafk-monitor button { font: inherit; color: inherit; cursor: pointer; }
  #pafk-monitor img, #pafk-monitor .pafk-mon-foe-ic { image-rendering: pixelated; }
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
    box-sizing: border-box; width: min(380px, calc(100vw - 24px)); margin-top: 6px;
    border: 6px solid transparent; border-image: url("${IMG.frame}") 10 fill / 6px;
    box-shadow: 2px 3px 0 rgb(7 26 63 / .33); padding: 6px 6px 8px; display: grid; gap: 8px;
    max-height: calc(100vh - 130px); overflow: auto; overscroll-behavior: contain;
  }
  #pafk-monitor[data-mode="compact"] .pafk-mon-body { width: min(350px, calc(100vw - 24px)); }
  #pafk-monitor header { display: flex; align-items: center; gap: 8px; padding: 0 2px; }
  #pafk-monitor header strong { font-size: 16px; font-weight: 400; margin-right: auto; letter-spacing: .02em; }
  #pafk-monitor header strong small { font-size: 13px; color: ${MUTED}; }
  #pafk-monitor .pafk-mon-seg { display: flex; border: 1px solid #b7c6db; border-radius: 6px; overflow: hidden; }
  #pafk-monitor .pafk-mon-seg button { border: 0; background: #fff; padding: 2px 8px; font-size: 11px; font-weight: 600; }
  #pafk-monitor .pafk-mon-seg button + button { border-left: 1px solid #b7c6db; }
  #pafk-monitor .pafk-mon-seg button[aria-pressed="true"] { background: ${NAVY}; color: #fff; }
  #pafk-monitor .pafk-mon-x { border: 0; background: none; color: ${MUTED}; padding: 2px 4px; border-radius: 4px; }
  #pafk-monitor .pafk-mon-x:hover { background: #e9eef8; color: ${NAVY}; }
  #pafk-monitor p { margin: 0; }
  #pafk-monitor .pafk-mon-foot, #pafk-monitor .pafk-mon-empty { color: ${MUTED}; font-size: 11px; padding: 0 2px; }
  #pafk-monitor .pafk-mon-list { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; }
  #pafk-monitor[data-mode="compact"] .pafk-mon-list { gap: 0; border: 1px solid #d5deee; border-radius: 8px; background: #fff; overflow: hidden; }

  /* Shared pieces */
  #pafk-monitor .pafk-mon-pic {
    position: relative; display: block; overflow: hidden; border-radius: 6px;
    background: var(--tc, #dfe6f2) center / cover no-repeat; box-shadow: inset 0 0 0 1px rgb(20 32 107 / .18);
  }
  #pafk-monitor .pafk-mon-pic img { position: absolute; inset: 0; width: 100%; height: 100%; }
  #pafk-monitor .pafk-mon-name { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
  #pafk-monitor .pafk-mon-name b { font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #pafk-monitor .pafk-mon-name small { color: ${MUTED}; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #pafk-monitor .pafk-mon-age { color: ${MUTED}; font-size: 11px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  #pafk-monitor .pafk-mon-pill {
    display: inline-flex; align-items: center; gap: 5px; padding: 1px 7px 1px 6px; border-radius: 99px;
    color: var(--c); background: color-mix(in srgb, var(--c) 13%, #fff); font-size: 13px; white-space: nowrap;
  }
  #pafk-monitor .pafk-mon-pill i { width: 7px; height: 7px; border-radius: 2px; background: var(--c); }
  #pafk-monitor .pafk-mon-muted { color: ${MUTED}; }
  #pafk-monitor .pafk-mon-n { display: inline-flex; align-items: center; gap: 3px; font-size: 14px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  #pafk-monitor .pafk-mon-n img { width: 18px; height: 18px; }
  #pafk-monitor .pafk-mon-n[data-low] { color: #c92a2a; }
  #pafk-monitor .pafk-mon-supply { display: inline-flex; flex-direction: column; align-items: flex-end; gap: 0; line-height: 1.15; }
  #pafk-monitor .pafk-mon-nv { display: inline-flex; align-items: center; gap: 3px; }
  #pafk-monitor .pafk-mon-eta {
    font-family: system-ui, sans-serif; font-size: 10px; font-weight: 600;
    color: ${MUTED}; line-height: 1.1; font-variant-numeric: tabular-nums;
  }
  #pafk-monitor .pafk-mon-eta[data-t="warn"] { color: #c76a00; font-weight: 700; }
  #pafk-monitor .pafk-mon-eta[data-t="crit"] { color: #c92a2a; font-weight: 800; }
  #pafk-monitor .pafk-mon-money { font-size: 12px; color: ${MUTED}; line-height: 18px; }
  #pafk-monitor .pafk-mon-foe { display: inline-flex; align-items: center; gap: 4px; min-width: 0; }
  #pafk-monitor .pafk-mon-foe-n { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #pafk-monitor .pafk-mon-foe small { color: ${MUTED}; font-size: 11px; white-space: nowrap; }
  #pafk-monitor .pafk-mon-foe-ic {
    --s: 32px; flex: none; width: var(--s); height: var(--s); margin: -4px -2px;
    background: 0 0 / var(--s) calc(var(--s) * 2) no-repeat; animation: pafk-mon-bob .6s infinite;
  }
  @keyframes pafk-mon-bob { 0%, 49.9% { background-position: 0 0; } 50%, 100% { background-position: 0 calc(var(--s) * -1); } }
  @media (prefers-reduced-motion: reduce) { #pafk-monitor .pafk-mon-foe-ic { animation: none; } }
  /* Touch screens have no hover, so the per-type tooltips never show. */
  /* On a phone the game's windows (market, MAPA, ficha) fill the screen; stay under them. */
  @media (max-height: 500px) { body:has(.hud .modal.open) #pafk-monitor { display: none; } }
  #pafk-monitor .pafk-mon-hp {
    position: relative; flex: 1; min-width: 40px; height: 6px; border-radius: 99px;
    background: #e6edf6; box-shadow: inset 0 0 0 1px #b7c6db; overflow: hidden;
  }
  #pafk-monitor .pafk-mon-hp i { position: absolute; inset: 0 auto 0 0; border-radius: 99px; background: #2fb344; }
  #pafk-monitor .pafk-mon-hp i[data-mid] { background: #f2b705; }
  #pafk-monitor .pafk-mon-hp i[data-low] { background: #e03131; }
  #pafk-monitor :is(.pafk-mon-card, .pafk-mon-row):is([data-state="stale"], [data-state="closed"]) :is(.pafk-mon-pic, .pafk-mon-foe-ic) { filter: grayscale(1); opacity: .6; }
  #pafk-monitor .pafk-mon-meta { display: flex; align-items: center; gap: 1px; }
  #pafk-monitor .pafk-mon-meta .pafk-mon-age { margin-right: 4px; }
  #pafk-monitor .pafk-mon-meta button { border: 0; background: none; color: ${MUTED}; padding: 0 4px; font-size: 12px; border-radius: 4px; line-height: 20px; }
  #pafk-monitor .pafk-mon-meta button:hover { background: #e9eef8; color: ${NAVY}; }
  #pafk-monitor .pafk-mon-name input {
    width: 100%; box-sizing: border-box; font: 13px system-ui, sans-serif; font-weight: 700; color: ${NAVY};
    border: 1px solid #b7c6db; border-radius: 6px; padding: 1px 6px;
  }
  #pafk-monitor :focus-visible { outline: 2px solid #2459aa; outline-offset: 1px; }

  /* Full mode: one card per account */
  #pafk-monitor .pafk-mon-card {
    display: grid; grid-template-columns: 60px minmax(0, 1fr) auto; gap: 3px 10px; align-items: center;
    padding: 8px 8px 7px 10px; background: #fff; border: 1px solid #d5deee; border-radius: 8px;
    box-shadow: inset 3px 0 0 var(--c);
  }
  #pafk-monitor .pafk-mon-card[data-me] { border-color: #8fa6d6; }
  #pafk-monitor .pafk-mon-card .pafk-mon-pic { width: 60px; height: 60px; }
  #pafk-monitor .pafk-mon-card .pafk-mon-name b { font-size: 16px; }
  #pafk-monitor .pafk-mon-status { grid-column: 2 / 4; display: flex; align-items: center; gap: 6px; min-width: 0; }
  #pafk-monitor .pafk-mon-status small { color: ${MUTED}; font-size: 11px; white-space: nowrap; }
  #pafk-monitor .pafk-mon-mon { grid-column: 2 / 4; display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 11px; color: ${MUTED}; }
  #pafk-monitor .pafk-mon-xp { grid-column: 2 / 4; display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 11px; color: ${MUTED}; }
  #pafk-monitor .pafk-mon-xp:empty { display: none; }
  #pafk-monitor .pafk-mon-xp img { width: 16px; height: 16px; }
  #pafk-monitor .pafk-mon-xplbl { font-weight: 700; color: ${NAVY}; }
  #pafk-monitor .pafk-mon-xpcell { display: inline-flex; align-items: baseline; gap: 4px; min-width: 0; white-space: nowrap; }
  #pafk-monitor .pafk-mon-xpcell + .pafk-mon-xpcell::before { content: "·"; margin-right: 2px; }
  #pafk-monitor .pafk-mon-xpcell b { font-weight: 400; font-size: 13px; color: ${NAVY}; }
  #pafk-monitor .pafk-mon-monname { font-size: 13px; color: ${NAVY}; white-space: nowrap; }
  #pafk-monitor .pafk-mon-cardfoot {
    grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between; gap: 6px 10px; flex-wrap: wrap;
    margin-top: 4px; padding-top: 6px; border-top: 1px dashed #d5deee; min-height: 24px;
  }
  #pafk-monitor .pafk-mon-doing { display: flex; align-items: center; gap: 6px; min-width: 0; flex: 1 1 140px; }
  #pafk-monitor .pafk-mon-counts { display: flex; align-items: flex-start; gap: 10px; margin-left: auto; }

  /* Compact mode: one line per account */
  #pafk-monitor .pafk-mon-row {
    display: grid; grid-template-columns: 34px minmax(0, 1fr) auto; gap: 0 10px; align-items: center;
    padding: 4px 8px; box-shadow: inset 3px 0 0 var(--c);
  }
  #pafk-monitor .pafk-mon-row + .pafk-mon-row { border-top: 1px solid #e3e9f4; }
  #pafk-monitor .pafk-mon-row[data-me] { background: #f5f8fe; }
  #pafk-monitor .pafk-mon-row .pafk-mon-pic { width: 34px; height: 34px; border-radius: 5px; }
  #pafk-monitor .pafk-mon-row .pafk-mon-name b { font-size: 14px; }
  #pafk-monitor .pafk-mon-row .pafk-mon-name .pafk-mon-age { margin-left: auto; padding-left: 6px; }
  #pafk-monitor .pafk-mon-row .pafk-mon-foe small { display: none; }
  #pafk-monitor .pafk-mon-line { display: flex; align-items: center; gap: 5px; min-width: 0; font-size: 11px; color: ${MUTED}; white-space: nowrap; }
  #pafk-monitor .pafk-mon-line .pafk-mon-dot { width: 7px; height: 7px; border-radius: 2px; background: var(--c); flex: none; }
  #pafk-monitor .pafk-mon-line b { font-weight: 600; color: var(--c); }
  #pafk-monitor .pafk-mon-row .pafk-mon-foe-ic { --s: 22px; margin: -3px -1px; }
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

  /* Daily checks: League square, raid time + donation, vote bonus */
  #pafk-monitor .pafk-mon-checks { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 4px; min-width: 0; }
  #pafk-monitor .pafk-mon-checks:empty { display: none; }
  #pafk-monitor .pafk-mon-card .pafk-mon-checks { grid-column: 1 / -1; padding-top: 6px; border-top: 1px dashed #d5deee; }
  #pafk-monitor .pafk-mon-row .pafk-mon-checks { grid-column: 2 / 4; margin-top: 2px; }
  #pafk-monitor .pafk-mon-chk {
    --k: #868e96; display: inline-flex; align-items: center; gap: 4px; height: 18px; box-sizing: border-box;
    padding: 0 6px; border-radius: 4px; border: 1px solid color-mix(in srgb, var(--k) 45%, #fff);
    background: color-mix(in srgb, var(--k) 10%, #fff); color: var(--k);
    font-size: 11px; font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums; cursor: default;
  }
  #pafk-monitor .pafk-mon-chk[data-t="ok"] { --k: #2b8a3e; }
  #pafk-monitor .pafk-mon-chk[data-t="todo"] { --k: #c76a00; }
  #pafk-monitor .pafk-mon-chk[data-t="alert"] { --k: #c92a2a; background: color-mix(in srgb, var(--k) 14%, #fff); }
  #pafk-monitor .pafk-mon-chk[data-t="info"] { --k: #2459aa; }
  #pafk-monitor .pafk-mon-chk[data-t="off"] { --k: #6b7590; font-weight: 600; }
  #pafk-monitor .pafk-mon-chk[data-t="unknown"] { --k: #868e96; border-style: dashed; background: #fff; font-weight: 600; }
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

// Typing a nickname must not reach the game's hotkeys.
for (const type of ['keydown', 'keyup', 'keypress']) {
  box.addEventListener(type, event => {
    if (event.target instanceof HTMLInputElement) event.stopPropagation();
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

function picHtml(main) {
  const bg = main?.bg ? `background-image:url('${esc(main.bg)}');` : '';
  const tint = main?.color ? `--tc:${esc(main.color)};` : '';
  const img = main?.front ? `<img src="${esc(main.front)}" alt="" draggable="false">` : '';
  return `<span class="pafk-mon-pic" style="${tint}${bg}" title="${esc(main ? `${main.name} Nv. ${main.level}` : '')}">${img}</span>`;
}

function foeHtml(foe) {
  if (!foe) return '';
  const icon = foe.dex
    ? `<i class="pafk-mon-foe-ic" style="background-image:url('${IMG.icon(foe.dex)}')" aria-hidden="true"></i>` : '';
  return `<span class="pafk-mon-foe" title="Pokémon selvagem na tela">${icon}`
    + `<span class="pafk-mon-foe-n">${esc(foe.name)}</span>${foe.level ? `<small>Nv. ${foe.level}</small>` : ''}</span>`;
}

// What the account is doing, besides the state name.
function doingHtml(record, state, compact) {
  if (state === 'closed') return `<span class="pafk-mon-muted">Fechada às ${clock(record.at)}</span>`;
  if (state === 'stale') return `<span class="pafk-mon-muted">Última leitura às ${clock(record.at)}</span>`;
  if ((state === 'hunting' || state === 'fishing') && record.foe) return foeHtml(record.foe);
  if (state === 'hunting' || state === 'fishing') return '<span class="pafk-mon-muted">Procurando selvagens…</span>';
  if (state === 'battle') return '<span>Luta em andamento</span>';
  if (state === 'out') return '<span class="pafk-mon-muted">Na tela de entrada</span>';
  return compact ? '' : '<span class="pafk-mon-muted">Sem caçar nem lutar</span>';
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

function countsHtml(record, withMoney, state, now) {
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
      : '';
    return `<span class="pafk-mon-n pafk-mon-supply${extraClass ? ` ${extraClass}` : ''}" title="${esc(tipParts.join('\n'))}"${low ? ' data-low' : ''}${extraAttr}>`
      + `<span class="pafk-mon-nv"><img src="${img}" alt="" draggable="false">${low ? '⚠' : ''}${n}</span>`
      + `${etaBadge}<span class="pafk-mon-sr"> ${unit}${leftMs !== null ? `, acaba em ${supplyShort(leftMs)}` : ''}</span></span>`;
  };
  const cell = (img, n, unit, title, low) => `<span class="pafk-mon-n" title="${esc(title)}"${low ? ' data-low' : ''}>`
    + `<img src="${img}" alt="" draggable="false">${low ? '⚠' : ''}${n}<span class="pafk-mon-sr"> ${unit}</span></span>`;
  const balls = supplyCell(IMG.ball, record.ballsTotal, fmt(record.ballsTotal), 'bolas', ballList || 'Sem bolas', lowBalls(record), record.supply?.balls);
  const potions = record.potionsTotal === null
    ? cell(IMG.potion, '?', 'poções', 'O HUD desta conta não mostra as poções; abra a Bolsa uma vez.', false)
    : supplyCell(IMG.potion, record.potionsTotal, fmt(record.potionsTotal), 'poções', potionList || 'Sem poções', lowPotions(record), record.supply?.potions);
  const money = withMoney && record.money ? `<span class="pafk-mon-money pafk-mon-pixel" title="Dinheiro">₽${fmt(record.money)}</span>` : '';
  const afk = record.afkBalls === null || record.afkBalls === undefined ? ''
    : supplyCell(
      IMG.afk, record.afkBalls, fmt(record.afkBalls), 'AFK Balls',
      'AFK Ball (separada das outras bolas; costuma ser usada nos shinies)', false, record.supply?.afk,
      'pafk-mon-afk', record.afkBalls ? '' : ' data-zero',
    );
  return `${balls}${potions}${afk}${money}`;
}

const nfc = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
function eta(xp) {
  if (!xp?.rate || xp.max === null || xp.cur === null) return '';
  const minutes = Math.ceil((xp.max - xp.cur) / xp.rate * 60);
  if (minutes > 99 * 60) return '';
  const time = minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`;
  return `próximo nível em ~${time}`;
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
  if (xp.max !== null) parts.push(`${fmt(xp.cur)} / ${fmt(xp.max)} XP neste nível`);
  const next = live ? eta(xp) : '';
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
  const cell = (label, xp) => `<span class="pafk-mon-xpcell" title="${esc(rateTitle(label, xp, live))}">`
    + `<span>${esc(label)}</span><b class="pafk-mon-pixel">${esc(rateText(xp, live))}</b></span>`;
  return `${icon}<span class="pafk-mon-xplbl">XP/h</span>${cell('Treinador', trainer)}${cell(record.main?.name ?? 'Pokémon', mon)}`;
}

function hpHtml(main) {
  if (!main) return '';
  const name = `<span class="pafk-mon-monname">${esc(main.name)}</span><span>Nv. ${main.level}</span>`;
  if (main.hp === null || !main.hpMax) return name;
  const ratio = Math.max(0, Math.min(1, main.hp / main.hpMax));
  const level = ratio <= 0.2 ? ' data-low' : ratio <= 0.5 ? ' data-mid' : '';
  return `${name}<span class="pafk-mon-hp" title="HP ${main.hp}/${main.hpMax}"><i${level} style="width:${Math.round(ratio * 100)}%"></i></span>`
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

function checksHtml(record, now) {
  const checksOf = record.checks;
  if (!checksOf) return '';
  const day = gameDay(now);
  return leagueCheck(checksOf.league, day) + raidCheck(checksOf, day, now) + voteCheck(checksOf.vote, now);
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
    <span data-f="pic" style="grid-row: 1 / 5; align-self: start"></span>
    <div class="pafk-mon-name"><b data-f="name"></b><small data-f="sub"></small></div>
    <div class="pafk-mon-meta">
      <span class="pafk-mon-age" data-f="age"></span>
      <button type="button" data-mon-rename title="Dar um apelido" aria-label="Dar um apelido a ${esc(name)}">✎</button>
      <button type="button" data-mon-forget title="Tirar da lista (volta quando a aba da conta atualizar)" aria-label="Tirar ${esc(name)} da lista">✕</button>
    </div>
    <div class="pafk-mon-status" data-f="status"></div>
    <div class="pafk-mon-mon" data-f="mon"></div>
    <div class="pafk-mon-xp" data-f="xp"></div>
    <div class="pafk-mon-cardfoot">
      <div class="pafk-mon-doing" data-f="doing"></div>
      <div class="pafk-mon-counts" data-f="counts"></div>
    </div>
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
    setHtml($('[data-f="pic"]', item), picHtml(record.main));
    const age = $('[data-f="age"]', item);
    age.textContent = ago(now - record.at);
    age.title = `Última leitura: ${new Date(record.at).toLocaleString('pt-BR')}`;
    const since = state !== 'closed' && state !== 'stale' && record.since ? ago(now - record.since) : '';
    setHtml($('[data-f="counts"]', item), countsHtml(record, !compact, state, now) + (compact ? xpHtml(record, state, true) : ''));
    setHtml($('[data-f="checks"]', item), checksHtml(record, now));

    if (compact) {
      const doing = doingHtml(record, state, true);
      setHtml($('[data-f="line"]', item), `<i class="pafk-mon-dot"></i><b>${esc(info.label)}</b>`
        + (doing ? ` · ${doing}` : since ? ` · ${esc(since)}` : ''));
      return;
    }
    setHtml($('[data-f="status"]', item), `<span class="pafk-mon-pill"><i></i>${esc(info.label)}</span>`
      + (since ? `<small>${esc(since)}</small>` : ''));
    setHtml($('[data-f="mon"]', item), hpHtml(record.main));
    setHtml($('[data-f="xp"]', item), xpHtml(record, state, false));
    setHtml($('[data-f="doing"]', item), doingHtml(record, state, false));
  });
  for (const [name, item] of rows) {
    if (!seen.has(name)) {
      rows.delete(name);
      item.remove();
    }
  }
}

for (const button of $$('[data-mon-mode]', box)) {
  button.addEventListener('click', () => {
    store.set(COMPACT_KEY, button.dataset.monMode === 'compact');
    renderChip();
  });
}

const soundButton = $('[data-mon-sound]', box);
function showSound() {
  const on = soundOn();
  soundButton.textContent = on ? '🔔 Som 5 min antes da raid: ligado' : '🔕 Som 5 min antes da raid: desligado';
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
    if (keep) {
      const all = nicks();
      const value = input.value.trim();
      if (value) all[name] = value;
      else delete all[name];
      store.set(NICKS_KEY, all);
    }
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
  for (const key of [NICKS_KEY, ...store.keys().filter(key => key.startsWith(PREFIX))]) {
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
function setOpen(open) {
  body.hidden = !open;
  $('.pafk-mon-chip', box).setAttribute('aria-expanded', String(open));
  try {
    localStorage.setItem(OPEN_STORAGE, open ? '1' : '0');
  } catch {
    // Remembered for this page only.
  }
  if (open) renderChip();
}

let saved = null;
try {
  saved = JSON.parse(localStorage.getItem(POSITION_STORAGE) ?? 'null');
} catch {
  saved = null;
}
function clampPosition({ right, top }) {
  const width = $('.pafk-mon-chip', box).offsetWidth || 90;
  return {
    right: Math.min(Math.max(0, right), Math.max(0, innerWidth - width)),
    top: Math.min(Math.max(0, top), Math.max(0, innerHeight - 40)),
  };
}
// Until dragged, it sits left of the game's AUTO button, over the map (the column under AUTO
// holds the quick actions and the XP boost).
function placeBox() {
  let position = saved ? clampPosition(saved) : null;
  if (!position) {
    const auto = $('.hud.world-hud .hud-auto-toggle')?.getBoundingClientRect();
    position = auto && auto.width > 0
      ? { top: Math.round(auto.top), right: Math.round(innerWidth - auto.left + 8) }
      : { top: 72, right: 170 };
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
    // Buttons inside the header (mode, close) are not drag handles; pointer capture would eat their click.
    if (event.button !== 0 || (event.target.closest('button') && event.target.closest('button') !== handle)) return;
    const start = { x: event.clientX, y: event.clientY };
    const origin = { right: parseFloat(box.style.right) || 0, top: parseFloat(box.style.top) || 0 };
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
      placeBox();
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
$('.pafk-mon-body > header', box).addEventListener('dblclick', () => {
  saved = null;
  try {
    localStorage.removeItem(POSITION_STORAGE);
  } catch {
    // Nothing to forget.
  }
  placeBox();
});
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
    const all = nicks();
    const cleaned = String(value ?? '').trim().slice(0, 24);
    if (cleaned) all[myName] = cleaned;
    else delete all[myName];
    store.set(NICKS_KEY, all);
    tick();
    return Boolean(cleaned);
  },
  togglePanel: () => {
    setOpen(body.hidden);
    return !body.hidden;
  },
  resetPosition: () => {
    saved = null;
    try { localStorage.removeItem(POSITION_STORAGE); } catch {}
    placeBox();
  },
});

tick();
