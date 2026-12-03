// ---- Widget do OBS ----
// Sends this tab's account to the local widget server (obs-widget/server.mjs), which an OBS
// browser source shows on stream. Only reads the page: the HUD and the game's own hunt analyzer
// ("ANÁLISE DA CAÇA", which must stay open for kills, shinies and session time). Adds nothing
// to the page; the requests go through the userscript manager (GM_xmlhttpRequest), not the page.
//
// Totals per hunt (time, kills, captures, shinies seen and caught, AFK Balls) add up across
// analyzer sessions: each reading adds what changed since the last one, and a session that
// restarted (its clock or kills went down) counts from zero. Kept in the manager's storage
// (obs:hunts:<account>), so they survive reloads and new sessions.
const OBS_PORT_KEY = 'obs:port';
const OBS_DEFAULT_PORT = 8790;
const SEND_EVERY = 2000;
const HEARTBEAT_MS = 10000;
const SHINY_WAIT = 30 * 1000;     // a shiny seen and not caught in this time escaped
const MAX_EVENTS = 12;
const GAP_LIMIT = 30 * 1000;      // longest wall-clock step counted while the analyzer is closed

const hasStore = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
const memory = new Map();
const store = {
  get: (key, fallback) => (hasStore ? GM_getValue(key, fallback) : memory.has(key) ? memory.get(key) : fallback),
  set: (key, value) => (hasStore ? GM_setValue(key, value) : memory.set(key, value)),
};
const port = () => Number(store.get(OBS_PORT_KEY, OBS_DEFAULT_PORT)) || OBS_DEFAULT_PORT;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const text = element => element?.textContent.replace(/\s+/g, ' ').trim() ?? '';

// "129.656" → 129656; "1,2 mil" → 1200; "3,4 mi" → 3400000; "—" → null.
function parseNum(value) {
  const raw = String(value ?? '').trim();
  const match = raw.match(/(-?[\d.]+(?:,\d+)?)\s*(mil|mi|bi)?/i);
  if (!match) return null;
  const unit = (match[2] ?? '').toLowerCase();
  const number = Number(match[1].replace(/\./g, '').replace(',', '.'));
  const scale = { mil: 1e3, mi: 1e6, bi: 1e9 }[unit] ?? 1;
  return Number.isFinite(number) ? Math.round(number * scale) : null;
}

// "44:46:17", "67:53:22", "12:04" or "1d 03:12:11" → ms.
function parseClock(value) {
  const raw = String(value ?? '');
  const days = Number(raw.match(/(\d+)\s*d/i)?.[1] ?? 0);
  const parts = (raw.replace(/\d+\s*d/i, '').match(/\d+(?::\d+)+/)?.[0] ?? '').split(':').map(Number);
  if (!parts.length || parts.some(Number.isNaN)) return null;
  while (parts.length < 3) parts.unshift(0);
  const [h, m, s] = parts.slice(-3);
  return (((days * 24 + h) * 60 + m) * 60 + s) * 1000;
}

const nameKey = value => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toUpperCase().replace(/[^A-Z0-9♀♂]/g, '');
let dexByName = null;
function dexOf(name) {
  if (!dexByName) {
    dexByName = new Map();
    DEX.forEach((entry, dex) => {
      if (entry) dexByName.set(nameKey(entry.split(':')[0]), dex);
    });
  }
  const direct = dexByName.get(nameKey(name));
  if (direct) return direct;
  // Hunt names like "Scyther" or "Larvitar (caverna)": try each word.
  for (const word of String(name ?? '').split(/[\s()·,/-]+/)) {
    const dex = dexByName.get(nameKey(word));
    if (dex) return dex;
  }
  return null;
}
const speciesName = dex => (DEX[dex] ?? '').split(':')[0] || null;

// Sprite path in the HUD: /assets/mon/front/248.png, 248s.png (shiny), 3-mega.png…
function spriteInfo(src) {
  const match = String(src ?? '').match(/\/mon\/front\/(\d+)(s?)(?:-([a-z0-9-]+?))?(s?)\.png/i);
  if (!match) return null;
  return { dex: Number(match[1]), shiny: Boolean(match[2] || match[4]), form: match[3] || null };
}

function isOn(button) {
  if (!button || button.hidden) return false;
  return button.classList.contains('on') || button.getAttribute('aria-pressed') === 'true'
    || /^parar/i.test(button.getAttribute('aria-label') ?? '');
}

function readHud() {
  const hud = $('.hud.world-hud');
  const name = text($('.hud-trainer-name [translate="no"]')) || text($('.hud-trainer-name'));
  if (!hud || !name) return null;
  const active = $('button.hud-active-button');
  const label = active?.getAttribute('aria-label')?.match(/Resumo de (.+), nível (\d+)/i);
  const front = $('.hud-mon-portrait img.front', active ?? document)?.getAttribute('src') ?? null;
  const sprite = spriteInfo(front);
  const hp = text($('.hud-hp-numbers')).match(/(\d+)\s*\/\s*(\d+)/);
  const afk = $('.capture-ball[data-capture-ball="afk-ball"] span');
  let state = 'idle';
  if ($('.in-arena') || $('.ah-result[data-result]')) state = 'battle';
  else if (isOn($('.hud-act.hunt[data-act="hunt"]')) || hud.classList.contains('hunting')) state = 'hunting';
  const foeBox = $('.gba-healthbox.opponent');
  const foe = foeBox ? ($('.name', foeBox)?.getAttribute('title') || text($('.name', foeBox))) : '';
  return {
    name,
    state,
    afk: afk ? parseNum(text(afk)) : null,
    foeDex: foe ? dexOf(foe) : null,
    hunter: label ? {
      name: label[1].charAt(0) + label[1].slice(1).toLowerCase(),
      level: Number(label[2]),
      dex: sprite?.dex ?? dexOf(label[1]),
      shiny: sprite?.shiny ?? false,
      form: sprite?.form ?? null,
      front,
      hp: hp ? Number(hp[1]) : null,
      hpMax: hp ? Number(hp[2]) : null,
      color: $('.hud-mon-portrait', active ?? document)?.style.getPropertyValue('--tc').trim() || null,
    } : null,
  };
}

// The game's hunt analyzer, only while its pane is open.
function readAnalyzer() {
  const pane = $('.ha-pane');
  if (!pane || pane.hidden) return null;
  const where = $('.ha-where', pane);
  const place = where?.getAttribute('title') || text(where);
  const ms = parseClock(text($('[data-ha-clock]', pane)));
  if (!place || ms === null) return null;
  const titled = prefix => parseNum($(`[title^="${prefix}"]`, pane)?.getAttribute('title')?.slice(prefix.length));
  const kills = parseNum($('.ha-kills', pane)?.getAttribute('title')) ?? titled('Abates: ');
  const caps = parseNum($('.ha-catches', pane)?.getAttribute('title')) ?? titled('Capturas: ');
  // "Shiny: 69 vistos · 54 capturados" ("—" when not measured). Missing when the block is folded.
  const shinyTitle = $('.ha-shiny', pane)?.getAttribute('title') ?? '';
  const seen = shinyTitle ? parseNum(shinyTitle.match(/Shiny:\s*([^·]+)vistos/i)?.[1]) : null;
  const caught = shinyTitle ? parseNum(shinyTitle.match(/·\s*([^·]+)capturados/i)?.[1]) : null;
  // Shinies caught this session by species: "3 × Larvitar ★ · ₽…" in "Capturas da sessão".
  const shinyCaps = {};
  for (const row of $$('[data-ha-cap$="s"]', pane)) {
    const dex = Number(row.dataset.haCap.replace(/s$/, ''));
    const n = parseNum(row.getAttribute('title')?.split('×')[0]);
    if (dex && n) shinyCaps[dex] = n;
  }
  const rate = who => text($(`[data-ha-xp="${who}"] .ha-xp-rate b`, pane)) || null;
  return {
    place,
    hunting: $('.ha-state', pane)?.classList.contains('on') ?? null,
    ms,
    kills,
    caps,
    seen,
    caught,
    shinyBlock: Boolean(shinyTitle),
    shinyCaps,
    net: text($('.ha-profit-main strong', pane)) || null,
    netH: text($('.ha-profit-rate b', pane)) || null,
    xpMonH: rate('mon'),
    xpTrainerH: rate('trainer'),
  };
}

const blankHunt = now => ({ ms: 0, kills: 0, caps: 0, seen: 0, caught: 0, afk: 0, since: now, lastShinyAt: null, shinyCaps: {} });
const ZERO = { ms: 0, kills: 0, caps: 0, seen: 0, caught: 0, shinyCaps: {} };
const plus = (a, b) => Math.max(0, (a ?? 0) - (b ?? 0));

let account = null;
let hunts = {};
let prev = {};
let events = [];

function load(name) {
  account = name;
  hunts = store.get(`obs:hunts:${name}`, {}) || {};
  prev = store.get(`obs:prev:${name}`, {}) || {};
  events = store.get(`obs:events:${name}`, []) || [];
}
function persist() {
  store.set(`obs:hunts:${account}`, hunts);
  store.set(`obs:prev:${account}`, prev);
  store.set(`obs:events:${account}`, events);
}

function addEvent(event) {
  events.push(event);
  if (events.length > MAX_EVENTS) events = events.slice(-MAX_EVENTS);
}

function update(hud, an, now) {
  let changed = false;
  const place = an?.place ?? prev.place ?? null;
  if (place && place !== prev.place) {
    prev.place = place;
    changed = true;
  }
  const hunt = place ? (hunts[place] ??= blankHunt(now)) : null;
  hunt && (hunt.shinyCaps ??= {});

  // AFK Balls: the HUD count going down (buying more only goes up).
  if (hud.afk !== null) {
    if (hunt && prev.afkHud !== undefined && prev.afkHud !== null && hud.afk < prev.afkHud) {
      hunt.afk += prev.afkHud - hud.afk;
      changed = true;
    }
    prev.afkHud = hud.afk;
  }

  if (an && hunt) {
    const last = prev.session;
    const restarted = !last || an.ms + 5000 < last.ms || (an.kills ?? 0) < (last.kills ?? 0)
      || (an.caps ?? 0) < (last.caps ?? 0);
    const base = restarted ? ZERO : last;
    const dMs = Math.max(0, plus(an.ms, base.ms) - (prev.gap ?? 0));
    const d = {
      kills: plus(an.kills, base.kills),
      caps: plus(an.caps, base.caps),
      // Shinies only when the "Atividade da sessão" block is open; otherwise keep the old count.
      seen: an.seen === null ? 0 : plus(an.seen, restarted ? 0 : base.seen),
      caught: an.caught === null ? 0 : plus(an.caught, restarted ? 0 : base.caught),
    };
    hunt.ms += dMs;
    hunt.kills += d.kills;
    hunt.caps += d.caps;
    hunt.seen += d.seen;
    hunt.caught += d.caught;
    const caughtSpecies = [];
    for (const [dex, n] of Object.entries(an.shinyCaps)) {
      const extra = plus(n, restarted ? 0 : base.shinyCaps?.[dex]);
      hunt.shinyCaps[dex] = (hunt.shinyCaps[dex] ?? 0) + extra;
      for (let i = 0; i < extra; i++) caughtSpecies.push(Number(dex));
    }

    // Pair shinies seen with captures; a shiny not caught within SHINY_WAIT escaped. A first
    // reading, or one after the analyzer was closed for a while, only adds to the totals: its
    // shinies happened earlier, at unknown times.
    const bulk = !last || d.seen > 3 || d.caught > 3 || now - (prev.analyzerAt ?? 0) > 2 * 60 * 1000;
    prev.analyzerAt = now;
    prev.pending ??= [];
    if (bulk) {
      prev.pending = [];
      d.seen = 0;
      d.caught = 0;
    }
    if (d.seen) hunt.lastShinyAt = now;
    for (let i = 0; i < d.seen; i++) prev.pending.push(now);
    for (let i = 0; i < d.caught; i++) {
      prev.pending.pop(); // a capture comes with the shiny just seen
      const dex = caughtSpecies[i] ?? null;
      addEvent({ at: now, kind: 'caught', dex, name: dex ? speciesName(dex) : null, place });
      hunt.lastShinyAt = now;
    }
    prev.session = {
      ms: an.ms,
      kills: an.kills ?? 0,
      caps: an.caps ?? 0,
      seen: an.seen === null ? (restarted ? 0 : base.seen) : an.seen,
      caught: an.caught === null ? (restarted ? 0 : base.caught) : an.caught,
      shinyCaps: an.shinyCaps,
    };
    prev.gap = 0;
    changed ||= Boolean(dMs || d.kills || d.caps || d.seen || d.caught);
  } else if (hunt && hud.state === 'hunting' && prev.tickAt) {
    // Analyzer closed: count the clock while hunting, and take it back from the analyzer's
    // session time when it opens again.
    const dt = Math.min(GAP_LIMIT, Math.max(0, now - prev.tickAt));
    hunt.ms += dt;
    prev.gap = (prev.gap ?? 0) + dt;
    changed ||= dt > 0;
  }
  while (prev.pending?.length && now - prev.pending[0] > SHINY_WAIT) {
    prev.pending.shift();
    addEvent({ at: now, kind: 'escaped', dex: null, name: null, place });
    changed = true;
  }
  prev.tickAt = now;
  return changed;
}

function payload(hud, an, now) {
  const hunt = prev.place ? hunts[prev.place] : null;
  const targetDex = prev.place ? dexOf(prev.place) : null;
  return {
    v: 1,
    account,
    at: now,
    state: hud.state,
    analyzer: Boolean(an),
    shinyBlock: an ? an.shinyBlock : null,
    hunter: hud.hunter,
    afkLeft: hud.afk,
    foeDex: hud.foeDex,
    hunt: hunt ? {
      place: prev.place,
      targetDex,
      targetName: targetDex ? speciesName(targetDex) : null,
      ms: hunt.ms,
      kills: hunt.kills,
      caps: hunt.caps,
      seen: hunt.seen,
      caught: hunt.caught,
      afk: hunt.afk,
      since: hunt.since,
      lastShinyAt: hunt.lastShinyAt,
      shinyCaps: hunt.shinyCaps,
    } : null,
    session: an ? {
      ms: an.ms, kills: an.kills, caps: an.caps, seen: an.seen, caught: an.caught,
      net: an.net, netH: an.netH, xpMonH: an.xpMonH, xpTrainerH: an.xpTrainerH,
    } : null,
    events: events.slice(-MAX_EVENTS),
  };
}

let lastSent = '';
let lastSentAt = 0;
let sending = false;
let failures = 0;
function send(data) {
  if (typeof GM_xmlhttpRequest !== 'function' || sending) return;
  const body = JSON.stringify(data);
  const now = Date.now();
  const compareKey = body.replace(/"at":\d+/, '');
  if (compareKey === lastSent && now - lastSentAt < HEARTBEAT_MS) return;
  // Server down: try less often, so a closed widget costs nothing.
  if (failures > 3 && now - lastSentAt < Math.min(60000, failures * 5000)) return;
  sending = true;
  lastSentAt = now;
  GM_xmlhttpRequest({
    method: 'POST',
    url: `http://127.0.0.1:${port()}/api/state`,
    headers: { 'content-type': 'application/json' },
    data: body,
    timeout: 4000,
    onload: response => {
      sending = false;
      if (response.status === 200) {
        failures = 0;
        lastSent = compareKey;
      } else {
        failures++;
      }
    },
    onerror: () => {
      sending = false;
      failures++;
    },
    ontimeout: () => {
      sending = false;
      failures++;
    },
  });
}

function tick() {
  const hud = readHud();
  if (!hud) return;
  if (hud.name !== account) {
    if (account) persist();
    load(hud.name);
  }
  const now = Date.now();
  const an = readAnalyzer();
  if (update(hud, an, now)) persist();
  else store.set(`obs:prev:${account}`, prev);
  send(payload(hud, an, now));
}

setInterval(tick, SEND_EVERY);
tick();

if (typeof GM_registerMenuCommand === 'function') {
  GM_registerMenuCommand(`Widget do OBS: porta (${port()})`, () => {
    const answer = prompt('Porta do servidor do widget (node obs-widget/server.mjs PORTA):', String(port()));
    const value = Number(answer);
    if (answer !== null && Number.isInteger(value) && value > 0 && value < 65536) {
      store.set(OBS_PORT_KEY, value);
      failures = 0;
      lastSent = '';
    }
  });
  GM_registerMenuCommand('Widget do OBS: zerar a hunt atual', () => {
    if (!account || !prev.place) return alert('Abra o Analisador de caça numa hunt primeiro.');
    if (!confirm(`Zerar os números da hunt "${prev.place}" para ${account}? (tempo, abates, shinies e AFK Balls)`)) return;
    hunts[prev.place] = blankHunt(Date.now());
    events = events.filter(event => event.place !== prev.place);
    prev.pending = [];
    persist();
    lastSent = '';
  });
}
