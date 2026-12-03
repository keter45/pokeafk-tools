// ---- Widget do OBS ----
// Sends this tab's account to the OBS widget (obs-widget/widget.html), shown on stream by an OBS
// browser source. Only reads the page: the HUD and the game's own hunt analyzer ("ANÁLISE DA
// CAÇA", which must stay open for kills, shinies and session time). Adds nothing to the page.
// How the data travels: see "Sending" below.
//
// Totals per hunt (time, kills, captures, shinies seen and caught, AFK Balls) add up across
// analyzer sessions: each reading adds what changed since the last one, and a session that
// restarted (its clock or kills went down) counts from zero. Kept in the manager's storage
// (obs:hunts:<account>), so they survive reloads and new sessions.
//
// Balls on the hunt's shiny from before the module counted (pedido do usuário, 2026-12-03): read
// from the game's "Gerenciar captura" window, tab "Bolas lançadas em shinies", whenever it is open
// (see readCapman), and kept per species in obs:capman:<account>.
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
let capman = {};

function load(name) {
  account = name;
  hunts = store.get(`obs:hunts:${name}`, {}) || {};
  prev = store.get(`obs:prev:${name}`, {}) || {};
  events = store.get(`obs:events:${name}`, []) || [];
  capman = store.get(`obs:capman:${name}`, {}) || {};
}
function persist() {
  store.set(`obs:hunts:${account}`, hunts);
  store.set(`obs:prev:${account}`, prev);
  store.set(`obs:events:${account}`, events);
  store.set(`obs:capman:${account}`, capman);
}

// ---- Gerenciar captura: balls thrown at each species' shiny, counted by the game's server ----
// Read from the window (main-*.js, functions a4e/VAe, read on 2026-12-03) only while it is open on
// the tab "Bolas lançadas em shinies" (.cmg.is-shiny):
// - the list: one row per species, button.cmg-tr.shiny[data-cmg-dex], the exact total in the title
//   of .cmg-total and "Capturado" (.cmg-pill.ok) if a shiny of it was ever caught. 25 per page;
//   only the rows on screen are read.
// - a species' detail (needs a calculator from Celadon): "Falhas desde a última captura shiny",
//   the balls since the last shiny caught (the list's total counts every capture since 28/10/2026).
// Balls thrown later are added from the HUD's AFK Ball count while hunting that species (extra),
// until the window is read again. A capture of that shiny starts the count over.
function readCapman() {
  const root = $('.cmg.is-shiny');
  if (!root) return null;
  const found = {};
  for (const row of $$('button.cmg-tr.shiny[data-cmg-dex]', root)) {
    const dex = Number(row.dataset.cmgDex);
    const thrown = parseNum($('.cmg-total', row)?.getAttribute('title'));
    if (dex > 0 && thrown !== null) found[dex] = { thrown, caught: Boolean($('.cmg-pill.ok', row)), run: null };
  }
  const hero = $('.cmg-calc-hero.shiny', root);
  const dex = hero ? Number(text($('.cmg-calc-number', hero)).replace('#', '')) : 0;
  if (dex > 0) {
    const metric = label => {
      const box = $$('.cmg-calc-metric', root).find(el => text($('.cmg-metric-label', el)) === label);
      return box ? parseNum(text($('strong', box))) : null; // "Indisponível" → null
    };
    const thrown = metric('Bolas lançadas');
    const caught = metric('Capturados');
    if (thrown !== null) found[dex] = { thrown, caught: caught === null ? null : caught > 0, run: metric('Falhas desde a última captura shiny') };
  }
  return Object.keys(found).length ? found : null;
}

function mergeCapman(found, now) {
  let changed = false;
  for (const [dex, read] of Object.entries(found)) {
    const old = capman[dex];
    const caught = read.caught ?? old?.caught ?? false;
    // The list has no streak: keep the one read in the detail, moved by the balls thrown since.
    let run = read.run;
    if (run === null && old?.run !== null && old?.run !== undefined && old.caught === caught && read.thrown >= old.thrown) {
      run = old.run + (read.thrown - old.thrown);
    }
    const next = { thrown: read.thrown, caught, run: run ?? null, extra: 0, at: now };
    if (!old || old.thrown !== next.thrown || old.caught !== next.caught || old.run !== next.run || old.extra) {
      capman[dex] = next;
      changed = true;
    } else {
      old.at = now;
    }
  }
  return changed;
}

// What the widget shows for the hunt's shiny: balls since the last one caught (all of them if
// never caught), or the total when the streak is unknown.
function targetBalls(dex) {
  const entry = dex ? capman[dex] : null;
  if (!entry) return null;
  const streak = entry.caught ? entry.run : entry.thrown;
  const known = streak !== null && streak !== undefined;
  return {
    balls: (known ? streak : entry.thrown) + (entry.extra ?? 0),
    streak: known, caught: Boolean(entry.caught), estimated: (entry.extra ?? 0) > 0, at: entry.at,
  };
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
      const target = capman[dexOf(place)];
      if (target) target.extra = (target.extra ?? 0) + prev.afkHud - hud.afk;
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
    // A shiny caught after the last reading of Gerenciar captura starts its streak over. Captures
    // of a first reading are older, and in a reading taken in the meantime they are already counted.
    for (const dex of last ? caughtSpecies : []) {
      const entry = capman[dex];
      if (!entry || entry.at > (prev.analyzerAt ?? 0)) continue;
      Object.assign(entry, { thrown: entry.thrown + (entry.extra ?? 0), extra: 0, caught: true, run: 0, at: now });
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
      target: targetBalls(targetDex),
    } : null,
    session: an ? {
      ms: an.ms, kills: an.kills, caps: an.caps, seen: an.seen, caught: an.caught,
      net: an.net, netH: an.netH, xpMonH: an.xpMonH, xpTrainerH: an.xpTrainerH,
    } : null,
    events: events.slice(-MAX_EVENTS),
  };
}

// ---- Sending ----
// Two ways to reach the widget:
// - "obs" (default, nothing to install): OBS's own WebSocket server (OBS 28+, Ferramentas →
//   Configurações do servidor WebSocket). The obs-browser vendor request "emit_event" hands the
//   data to every browser source as a window event "pokeafk-state", and the widget page (GitHub
//   Pages) listens for it. The socket opens from the game page (the CSP has no connect-src).
// - "node" (advanced): POST to obs-widget/server.mjs through the userscript manager.
const OBS_EVENT = 'pokeafk-state';
const SETUP_URL = 'https://keter45.github.io/pokeafk-tools/obs-widget/';
const transport = () => (store.get('obs:transport', 'obs') === 'node' ? 'node' : 'obs');
const wsPort = () => Number(store.get('obs:wsPort', 4455)) || 4455;
const wsPassword = () => String(store.get('obs:wsPassword', '') ?? '');

let lastSent = '';
let lastSentAt = 0;
let sending = false;
let failures = 0;

const link = { ws: null, ready: false, error: '', version: '', retryAt: 0, backoff: 5000, id: 0 };

async function sha256b64(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

function closeObs() {
  try {
    link.ws?.close();
  } catch {
    // Already closed.
  }
  link.ws = null;
  link.ready = false;
}

function connectObs() {
  if (link.ws || Date.now() < link.retryAt) return;
  let socket;
  try {
    socket = new WebSocket(`ws://127.0.0.1:${wsPort()}`);
  } catch (error) {
    link.error = `Não deu para abrir a conexão: ${error.message}`;
    link.retryAt = Date.now() + 60000;
    return;
  }
  link.ws = socket;
  socket.onmessage = async event => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }
    if (msg.op === 0) {
      // Hello: identify, with the password when OBS asks for one.
      link.version = msg.d?.obsWebSocketVersion ?? '';
      const identify = { rpcVersion: 1, eventSubscriptions: 0 };
      const auth = msg.d?.authentication;
      if (auth) {
        if (!wsPassword()) {
          link.error = 'O OBS pede senha. Copie a senha em Ferramentas → Configurações do servidor WebSocket → Mostrar informações de conexão, e cole em "Widget do OBS: senha do OBS".';
          link.retryAt = Date.now() + 60000;
          socket.close();
          return;
        }
        identify.authentication = await sha256b64(await sha256b64(wsPassword() + auth.salt) + auth.challenge);
      }
      socket.send(JSON.stringify({ op: 1, d: identify }));
    } else if (msg.op === 2) {
      link.ready = true;
      link.error = '';
      link.backoff = 5000;
      lastSent = '';
    } else if (msg.op === 7 && msg.d?.requestStatus && !msg.d.requestStatus.result) {
      link.error = `O OBS recusou o envio: ${msg.d.requestStatus.comment || `código ${msg.d.requestStatus.code}`}. O widget precisa do OBS 28 ou mais novo.`;
    }
  };
  socket.onclose = event => {
    if (link.ws !== socket) return;
    if (event.code === 4009) {
      link.error = 'Senha do OBS errada. Confira em "Widget do OBS: senha do OBS".';
      link.retryAt = Date.now() + 60000;
    } else {
      if (!link.ready && !link.error) link.error = 'O OBS está fechado ou o servidor WebSocket dele está desligado.';
      link.retryAt = Math.max(link.retryAt, Date.now() + link.backoff);
      link.backoff = Math.min(60000, link.backoff * 2);
    }
    link.ws = null;
    link.ready = false;
  };
  socket.onerror = () => {
    // onclose follows with the reason.
  };
}

function sendObs(data) {
  if (!link.ready) {
    connectObs();
    return false;
  }
  link.ws.send(JSON.stringify({
    op: 6,
    d: {
      requestType: 'CallVendorRequest',
      requestId: `pafk-${++link.id}`,
      requestData: { vendorName: 'obs-browser', requestType: 'emit_event', requestData: { event_name: OBS_EVENT, event_data: data } },
    },
  }));
  return true;
}

function sendNode(body, compareKey) {
  if (typeof GM_xmlhttpRequest !== 'function' || sending) return;
  // Server down: try less often, so a closed widget costs nothing.
  if (failures > 3 && Date.now() - lastSentAt < Math.min(60000, failures * 5000)) return;
  sending = true;
  lastSentAt = Date.now();
  const done = ok => {
    sending = false;
    if (ok) {
      failures = 0;
      lastSent = compareKey;
    } else {
      failures++;
    }
  };
  GM_xmlhttpRequest({
    method: 'POST',
    url: `http://127.0.0.1:${port()}/api/state`,
    headers: { 'content-type': 'application/json' },
    data: body,
    timeout: 4000,
    onload: response => done(response.status === 200),
    onerror: () => done(false),
    ontimeout: () => done(false),
  });
}

function send(data) {
  const body = JSON.stringify(data);
  const compareKey = body.replace(/"at":\d+/, '');
  if (compareKey === lastSent && Date.now() - lastSentAt < HEARTBEAT_MS) return;
  if (transport() === 'node') {
    closeObs();
    sendNode(body, compareKey);
  } else if (sendObs(data)) {
    lastSent = compareKey;
    lastSentAt = Date.now();
  }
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
  const cm = readCapman();
  const fromCapman = cm ? mergeCapman(cm, now) : false;
  if (update(hud, an, now) || fromCapman) persist();
  else store.set(`obs:prev:${account}`, prev);
  send(payload(hud, an, now));
}

setInterval(tick, SEND_EVERY);
tick();

if (typeof GM_registerMenuCommand === 'function') {
  GM_registerMenuCommand('Widget do OBS: como colocar na live', () => {
    // The setup page: steps, address generator (with this account filled in) and a preview.
    const query = account ? `?conta=${encodeURIComponent(account)}` : '';
    const url = transport() === 'node' ? `http://127.0.0.1:${port()}/${query}` : `${SETUP_URL}${query}`;
    if (typeof GM_openInTab === 'function') GM_openInTab(url, { active: true });
    else prompt('Abra este endereço no navegador:', url);
  });
  GM_registerMenuCommand('Widget do OBS: senha do OBS', () => {
    const answer = prompt('Senha do servidor WebSocket do OBS (Ferramentas → Configurações do servidor WebSocket → '
      + 'Mostrar informações de conexão). Deixe vazio se a autenticação estiver desligada.', wsPassword());
    if (answer === null) return;
    store.set('obs:wsPassword', answer.trim());
    closeObs();
    Object.assign(link, { error: '', retryAt: 0, backoff: 5000 });
    lastSent = '';
  });
  GM_registerMenuCommand('Widget do OBS: testar conexão', () => {
    if (transport() === 'node') {
      return alert(failures ? `Sem resposta do servidor em 127.0.0.1:${port()}. Ele está rodando?`
        : `Enviando para o servidor em 127.0.0.1:${port()}.`);
    }
    if (link.ready) return alert(`Conectado ao OBS${link.version ? ` (obs-websocket ${link.version})` : ''}. Os dados de ${account ?? 'esta conta'} estão indo para o widget.`);
    Object.assign(link, { retryAt: 0 });
    connectObs();
    alert(link.error || 'Conectando ao OBS… Abra este menu de novo em alguns segundos.');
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
  GM_registerMenuCommand('Widget do OBS: servidor próprio (avançado)', () => {
    const node = transport() === 'node';
    const answer = prompt(node
      ? `Usando o servidor próprio (node obs-widget/server.mjs) na porta ${port()}. Digite outra porta, ou "obs" para voltar a mandar direto ao OBS:`
      : 'Hoje os dados vão direto ao OBS. Para usar o servidor próprio (node obs-widget/server.mjs), digite a porta dele:', node ? String(port()) : '8790');
    if (answer === null) return;
    if (answer.trim().toLowerCase() === 'obs') {
      store.set('obs:transport', 'obs');
    } else {
      const value = Number(answer);
      if (!Number.isInteger(value) || value <= 0 || value >= 65536) return alert('Porta inválida.');
      store.set(OBS_PORT_KEY, value);
      store.set('obs:transport', 'node');
    }
    failures = 0;
    lastSent = '';
  });
}
