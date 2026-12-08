// Generates tierlist.html: a standalone personal page with the tier lists (hunt, boss and competitive).
// Two move sets: the original one (level-up moves + Celadon HMs) and a separate list that also counts
// the TMs (they only drop at random from the TM Box, so the original list leaves them out).
// Pokémon images load from PokeAPI/sprites (GitHub); each card links to the species page on the Poképédia.
// The "Golpes" tab lists every move of the game with the game's description and a ranking
// (moves-info.mjs); clicking a move anywhere on the page opens its details.
import { readFile, writeFile } from 'node:fs/promises';
import { buildGuide, INTERNALS } from '../modelo/rank-pokemon.mjs';
import { buildFarms, captureMargin, REGION_NAMES, SHINY_PER_HOUR } from '../modelo/farms.mjs';
import { describeMove, moveMetrics, moveTiers } from '../modelo/moves-info.mjs';
import { buildHuntData } from '../modelo/hunt-data.mjs';
import { captureRules } from '../modelo/capture.mjs';
import { helpPages, tierlistHelp } from './tierlist-help.mjs';

const snapshot = JSON.parse(await readFile(new URL('../dados/pokepedia-data.json', import.meta.url), 'utf8'));

// Pokémon images from PokeAPI/sprites (pedido do usuário, 2026-12-03), not from the game: the art
// (shiny in shiny/) and the Gen 7 icons. PokeAPI numbers the Megas apart: this table comes from
// pokeapi.co/api/v2/pokemon/{name}-{form} (all 36 Megas of the game, checked on 2026-12-03).
// A new Mega in the game needs its number here, or it shows the base form.
const SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
const POKEAPI_MEGA = {"3-mega":10033,"6-mega-x":10034,"6-mega-y":10035,"9-mega":10036,"15-mega":10090,"18-mega":10073,"65-mega":10037,"80-mega":10071,"94-mega":10038,"115-mega":10039,"127-mega":10040,"130-mega":10041,"142-mega":10042,"181-mega":10045,"208-mega":10072,"212-mega":10046,"214-mega":10047,"229-mega":10048,"248-mega":10049,"254-mega":10065,"257-mega":10050,"260-mega":10064,"282-mega":10051,"302-mega":10066,"303-mega":10052,"306-mega":10053,"308-mega":10054,"310-mega":10055,"319-mega":10070,"323-mega":10087,"334-mega":10067,"354-mega":10056,"359-mega":10057,"362-mega":10074,"373-mega":10089,"376-mega":10076};
for (const mega of snapshot.megaForms ?? []) {
  if (!POKEAPI_MEGA[mega.id]) console.warn(`Sem imagem do PokeAPI para ${mega.id} (${mega.name}): acrescente em POKEAPI_MEGA.`);
}
const pokeapiId = id => POKEAPI_MEGA[id] ?? String(id).split('-')[0];
const artUrl = id => `${SPRITES}${pokeapiId(id)}.png`;
const competitive = JSON.parse(await readFile(new URL('../dados/competitive-data.json', import.meta.url), 'utf8'));
// Last balance update (atualizar-tierlist.mjs), shown in the footer with the update button.
const lastUpdate = await readFile(new URL('../referencia/patches/ultima.json', import.meta.url), 'utf8')
  .then(JSON.parse).catch(() => null);
const REPO = 'https://github.com/keter45/pokeafk-tools';
const helpOptions = {
  shinyPerHour: SHINY_PER_HOUR, outlandMult: snapshot.shiny?.outlandMult ?? 2, afkValue: snapshot.capture?.balls?.afk ?? 260,
};
const helpTemplates = tierlistHelp(REPO, helpOptions);
// Hunt suggestion tab: the game's hunt estimate (hunt-sim.mjs) runs in the page, on the user's Pokémon.
const huntData = buildHuntData(snapshot, INTERNALS.CHART);
const huntSim = (await readFile(new URL('../modelo/hunt-sim.mjs', import.meta.url), 'utf8')).replace(/^export /gm, '');
if (/[`]|\$\{/.test(huntSim)) throw new Error('hunt-sim.mjs não pode ter crase nem ${: vai dentro de uma template string.');
const embedded = async path => (await readFile(new URL(path, import.meta.url), 'utf8'))
  .replace(/^import .*;\r?\n/gm, '').replace(/^export /gm, '');
const [rankSource, leagueSim, leaguePage, leagueCss] = await Promise.all([
  embedded('../modelo/rank-pokemon.mjs'), embedded('../modelo/league-sim.mjs'),
  readFile(new URL('./league-page.js', import.meta.url), 'utf8'), readFile(new URL('./league-page.css', import.meta.url), 'utf8'),
]);
const capture = captureRules(snapshot);
const leagueData = snapshot.league ? { ...snapshot.league, parents: {}, captures: {}, moves: { ...snapshot.league.moves },
  ballValues: { 'poke-ball': snapshot.capture?.balls?.poke, 'great-ball': snapshot.capture?.balls?.great,
    'net-ball': snapshot.capture?.balls?.net, 'ultra-ball': snapshot.capture?.balls?.ultra, 'afk-ball': snapshot.capture?.balls?.afk },
} : null;
if (leagueData) {
  for (const species of snapshot.species) {
    leagueData.parents[species.id] = [species.id];
    for (const move of species.moves) leagueData.moves[move.key] = move;
  }
  for (const { move } of [...snapshot.hms, ...snapshot.tms]) leagueData.moves[move.key] = move;
  for (const [dex, line] of Object.entries(leagueData.parents)) {
    const next = line[0];
    for (const [parent, details] of Object.entries(leagueData.pokemon)) {
      if (details.evolutions.some(rule => rule.into === next)) line.push(Number(parent));
    }
  }
  for (const line of Object.values(leagueData.parents)) {
    for (let i = 1; i < line.length; i++) for (const parent of leagueData.parents[line[i]] ?? []) {
      if (!line.includes(parent)) line.push(parent);
    }
  }
  for (const hunt of snapshot.hunts ?? []) {
    if (!leagueData.regions.some(region => region.id === hunt.region)) continue;
    const entries = new Map();
    for (const { dex, fm } of hunt.slots) {
      if (fm || entries.has(dex)) continue;
      const caught = capture?.inHunt(hunt, dex);
      if (caught) entries.set(dex, [caught.level, Math.ceil(caught.price / (1 + captureMargin(snapshot.capture.profitSchedule)))]);
    }
    leagueData.captures[hunt.id] = Object.fromEntries(entries);
  }
}
// Boss tab (pedido do usuário, 2026-12-05): the best against each boss of three groups: BOSSES → BOSS (17
// legendaries), the Invasão Lendária (legendaries, Deoxys included) and the guild's Raid Gigantamax (11).
// Each species is one target, simulated once (Regirock is in BOSS and in the Invasão); ids are dex numbers.
const bossTargetDex = [...new Set([...(snapshot.bosses ?? []).map(boss => boss.dex), ...(snapshot.invasion?.dex ?? []),
  ...(snapshot.gigantamax ?? []).map(entry => entry.dex)])];
const bosses = bossTargetDex.length ? bossTargetDex.map(dex => ({ id: String(dex), dex })) : null;
const guide = buildGuide(snapshot.species, { megaForms: snapshot.megaForms, competitive, machines: snapshot.hms ?? [], snapshot, huntData, bosses });
const tmGuide = buildGuide(snapshot.species, { megaForms: snapshot.megaForms, competitive, snapshot, huntData, bosses,
  machines: [...(snapshot.hms ?? []), ...(snapshot.tms ?? [])], focusPunchFails: true });

const LEGENDARY = new Set([144, 145, 146, 150, 151, 243, 244, 245, 249, 250, 251, 377, 378, 379, 380, 381, 382, 383, 384, 385, 386]);
const byId = new Map(snapshot.species.map(species => [species.id, species]));
const hmNames = new Set((snapshot.hms ?? []).map(hm => hm.move.name));
const tmNames = new Set((snapshot.tms ?? []).map(tm => tm.move.name));

// General list (pedido do usuário, 2026-12-03): the average of the three scores; the card shows each tier.
const general = profile => ({ tier: profile.general.tier, score: profile.general.score, role: profile.pve.role,
  note: 'Média das três notas: Hunt ' + profile.pve.score + ', Boss ' + profile.boss.score + ', Competitivo ' + profile.pvp.score + '.' });
// Regions where the evolution line appears in a hunt (tier list region filter, pedido do usuário, 2026-12-03).
const lineOf = new Map();
for (const [id, row] of Object.entries(guide.species)) for (const final of row.finals) {
  if (!lineOf.has(final)) lineOf.set(final, new Set());
  lineOf.get(final).add(Number(id));
}
const regionsByDex = new Map();
for (const hunt of snapshot.hunts ?? []) for (const slot of hunt.slots ?? []) {
  if (!regionsByDex.has(slot.dex)) regionsByDex.set(slot.dex, new Set());
  regionsByDex.get(slot.dex).add(hunt.region);
}
const lineRegions = dex => [...new Set([...(lineOf.get(dex) ?? [dex])].flatMap(id => [...(regionsByDex.get(id) ?? [])]))];
const entries = Object.values(guide.profiles).map(profile => {
  const dex = profile.baseId ?? profile.id;
  const key = byId.get(dex)?.key ?? String(dex);
  const mode = build => ({
    tier: build.tier, score: build.score, role: build.role, moves: build.moves, machine: build.machine ?? [],
    natures: build.natures, priority: build.priority, note: build.note, ...(build.warn ? { warn: build.warn } : {}), ...(build.levels ? { levels: build.levels } : {}), ...(build.why ? { why: build.why } : {}), ...(build.strong?.length ? { strong: build.strong } : {}),
    ...(build.smogon ? { gen3: build.smogon.tier, covered: build.smogon.covered, slots: build.smogon.slots } : {}),
    ...(build.vs ? { vs: build.vs } : {}),
  });
  return {
    id: String(profile.id), dex, name: profile.name, types: profile.types.map(type => type.toLowerCase()),
    stats: profile.stats, mega: Boolean(profile.isMega), legendary: LEGENDARY.has(dex), regions: lineRegions(dex),
    sprite: artUrl(profile.id),
    wiki: `https://pokeafk.io/pokepedia/pokemon/${key}`,
    pve: mode(profile.pve), pvp: mode(profile.pvp), boss: mode(profile.boss), general: general(profile),
    tm: { pve: mode(tmGuide.profiles[profile.id].pve), pvp: mode(tmGuide.profiles[profile.id].pvp), boss: mode(tmGuide.profiles[profile.id].boss), general: general(tmGuide.profiles[profile.id]) },
  };
});

const farms = buildFarms(snapshot, guide).map(line => ({
  ...line,
  wiki: `https://pokeafk.io/pokepedia/pokemon/${byId.get(line.dex)?.key ?? line.dex}`,
}));
// Every move of the game once: level-up (how many species learn it), HM or TM.
const moveSources = new Map();
const addMove = (move, { species, machine }) => {
  const entry = moveSources.get(move.key) ?? { move, learn: new Set(), machine: null };
  if (species) entry.learn.add(species);
  if (machine) entry.machine = machine;
  moveSources.set(move.key, entry);
};
for (const species of snapshot.species) {
  for (const move of species.moves ?? []) {
    if (move.natural === false || (move.method && !['level', 'level-up'].includes(move.method))) continue;
    addMove(move, { species: species.id });
  }
}
for (const hm of snapshot.hms ?? []) addMove(hm.move, { machine: 'HM' });
for (const tm of snapshot.tms ?? []) addMove(tm.move, { machine: 'TM' });
const round = (value, digits = 2) => (Number.isFinite(value) ? Math.round(value * 10 ** digits) / 10 ** digits : null);
const moveRows = [...moveSources.values()].map(({ move, learn, machine }) => {
  const metrics = moveMetrics(move);
  return {
    name: move.name, type: move.type, category: move.category, power: move.power ?? null, hits: metrics.hits,
    accuracy: move.alwaysHits || !move.accuracy ? null : move.accuracy, cooldown: move.cooldown ?? null, cast: round(metrics.cast),
    shape: move.target, range: move.range ?? null, radius: move.radius ?? null, reach: metrics.reach,
    tiles: metrics.tiles, targets: round(metrics.targets), huntMult: round(metrics.huntMult), dodge: round(metrics.dodge),
    damage: metrics.damage ?? null, dps: round(metrics.dps, 1), hunt: metrics.hunt ?? null, pvp: metrics.pvp ?? null,
    kind: metrics.kind, fixed: metrics.fixed, variable: move.powerMode === 'variable',
    learn: learn.size, machine, desc: describeMove(move),
  };
});
// Hunt and PvP: tier letter by percentile and a note where 100 = the best move.
for (const field of ['hunt', 'pvp']) {
  const tierOf = moveTiers(moveRows, field);
  const top = Math.max(...moveRows.map(row => row[field] ?? 0));
  for (const row of moveRows) {
    row[field + 'Tier'] = tierOf(row[field]);
    row[field] = row[field] === null ? null : round(100 * row[field] / top, 1);
  }
}
moveRows.sort((a, b) => a.name.localeCompare(b.name, 'en'));
// Against each boss, packed (29 targets × 2 lists): [score, tier, move indexes in DATA.moves, mask of the
// moves that come from an HM/TM for this species, damage per second].
const moveIndex = new Map(moveRows.map((row, index) => [row.name, index]));
const packVs = build => {
  if (!build.vs) return;
  build.vs = Object.fromEntries(Object.entries(build.vs).map(([id, versus]) => [id, [versus.score, versus.tier,
    versus.moves.map(name => {
      if (!moveIndex.has(name)) throw new Error('Golpe ' + name + ' fora da aba Golpes.');
      return moveIndex.get(name);
    }),
    versus.moves.reduce((mask, name, index) => mask | (versus.machine.includes(name) ? 1 << index : 0), 0), versus.dps]]));
};
for (const entry of entries) { packVs(entry.boss); packVs(entry.tm.boss); }
const bossRows = (bosses ?? []).map(boss => {
  const row = byId.get(boss.dex);
  return { id: boss.id, dex: boss.dex, name: row.name, types: row.types.map(type => type.toLowerCase()), def: row.stats.def, spd: row.stats.spd };
});
// The three groups of the picker. The Invasão follows the BOSS tab's order; the ones only there (Deoxys) go last.
const bossOrder = (snapshot.bosses ?? []).map(boss => boss.dex);
const invasionDex = [...(snapshot.invasion?.dex ?? [])]
  .sort((a, b) => (bossOrder.includes(a) ? bossOrder.indexOf(a) : 999) - (bossOrder.includes(b) ? bossOrder.indexOf(b) : 999));
const bossGroups = [
  { key: 'boss', name: 'Chefes (BOSS)', lead: 'Duelo 1 contra 1 em BOSSES, aba BOSS, com Boss Token.',
    items: (snapshot.bosses ?? []).map(boss => ({ id: String(boss.dex), level: boss.level, hp: boss.hp ?? null })) },
  { key: 'invasion', name: 'Invasão Lendária', lead: 'Quarta às 20h, todos juntos contra um lendário que só se revela quando a invasão abre.'
      + (snapshot.invasion?.level ? ' Nv. ' + snapshot.invasion.level.toLocaleString('pt-BR') + ', ' + snapshot.invasion.hp.toLocaleString('pt-BR') + ' de vida.' : ''),
    items: invasionDex.map(dex => ({ id: String(dex), level: snapshot.invasion.level ?? null, hp: snapshot.invasion.hp ?? null })) },
  { key: 'gmax', name: 'Raid Gigantamax', lead: 'Raid da guilda: um Gigantamax brilhante por dia, sorteado à meia-noite, nunca o mesmo do dia anterior.',
    items: (snapshot.gigantamax ?? []).map(entry => ({ id: String(entry.dex) })) },
].filter(group => group.items.length);

// Clan names and eligible types from selectStyle-uaB8n7Vo.js and the in-game clan picker.
const clans = {
  brasaforte: { name: 'Brasaforte', types: ['fire'] },
  maregelo: { name: 'Marégelo', types: ['water', 'ice'] },
  trovarde: { name: 'Trovarde', types: ['electric'] },
  verdemata: { name: 'Verdemata', types: ['grass', 'bug'] },
  rochaterra: { name: 'Rochaterra', types: ['rock', 'ground'] },
  punhoforte: { name: 'Punhoforte', types: ['fighting', 'normal'] },
  forjaco: { name: 'Forjaço', types: ['steel', 'crystal'] },
  alavento: { name: 'Alavento', types: ['flying', 'dragon'] },
  mentevasta: { name: 'Mentevasta', types: ['psychic', 'fairy'] },
  sombranox: { name: 'Sombranox', types: ['dark', 'ghost', 'poison'] },
};

const data = {
  generated: new Date().toISOString().slice(0, 10), thresholds: guide.tierThresholds, tmThresholds: tmGuide.tierThresholds,
  hms: [...hmNames], tms: [...tmNames], entries, farms, moves: moveRows, bosses: bossRows, bossGroups,
};

const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="pokeafk-guide" content="liga">
<title>Tier list pokeAFK</title>
<style>
  :root {
    --bg: #eef3fb; --panel: #ffffff; --ink: #152964; --muted: #4c5d84; --line: #d4e0f2; --accent: #1958b8;
    --card: #f8fbff; --hm-bg: #e9f1ff; --hm-ink: #1d4f9c; --tm-bg: #e6f6ea; --tm-ink: #1f6b35;
    --S: #ff8a8a; --A: #ffbf7f; --B: #ffdf7f; --C: #bfe8a0; --D: #9fc6f5;
    /* Type fills (moves, type badges, active type chips): the game's type color mixed with --deep,
       so every fill takes the same light ink with contrast ≥ 4.5 (electric and ice are the limit). */
    --deep: #1b2440; --fill: 50%; --fill-ink: #f4f6fa;
    color-scheme: light;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      /* Bluish graphite (user's choice, 2026-12-02): near-black so the move and type colors carry the hue. */
      --bg: #1a1d23; --panel: #22262e; --ink: #eef1f6; --muted: #a3abb9; --line: #3a404c; --accent: #7fb0ff;
      --card: #2a2f38; --hm-bg: #2c3a55; --hm-ink: #c3d6ff; --tm-bg: #24402f; --tm-ink: #b4e8c2;
      --S: #d9605f; --A: #d08a4c; --B: #c9a945; --C: #6fa257; --D: #4f7fbf;
      --deep: #1a1d23; --fill: 52%;
      color-scheme: dark;
    }
    /* The tier band is the largest block of color on the page: deepened in the dark theme, light ink. */
    :root .label { background: color-mix(in srgb, var(--tier) 66%, var(--deep)); color: #fff; }
    :root .label span { opacity: .9; }
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 14px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  /* Navigation stays on screen while filters scroll with the page. */
  header { position: sticky; top: 0; z-index: 5; background: var(--panel); border-bottom: 1px solid var(--line); }
  header .bar { padding-bottom: 10px; }
  .tools { background: var(--panel); border-bottom: 1px solid var(--line); }
  .bar { max-width: 1400px; margin: 0 auto; padding: 10px 16px 0; display: flex; flex-wrap: wrap; gap: 10px 12px; align-items: center; }
  h1 { margin: 0; font-size: 20px; font-weight: 800; margin-right: auto; }
  h1 small { font-weight: 500; color: var(--muted); font-size: 12px; margin-left: 6px; }
  .seg { display: inline-flex; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; }
  .seg button { border: 0; background: transparent; color: inherit; font: inherit; font-weight: 700; padding: 8px 12px; cursor: pointer; min-height: 36px; white-space: nowrap; }
  .seg button + button { border-left: 1px solid var(--line); }
  .seg button:hover { background: color-mix(in srgb, var(--accent) 10%, var(--panel)); }
  .seg button:focus-visible, .chip:focus-visible, .clear:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .tabs button { padding: 9px 14px; font-size: 15px; }
  .tabs button[aria-pressed="true"] { background: var(--accent); color: var(--panel); }
  header .subtabs { padding-top: 0; padding-bottom: 8px; }
  /* Filters and the "Sem TMs / Com TMs" switch: tinted, so they do not compete with the lists. */
  .filters .seg button[aria-pressed="true"] { background: color-mix(in srgb, var(--accent) 16%, var(--panel)); color: var(--accent); }
  /* Filter toolbar (PatternFly): search and the filters on the left, view settings (TMs, sort) on the right. */
  .tools { padding-bottom: 10px; }
  .filters { padding-top: 10px; gap: 8px; }
  .side { margin-left: auto; display: flex; align-items: center; gap: 8px; }
  .side-label { font-size: 12px; font-weight: 700; color: var(--muted); }
  select, input[type="search"], .fbtn { font: inherit; color: inherit; background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 7px 10px; min-height: 36px; }
  input[type="search"] { width: 240px; }
  select:hover, .fbtn:hover { border-color: color-mix(in srgb, var(--accent) 50%, var(--line)); }
  select:focus-visible, input[type="search"]:focus-visible, .fbtn:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  /* Type filters open a menu of chips; the button shows how many are on. */
  .fbtn { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; cursor: pointer; white-space: nowrap; }
  .fbtn svg { width: 14px; height: 14px; color: var(--muted); transition: transform .15s; }
  .fbtn[aria-expanded="true"] svg { transform: rotate(180deg); }
  .fbtn.on { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, var(--panel)); }
  .fcount { min-width: 18px; border-radius: 999px; padding: 0 5px; font-size: 11px; font-weight: 800; line-height: 18px; text-align: center; color: var(--panel); background: var(--accent); font-variant-numeric: tabular-nums; }
  .pop { position: fixed; inset: auto; margin: 0; width: min(380px, calc(100vw - 16px)); max-height: calc(100vh - 16px); overflow: auto; padding: 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel); color: var(--ink); box-shadow: 0 10px 28px rgb(0 0 0 / .28); }
  .pop-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
  .pop-head b { font-size: 13px; }
  .pop-hint { margin: 0 0 10px; font-size: 12px; color: var(--muted); }
  .pop-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .pop-grid .chip { justify-content: center; min-height: 30px; }
  /* Applied filters: one group per filter, each value removable, and "Limpar filtros" at the end. */
  .applied { padding-top: 8px; gap: 6px 8px; }
  .fgroup { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px; padding: 3px 4px 3px 8px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); }
  .fgroup > span { font-size: 12px; font-weight: 700; color: var(--muted); margin-right: 2px; }
  .achip { display: inline-flex; align-items: center; gap: 4px; border: 0; border-radius: 6px; padding: 2px 4px 2px 8px; min-height: 24px; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, var(--panel)); }
  .achip.typed { color: var(--fill-ink); background: color-mix(in srgb, var(--t) var(--fill), var(--deep)); }
  .achip svg { width: 14px; height: 14px; opacity: .8; }
  .achip:hover svg { opacity: 1; }
  .achip:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .hit { border-radius: 4px; padding: 0 6px; font-size: 10px; font-weight: 800; color: var(--fill-ink); background: var(--accent); }
  /* Off: chip tinted with the type color, readable ink (no dot: user, 2026-12-02). On: deepened type fill. */
  .chip { display: inline-flex; align-items: center; border: 1px solid color-mix(in srgb, var(--t) 60%, transparent); border-radius: 999px; padding: 2px 9px; font: inherit; font-size: 11px; font-weight: 800; text-transform: uppercase; color: var(--ink); background: color-mix(in srgb, var(--t) 20%, var(--panel)); cursor: pointer; }
  .chip:hover { background: color-mix(in srgb, var(--t) 32%, var(--panel)); }
  .chip[aria-pressed="true"] { color: var(--fill-ink); background: color-mix(in srgb, var(--t) var(--fill), var(--deep)); border-color: var(--t); }
  .clear { font: inherit; font-size: 12px; font-weight: 700; color: var(--accent); background: none; border: 0; padding: 2px 6px; cursor: pointer; text-decoration: underline; text-underline-offset: 2px; }
  main { max-width: 1400px; margin: 0 auto; padding: 16px; }
  .help { margin: 0 0 14px; max-width: 780px; }
  .help-lead { margin: 0; font-weight: 600; }
  .help details { margin-top: 4px; }
  .help summary { display: list-item; cursor: pointer; color: var(--accent); font-weight: 700; width: fit-content; max-width: 100%; padding: 4px 2px; }
  .help summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 4px; }
  .help-body { display: grid; gap: 14px; margin-top: 6px; padding: 14px 16px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel); color: var(--muted); }
  .help-topic { display: grid; gap: 6px; min-width: 0; }
  .help-topic h2 { margin: 0; color: var(--ink); font-size: 15px; }
  .help-body p, .help-body ul, .help-body dl { margin: 0; }
  .help-body ul { display: grid; gap: 4px; padding-left: 20px; }
  .help-body strong { color: var(--ink); }
  .help-formulas { padding: 4px 10px; border-radius: 6px; background: color-mix(in srgb, var(--accent) 9%, var(--panel)); color: var(--ink); font-variant-numeric: tabular-nums; }
  .help-formulas > div { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2.25fr); gap: 8px; padding: 5px 0; }
  .help-formulas > div + div { border-top: 1px solid var(--line); }
  .help-formulas dt { font-weight: 750; }
  .help-formulas dd { margin: 0; }
  .help-reference { padding-top: 9px; border-top: 1px solid var(--line); font-size: 13px; }
  .help-reference a { color: var(--accent); text-underline-offset: 2px; }
  @media (max-width: 600px) {
    .help-body { padding: 12px; }
    .help-formulas > div { grid-template-columns: minmax(0, 1fr); gap: 1px; }
  }
  /* overflow: clip (not hidden) keeps the rounded corners without breaking the sticky tier letter. */
  .row { display: grid; grid-template-columns: 84px 1fr; border: 1px solid var(--line); border-radius: 12px; overflow: clip; background: var(--panel); margin-bottom: 12px; }
  .label { background: var(--tier); color: #1b1b1b; padding: 14px 8px; }
  /* The tier letter follows the reader down a long row, below the sticky header. */
  .label-in { position: sticky; top: calc(var(--head-h, 0px) + 14px); display: flex; flex-direction: column; align-items: center; gap: 2px; }
  .label b { font-size: 34px; line-height: 1; font-weight: 900; }
  .label span { font-size: 11px; font-weight: 700; opacity: .8; text-align: center; }
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 8px; padding: 10px; align-content: start; }
  .empty { padding: 18px; color: var(--muted); }
  /* align-content: start keeps the card's rows packed when a taller neighbour stretches it. */
  .tip { position: fixed; z-index: 100; max-width: min(300px, calc(100vw - 16px)); padding: 6px 9px; border-radius: 6px; font-size: 12px; font-weight: 500; line-height: 1.4; text-wrap: pretty; color: var(--fill-ink); background: var(--deep); box-shadow: 0 0 0 1px rgb(255 255 255 / .08), 0 6px 16px rgb(0 0 0 / .28); pointer-events: none; white-space: pre-line; }
  .tip[hidden] { display: none; }
  .card { display: grid; grid-template-columns: 68px 1fr; gap: 4px 10px; align-content: start; padding: 8px; border: 1px solid var(--line); border-radius: 10px; background: var(--card); color: inherit; text-decoration: none; min-width: 0; }
  .sprite { grid-row: span 3; width: 68px; height: 68px; align-self: start; }
  /* PokeAPI sprites are 96 px with a wide empty border, and the drawing goes from ~30 px (Pichu) to the whole
     file (Mega Charizard X). fitSprite measures the drawing: 1:1 when it fits the box, scaled down when not. */
  .pic { position: relative; display: block; overflow: hidden; }
  .pic img { position: absolute; left: 50%; top: 50%; width: 96px; height: 96px; margin: -48px 0 0 -48px; max-width: none; image-rendering: pixelated; pointer-events: none; }
  .pic img.fit { margin: 0; }
  a.name { color: inherit; text-decoration: none; }
  a.name:hover, a.name:focus-visible { text-decoration: underline; }
  .top { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
  .name { font-weight: 800; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dex { color: var(--muted); font-size: 11px; }
  .why-button { position: relative; flex: none; width: 19px; height: 22px; padding: 0; border: 0; border-radius: 6px; color: var(--muted); background: transparent; font: inherit; cursor: pointer; }
  .why-button::before { content: ''; position: absolute; inset: -9px -2px; }
  .why-button:hover, .why-button:focus-visible { color: var(--ink); }
  .why-button:focus-visible { outline: 2px solid var(--accent); }
  .why-button:active { scale: .96; }
  .hunt-why { inset: auto; margin: 0; border: 0; pointer-events: auto; }
  .hunt-why p { margin: 0; }
  .hunt-why p + p { margin-top: 4px; }
  @media (pointer: coarse) { .why-button { width: 32px; } .why-button::before { inset: -11px -4px; } }
  .score { margin-left: auto; font-weight: 800; font-variant-numeric: tabular-nums; }
  .tags { display: flex; flex-wrap: wrap; gap: 4px; }
  .tags .dex { margin-left: auto; align-self: center; }
  .type { border-radius: 4px; padding: 0 6px; font-size: 10px; font-weight: 800; text-transform: uppercase; color: var(--fill-ink); background: color-mix(in srgb, var(--t) var(--fill), var(--deep)); }
  .tag { border-radius: 4px; padding: 0 6px; font-size: 10px; font-weight: 800; background: #ece6fb; color: #4d2d93; }
  .moves { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 1fr; gap: 3px; font-size: 12px; }
  /* Each move on the deepened color of its type (--mt), always with the same light ink. */
  .mv { display: inline-flex; align-items: center; gap: 4px; max-width: 100%; font: inherit; font-weight: 700; color: var(--fill-ink); text-align: left; border: 0; cursor: pointer; min-width: 0; padding: 2px 6px; border-radius: 5px; background: color-mix(in srgb, var(--mt, var(--muted)) var(--fill), var(--deep)); white-space: nowrap; }
  .mv-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .mv:hover { background: color-mix(in srgb, var(--mt, var(--muted)) calc(var(--fill) + 12%), var(--deep)); }
  .mv:focus-visible, .sort:focus-visible, .x:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  /* HM (blue) and TM (green) chips on top of the type color; the light ring separates them from any type. */
  .mv-tag { flex: none; margin-left: auto; padding: 0 4px; border-radius: 3px; font-size: 9px; font-weight: 800; line-height: 14px; letter-spacing: .02em; color: #fff; box-shadow: 0 0 0 1px rgb(255 255 255 / .5); }
  .mv-tag.hm { background: #1746a2; }
  .mv-tag.tm { background: #15703a; }
  .tablewrap { border: 1px solid var(--line); border-radius: 12px; background: var(--panel); overflow-x: auto; }
  table.mvt { width: 100%; border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; }
  .mvt th, .mvt td { padding: 6px 8px; text-align: right; white-space: nowrap; border-bottom: 1px solid var(--line); }
  .mvt th:first-child, .mvt td:first-child, .mvt th:last-child, .mvt td:last-child { text-align: left; }
  .mvt th { font-size: 11px; text-transform: uppercase; letter-spacing: .02em; color: var(--muted); }
  .mvt tbody tr:nth-child(even) { background: color-mix(in srgb, var(--line) 22%, transparent); }
  .sort { font: inherit; color: inherit; text-transform: inherit; letter-spacing: inherit; background: none; border: 0; padding: 4px 0; cursor: pointer; }
  .sort::after { content: " ↕"; opacity: .35; }
  th[aria-sort="ascending"] .sort, th[aria-sort="descending"] .sort { color: var(--accent); }
  th[aria-sort="ascending"] .sort::after { content: " ↑"; opacity: 1; }
  th[aria-sort="descending"] .sort::after { content: " ↓"; opacity: 1; }
  .mvt .mv { font-weight: 800; padding: 2px 6px; margin-right: 4px; }
  .mvt .cat { color: var(--muted); font-size: 11px; }
  .tier { display: inline-block; min-width: 1.6em; margin-right: 4px; padding: 0 4px; border-radius: 4px; text-align: center; font-weight: 900; color: #1b1b1b; background: var(--tier); }
  .muted { color: var(--muted); }
  dialog { width: min(560px, calc(100vw - 32px)); max-height: calc(100vh - 32px); padding: 0; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); color: var(--ink); }
  dialog::backdrop { background: rgb(5 10 25 / .5); }
  .dlg-head { display: flex; align-items: center; gap: 8px; padding: 12px 14px; border-bottom: 1px solid var(--line); }
  .dlg-head h2 { margin: 0 auto 0 0; font-size: 18px; }
  .x { font: inherit; font-size: 20px; line-height: 1; color: inherit; background: none; border: 1px solid var(--line); border-radius: 8px; min-width: 36px; min-height: 36px; cursor: pointer; }
  .dlg-body { padding: 12px 14px 16px; }
  .dlg-body p { margin: 0 0 12px; }
  .facts { display: grid; grid-template-columns: max-content 1fr; gap: 4px 14px; margin: 0 0 12px; font-size: 13px; }
  .facts dt { color: var(--muted); }
  .facts dd { margin: 0; font-variant-numeric: tabular-nums; }
  .users { font-size: 13px; }
  .users b { display: block; margin-top: 6px; }
  .was { border-radius: 4px; padding: 0 6px; font-size: 10px; font-weight: 800; color: #1b1b1b; background: var(--tier); }
  .notice { margin: 0 0 14px; padding: 8px 12px; max-width: 900px; border-radius: 8px; background: var(--tm-bg); color: var(--tm-ink); font-weight: 600; }
  .meta { grid-column: 1 / -1; font-size: 11.5px; color: var(--muted); }
  /* General list: one cell per list (icon, name, tier letter in its color); a click opens that list. */
  .sections { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
  .sec { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 32px; padding: 4px 8px; font: inherit; font-size: 11px; font-weight: 700; color: inherit; border: 1px solid var(--line); border-radius: 6px; background: transparent; cursor: pointer; min-width: 0; transition: border-color 150ms ease-out, scale 120ms ease-out; }
  .sec:hover { border-color: var(--muted); }
  .sec:active, .tabs button:active { scale: 0.96; }
  .tabs button { transition: background-color 150ms ease-out, color 150ms ease-out, scale 120ms ease-out; }
  .sec:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .sec svg { width: 14px; height: 14px; color: var(--muted); }
  .sec-tier { min-width: 18px; padding: 0 4px; border-radius: 4px; font-weight: 800; text-align: center; color: #1b1b1b; background: var(--tier); }
  .levels { grid-column: 1 / -1; font-size: 11px; color: var(--muted); }
  .levels summary { display: flex; align-items: center; gap: 8px; min-height: 22px; cursor: pointer; list-style: none; border-radius: 6px; }
  .levels summary:hover { color: var(--ink); }
  .levels summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .levels summary::-webkit-details-marker { display: none; }
  .levels summary::after { content: '▸'; margin-left: auto; }
  .levels[open] summary::after { content: '▾'; }
  .lv-types { display: inline-flex; gap: 2px; vertical-align: 1px; }
  .lv-types i { width: 8px; height: 8px; border-radius: 2px; background: var(--t); }
  .strong { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 0; font-size: 11px; color: var(--muted); }
  .strong > span:first-child { margin-right: 8px; }
  .strong .lv-types { padding: 0 8px; }
  .strong .lv-types + .lv-types { border-left: 1px solid var(--line); }
  .strong .lv-types i { width: 10px; height: 10px; }
  .lv-rows { display: grid; gap: 4px; margin: 3px 0 0; }
  .lv-row { display: grid; grid-template-columns: 48px minmax(0, 1fr); align-items: start; gap: 4px; padding-top: 3px; border-top: 1px solid var(--line); font-variant-numeric: tabular-nums; }
  .lv-n { padding-top: 6px; }
  .lv-options { min-width: 0; margin: 0; }
  .lv-empty { padding: 6px 0; }
  .lv-option { display: grid; grid-template-columns: 40px minmax(0, 1fr); align-items: center; column-gap: 3px; padding: 1px 0; }
  .lv-option .mon-ic { grid-row: span 2; }
  .lv-place { overflow-wrap: anywhere; color: var(--ink); }
  .lv-rate { font-variant-numeric: tabular-nums; }
  .lv-rate span { white-space: nowrap; }
  /* Boss tab: which legendary boss (pedido do usuário, 2026-12-05). */
  .boss-pick { margin: 0 0 14px; max-width: 1100px; }
  .boss-pick-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; margin: 0 0 8px; }
  .boss-pick-head > span { color: var(--muted); font-size: 12px; }
  #boss-groups button[aria-pressed="true"] { background: color-mix(in srgb, var(--accent) 16%, var(--panel)); color: var(--accent); }
  @media (max-width: 600px) { #boss-groups { width: 100%; } #boss-groups button { flex: 1; padding: 8px 6px; white-space: normal; } }
  .boss-list { display: flex; flex-wrap: wrap; gap: 6px; }
  .boss-btn { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 3px 10px 3px 6px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); color: inherit; font: inherit; font-size: 13px; text-align: left; cursor: pointer; }
  .boss-btn:hover { border-color: color-mix(in srgb, var(--accent) 50%, var(--line)); }
  .boss-btn:active { transform: scale(0.96); }
  .boss-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .boss-btn[aria-pressed="true"] { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 16%, var(--panel)); color: var(--accent); }
  .boss-btn.all { padding-left: 10px; }
  .boss-btn b { display: block; font-weight: 700; line-height: 1.15; }
  .boss-btn small { display: block; color: var(--muted); font-size: 11px; font-variant-numeric: tabular-nums; }
  .boss-btn .mon-ic { margin: 0; }
  .boss-info { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin-top: 10px; padding: 8px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); font-size: 13px; }
  .boss-info .who { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; }
  .boss-info .fact { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .boss-info .fact b { color: var(--ink); }
  @media (max-width: 600px) {
    .boss-list { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 4px; }
    .boss-btn { flex: none; }
  }
  .mon-ic { display: inline-block; flex: none; width: 40px; height: 30px; margin: -4px -2px; background: no-repeat center / 40px 30px; image-rendering: pixelated; }
  [data-mode] svg { width: 14px; height: 14px; margin-right: 6px; vertical-align: -2px; }
  .meta b { color: var(--ink); }
  .price { font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .price b { color: var(--ink); font-size: 13px; }
  .farm-cards { grid-template-columns: repeat(auto-fill, minmax(min(100%, 255px), 1fr)); align-items: start; }
  .farm { grid-template-columns: 56px minmax(0, 1fr); gap: 10px; padding: 10px; }
  .farm .sprite { width: 56px; height: 56px; grid-row: auto; }
  .farm-heading { align-self: center; min-width: 0; }
  .farm-heading h3 { margin: 0; font-size: 16px; }
  .farm-evolutions { color: var(--muted); font-size: 12px; }
  .farm-hunts { grid-column: 1 / -1; display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
  .farm-hunt { padding: 8px; border-radius: 7px; background: color-mix(in srgb, var(--panel) 55%, var(--card)); line-height: 1.35; }
  .farm-hunt.best { background: color-mix(in srgb, var(--accent) 13%, var(--card)); }
  .farm-hunt-top { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: baseline; }
  .farm-hunt-top strong { font-size: 15px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .farm-meta, .farm-facts { color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; }
  .farm-meta { margin: 2px 0 5px; }
  .farm-target { display: grid; gap: 1px; margin-top: 5px; font-size: 12px; }
  .farm-target small { color: var(--muted); font-size: inherit; }
  .farm-more { grid-column: 1 / -1; }
  .farm-more summary { padding: 4px 2px; min-height: 32px; font-size: 12px; font-weight: 700; color: var(--accent); cursor: pointer; }
  .farm-more summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; border-radius: 4px; }
  [hidden] { display: none !important; }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  footer { color: var(--muted); font-size: 12px; line-height: 1.5; padding: 4px 16px 24px; max-width: 1400px; margin: 0 auto; }
  footer > p { margin: 0; max-width: 900px; }
  footer a { color: var(--accent); }
  .warn { grid-column: 1 / -1; margin: 4px 0 0; font-size: 12px; }
  .warn summary { width: max-content; max-width: 100%; padding: 1px 8px; border-radius: 6px; background: var(--A); color: #3a2200; font-weight: 700; cursor: pointer; }
  .warn summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .warn p { margin: 4px 0 0; padding: 6px 8px; border-radius: 6px; background: var(--A); color: #3a2200; font-weight: 600; text-wrap: pretty; }
  /* Sugestão de hunt (revisão de 2026-12-03, mesmo princípio da barra de filtros): o Pokémon num painel à
     esquerda, preso ao rolar; à direita, a barra do resultado (região, níveis acima, ordem) e as hunts. */
  .hunt-wrap { display: grid; grid-template-columns: 340px minmax(0, 1fr); gap: 16px; align-items: start; }
  .hunt-side { position: sticky; top: calc(var(--head-h, 0px) + 12px); max-height: calc(100vh - var(--head-h, 0px) - 24px); overflow: auto; display: grid; padding: 0 12px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); }
  .hunt-main { min-width: 0; }
  .hunt-mon { display: grid; grid-template-columns: 80px 1fr; gap: 2px 12px; align-items: center; }
  .hunt-mon .hm-pic { width: 80px; height: 80px; grid-row: span 2; }
  .hunt-mon h2 { margin: 0 0 4px; font-size: 17px; font-weight: 800; }
  .hunt-mon .hm-types { display: flex; gap: 4px; }
  .hunt-mon .type { font-size: 10px; }
  .hunt-mon p { grid-column: 1 / -1; margin: 4px 0 0; font-size: 12px; color: var(--muted); }
  .hunt-mon .hm-note:empty { display: none; }
  .hunt-mon .hm-note { color: var(--ink); }
  .hunt-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .hunt-tools .btn-soft { flex: 1 1 0; }
  .hunt-status { margin: 0; font-size: 12px; color: var(--muted); flex: 1 1 100%; }
  .hunt-status:empty { display: none; }
  .hunt-sec + .hunt-sec { border-top: 1px solid var(--line); }
  .hunt-sec > summary { display: flex; align-items: center; gap: 8px; min-height: 40px; padding: 4px 2px; color: var(--ink); font-size: 13px; font-weight: 750; cursor: pointer; list-style: none; }
  .hunt-sec > summary::-webkit-details-marker { display: none; }
  .hunt-sec > summary::after { content: ''; flex: none; width: 7px; height: 7px; margin: 0 4px 0 auto; border: solid currentColor; border-width: 0 2px 2px 0; transform: rotate(-45deg); }
  .hunt-sec[open] > summary::after { transform: translateY(-2px) rotate(45deg); }
  .hunt-sec > summary:hover { color: var(--accent); }
  .hunt-sec > summary:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; border-radius: 5px; }
  .hunt-sec-meta { min-width: 0; margin-left: auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted); font-size: 12px; font-weight: 500; font-variant-numeric: tabular-nums; }
  .hunt-sec:not([open]) > summary::after { margin-left: 0; }
  .hunt-sec[open] > summary .hunt-sec-meta { display: none; }
  .hunt-sec-body { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; padding: 2px 0 12px; }
  .hunt-sec-body > .wide, .hunt-sec-body > .hunt-mon, .hunt-sec-body > .hunt-tools, .hunt-sec-body.moves-pick > select { grid-column: 1 / -1; }
  .hf { display: grid; gap: 4px; font-size: 12px; color: var(--muted); min-width: 0; }
  .hunt-side input:not([type="checkbox"]), .hunt-side select { font: inherit; font-size: 14px; color: var(--ink); background: var(--bg); border: 1px solid var(--line); border-radius: 8px; padding: 6px 8px; min-height: 36px; width: 100%; min-width: 0; }
  .hunt-side input:focus-visible, .hunt-side select:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .hf.check { display: flex; align-items: center; gap: 6px; align-self: end; min-height: 36px; color: var(--ink); font-size: 13px; }
  .hunt-species-control { display: flex; align-items: center; min-height: 44px; background: var(--bg); border: 1px solid var(--line); border-radius: 8px; }
  .hunt-species-control:focus-within { outline: 2px solid var(--accent); outline-offset: 1px; }
  .hunt-species-control img { flex: none; width: 40px; height: 30px; image-rendering: pixelated; }
  .hunt-side .hunt-species-control input { flex: 1; align-self: stretch; border: 0; padding: 6px 8px; background: transparent; outline: 0; border-radius: 0; }
  .hunt-species-toggle { align-self: stretch; flex: none; display: grid; place-items: center; width: 42px; padding: 0; border: 0; border-left: 1px solid var(--line); border-radius: 0 7px 7px 0; background: transparent; color: var(--muted); cursor: pointer; }
  .hunt-species-toggle:hover { background: var(--panel); color: var(--ink); }
  .hunt-species-toggle svg { width: 16px; height: 16px; }
  .hunt-species-toggle[aria-expanded="true"] svg { transform: rotate(180deg); }
  .hunt-species-menu { padding: 3px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); }
  .hunt-species-list { max-height: 216px; overflow: auto; overscroll-behavior: contain; }
  .hunt-species-option { display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; align-items: center; gap: 6px; min-height: 40px; padding: 2px 8px 2px 2px; border-radius: 5px; color: var(--ink); font-size: 14px; cursor: pointer; }
  .hunt-species-option img { width: 40px; height: 30px; image-rendering: pixelated; }
  .hunt-species-option small { color: var(--muted); font-size: 11px; font-variant-numeric: tabular-nums; }
  .hunt-species-option:hover, .hunt-species-option[aria-selected="true"] { background: color-mix(in srgb, var(--accent) 16%, var(--bg)); }
  .hunt-species-option[aria-selected="true"] { outline: 1px solid var(--accent); outline-offset: -1px; }
  .hunt-species-empty { margin: 0; padding: 8px; }
  /* Stats (pedido do usuário, 2026-12-04): editable, for when the print was read wrong. Calculated values
     look normal; numbers typed or read from the sheet get the accent border, and a button goes back. */
  .hunt-sec-body.stats-pick, .hunt-sec-body.ivs { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .stats-pick input { font-weight: 800; font-variant-numeric: tabular-nums; }
  #hunt-stats.exact input { border-color: var(--accent); }
  .stats-pick .stat-note { grid-column: 1 / -1; margin: 0; font-size: 12px; color: var(--muted); }
  .stats-pick .btn-soft { grid-column: 1 / -1; justify-self: start; }
  /* Result toolbar: filters on the left, order on the right, the count at the end. */
  .hunt-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 12px; }
  .hunt-sort { margin-left: auto; display: flex; align-items: center; gap: 8px; }
  .hunt-bar .hunt-count { flex: 1 1 100%; margin: 0; font-size: 12px; color: var(--muted); }
  .hunt-name small { display: block; color: var(--muted); font-size: 12px; }
  .hunt-name .game { display: inline-block; margin-left: 6px; border-radius: 4px; padding: 0 5px; font-size: 10px; font-weight: 800; color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, var(--panel)); }
  /* Shiny S/A na hunt (pedido do usuário, 2026-12-03): uma linha pequena abaixo do lugar, com a letra da
     tier na cor dela e o tempo até capturar; detalhes no title. */
  .hunt-shiny { display: flex; flex-wrap: wrap; gap: 2px 8px; margin-top: 2px; font-size: 11px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .hunt-shiny span { white-space: nowrap; }
  .hunt-shiny .tier { min-width: 1.4em; margin: 0 3px 0 0; font-size: 10px; }
  .hunt-shiny .sh-name { color: var(--ink); font-weight: 700; }
  .hunt-pick .hunt-shiny { grid-column: 1 / -1; margin-top: 6px; }
  @media (max-width: 1000px) {
    .hunt-wrap { grid-template-columns: 1fr; }
    .hunt-side { position: static; max-height: none; overflow: visible; }
  }
  @media (max-width: 600px) {
    .hunt-sec > summary, .hunt-species-option { min-height: 44px; }
    .hunt-bar > select { flex: 1 1 140px; min-width: 0; }
    .hunt-sort { margin-left: 0; flex: 1 1 100%; }
    .hunt-sort select { flex: 1; }
  }
  .hunt-summary p { margin: 0 0 8px; font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .hunt-summary .hunt-gain { color: var(--ink); font-weight: 700; }
  .hunt-table tr.risky td { color: var(--muted); }
  .hunt-table tr.hunt-sep td { padding: 14px 8px 6px; font-size: 12px; font-weight: 700; text-align: left; white-space: normal; color: var(--ink); background: transparent; border-bottom: 2px solid var(--line); }
  .hunt-picks .hunt-none { grid-column: 1 / -1; margin: 0; padding: 10px 12px; border-radius: 10px; font-size: 13px; background: color-mix(in srgb, var(--D) 14%, transparent); }
  .hunt-table td:nth-child(n+2):nth-child(-n+8) { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .btn-soft { font: inherit; font-size: 13px; font-weight: 700; color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, transparent); border: 1px solid color-mix(in srgb, var(--accent) 35%, transparent); border-radius: 8px; padding: 7px 12px; min-height: 36px; cursor: pointer; }
  .btn-soft:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .hunt-picks { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; margin: 0 0 16px; }
  .hunt-pick { position: relative; display: grid; grid-template-columns: 72px 1fr; gap: 2px 12px; align-content: start; padding: 12px; border: 1px solid var(--line); border-radius: 12px; background: var(--card); }
  .hunt-pick .hp-pic { grid-row: span 3; width: 72px; height: 72px; align-self: center; }
  .hunt-pick .hp-tag { grid-column: 1 / -1; justify-self: start; margin-bottom: 4px; border-radius: 6px; padding: 1px 8px; font-size: 11px; font-weight: 800; text-transform: uppercase; color: #fff; background: var(--accent); }
  .hunt-pick h3 { margin: 0; font-size: 15px; font-weight: 800; }
  .hunt-pick .hp-place { margin: 0; font-size: 12px; color: var(--muted); }
  .hunt-pick dl { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 8px 0 0; }
  .hunt-pick dt { font-size: 11px; color: var(--muted); }
  .hunt-pick dd { margin: 0 0 2px; font-size: 15px; font-weight: 800; font-variant-numeric: tabular-nums; }
  .hunt-pick .hp-why { grid-column: 1 / -1; margin: 6px 0 0; font-size: 12px; color: var(--muted); }
  .hunt-h { margin: 0 0 8px; font-size: 14px; font-weight: 800; }
  /* Best moveset (pedido do usuário, 2026-12-06): options and button under the move selects; the result is a
     card above the highlights, with the moves (type colors, where each comes from) and the gain. */
  .moveset-find { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 0 12px; margin-top: 4px; }
  .moveset-find .side-label { flex: 1 1 100%; font-size: 12px; color: var(--muted); }
  .moveset-find .hf.check { min-height: 32px; align-self: center; }
  .moveset-find .btn-soft { flex: 1 1 100%; margin-top: 4px; }
  .moveset-find .btn-soft:disabled { cursor: progress; opacity: .75; }
  .hunt-moveset { display: grid; gap: 8px; margin: 0 0 16px; padding: 12px; border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--line)); border-radius: 12px; background: var(--card); }
  .hunt-moveset .hms-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
  .hunt-moveset .hp-tag { border-radius: 6px; padding: 1px 8px; font-size: 11px; font-weight: 800; text-transform: uppercase; color: #fff; background: var(--accent); }
  .hunt-moveset .hms-moves { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 8px; }
  .hunt-moveset .hms-move { display: grid; gap: 2px; min-width: 0; font-size: 12px; }
  .hunt-moveset .hms-move small { font-size: 11px; color: var(--muted); }
  .hunt-moveset p { margin: 0; font-size: 13px; font-variant-numeric: tabular-nums; }
  .hunt-moveset .hms-note { font-size: 12px; color: var(--muted); }
  .hunt-table .hunt-name { display: flex; align-items: center; gap: 8px; }
  .hunt-table .hunt-name img { width: 40px; height: 30px; image-rendering: pixelated; flex: none; }
  .update { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-bottom: 10px; color: var(--ink); }
  .update .btn { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 7px 12px; border-radius: 8px; background: var(--accent); color: #fff; font-weight: 700; text-decoration: none; }
  .update .btn:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
  @media (max-width: 760px) {
    .mvt thead { display: none; }
    .mvt, .mvt tbody, .mvt tr, .mvt td { display: block; }
    .mvt tr { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 12px; padding: 10px 12px; border-bottom: 1px solid var(--line); }
    .mvt td { padding: 0; border: 0; text-align: left; white-space: normal; }
    .mvt td::before { content: attr(data-label) " "; color: var(--muted); font-size: 11px; }
    .mvt td:first-child { grid-column: 1 / -1; margin-bottom: 4px; }
    .mvt td:first-child::before { content: none; }
  }
  @media (max-width: 600px) {
    header { position: static; }
    .bar { padding-top: 10px; }
    h1 { width: 100%; }
    .tabs { width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 1px; background: var(--line); }
    .tabs button { padding: 8px 10px; min-height: 44px; font-size: 14px; background: var(--panel); }
    .tabs button + button { border-left: 0; }
    .tabs-main button:last-child { grid-column: 1 / -1; }
    .filters input[type="search"] { width: 100%; }
    /* Two filters per line, filling the width. */
    .filters > .fbtn, .filters > select { flex: 1 1 140px; }
    .fbtn .flabel { margin-right: auto; }
    .side { margin-left: 0; }
    .row { grid-template-columns: 1fr; }
    /* On a phone the tier bar sticks to the top of the screen while its cards scroll. */
    .label { position: sticky; top: 0; z-index: 2; padding: 6px 12px; }
    .label-in { position: static; flex-direction: row; align-items: baseline; gap: 10px; }
    .label b { font-size: 24px; }
  }
</style>
<style>${leagueCss}</style>
</head>
<body>
<header>
  <div class="bar">
    <h1>pokeAFK Tools <small id="count"></small></h1>
    <nav class="seg tabs tabs-main" aria-label="Seções">
      <button type="button" id="tier-tab" aria-controls="tier-tabs" aria-expanded="true" aria-pressed="true">Tier list</button>
      <button type="button" data-mode="farm" aria-pressed="false">Farms de shiny</button>
      <button type="button" data-mode="hunt" aria-pressed="false">Sugestão de hunt</button>
      <button type="button" data-mode="league" aria-pressed="false">Guia da Liga</button>
      <button type="button" data-mode="moves" aria-pressed="false">Golpes</button>
    </nav>
  </div>
  <nav class="bar subtabs" id="tier-tabs" aria-label="Tier list">
    <div class="seg tabs">
      <button type="button" data-mode="general" aria-pressed="true">Geral</button>
      <button type="button" data-mode="pve" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>Hunt (XP e ₽)</button>
      <button type="button" data-mode="boss" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/></svg>Boss</button>
      <button type="button" data-mode="pvp" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M9.5 17.5L21 6V3h-3L6.5 14.5M11 19l-6-6M8 16l-4 4M5 21l-2-2"/></svg>Competitivo</button>
    </div>
  </nav>
</header>
<div class="tools">
  <div class="bar filters">
    <input type="search" id="search" placeholder="Buscar Pokémon" aria-label="Buscar">
    <button type="button" class="fbtn" id="types-btn" popovertarget="types-pop"><span class="flabel">Tipo</span><span class="fcount" hidden></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
    <button type="button" class="fbtn" id="vs-btn" popovertarget="vs-pop"><span class="flabel">Forte contra</span><span class="fcount" hidden></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
    <select id="clan" aria-label="Clã">
      <option value="">Todos os clãs</option>
      ${Object.entries(clans).map(([id, clan]) => `<option value="${id}">${clan.name}</option>`).join('')}
    </select>
    <select id="region" aria-label="Região" hidden>
      <option value="">Todas as regiões</option>
      ${Object.entries(REGION_NAMES).map(([id, name]) => `<option value="${id}">${name}</option>`).join('')}
    </select>
    <select id="role" aria-label="Perfil">
      <option value="">Todos os perfis</option>
      <option value="physical">Físico</option>
      <option value="special">Especial</option>
      <option value="mixed">Misto</option>
      <option value="support">Suporte</option>
    </select>
    <select id="category" aria-label="Categoria">
      <option value="normal">Espécies normais</option>
      <option value="special">Lendários e Megas</option>
      <option value="all">Todas</option>
    </select>
    <select id="mvkind" aria-label="Categoria do golpe" hidden>
      <option value="">Todos os golpes</option>
      <option value="damage">Golpes de dano</option>
      <option value="physical">Físicos</option>
      <option value="special">Especiais</option>
      <option value="status">Status</option>
    </select>
    <select id="mvorigin" aria-label="Origem do golpe" hidden>
      <option value="">Qualquer origem</option>
      <option value="level">Por nível</option>
      <option value="HM">HM</option>
      <option value="TM">TM</option>
    </select>
    <div class="side">
      <div class="side" id="moveset-wrap"><span class="side-label" id="moveset-label">Golpes</span>
      <div class="seg" role="group" aria-labelledby="moveset-label" id="moveset">
        <button type="button" data-moves="base" aria-pressed="true" title="Lista original: golpes por nível e HMs da Loja de Celadon">Sem TMs</button>
        <button type="button" data-moves="tm" aria-pressed="false" title="Lista à parte: também conta as TMs">Com TMs</button>
      </div>
      </div>
      <div class="side" id="mvsort-wrap" hidden><span class="side-label">Ordenar</span>
      <select id="mvsort" aria-label="Ordenar golpes">
        <option value="hunt">Melhor para caçar</option>
        <option value="pvp">Melhor no PvP</option>
        <option value="tiles">Maior área</option>
        <option value="reach">Maior alcance</option>
        <option value="damage">Maior dano</option>
        <option value="dps">Maior DPS</option>
        <option value="name">Nome</option>
      </select>
      </div>
    </div>
  </div>
  <div class="bar applied" id="applied" aria-label="Filtros ligados" role="region" hidden></div>
  <div class="pop" id="types-pop" popover>
    <div class="pop-head"><b id="types-title">Tipo do Pokémon</b><button type="button" class="clear" data-clear="types">Limpar</button></div>
    <p class="pop-hint" id="types-hint">Mostra quem tem algum dos tipos marcados.</p>
    <div class="pop-grid" id="types-grid" role="group" aria-labelledby="types-title"></div>
  </div>
  <div class="pop" id="vs-pop" popover>
    <div class="pop-head"><b id="vs-title">Forte contra</b><button type="button" class="clear" data-clear="vs">Limpar</button></div>
    <p class="pop-hint">Quem tem golpe de dano que bate 2× ou mais. Até 2 tipos: com 2, conta o par (um Pokémon Dragão/Voador, por exemplo).</p>
    <div class="pop-grid" id="vs-grid" role="group" aria-labelledby="vs-title"></div>
  </div>
</div>
<main>
  <p class="notice" id="notice" hidden>Lista à parte, com as TMs: os movesets também contam as TMs que cada espécie aprende (em verde), que só saem ao acaso da TM Box. Notas e tiers são calculados só entre as builds com TMs; o selo "sem TMs" mostra a tier da lista original quando ela muda.</p>
  <section class="boss-pick" id="boss-pick" aria-labelledby="boss-pick-title" hidden>
    <div class="boss-pick-head"><b id="boss-pick-title">Contra qual chefe?</b><div class="seg" role="group" aria-label="Tipo de luta" id="boss-groups"></div><span id="boss-group-lead"></span></div>
    <div class="boss-list" id="boss-list" role="group" aria-labelledby="boss-pick-title"></div>
    <div class="boss-info" id="boss-info" hidden></div>
  </section>
  <div class="help"></div>
  ${helpTemplates}
  <div id="rows"></div>
  <section id="league" aria-label="Guia da Liga" hidden></section>
</main>
<dialog id="move-dialog" aria-labelledby="move-title">
  <div class="dlg-head"><h2 id="move-title"></h2><button type="button" class="x" data-close aria-label="Fechar">×</button></div>
  <div class="dlg-body" id="move-body"></div>
</dialog>
<footer>
  <div class="update">
    <span>Dados do jogo: <code>${snapshot.assets?.[0]?.split('/').pop() ?? '?'}</code>, recalculado em ${data.generated}.${lastUpdate ? ` Última atualização de balanceamento: <a href="${REPO}/blob/main/${lastUpdate.report}">${lastUpdate.date}</a> (${lastUpdate.tierChanges} mudanças de tier ou moveset).` : ''} Regras: <a href="${REPO}/blob/main/referencia/regras.md">como a lista é feita</a>.</span>
    <a class="btn" href="${REPO}/actions/workflows/atualizar-tierlist.yml" title="Abre o GitHub Actions (botão Run workflow)&#10;Baixa a Poképédia e recalcula a lista&#10;Só quem mantém o repositório pode rodar&#10;A lista já se atualiza sozinha todo dia" target="_blank" rel="noopener">↻ Atualizar com a Poképédia</a>
  </div>
  <p>Gerado em ${data.generated} com dados da Poképédia e referências da Smogon (Gen 3). Sem TMs (lista original): golpes por nível da linha evolutiva e HMs da Loja de Celadon (em azul). Com TMs (lista à parte): também as TMs compatíveis (em verde). Uma HM ou TM só entra no moveset quando ganha mais de 3% do melhor golpe gratuito. Regras e dados do modelo na pasta referencia/ do repositório. Clique no nome de um Pokémon para abrir a página dele na Poképédia e num golpe para ver a descrição.</p></footer>
<script>
const DATA = ${JSON.stringify(data)};
// Pokémon images from PokeAPI/sprites: art (shiny apart) and the Gen 7 icons (40×30).
const SPRITES = ${JSON.stringify(SPRITES)};
const POKEAPI_MEGA = ${JSON.stringify(POKEAPI_MEGA)};
const pokeapiId = id => POKEAPI_MEGA[id] || String(id).split('-')[0];
const sprite = (id, shiny) => SPRITES + (shiny ? 'shiny/' : '') + pokeapiId(id) + '.png';
const iconUrl = id => SPRITES + 'versions/generation-vii/icons/' + pokeapiId(id) + '.png';
// Fits a sprite's drawing into its box (.pic, size px): reads the pixels once per file (GitHub sends
// Access-Control-Allow-Origin: *), keeps 1:1 when the drawing fits and scales it down when it does not.
const spriteBoxes = new Map();
const fitCanvas = document.createElement('canvas');
function measureSprite(img) {
  if (spriteBoxes.has(img.src)) return spriteBoxes.get(img.src);
  const w = img.naturalWidth, h = img.naturalHeight;
  fitCanvas.width = w; fitCanvas.height = h;
  const g = fitCanvas.getContext('2d', { willReadFrequently: true });
  g.clearRect(0, 0, w, h); g.drawImage(img, 0, 0);
  let data;
  try { data = g.getImageData(0, 0, w, h).data; } catch { return null; } // pixels not readable: keep it centered
  let left = w, top = h, right = -1, bottom = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (data[(y * w + x) * 4 + 3] < 16) continue;
    if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y;
  }
  const box = right < 0 ? null : { w, h, left, top, width: right - left + 1, height: bottom - top + 1 };
  spriteBoxes.set(img.src, box);
  return box;
}
function fitSprite(img, size) {
  img.crossOrigin = 'anonymous';
  img.addEventListener('load', () => {
    const box = measureSprite(img);
    if (!box) return;
    const scale = Math.min(1, size / Math.max(box.width, box.height));
    const place = value => (scale === 1 ? Math.round(value) : value) + 'px';
    img.style.width = place(box.w * scale); img.style.height = place(box.h * scale);
    img.style.left = place(size / 2 - (box.left + box.width / 2) * scale);
    img.style.top = place(size / 2 - (box.top + box.height / 2) * scale);
    img.classList.add('fit');
  });
}
const TYPE_COLORS = { normal: '#9a9a6e', fighting: '#c63129', flying: '#8e78e8', poison: '#a542a5', ground: '#d4ad4c', rock: '#a8922e', bug: '#93a51a', ghost: '#735a9c', steel: '#8f8fb3', fire: '#ef7a28', water: '#4f7fee', grass: '#5fb53c', electric: '#e7b800', psychic: '#f0507f', ice: '#5fc4c4', dragon: '#6a35f0', dark: '#6b5444', fairy: '#d474ad' };
const TYPE_NAMES = { normal: 'Normal', fighting: 'Lutador', flying: 'Voador', poison: 'Venenoso', ground: 'Terrestre', rock: 'Pedra', bug: 'Inseto', ghost: 'Fantasma', steel: 'Aço', fire: 'Fogo', water: 'Água', grass: 'Planta', electric: 'Elétrico', psychic: 'Psíquico', ice: 'Gelo', dragon: 'Dragão', dark: 'Sombrio', fairy: 'Fada', crystal: 'Cristal' };
const ROLES = { physical: 'Físico', special: 'Especial', mixed: 'Misto', support: 'Suporte' };
const STATS = { hp: 'HP', atk: 'Atq', def: 'Def', spa: 'Atq. Esp.', spd: 'Def. Esp.', spe: 'Vel' };
const HELP = new Map([...document.querySelectorAll('template[data-help]')].map(template => [template.dataset.help, template]));
const PVP_NAME = { pve: 'Hunt', pvp: 'Comp', boss: 'Boss' };
// Small squares in the type colors (the names go in the hint).
function typeMarks(types) {
  const marks = document.createElement('span'); marks.className = 'lv-types';
  marks.title = typeNames(types);
  for (const type of types) {
    const dot = document.createElement('i'); dot.style.setProperty('--t', TYPE_COLORS[type] || '#888');
    marks.append(dot);
  }
  return marks;
}
const typeNames = types => types.map(type => TYPE_NAMES[type] || type).join('/');
// Short numbers for the level list: 10,2 mi, 820 mil.
function shortNumber(value) {
  if (value >= 1e6) return number.format(Math.round(value / 1e5) / 10) + ' mi';
  if (value >= 1e3) return number.format(Math.round(value / 1e3)) + ' mil';
  return number.format(value);
}
// The hunt's main wild one, as a small icon (Megas are dex-form).
function monIcon(level) {
  const icon = document.createElement('span'); icon.className = 'mon-ic';
  icon.style.backgroundImage = 'url(' + iconUrl(level.dex + (level.form ? '-' + level.form : '')) + ')';
  icon.title = level.hunt.split(' · ')[0];
  return icon;
}
const SECTION_NAMES = { pve: 'Hunt (XP e ₽)', boss: 'Boss', pvp: 'Competitivo' };
// Icons of the general card: a crosshair (hunt), a crown (boss), crossed swords (PvP).
const SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
const SECTION_ICONS = {
  pve: SVG + '<circle cx="12" cy="12" r="8"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>',
  boss: SVG + '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/></svg>',
  pvp: SVG + '<path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M9.5 17.5L21 6V3h-3L6.5 14.5M11 19l-6-6M8 16l-4 4M5 21l-2-2"/></svg>',
};
const ON = { land: '', surf: 'Surf', old: 'Vara velha', good: 'Vara boa', super: 'Super vara' };
const REGIONS = ${JSON.stringify(REGION_NAMES)};
const CLANS = ${JSON.stringify(clans)};
const money = new Intl.NumberFormat('pt-BR');
const HM = new Set(DATA.hms);
const TM = new Set(DATA.tms);
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const state = { mode: 'general', moves: 'base', category: 'normal', role: '', query: '', types: new Set(), mvSort: 'hunt', mvDir: 'desc', mvKind: '', mvOrigin: '', clan: '', region: '', vs: [], boss: '', bossGroup: 'boss' };
try { Object.assign(state, JSON.parse(localStorage.getItem('pafk-tierlist') || '{}'), { types: new Set(), vs: [] }); } catch {}
if (!HELP.has(state.mode)) state.mode = 'general';
if (state.moves !== 'tm') state.moves = 'base';
if (!Object.hasOwn(CLANS, state.clan)) state.clan = '';
const BOSSES = new Map(DATA.bosses.map(boss => [boss.id, boss]));
const BOSS_GROUPS = new Map(DATA.bossGroups.map(group => [group.key, group]));
if (!BOSS_GROUPS.has(state.bossGroup)) state.bossGroup = DATA.bossGroups.length ? DATA.bossGroups[0].key : '';
if (!BOSSES.has(state.boss)) state.boss = '';
// The boss picked in the open group (none: the general Boss list).
const pickedBoss = () => {
  const group = BOSS_GROUPS.get(state.bossGroup);
  return group && group.items.some(item => item.id === state.boss) ? BOSSES.get(state.boss) : null;
};
// The build shown: in the Boss tab with a boss picked, the moveset, score and tier against that boss
// (packed: [score, tier, move indexes, HM/TM mask, damage per second]); nature and IVs stay the general ones.
function pickBuild(list, mode) {
  const build = list[mode];
  const boss = mode === 'boss' && pickedBoss();
  if (!boss) return build;
  const versus = build.vs && build.vs[boss.id];
  if (!versus) return { ...build, score: 0, tier: 'D' };
  const moves = versus[2].map(index => DATA.moves[index].name);
  return { ...build, score: versus[0], tier: versus[1], moves, machine: moves.filter((name, index) => versus[3] >> index & 1),
    note: 'Contra ' + boss.name + ': ' + number.format(versus[4]) + ' de dano por segundo. Natureza e IVs: os da lista Boss geral.' };
}
const buildOf = entry => pickBuild(state.moves === 'tm' ? entry.tm : entry, state.mode);
// "Forte contra": the best multiplier of the shown moveset's damage moves (in Geral, of the three lists)
// against the chosen types (one type, or a pair such as Dragão/Voador).
function bestAgainst(entry, types) {
  const list = state.moves === 'tm' ? entry.tm : entry;
  const names = state.mode === 'general' ? [...list.pve.moves, ...list.boss.moves, ...list.pvp.moves] : buildOf(entry).moves || [];
  let best = 0;
  for (const name of names) {
    const move = MOVES.get(name);
    if (move && move.category !== 'status') best = Math.max(best, effectiveness(HUNT.chart, move.type, types));
  }
  return best;
}
const save = () => {
  try {
    localStorage.setItem('pafk-tierlist', JSON.stringify({ mode: state.mode, moves: state.moves, category: state.category, role: state.role,
      mvSort: state.mvSort, mvDir: state.mvDir, mvKind: state.mvKind, mvOrigin: state.mvOrigin, clan: state.clan,
      region: state.region, boss: state.boss, bossGroup: state.bossGroup }));
  } catch {}
};
const MOVES = new Map(DATA.moves.map(move => [move.name, move]));
const SHAPES = { cone: 'Cone', circle: 'Círculo em volta', field: 'Campo em volta', area: 'Área no alvo', leap: 'Salto', beam: 'Feixe', projectile: 'Projétil', dash: 'Investida', melee: 'Corpo a corpo', homing: 'Segue o alvo', rampage: 'Fúria', self: 'No próprio', borrow: 'Usa outro golpe', trap: 'Armadilha' };
const CATEGORIES = { physical: 'Físico', special: 'Especial', status: 'Status' };
const KINDS = { boost: 'Reforço', debuff: 'Enfraquece o alvo', ailment: 'Estado no alvo', heal: 'Cura', protect: 'Proteção', weather: 'Clima', control: 'Controle', none: 'Sem efeito no jogo' };
const seconds = value => number.format(value) + ' s';
const percent = value => Math.round(value * 100) + '%';
// Shape and size in words: "Cone de 4 passos", "Área de raio 1 a até 6 passos"...
function shapeText(move) {
  const steps = value => value + (value === 1 ? ' passo' : ' passos');
  switch (move.shape) {
    case 'cone': return 'Cone de ' + steps(move.radius || move.range || 1) + ' à frente';
    case 'circle': case 'field': return (move.shape === 'field' ? 'Campo' : 'Círculo') + ' de raio ' + (move.radius || 1) + ' em volta do usuário';
    case 'area': return 'Área de raio ' + (move.radius || 1) + ' a até ' + steps(move.range || 1);
    case 'leap': return 'Salto de até ' + steps(move.range || 1) + ', área de raio ' + (move.radius || 1) + ' onde cai';
    case 'beam': return 'Feixe de ' + steps(move.range || 1) + ' em linha reta';
    case 'projectile': return 'Projétil até ' + steps(move.range || 1);
    case 'dash': return 'Investida de até ' + steps(move.range || 1);
    case 'homing': return 'Segue o alvo até ' + steps(move.range || 1);
    case 'melee': return 'Corpo a corpo';
    case 'rampage': return 'Fúria: vários golpes corpo a corpo seguidos';
    default: return SHAPES[move.shape] || move.shape;
  }
}
function damageText(move) {
  if (move.category === 'status') return '—';
  if (move.fixed) return 'fixo';
  if (move.variable || !move.power) return 'varia';
  return move.hits > 1 ? move.power + '×' + number.format(move.hits) : String(move.power);
}
function originText(move) {
  return [move.learn ? 'nível (' + move.learn + (move.learn === 1 ? ' espécie' : ' espécies') + ')' : '', move.machine || ''].filter(Boolean).join(' + ');
}
function tierBadge(tier, value, label) {
  const span = document.createElement('span');
  if (!tier) { span.className = 'muted'; span.textContent = '—'; return span; }
  const chip = document.createElement('span'); chip.className = 'tier'; chip.style.setProperty('--tier', 'var(--' + tier + ')');
  chip.textContent = tier; chip.title = label + ' ' + tier;
  span.append(chip, number.format(value));
  return span;
}
// Tooltip: type, category, base power and, for status moves, what it does (buff, debuff...).
// The model's note (rank-pokemon.mjs) as short lines for the score's hint: one fact per line.
function noteLines(note) {
  const text = String(note || '');
  const general = text.match(/^Média das três notas: (.*)\\.$/);
  if (general) return 'Média das três notas\\n' + general[1].replace(/(\\d)\\.(\\d)/g, '$1,$2').split(', ').join(' · ');
  return text
    .replace(/^Dano estimado por segundo contra um alvo só \\(boss\\): /, 'Dano por segundo num alvo só: ')
    .replace(/, com golpe de reforço/, '\\nCom golpe de reforço')
    .replace(/^Duelo de referência: /, 'Duelo: ')
    .replace(/; set ("[^"]*") com (\\d+\\/\\d+) golpes por nível/, '\\nSet $1: $2 golpes por nível')
    .replace(/ \\(faltam ([^)]*)\\)/, '\\nFaltam: $1')
    .replace(/\\. (?=\\S)/g, '\\n').replace(/\\.$/, '');
}
function moveTip(name, extraClass, info) {
  if (!info) return name + ' Clique para ver os detalhes.';
  const facts = [TYPE_NAMES[info.type] || info.type, CATEGORIES[info.category] || info.category];
  if (info.category === 'status') facts.push(KINDS[info.kind] || info.kind);
  else facts.push('poder ' + damageText(info));
  return name + (extraClass ? ' (' + extraClass.toUpperCase() + ')' : '') + '\\n' + facts.join(' · ')
    + (info.desc ? '\\n' + info.desc : '') + '\\nClique para ver os detalhes.';
}
function moveButton(name, extraClass) {
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'mv' + (extraClass ? ' ' + extraClass : ''); button.dataset.move = name;
  const label = document.createElement('span'); label.className = 'mv-name'; label.textContent = name;
  button.append(label);
  if (extraClass === 'hm' || extraClass === 'tm') {
    const tag = document.createElement('span'); tag.className = 'mv-tag ' + extraClass; tag.textContent = extraClass.toUpperCase();
    button.append(tag);
  }
  const info = MOVES.get(name);
  if (info && TYPE_COLORS[info.type]) button.style.setProperty('--mt', TYPE_COLORS[info.type]);
  button.title = moveTip(name, extraClass, info);
  return button;
}

const dialog = document.getElementById('move-dialog');
function openMove(name) {
  const move = MOVES.get(name);
  if (!move) return;
  document.getElementById('move-title').textContent = move.name;
  const body = document.getElementById('move-body');
  body.replaceChildren();
  const tags = document.createElement('div'); tags.className = 'tags';
  const type = document.createElement('span'); type.className = 'type'; type.style.setProperty('--t', TYPE_COLORS[move.type] || '#888');
  type.textContent = TYPE_NAMES[move.type] || move.type;
  const category = document.createElement('span'); category.className = 'tag'; category.textContent = CATEGORIES[move.category] || move.category;
  tags.append(type, category);
  if (move.kind !== 'damage') { const kind = document.createElement('span'); kind.className = 'tag'; kind.textContent = KINDS[move.kind] || move.kind; tags.append(kind); }
  const desc = document.createElement('p');
  desc.textContent = move.desc || (move.category === 'status' ? shapeText(move) + '.' : 'Só causa dano, sem efeito extra.');
  tags.style.marginBottom = '10px';
  const facts = document.createElement('dl'); facts.className = 'facts';
  const fact = (label, value) => {
    if (value === null || value === undefined || value === '') return;
    const dt = document.createElement('dt'); dt.textContent = label;
    const dd = document.createElement('dd');
    if (value instanceof Node) dd.append(value); else dd.textContent = value;
    facts.append(dt, dd);
  };
  fact('Poder', damageText(move));
  fact('Precisão', move.accuracy ? move.accuracy + '%' : 'sempre acerta');
  fact('Recarga', move.cooldown ? seconds(move.cooldown) : null);
  fact('Preparo', move.cast ? seconds(move.cast) : 'sai na hora');
  fact('Forma', shapeText(move));
  if (move.category !== 'status') {
    fact('Área', move.tiles + (move.tiles === 1 ? ' quadrado' : ' quadrados') + ' · na caça acerta ' + number.format(move.targets) + ' do bando de 3 (dano total ' + percent(move.huntMult) + ')');
    fact('Desvio no PvP', move.dodge ? percent(move.dodge) + ' de chance de o alvo sair a tempo' : 'não dá para desviar');
    if (move.dps) fact('Poder por segundo', number.format(move.dps));
    fact('Para caçar', tierBadge(move.huntTier, move.hunt, 'Caça'));
    fact('No PvP', tierBadge(move.pvpTier, move.pvp, 'PvP'));
  }
  fact('Origem', originText(move));
  const users = document.createElement('div'); users.className = 'users';
  const list = state.moves === 'tm' ? 'tm' : 'base';
  for (const mode of ['pve', 'boss', 'pvp']) {
    const names = DATA.entries.filter(entry => (list === 'tm' ? entry.tm : entry)[mode].moves.includes(move.name))
      .sort((a, b) => (list === 'tm' ? b.tm : b)[mode].score - (list === 'tm' ? a.tm : a)[mode].score).map(entry => entry.name);
    const title = document.createElement('b');
    title.textContent = 'Nos movesets recomendados ' + ({ pve: 'da Hunt', boss: 'de Boss', pvp: 'do Competitivo' })[mode] + (list === 'tm' ? ' (com TMs)' : ' (sem TMs)') + ': ' + names.length;
    const text = document.createElement('span'); text.className = 'muted';
    text.textContent = names.length ? names.slice(0, 12).join(', ') + (names.length > 12 ? ' e mais ' + (names.length - 12) : '') : 'nenhum';
    users.append(title, text);
  }
  body.append(tags, desc, facts, users);
  if (!dialog.open) dialog.showModal();
}
dialog.addEventListener('click', event => {
  if (event.target === dialog || event.target.closest('[data-close]')) dialog.close();
});
document.addEventListener('click', event => {
  const button = event.target.closest('[data-move]');
  if (button) openMove(button.dataset.move);
});

// Filter toolbar (PatternFly, revisão de 2026-12-03): the type filters live in menus opened from the toolbar
// (18 chips each), and every filter that is on shows below the toolbar as a removable chip.
function typeGrid(box, toggle) {
  for (const [type, color] of Object.entries(TYPE_COLORS)) {
    const chip = document.createElement('button');
    chip.type = 'button'; chip.className = 'chip'; chip.style.setProperty('--t', color);
    chip.textContent = TYPE_NAMES[type]; chip.dataset.type = type; chip.setAttribute('aria-pressed', 'false');
    chip.addEventListener('click', () => { toggle(type); render(); });
    box.append(chip);
  }
  return box;
}
const typesBox = typeGrid(document.getElementById('types-grid'), type => {
  state.types.has(type) ? state.types.delete(type) : state.types.add(type);
});
// "Forte contra": up to 2 types (a third one replaces the oldest).
const vsBox = typeGrid(document.getElementById('vs-grid'), type => {
  state.vs = state.vs.includes(type) ? state.vs.filter(other => other !== type) : [...state.vs, type].slice(-2);
});
for (const button of document.querySelectorAll('[data-clear]')) button.addEventListener('click', () => {
  if (button.dataset.clear === 'types') state.types.clear(); else state.vs = [];
  render();
});
// The menus open in the top layer (popover: Esc and a click outside close them), right below their button.
function placePop(pop) {
  const button = document.querySelector('[popovertarget="' + pop.id + '"]');
  const rect = button.getBoundingClientRect();
  if (rect.bottom < 0 || rect.top > innerHeight) { pop.hidePopover(); return; }
  pop.style.top = Math.round(rect.bottom + 6) + 'px';
  pop.style.left = Math.round(Math.max(8, Math.min(rect.left, innerWidth - pop.offsetWidth - 8))) + 'px';
  pop.style.maxHeight = Math.max(160, innerHeight - rect.bottom - 14) + 'px';
}
const pops = [...document.querySelectorAll('.pop')];
for (const pop of pops) pop.addEventListener('toggle', event => {
  if (event.newState === 'open') placePop(pop);
  document.querySelector('[popovertarget="' + pop.id + '"]').setAttribute('aria-expanded', String(event.newState === 'open'));
});
const placeOpenPops = () => { for (const pop of pops) if (pop.matches(':popover-open')) placePop(pop); };
addEventListener('scroll', placeOpenPops, { passive: true });
addEventListener('resize', placeOpenPops);
for (const button of document.querySelectorAll('.fbtn')) button.setAttribute('aria-expanded', 'false');
function syncFilterButton(id, count) {
  const button = document.getElementById(id);
  const badge = button.querySelector('.fcount');
  badge.hidden = !count; badge.textContent = count;
  button.classList.toggle('on', !!count);
}
const removeIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
const optionText = (id, value) => document.querySelector('#' + id + ' option[value="' + value + '"]').textContent;
// One group per filter that is on (only the filters the open tab shows), then "Limpar filtros".
function renderApplied(shown) {
  const box = document.getElementById('applied');
  const groups = [];
  const group = (label, items) => {
    const element = document.createElement('div'); element.className = 'fgroup';
    const title = document.createElement('span'); title.textContent = label; element.append(title);
    for (const item of items) {
      const chip = document.createElement('button'); chip.type = 'button'; chip.className = 'achip';
      if (item.color) { chip.classList.add('typed'); chip.style.setProperty('--t', item.color); }
      chip.innerHTML = '<span></span>' + removeIcon;
      chip.firstChild.textContent = item.text;
      chip.setAttribute('aria-label', 'Remover ' + label + ': ' + item.text);
      chip.addEventListener('click', () => { item.remove(); render(); });
      element.append(chip);
    }
    groups.push(element);
  };
  const typeItem = (type, remove) => ({ text: TYPE_NAMES[type], color: TYPE_COLORS[type], remove });
  if (shown.types && state.types.size) group(state.mode === 'moves' ? 'Tipo do golpe' : 'Tipo', [...state.types].map(type => typeItem(type, () => state.types.delete(type))));
  if (shown.vs && state.vs.length) group('Forte contra', state.vs.map(type => typeItem(type, () => { state.vs = state.vs.filter(other => other !== type); })));
  const clan = CLANS[state.clan];
  if (shown.lists && clan) group('Clã', [{
    text: clan.name + ' · ' + typeNames(clan.types), remove: () => { state.clan = ''; },
  }]);
  if (shown.region && state.region) group('Região', [{ text: optionText('region', state.region), remove: () => { state.region = ''; } }]);
  if (shown.lists && state.role) group('Perfil', [{ text: optionText('role', state.role), remove: () => { state.role = ''; } }]);
  if (shown.lists && state.category !== 'normal') group('Espécies', [{ text: optionText('category', state.category), remove: () => { state.category = 'normal'; } }]);
  if (shown.moves && state.mvKind) group('Golpes', [{ text: optionText('mvkind', state.mvKind), remove: () => { state.mvKind = ''; } }]);
  if (shown.moves && state.mvOrigin) group('Origem', [{ text: optionText('mvorigin', state.mvOrigin), remove: () => { state.mvOrigin = ''; } }]);
  if (groups.length) {
    const clear = document.createElement('button'); clear.type = 'button'; clear.className = 'clear'; clear.textContent = 'Limpar filtros';
    clear.addEventListener('click', () => {
      state.types.clear(); state.vs = []; state.clan = ''; state.region = ''; state.role = ''; state.category = 'normal';
      state.mvKind = ''; state.mvOrigin = ''; state.query = '';
      document.getElementById('search').value = '';
      render();
    });
    groups.push(clear);
  }
  box.replaceChildren(...groups);
  box.hidden = !groups.length;
}
// Tooltips (pedido do usuário, 2026-12-03): one styled bubble for every title on the page. The title moves
// to data-tip on first hover (so the browser's own hint does not show too); shown after a short delay,
// at once when moving from one hint to the next, above the element (below when there is no room), and on
// keyboard focus. Touch has no hover: the bubble stays off.
const tip = document.createElement('div');
tip.className = 'tip'; tip.id = 'tip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true;
document.body.append(tip);
let tipFor = null;
let tipTimer = 0;
let tipWarm = 0;
function tipText(element) {
  const title = element.getAttribute('title');
  if (title) { element.dataset.tip = title; element.removeAttribute('title'); }
  return element.dataset.tip || '';
}
function placeTip(element) {
  const box = element.getBoundingClientRect();
  tip.style.left = '0px'; tip.style.top = '0px';
  const size = tip.getBoundingClientRect();
  const left = Math.min(window.innerWidth - size.width - 8, Math.max(8, box.left + box.width / 2 - size.width / 2));
  const above = box.top - size.height - 8;
  tip.dataset.side = above >= 8 ? 'top' : 'bottom';
  tip.style.left = left + 'px';
  tip.style.top = (above >= 8 ? above : box.bottom + 8) + 'px';
}
function showTip(element) {
  const text = tipText(element);
  if (!text) return;
  tipFor = element;
  tip.textContent = text;
  tip.hidden = false;
  element.setAttribute('aria-describedby', 'tip');
  placeTip(element);
}
function hideTip() {
  clearTimeout(tipTimer);
  if (tipFor) { tipFor.removeAttribute('aria-describedby'); tipWarm = Date.now(); }
  tipFor = null;
  tip.hidden = true;
}
const tipTarget = node => node instanceof Element ? node.closest('[title], [data-tip]') : null;
document.addEventListener('pointerover', event => {
  if (event.pointerType === 'touch') return;
  const element = tipTarget(event.target);
  if (element === tipFor) return;
  hideTip();
  if (!element) return;
  tipText(element);
  tipTimer = setTimeout(() => showTip(element), Date.now() - tipWarm < 400 ? 0 : 350);
});
document.addEventListener('pointerout', event => {
  if (tipTarget(event.relatedTarget) !== tipFor) hideTip();
});
document.addEventListener('focusin', event => { const element = tipTarget(event.target); if (element) showTip(element); });
document.addEventListener('focusout', hideTip);
document.addEventListener('keydown', event => { if (event.key === 'Escape') hideTip(); });
window.addEventListener('scroll', hideTip, { passive: true });
document.addEventListener('pointerdown', hideTip);
// Height of the sticky header, so the tier letter sticks just below it.
const header = document.querySelector('header');
new ResizeObserver(() => document.documentElement.style.setProperty('--head-h', header.offsetHeight + 'px')).observe(header);
const key = text => text.normalize('NFD').replace(/\\p{Diacritic}/gu, '').toLowerCase();

function huntWhyButton(entry, build) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'why-button';
  button.textContent = 'ⓘ';
  button.setAttribute('aria-label', 'Por que está na tier ' + build.tier);
  const pop = document.createElement('div');
  pop.className = 'tip hunt-why';
  pop.id = 'hunt-why-' + entry.id;
  pop.setAttribute('popover', '');
  button.setAttribute('popovertarget', pop.id);
  button.setAttribute('aria-describedby', pop.id);
  for (const fact of build.why) {
    const line = document.createElement('p');
    line.textContent = fact;
    pop.append(line);
  }
  let closeTimer;
  let pinned = false;
  const show = () => {
    clearTimeout(closeTimer);
    if (!pop.matches(':popover-open')) pop.showPopover({ source: button });
    const box = button.getBoundingClientRect();
    const size = pop.getBoundingClientRect();
    pop.style.left = Math.min(innerWidth - size.width - 8, Math.max(8, box.left)) + 'px';
    pop.style.top = (box.bottom + size.height + 8 <= innerHeight ? box.bottom + 4 : Math.max(8, box.top - size.height - 4)) + 'px';
  };
  const hide = () => {
    clearTimeout(closeTimer);
    if (pop.matches(':popover-open')) pop.hidePopover();
  };
  const deferHide = () => { closeTimer = setTimeout(() => {
    if (!pinned && !button.matches(':hover, :focus-visible') && !pop.matches(':hover')) hide();
  }, 120); };
  button.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') show(); });
  button.addEventListener('pointerleave', deferHide);
  pop.addEventListener('pointerenter', () => clearTimeout(closeTimer));
  pop.addEventListener('pointerleave', deferHide);
  button.addEventListener('focus', () => { if (button.matches(':focus-visible')) show(); });
  button.addEventListener('blur', deferHide);
  button.addEventListener('click', event => {
    event.preventDefault();
    if (pinned && pop.matches(':popover-open')) hide();
    else { pinned = true; show(); }
  });
  pop.addEventListener('beforetoggle', event => { if (event.newState === 'closed') pinned = false; });
  return [button, pop];
}
window.addEventListener('scroll', () => document.querySelector('.hunt-why:popover-open')?.hidePopover(), { passive: true });

function card(entry) {
  const build = buildOf(entry);
  const link = document.createElement('article');
  link.className = 'card';
  const pic = document.createElement('a');
  pic.className = 'sprite pic'; pic.href = entry.wiki; pic.target = '_blank'; pic.rel = 'noopener noreferrer'; pic.tabIndex = -1; pic.setAttribute('aria-hidden', 'true');
  const img = document.createElement('img');
  fitSprite(img, 68); img.src = entry.sprite; img.alt = ''; img.loading = 'lazy'; img.width = 96; img.height = 96;
  pic.append(img);
  const top = document.createElement('div'); top.className = 'top';
  top.innerHTML = '<a class="name" target="_blank" rel="noopener noreferrer"></a><span class="dex"></span><span class="score"></span>';
  top.querySelector('.name').textContent = entry.name;
  top.querySelector('.name').href = entry.wiki;
  top.querySelector('.name').title = 'Abrir ' + entry.name + ' na Poképédia';
  top.querySelector('.dex').textContent = '#' + String(entry.dex).padStart(3, '0');
  top.querySelector('.score').textContent = number.format(build.score);
  const score = top.querySelector('.score');
  score.title = 'Nota ' + number.format(build.score) + ' de 100\\n'
    + (state.mode === 'pve' ? build.note + '\\nAbra "Caçar contra" para ver as hunts.'
      : '(100 = a melhor espécie normal)\\n' + noteLines(build.note));
  if (state.mode === 'pve' && build.why?.length) top.append(...huntWhyButton(entry, build));
  const tags = document.createElement('div'); tags.className = 'tags';
  for (const type of entry.types) {
    const t = document.createElement('span'); t.className = 'type'; t.style.setProperty('--t', TYPE_COLORS[type] || '#888');
    t.textContent = TYPE_NAMES[type] || type; tags.append(t);
  }
  if (state.mode === 'pve') tags.append(top.querySelector('.dex'));
  if (state.vs.length) {
    const hit = bestAgainst(entry, state.vs);
    const t = document.createElement('span'); t.className = 'hit';
    t.textContent = String(hit).replace('.', ',') + '× ' + typeNames(state.vs);
    t.title = 'Contra ' + typeNames(state.vs) + ': ' + String(hit).replace('.', ',') + '× de dano\\n(o melhor golpe do moveset)';
    tags.append(t);
  }
  if (entry.mega || entry.legendary) {
    const t = document.createElement('span'); t.className = 'tag'; t.textContent = entry.mega ? 'Mega' : 'Lendário'; tags.append(t);
  }
  const original = pickBuild(entry, state.mode);
  if (state.moves === 'tm' && original.tier !== build.tier) {
    const t = document.createElement('span'); t.className = 'was'; t.style.setProperty('--tier', 'var(--' + original.tier + ')');
    t.textContent = 'sem TMs ' + original.tier;
    t.title = 'Na lista sem TMs\\nTier ' + original.tier + ' · nota ' + number.format(original.score);
    tags.append(t);
  }
  if (state.mode === 'general') {
    const list = state.moves === 'tm' ? entry.tm : entry;
    const sections = document.createElement('div'); sections.className = 'sections';
    for (const mode of ['pve', 'boss', 'pvp']) {
      const cell = document.createElement('button'); cell.type = 'button'; cell.className = 'sec';
      cell.style.setProperty('--tier', 'var(--' + list[mode].tier + ')');
      cell.innerHTML = SECTION_ICONS[mode] + '<span class="sec-tier"></span>';
      cell.querySelector('.sec-tier').textContent = list[mode].tier;
      cell.title = SECTION_NAMES[mode] + ': tier ' + list[mode].tier + ' · nota ' + number.format(list[mode].score) + '\\nClique para abrir a lista';
      cell.setAttribute('aria-label', SECTION_NAMES[mode] + ' tier ' + list[mode].tier);
      cell.addEventListener('click', () => { state.mode = mode; render(); });
      sections.append(cell);
    }
    link.append(pic, top, tags, sections);
    return link;
  }
  const role = document.createElement('div'); role.className = 'tags';
  role.innerHTML = '<span class="dex"></span>';
  role.firstChild.textContent = (ROLES[build.role] || build.role) + (state.mode === 'pvp' && build.gen3 ? ' · Gen 3 ' + build.gen3 + (build.slots ? ' ' + build.covered + '/' + build.slots : '') : '');
  const moves = document.createElement('div'); moves.className = 'moves';
  for (const name of build.moves) {
    // Only moves this species gets from a machine (Victreebel learns Razor Leaf by level: no TM tag).
    const machine = !(build.machine || []).includes(name) ? '' : HM.has(name) ? 'hm' : TM.has(name) ? 'tm' : '';
    moves.append(moveButton(name, machine));
  }
  const meta = document.createElement('div'); meta.className = 'meta';
  meta.innerHTML = 'Natureza <b></b> · IVs <b></b>';
  const [nature] = build.natures || [];
  meta.children[0].textContent = nature || '—';
  meta.children[1].textContent = (build.priority || []).map(stat => STATS[stat] || stat).join(' → ') || '—';
  link.append(pic, top, tags, role, moves, meta);
  if (state.mode === 'pve' && build.levels?.length) {
    const levels = document.createElement('details'); levels.className = 'levels';
    const summary = document.createElement('summary'); summary.textContent = 'Caçar contra';
    levels.append(summary);
    const table = document.createElement('dl'); table.className = 'lv-rows';
    // Build rows only on first opening. The collapsed card list can contain hundreds of entries.
    levels.addEventListener('toggle', () => {
      if (!levels.open || table.childElementCount) return;
      for (const band of build.levels) {
        const row = document.createElement('div'); row.className = 'lv-row';
        const level = document.createElement('dt'); level.className = 'lv-n'; level.textContent = 'Nv. ' + band.lv;
        const options = document.createElement('dd'); options.className = 'lv-options';
        if (!band.options.length) {
          options.classList.add('lv-empty'); options.textContent = 'Sem opção recomendada';
        }
        for (const option of band.options) {
          const line = document.createElement('div'); line.className = 'lv-option';
          const place = document.createElement('span'); place.className = 'lv-place';
          place.textContent = option.hunt.split(' · ').at(-1);
          const rate = document.createElement('b'); rate.className = 'lv-rate';
          const xp = document.createElement('span'); xp.textContent = shortNumber(option.xph) + ' XP/h';
          const gold = document.createElement('span'); gold.textContent = '₽' + shortNumber(option.gph) + '/h';
          rate.append(xp, ' · ', gold);
          const icon = monIcon(option); icon.removeAttribute('title');
          line.append(icon, place, rate);
          line.title = option.hunt + '\\n' + (REGIONS[option.region] || option.region) + ' · Nv. rec. ' + option.recLv
            + '\\n' + money.format(option.kph) + ' abates/h · '
            + option.hits.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' golpes por abate'
            + '\\n' + money.format(option.xph) + ' XP/h (sem bônus de XP) · ₽' + money.format(option.gph) + '/h';
          options.append(line);
        }
        row.append(level, options); table.append(row);
      }
    });
    levels.append(table);
    link.append(levels);
  }
  // Type pairs of hunt wild ones the moveset hits 4× (squares in the type colors; names in the hint).
  if (state.mode === 'pve' && build.strong && build.strong.length) {
    const strong = document.createElement('div'); strong.className = 'strong';
    const label = document.createElement('span'); label.textContent = 'Forte contra';
    strong.append(label);
    for (const types of build.strong) {
      const pair = typeMarks(types); pair.title = typeNames(types) + ': 4× de dano';
      strong.append(pair);
    }
    // Above "Caçar contra" (pedido do usuário, 2026-12-03).
    const levelsBlock = link.querySelector(':scope > .levels');
    if (levelsBlock) levelsBlock.before(strong); else link.append(strong);
  }
  // The warning (Belly Drum costs HP) stays folded until the reader opens it.
  if (build.warn && build.warn.length) {
    const warn = document.createElement('details'); warn.className = 'warn';
    const summary = document.createElement('summary'); summary.textContent = '⚠ Ver aviso sobre este moveset';
    const text = document.createElement('p'); text.textContent = build.warn.join(' ');
    warn.append(summary, text);
    link.append(warn);
  }
  return link;
}

// The "Golpes" tab: a sortable table (cards on narrow screens).
const MOVE_COLUMNS = [
  { key: 'name', label: 'Golpe', dir: 'asc' },
  { key: 'hunt', label: 'Caça', dir: 'desc' },
  { key: 'pvp', label: 'PvP', dir: 'desc' },
  { key: 'damage', label: 'Dano', dir: 'desc' },
  { key: 'dps', label: 'Poder/s', dir: 'desc' },
  { key: 'tiles', label: 'Área', dir: 'desc' },
  { key: 'reach', label: 'Alcance', dir: 'desc' },
  { key: 'cooldown', label: 'Recarga', dir: 'asc' },
  { key: 'cast', label: 'Preparo', dir: 'asc' },
  { key: 'dodge', label: 'Desvio PvP', dir: 'asc' },
  { key: 'origin', label: 'Origem', dir: null },
];
function moveCell(row, label, content) {
  const td = document.createElement('td'); td.dataset.label = label;
  if (content instanceof Node) td.append(content); else td.textContent = content;
  row.append(td);
}
function renderMoves() {
  const query = key(state.query.trim());
  const list = DATA.moves.filter(move => {
    if (state.types.size && !state.types.has(move.type)) return false;
    if (state.mvKind === 'damage' && move.category === 'status') return false;
    if (['physical', 'special', 'status'].includes(state.mvKind) && move.category !== state.mvKind) return false;
    if (state.mvOrigin === 'level' && !move.learn) return false;
    if ((state.mvOrigin === 'HM' || state.mvOrigin === 'TM') && move.machine !== state.mvOrigin) return false;
    return !query || key(move.name).includes(query) || key(move.desc).includes(query);
  });
  const sortKey = state.mvSort;
  const sign = state.mvDir === 'asc' ? 1 : -1;
  list.sort((a, b) => {
    if (sortKey === 'name') return sign * a.name.localeCompare(b.name, 'en');
    const x = a[sortKey], y = b[sortKey];
    const missingX = x === null || x === undefined, missingY = y === null || y === undefined;
    if (missingX !== missingY) return missingX ? 1 : -1;
    return (missingX ? 0 : sign * (x - y)) || a.name.localeCompare(b.name, 'en');
  });
  document.getElementById('count').textContent = list.length + ' golpes';
  const table = document.createElement('table'); table.className = 'mvt';
  const caption = document.createElement('caption'); caption.className = 'sr-only'; caption.textContent = 'Golpes do jogo';
  const head = document.createElement('thead'); const headRow = document.createElement('tr');
  for (const column of MOVE_COLUMNS) {
    const th = document.createElement('th'); th.scope = 'col';
    if (column.dir) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'sort'; button.textContent = column.label;
      button.addEventListener('click', () => {
        state.mvDir = state.mvSort === column.key ? (state.mvDir === 'asc' ? 'desc' : 'asc') : column.dir;
        state.mvSort = column.key;
        render();
      });
      if (state.mvSort === column.key) th.setAttribute('aria-sort', state.mvDir === 'asc' ? 'ascending' : 'descending');
      th.append(button);
    } else th.textContent = column.label;
    headRow.append(th);
  }
  head.append(headRow);
  const body = document.createElement('tbody');
  for (const move of list) {
    const row = document.createElement('tr');
    const name = document.createElement('span');
    const cat = document.createElement('span'); cat.className = 'cat';
    cat.textContent = ' ' + (move.kind === 'damage' ? CATEGORIES[move.category] : KINDS[move.kind] || CATEGORIES[move.category]);
    name.append(moveButton(move.name, ''), cat);
    moveCell(row, '', name);
    moveCell(row, 'Caça', tierBadge(move.huntTier, move.hunt, 'Caça'));
    moveCell(row, 'PvP', tierBadge(move.pvpTier, move.pvp, 'PvP'));
    moveCell(row, 'Dano', damageText(move));
    moveCell(row, 'Poder/s', move.dps ? number.format(move.dps) : '—');
    moveCell(row, 'Área', move.category === 'status' ? '—' : move.tiles + (move.targets > 1 ? ' (' + number.format(move.targets) + ' na caça)' : ''));
    moveCell(row, 'Alcance', String(move.reach));
    moveCell(row, 'Recarga', move.cooldown ? seconds(move.cooldown) : '—');
    moveCell(row, 'Preparo', move.cast ? seconds(move.cast) : '—');
    moveCell(row, 'Desvio PvP', move.category === 'status' ? '—' : move.dodge ? percent(move.dodge) : '0%');
    moveCell(row, 'Origem', originText(move));
    body.append(row);
  }
  table.append(caption, head, body);
  const wrap = document.createElement('div'); wrap.className = 'tablewrap';
  if (list.length) wrap.append(table);
  else wrap.innerHTML = '<p class="empty">Nenhum golpe com esses filtros.</p>';
  document.getElementById('rows').replaceChildren(wrap);
}

const farmHours = hours => hours ? '~' + money.format(Math.round(hours)) + ' h' : 'Sem estimativa';
const farmStage = stage => stage === 1 ? 'Forma base' : stage + 'º estágio';

function farmHunt(hunt, best) {
  const item = document.createElement('li');
  item.className = best ? 'farm-hunt best' : 'farm-hunt';
  const top = document.createElement('div'); top.className = 'farm-hunt-top';
  const place = document.createElement('b');
  place.textContent = hunt.place;
  const rate = document.createElement('strong');
  rate.textContent = farmHours(hunt.catchHours);
  rate.title = hunt.targets.length > 1 ? 'Tempo estimado pelo ritmo de captura das formas somadas' : 'Tempo médio para capturar com AFK Ball e VIP';
  top.append(place, rate);
  const meta = document.createElement('p'); meta.className = 'farm-meta';
  meta.textContent = [REGIONS[hunt.region], 'Nv. rec. ' + hunt.recLv, ON[hunt.on],
    hunt.badge ? hunt.badge + (hunt.badge === 1 ? ' insígnia' : ' insígnias') : '',
    hunt.shinyMult > 1 ? number.format(hunt.shinyMult) + '× shinies' : ''].filter(Boolean).join(' · ');
  item.append(top, meta);
  if (hunt.targets.length > 1) {
    const summary = document.createElement('div'); summary.className = 'farm-meta';
    summary.textContent = hunt.targets.length + ' formas contribuem para a estimativa';
    item.append(summary);
  }
  for (const target of hunt.targets) {
    const row = document.createElement('div'); row.className = 'farm-target';
    const label = document.createElement('span');
    const name = document.createElement('b'); name.textContent = target.name;
    const stage = document.createElement('small'); stage.textContent = ' · ' + farmStage(target.stage);
    label.append(name, stage);
    const facts = document.createElement('span'); facts.className = 'farm-facts';
    facts.textContent = number.format(target.share) + '% dos encontros'
      + (target.afk ? ' · ~' + money.format(target.afk) + ' AFK Balls' : '')
      + (hunt.targets.length > 1 ? ' · ' + farmHours(target.catchHours) : '');
    const levels = target.levels[0] === target.levels[1] ? target.levels[0] : target.levels.join('–');
    row.title = 'Selvagens Nv. ' + levels + '\\n1 shiny a cada ~' + number.format(target.hours) + ' h'
      + (target.shinyPrice ? '\\nPreço de captura ₽' + money.format(target.shinyPrice) : '')
      + (target.final.id !== target.dex ? '\\nEvolui para ' + target.final.name : '');
    row.append(label, facts);
    item.append(row);
  }
  return item;
}

function farmCard(line, hunts) {
  const card = document.createElement('article');
  card.className = 'card farm';
  const link = document.createElement('a');
  link.className = 'sprite pic'; link.href = line.wiki; link.target = '_blank'; link.rel = 'noopener noreferrer';
  link.setAttribute('aria-label', line.name + ' na Poképédia');
  const img = document.createElement('img'); fitSprite(img, 56); img.src = sprite(line.dex, true); img.alt = ''; img.loading = 'lazy'; img.width = 96; img.height = 96;
  link.append(img);
  const heading = document.createElement('div'); heading.className = 'farm-heading';
  const title = document.createElement('h3');
  const name = document.createElement('a');
  name.className = 'name'; name.href = link.href; name.target = link.target; name.rel = link.rel;
  name.textContent = line.name;
  title.append(name);
  heading.append(title);
  const finals = line.finals.filter(final => final.id !== line.dex);
  if (finals.length) {
    const evo = document.createElement('div'); evo.className = 'farm-evolutions';
    evo.textContent = '→ ' + finals.map(final => final.name).join(', ');
    evo.title = finals.map(final => final.name + ' · Hunt ' + final.pve + ' · Comp ' + final.pvp).join('\\n');
    heading.append(evo);
  }
  const primary = document.createElement('ul'); primary.className = 'farm-hunts';
  const regions = new Set();
  const rest = [];
  for (const hunt of hunts) {
    if (regions.has(hunt.region)) rest.push(hunt);
    else {
      primary.append(farmHunt(hunt, hunt === hunts[0] && Boolean(hunt.catchHours)));
      regions.add(hunt.region);
    }
  }
  card.append(link, heading, primary);
  if (rest.length) {
    const more = document.createElement('details'); more.className = 'farm-more';
    const summary = document.createElement('summary');
    summary.textContent = 'Mais ' + rest.length + (rest.length === 1 ? ' opção' : ' opções');
    const options = document.createElement('ul'); options.className = 'farm-hunts';
    options.append(...rest.map(hunt => farmHunt(hunt, false)));
    more.append(summary, options);
    card.append(more);
  }
  return card;
}

function renderFarms() {
  const query = key(state.query.trim());
  const lines = [];
  let huntCount = 0;
  for (const line of DATA.farms) {
    if (state.types.size && !line.types.some(type => state.types.has(type))) continue;
    const named = !query || key(line.name).includes(query) || line.finals.some(final => key(final.name).includes(query));
    const hunts = line.hunts.filter(hunt => (!state.region || hunt.region === state.region)
      && (named || key(hunt.place).includes(query) || hunt.targets.some(target => key(target.name).includes(query))));
    if (!hunts.length) continue;
    lines.push([line, hunts]);
    huntCount += hunts.length;
  }
  document.getElementById('count').textContent = lines.length + (lines.length === 1 ? ' linha' : ' linhas')
    + ' · ' + huntCount + (huntCount === 1 ? ' opção' : ' opções');
  const rows = document.getElementById('rows');
  if (!lines.length) {
    const empty = document.createElement('p'); empty.className = 'empty'; empty.textContent = 'Nenhuma hunt com esses filtros.';
    rows.replaceChildren(empty);
    return;
  }
  lines.sort(([, a], [, b]) => (a[0].catchHours ?? Infinity) - (b[0].catchHours ?? Infinity));
  rows.replaceChildren(...['S', 'A'].filter(tier => lines.some(([line]) => line.best === tier)).map(tier => {
    const row = document.createElement('section'); row.className = 'row'; row.setAttribute('aria-label', 'Evolução tier ' + tier);
    const label = document.createElement('div'); label.className = 'label'; label.style.setProperty('--tier', 'var(--' + tier + ')');
    label.innerHTML = '<div class="label-in"><b></b><span></span></div>';
    label.querySelector('b').textContent = tier;
    label.querySelector('span').textContent = 'evolui para ' + tier;
    const cards = document.createElement('div'); cards.className = 'cards farm-cards';
    const members = lines.filter(([line]) => line.best === tier);
    cards.append(...members.map(([line, hunts]) => farmCard(line, hunts)));
    row.append(label, cards);
    return row;
  }));
}

// ---------- Sugestão de hunt: the user's Pokémon against every hunt (hunt-sim.mjs) ----------
const HUNT = ${JSON.stringify(huntData)};
${huntSim}
const LEAGUE = ${JSON.stringify(leagueData)};
if (LEAGUE) LEAGUE.hunt = HUNT;
const LEAGUE_COMBAT = (() => {
${rankSource}
return LEAGUE_COMBAT;
})();
${leagueSim}
const HUNT_IVS = [['hp', 'HP'], ['atk', 'Atq'], ['def', 'Def'], ['spa', 'At. E'], ['spd', 'Df. E'], ['spe', 'Vel']];
const huntSpecies = Object.values(HUNT.species).sort((a, b) => a.id - b.id);
const huntByName = new Map(huntSpecies.map(species => [key(species.name), species]));
const speciesSearchKey = text => key(text).replaceAll('♀', ' f').replaceAll('♂', ' m').replace(/[^a-z0-9]/g, '');
const speciesDexText = species => String(species.id).padStart(3, '0');
const speciesOptions = [...huntSpecies].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  .map(species => ({ species, name: speciesSearchKey(species.name), dex: speciesDexText(species) }));
const huntParent = new Map();
for (const species of huntSpecies) for (const into of species.evolutions) if (!huntParent.has(into)) huntParent.set(into, species.id);
const huntMoveByName = new Map(Object.entries(HUNT.moves).map(([moveKey, move]) => [move.name, moveKey]));
let huntForm = { species: 'Tyranitar', level: 100, nature: 3, ivs: [31, 31, 31, 31, 31, 31], shiny: false, moves: [], trainer: 100, bonus: 0, above: 8, maxLoss: 1, sort: 'xp', shown: 30, stats: null, statsFrom: '', source: '', pool: { hm: true, mini: true, tm: false } };
try { Object.assign(huntForm, JSON.parse(localStorage.getItem('pafk-hunt') || '{}')); } catch {}
huntForm.species = huntByName.get(key(String(huntForm.species ?? '').trim()))?.name ?? '';
huntForm.sections = { overview: true, pokemon: true, stats: false, moves: true, ivs: false, account: false, ...huntForm.sections };
if (huntForm.maxLoss === null) huntForm.maxLoss = Infinity; // saved as null (JSON has no Infinity): "até as poções darem conta"
const saveHunt = () => { try { localStorage.setItem('pafk-hunt', JSON.stringify(huntForm)); } catch {} };
const short = value => (value >= 1e6 ? number.format(Math.round(value / 1e5) / 10) + ' mi' : value >= 1e3 ? number.format(Math.round(value / 100) / 10) + ' mil' : number.format(Math.round(value)));
const huntMoveByUpper = new Map(Object.entries(HUNT.moves).map(([moveKey, move]) => [move.name.toUpperCase(), moveKey]));
const SITE = 'https://keter45.github.io/pokeafk-tools/tierlist.html';
// Shiny S/A in each hunt (pedido do usuário, 2026-12-03: hunt for XP and farm a good shiny at the same time).
// From the Farms de shiny data: lines whose final form is S or A (Hunt or Comp), with the time to catch the
// shiny with AFK Ball and VIP. Only the wild ones of the table the simulation hunts (land, surf or a rod).
const SHINY_TIER_WEIGHT = { S: 1, A: 0.6 };
const SHINY_WEIGHT = 0.4;   // "XP + shiny": the best shiny pace is worth 40% of the best XP per hour
const huntShinies = new Map();
for (const line of DATA.farms) {
  for (const { hunt, on, targets } of line.hunts) {
    if (!huntShinies.has(hunt)) huntShinies.set(hunt, []);
    for (const target of targets) huntShinies.get(hunt).push({ ...target, on, tier: target.final.tier });
  }
}
// Shinies of the hunt's table, fastest to catch first, and the weighted catch pace (S 1, A 0,6 per hour of catching).
function shinyOf(hunt) {
  const table = huntTable(hunt);
  const list = (huntShinies.get(hunt.id) || []).filter(farm => farm.on === table)
    .sort((a, b) => (a.catchHours ?? Infinity) - (b.catchHours ?? Infinity) || a.stage - b.stage || 'SA'.indexOf(a.tier) - 'SA'.indexOf(b.tier));
  const pace = list.reduce((sum, farm) => sum + (farm.catchHours ? SHINY_TIER_WEIGHT[farm.tier] / farm.catchHours : 0), 0);
  return { list, pace };
}
// One fact per line (pedido do usuário, 2026-12-04: dicas curtas, com quebra de linha).
function shinyTip(farm) {
  const final = farm.final;
  return ['Shiny de ' + farm.name + ' · linha ' + farm.tier,
    final ? (final.id !== farm.dex ? 'Evolui para ' : '') + final.name + ': Hunt ' + final.pve + ' · Comp ' + final.pvp : '',
    'Aparece: 1 a cada ~' + number.format(farm.hours) + ' h (' + number.format(farm.share) + '% dos encontros)',
    farm.catchHours ? 'Captura: ' + farmHours(farm.catchHours) + ' · ~' + money.format(farm.afk) + ' AFK Balls' : '',
    farm.catchHours ? 'Preço do shiny ₽' + money.format(farm.shinyPrice) + ' · com AFK Ball e VIP' : '',
  ].filter(Boolean).join('\\n');
}
// "✨ Larvitar S ~120 h · Pupitar A ~200 h": at most "max" of them, the rest as "+N".
function shinyLine(shiny, max) {
  const box = document.createElement('span'); box.className = 'hunt-shiny';
  if (!shiny.list.length) return null;
  box.append('✨');
  for (const farm of shiny.list.slice(0, max)) {
    const item = document.createElement('span'); item.title = shinyTip(farm);
    const chip = document.createElement('span'); chip.className = 'tier'; chip.style.setProperty('--tier', 'var(--' + farm.tier + ')'); chip.textContent = farm.tier;
    const name = document.createElement('span'); name.className = 'sh-name'; name.textContent = farm.name;
    item.append(chip, name, farm.catchHours ? ' ' + farmHours(farm.catchHours) : '');
    box.append(item);
  }
  if (shiny.list.length > max) { const rest = document.createElement('span'); rest.textContent = '+' + (shiny.list.length - max); rest.title = shiny.list.slice(max).map(shinyTip).join('\\n\\n'); box.append(rest); }
  return box;
}

// A Pokémon in the address (the userscript's "Simular hunts" link on the game's sheet, or a shared link):
// #hunt?dex=248&lv=134&shiny=1&stats=475,467,358,283,329,220&moves=ROCK SLIDE|CRUNCH&ivs=…&nat=Naughty&trainer=…
function huntFromHash() {
  if (!location.hash.startsWith('#hunt')) return false;
  const query = location.hash.indexOf('?');
  if (query < 0) return true;
  const params = new URLSearchParams(location.hash.slice(query + 1));
  const species = HUNT.species[Number(params.get('dex'))];
  if (species) { huntForm.species = species.name; huntForm.moves = []; huntForm.movesFor = null; }
  const level = Number(params.get('lv'));
  if (level >= 1) huntForm.level = Math.min(300, level);
  const trainer = Number(params.get('trainer'));
  huntForm.trainer = trainer >= 1 ? trainer : Math.max(huntForm.trainer, huntForm.level);
  if (params.has('bonus')) huntForm.bonus = Math.max(0, Number(params.get('bonus')) || 0);
  if (params.has('region') && Object.hasOwn(REGIONS, params.get('region'))) state.region = params.get('region');
  huntForm.pickedHunt = params.get('local') ?? '';
  if (params.has('shiny')) huntForm.shiny = params.get('shiny') === '1';
  const ivs = (params.get('ivs') || '').split(',').map(Number);
  if (ivs.length === 6 && ivs.every(value => value >= 0 && value <= 31)) huntForm.ivs = ivs;
  const nature = NATURES.findIndex(name => name.toLowerCase() === String(params.get('nat') || '').toLowerCase());
  if (nature >= 0) huntForm.nature = nature;
  const stats = (params.get('stats') || '').split(',').map(Number);
  huntForm.stats = stats.length === 6 && stats.every(value => value > 0) ? stats : null;
  huntForm.statsFrom = huntForm.stats ? 'ficha' : '';
  const moves = (params.get('moves') || '').split('|').map(name => huntMoveByUpper.get(name.trim().toUpperCase())).filter(Boolean);
  if (moves.length && species) { huntForm.moves = moves.slice(0, 4); huntForm.movesFor = species.id; }
  huntForm.source = params.get('src') || 'link';
  huntForm.shown = 30;
  saveHunt();
  return true;
}
if (huntFromHash()) state.mode = 'hunt';
window.addEventListener('hashchange', () => { if (huntFromHash()) { state.mode = 'hunt'; const old = document.getElementById('hunt-form'); if (old) old.remove(); render(); } });
function huntLink() {
  const species = huntByName.get(key(huntForm.species));
  if (!species) return SITE + '#hunt';
  const params = new URLSearchParams({ dex: String(species.id), lv: String(huntForm.level), trainer: String(huntForm.trainer) });
  if (huntForm.shiny) params.set('shiny', '1');
  if (huntForm.stats) params.set('stats', huntForm.stats.join(','));
  else { params.set('ivs', huntForm.ivs.join(',')); params.set('nat', NATURES[huntForm.nature]); }
  params.set('moves', huntForm.moves.map(moveKey => HUNT.moves[moveKey].name.toUpperCase()).join('|'));
  return SITE + '#hunt?' + params.toString();
}

// Moves the Pokémon can use: level-up moves of its line up to its level, and compatible HMs and TMs.
function huntLearnable(dex, level) {
  const out = new Map();
  for (let at = dex, seen = new Set(); at && !seen.has(at); seen.add(at), at = huntParent.get(at)) {
    for (const [learnedAt, moveKey] of (HUNT.species[at] || { learn: [] }).learn) if (learnedAt <= level && !out.has(moveKey)) out.set(moveKey, 'Nv. ' + learnedAt);
  }
  for (const [moveKey, machine] of Object.entries(HUNT.machines)) if (machine.dex.includes(dex) && !out.has(moveKey)) out.set(moveKey, machine.mini ? 'Mini TM' : machine.kind);
  return [...out].filter(([moveKey]) => HUNT.moves[moveKey]).sort((a, b) => HUNT.moves[a[0]].name.localeCompare(HUNT.moves[b[0]].name));
}
// Starting moves: the recommended PvE moveset when the species has one, else its strongest attacks.
function huntDefaultMoves(species, level) {
  const usable = new Set(huntLearnable(species.id, level).map(([moveKey]) => moveKey));
  const entry = DATA.entries.find(item => Number(item.id) === species.id);
  const recommended = entry ? entry.pve.moves.map(name => huntMoveByName.get(name)).filter(moveKey => moveKey && usable.has(moveKey)) : [];
  if (recommended.length) return recommended.slice(0, 4);
  return [...usable].filter(moveKey => HUNT.moves[moveKey].power)
    .sort((a, b) => HUNT.moves[b].power * (species.types.includes(HUNT.moves[b].type) ? 1.5 : 1) - HUNT.moves[a].power * (species.types.includes(HUNT.moves[a].type) ? 1.5 : 1))
    .slice(0, 4);
}

function huntSpeciesField(form) {
  const field = document.createElement('div'); field.className = 'hf wide';
  field.innerHTML = '<label for="hunt-species-input">Espécie</label>'
    + '<div class="hunt-species-control"><img id="hunt-species-icon" alt="" width="40" height="30" hidden>'
    + '<input id="hunt-species-input" name="species" type="text" role="combobox" autocomplete="off" spellcheck="false" autocapitalize="none" '
    + 'placeholder="Nome ou nº da Pokédex" aria-autocomplete="list" aria-controls="hunt-species-list" aria-expanded="false">'
    + '<button class="hunt-species-toggle" type="button" tabindex="-1" aria-label="Mostrar espécies" aria-controls="hunt-species-list" aria-expanded="false">'
    + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></div>'
    + '<div class="hunt-species-menu" hidden><div id="hunt-species-list" class="hunt-species-list" role="listbox" aria-label="Espécies de Pokémon"></div>'
    + '<p class="hunt-species-empty" role="status" hidden>Nenhum Pokémon encontrado.</p></div>';
  const input = field.querySelector('input'); input.value = huntForm.species;
  const toggle = field.querySelector('button');
  const menu = field.querySelector('.hunt-species-menu');
  const list = field.querySelector('.hunt-species-list');
  const empty = field.querySelector('.hunt-species-empty');
  let matches = [];
  let active = -1;
  let searching = false;

  function setOpen(open) {
    menu.hidden = !open;
    input.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Recolher espécies' : 'Mostrar espécies');
  }
  function close() {
    input.value = huntForm.species;
    input.removeAttribute('aria-activedescendant');
    searching = false;
    setOpen(false);
  }
  function show() {
    const query = searching ? speciesSearchKey(input.value) : '';
    const numeric = /^\\d+$/.test(query);
    const exact = [], starts = [], includes = [];
    for (const { species, name, dex } of speciesOptions) {
      const value = numeric ? (query.startsWith('0') ? dex : String(species.id)) : name;
      if (query ? value === query : species.name === huntForm.species) exact.push(species);
      else if (value.startsWith(query)) starts.push(species);
      else if (value.includes(query)) includes.push(species);
    }
    matches = [...exact, ...starts, ...includes];
    active = -1;
    input.removeAttribute('aria-activedescendant');
    list.replaceChildren(...matches.map((species, index) => {
      const option = document.createElement('div'); option.className = 'hunt-species-option';
      option.id = 'hunt-species-option-' + species.id;
      option.dataset.index = index;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');
      const icon = document.createElement('img');
      icon.src = iconUrl(species.id); icon.alt = ''; icon.loading = 'lazy'; icon.width = 40; icon.height = 30;
      const name = document.createElement('b'); name.textContent = species.name;
      const dex = document.createElement('small'); dex.textContent = '#' + speciesDexText(species);
      option.append(icon, name, dex);
      return option;
    }));
    empty.hidden = matches.length > 0;
    list.hidden = !matches.length;
    setOpen(true);
    list.scrollTop = 0;
  }
  function choose(species) {
    input.value = species.name;
    if (species.name !== huntForm.species) readHuntForm(form, 'species');
    close();
    input.select();
  }
  input.addEventListener('focus', () => input.select());
  input.addEventListener('click', () => { if (menu.hidden) { input.select(); show(); } });
  input.addEventListener('input', () => { searching = true; show(); });
  input.addEventListener('blur', close);
  toggle.addEventListener('mousedown', event => event.preventDefault());
  toggle.addEventListener('click', () => {
    input.focus();
    if (menu.hidden) show(); else close();
  });
  list.addEventListener('mousedown', event => { if (event.target.closest('[role="option"]')) event.preventDefault(); });
  list.addEventListener('click', event => {
    const option = event.target.closest('[role="option"]');
    if (option) choose(matches[Number(option.dataset.index)]);
  });
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (menu.hidden) show();
      if (!matches.length) return;
      list.children[active]?.setAttribute('aria-selected', 'false');
      const step = event.key === 'ArrowDown' ? 1 : -1;
      active = active < 0 ? (step === 1 ? 0 : matches.length - 1) : (active + step + matches.length) % matches.length;
      const option = list.children[active];
      option.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', option.id);
      option.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (menu.hidden) show();
      else if (active >= 0 || (searching && matches.length)) choose(matches[Math.max(0, active)]);
    } else if (event.key === 'Escape' && !menu.hidden) {
      event.preventDefault();
      close();
      input.select();
    }
  });
  return field;
}

function huntFormElement() {
  // The whole screen is one form: the Pokémon panel on the left, the result toolbar and the hunts on the right.
  const form = document.createElement('form');
  form.id = 'hunt-form'; form.className = 'hunt-wrap';
  form.addEventListener('submit', event => event.preventDefault());
  const side = document.createElement('aside'); side.className = 'hunt-side'; side.setAttribute('aria-label', 'Seu Pokémon');
  const mon = document.createElement('section'); mon.id = 'hunt-mon'; mon.className = 'hunt-mon';
  const field = (label, control, cls) => { const box = document.createElement('label'); box.className = 'hf' + (cls ? ' ' + cls : ''); const span = document.createElement('span'); span.textContent = label; box.append(span, control); return box; };
  const input = (type, value, attrs) => { const element = document.createElement('input'); element.type = type; element.value = value; for (const name in attrs || {}) element.setAttribute(name, attrs[name]); return element; };
  const section = (id, title, cls, ...children) => {
    const box = document.createElement('details'); box.className = 'hunt-sec'; box.id = 'hunt-' + id;
    box.open = huntForm.sections[id];
    const summary = document.createElement('summary');
    const meta = document.createElement('span'); meta.className = 'hunt-sec-meta';
    summary.append(title, meta);
    const body = document.createElement('div'); body.className = 'hunt-sec-body' + (cls ? ' ' + cls : '');
    body.append(...children);
    box.append(summary, body);
    box.addEventListener('toggle', () => {
      if (huntForm.sections[id] === box.open) return;
      huntForm.sections[id] = box.open;
      saveHunt();
    });
    return box;
  };
  const level = input('number', huntForm.level, { min: 1, max: 300, name: 'level' });
  const nature = document.createElement('select'); nature.name = 'nature';
  NATURES.forEach((name, index) => {
    const up = ['atk', 'def', 'spe', 'spa', 'spd'][Math.floor(index / 5)], down = ['atk', 'def', 'spe', 'spa', 'spd'][index % 5];
    nature.append(new Option(up === down ? name + ' (neutra)' : name + ' (+' + STATS[up] + ' −' + STATS[down] + ')', String(index)));
  });
  nature.value = String(huntForm.nature);
  const shiny = input('checkbox', '', { name: 'shiny' }); shiny.checked = !!huntForm.shiny;
  const shinyLabel = document.createElement('label'); shinyLabel.className = 'hf check'; shinyLabel.append(shiny, 'Shiny');
  shinyLabel.title = 'Atributos ×' + String(HUNT.config.shinyStats).replace('.', ',');
  const ivFields = HUNT_IVS.map(([, label], index) => field(label, input('number', huntForm.ivs[index], { min: 0, max: 31, name: 'iv' + index })));
  const moveSelects = [0, 1, 2, 3].map(slot => { const select = document.createElement('select'); select.name = 'move' + slot; select.setAttribute('aria-label', 'Golpe ' + (slot + 1)); return select; });
  const trainer = input('number', huntForm.trainer, { min: 1, max: 300, name: 'trainer' });
  const bonus = input('number', huntForm.bonus, { min: 0, max: 1000, name: 'bonus' });
  // Screenshot reader and share link.
  const tools = document.createElement('div'); tools.className = 'hunt-tools';
  const file = input('file', '', { accept: 'image/*', name: 'shot', hidden: '' });
  const read = document.createElement('button'); read.type = 'button'; read.className = 'btn-soft'; read.textContent = '📷 Ler print';
  read.title = 'Print do cartão do PC ou da ficha do Pokémon\\nEscolha o arquivo ou cole com Ctrl+V\\nA leitura é feita no seu navegador\\nConfira os números depois';
  read.addEventListener('click', () => file.click());
  file.addEventListener('change', () => { if (file.files[0]) readHuntImage(file.files[0]); file.value = ''; });
  const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'btn-soft'; copy.textContent = '🔗 Copiar link';
  copy.title = 'Link desta simulação, para abrir de novo ou mandar para alguém';
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(huntLink()); copy.textContent = '✓ Link copiado'; } catch { prompt('Copie o link:', huntLink()); }
    setTimeout(() => { copy.textContent = '🔗 Copiar link'; }, 2000);
  });
  const status = document.createElement('p'); status.id = 'hunt-status'; status.className = 'hunt-status'; status.setAttribute('role', 'status');
  tools.append(read, copy, file, status);
  // Stats: calculated from level, nature, IVs and shiny, or typed over (the game's sheet shows them).
  const statInputs = HUNT_IVS.map(([stat, label], index) => field(label, input('number', '', { min: 1, max: 9999, name: 'st' + index, inputmode: 'numeric' })));
  const statNote = document.createElement('p'); statNote.className = 'stat-note'; statNote.id = 'hunt-stat-note';
  const recalc = document.createElement('button'); recalc.type = 'button'; recalc.className = 'btn-soft'; recalc.id = 'hunt-recalc'; recalc.textContent = '↺ Calcular pelos IVs';
  recalc.addEventListener('click', () => {
    // A stat field still focused would keep the typed number.
    if (statsBox.contains(document.activeElement)) document.activeElement.blur();
    huntForm.stats = null; huntForm.statsFrom = ''; saveHunt(); renderHuntResult();
  });
  const statsBox = section('stats', 'Atributos', 'stats-pick', ...statInputs, statNote, recalc);
  // Best moveset (pedido do usuário, 2026-12-06): which moves to look at, and the button that starts the search.
  const find = document.createElement('div'); find.className = 'moveset-find';
  const poolLabel = document.createElement('span'); poolLabel.className = 'side-label'; poolLabel.textContent = 'Procurar também com';
  const poolBox = (name, label, tip) => {
    const box = input('checkbox', '', { name });
    box.checked = !!huntForm.pool[name.slice(4).toLowerCase()];
    const wrap = document.createElement('label'); wrap.className = 'hf check'; wrap.append(box, label); wrap.title = tip;
    return wrap;
  };
  const findButton = document.createElement('button'); findButton.type = 'button'; findButton.className = 'btn-soft'; findButton.id = 'hunt-find';
  findButton.textContent = '✨ Achar o melhor moveset';
  findButton.title = 'Testa os golpes que ele pode aprender\\nTroca um golpe por vez enquanto a melhor hunt melhora\\nSó conta hunts com até ' + PACK.maxHits + ' golpes por abate';
  findButton.addEventListener('click', runMovesetSearch);
  find.append(poolLabel,
    poolBox('poolHm', 'HMs', 'HMs da Loja de Celadon\\nCompradas uma vez, não se gastam'),
    poolBox('poolMini', 'Mini TMs', 'As 20 TMs da Mini TM Box\\nAtaques básicos, baratos'),
    poolBox('poolTm', 'TMs raras', 'As TMs da TM Box\\nRaras e gastas ao ensinar'),
    findButton);
  side.append(section('overview', 'Resumo e importação', '', mon, tools),
    section('pokemon', 'Pokémon', '', huntSpeciesField(form), field('Nível', level), shinyLabel, field('Natureza', nature, 'wide')),
    statsBox,
    section('moves', 'Golpes que ele sabe', 'moves-pick', ...moveSelects, find),
    section('ivs', 'IVs', 'ivs', ...ivFields),
    section('account', 'Sua conta', '', field('Nível do treinador', trainer), field('Bônus de XP (%)', bonus)));
  // Result toolbar (same pattern as the lists): filters on the left, order on the right.
  const main = document.createElement('section'); main.className = 'hunt-main'; main.setAttribute('aria-label', 'Hunts');
  const bar = document.createElement('div'); bar.className = 'hunt-bar';
  const region = document.createElement('select'); region.name = 'region'; region.setAttribute('aria-label', 'Região');
  for (const option of document.getElementById('region').options) region.append(new Option(option.textContent, option.value));
  region.value = state.region;
  const above = document.createElement('select'); above.name = 'above'; above.setAttribute('aria-label', 'Hunts acima do nível do Pokémon');
  const aboveSteps = [...new Set([0, 5, 8, 10, 15, 20, 30, 50, huntForm.above])].sort((a, b) => a - b);
  for (const step of aboveSteps) above.append(new Option(step ? 'Hunts até ' + step + ' níveis acima' : 'Só hunts até o nível dele', String(step)));
  above.value = String(huntForm.above);
  // Most HP the hunt may cost per minute (after regeneration); above it the hunt is not recommended.
  const loss = document.createElement('select'); loss.name = 'loss'; loss.setAttribute('aria-label', 'Vida perdida por minuto aceita');
  loss.title = 'Vida perdida por minuto aceita\\nJá descontada a recuperação parado (1% por segundo)\\nAcima disso a hunt não é recomendada';
  for (const step of [0.25, 0.5, 1, 1.5, 2]) loss.append(new Option('Vida perdida até ' + number.format(step * 100) + '%/min', String(step)));
  loss.append(new Option('Vida perdida: até as poções darem conta', 'max'));
  loss.value = Number.isFinite(huntForm.maxLoss) ? String(huntForm.maxLoss) : 'max';
  if (loss.selectedIndex < 0) loss.value = '1';
  const sortLabel = document.createElement('span'); sortLabel.className = 'side-label'; sortLabel.textContent = 'Ordenar';
  const sort = document.createElement('select'); sort.name = 'sort'; sort.setAttribute('aria-label', 'Ordenar hunts');
  for (const [value, label] of [['xp', 'Mais XP por hora'], ['shiny', 'XP + shiny S/A'], ['safe', 'Menos dano'], ['fast', 'Abate mais rápido']]) sort.append(new Option(label, value));
  sort.value = huntForm.sort;
  const count = document.createElement('p'); count.className = 'hunt-count'; count.id = 'hunt-count';
  const sortBox = document.createElement('div'); sortBox.className = 'hunt-sort'; sortBox.append(sortLabel, sort);
  bar.append(region, above, loss, sortBox, count);
  const result = document.createElement('div'); result.id = 'hunt-result';
  main.append(bar, result);
  form.append(side, main);
  const changed = event => { if (event.target.name !== 'species') readHuntForm(form, event.target.name); };
  form.addEventListener('input', changed);
  form.addEventListener('change', changed);
  fillHuntMoves(form, false);
  return form;
}
// Move selects for the chosen species; reset to the defaults when the species changes.
function fillHuntMoves(form, reset) {
  const species = huntByName.get(key(huntForm.species));
  const selects = [...form.querySelectorAll('select[name^="move"]')];
  if (!species) { for (const select of selects) select.replaceChildren(new Option('—', '')); return; }
  const options = huntLearnable(species.id, huntForm.level);
  if (reset || !huntForm.moves.length || huntForm.movesFor !== species.id) { huntForm.moves = huntDefaultMoves(species, huntForm.level); huntForm.movesFor = species.id; }
  selects.forEach((select, slot) => {
    select.replaceChildren(new Option('— vazio —', ''), ...options.map(([moveKey, origin]) => {
      const move = HUNT.moves[moveKey];
      return new Option(move.name + ' · ' + (TYPE_NAMES[move.type] || move.type) + (move.power ? ' ' + move.power : '') + ' · ' + origin, moveKey);
    }));
    select.value = huntForm.moves[slot] || '';
  });
}
// Fields that change the stats drop the exact stats read from the sheet.
const STAT_FIELDS = new Set(['species', 'level', 'nature', 'shiny', 'iv0', 'iv1', 'iv2', 'iv3', 'iv4', 'iv5']);
function readHuntForm(form, changedName) {
  const value = name => form.elements[name].value;
  const speciesChanged = changedName === 'species';
  if (speciesChanged) huntForm.species = value('species');
  huntForm.level = Math.max(1, Math.min(300, Number(value('level')) || 1));
  huntForm.nature = Number(value('nature'));
  huntForm.shiny = form.elements.shiny.checked;
  huntForm.ivs = HUNT_IVS.map((_, index) => Math.max(0, Math.min(31, Number(value('iv' + index)) || 0)));
  huntForm.trainer = Math.max(1, Number(value('trainer')) || 1);
  huntForm.bonus = Math.max(0, Number(value('bonus')) || 0);
  huntForm.above = Math.max(0, Number(value('above')) || 0);
  huntForm.maxLoss = value('loss') === 'max' ? Infinity : Number(value('loss')) || PACK.maxLoss;
  huntForm.sort = value('sort');
  huntForm.pool = { hm: form.elements.poolHm.checked, mini: form.elements.poolMini.checked, tm: form.elements.poolTm.checked };
  if (changedName === 'region') { state.region = value('region'); save(); }
  if (STAT_FIELDS.has(changedName)) { huntForm.stats = null; huntForm.statsFrom = ''; }
  // A stat typed over: the six numbers in the fields become the exact stats (empty or 0 keeps waiting).
  if (/^st\\d$/.test(changedName || '')) {
    const typed = HUNT_IVS.map((_, index) => Math.round(Number(value('st' + index))));
    if (typed.every(number => number >= 1 && number <= 9999)) { huntForm.stats = typed; huntForm.statsFrom = 'manual'; }
    else { saveHunt(); return; }
  }
  if (speciesChanged || changedName === 'level') fillHuntMoves(form, speciesChanged);
  else huntForm.moves = [0, 1, 2, 3].map(slot => value('move' + slot)).filter(Boolean);
  huntForm.shown = 30;
  saveHunt();
  renderHuntResult();
}
// Puts huntForm back into the form controls (after a screenshot or a link).
function syncHuntForm() {
  const form = document.getElementById('hunt-form');
  if (!form) return;
  form.elements.species.blur();
  form.elements.species.value = huntForm.species;
  form.elements.level.value = huntForm.level;
  form.elements.nature.value = String(huntForm.nature);
  form.elements.shiny.checked = !!huntForm.shiny;
  huntForm.ivs.forEach((value, index) => { form.elements['iv' + index].value = value; });
  form.elements.trainer.value = huntForm.trainer;
  fillHuntMoves(form, false);
}

// ---------- Screenshot reader (OCR in the browser, Tesseract.js loaded only when used) ----------
let tesseractLoad = null;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!tesseractLoad) {
    tesseractLoad = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
      script.onload = () => resolve(window.Tesseract);
      script.onerror = () => { tesseractLoad = null; reject(new Error('não deu para carregar o leitor de texto')); };
      document.head.append(script);
    });
  }
  return tesseractLoad;
}
// Three versions of the print, bigger: grays, strong black and white (red and blue text turn black),
// and inverted (white text on dark badges, like the level). Each is read and the texts are combined.
// The colored canvas stays too (shots.color): the IV cells are read again one by one from it.
async function prepareShots(blob) {
  const image = await createImageBitmap(blob);
  const scale = Math.max(1, Math.min(4, 1400 / image.width));
  const width = Math.round(image.width * scale), height = Math.round(image.height * scale);
  const base = document.createElement('canvas'); base.width = width; base.height = height;
  const context = base.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingEnabled = false;
  context.drawImage(image, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height);
  const variant = map => {
    const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
    const out = new ImageData(width, height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const light = 0.299 * pixels.data[i] + 0.587 * pixels.data[i + 1] + 0.114 * pixels.data[i + 2];
      const value = map(light);
      out.data[i] = out.data[i + 1] = out.data[i + 2] = value; out.data[i + 3] = 255;
    }
    canvas.getContext('2d').putImageData(out, 0, 0);
    return canvas;
  };
  const shots = [variant(light => light), variant(light => (light < 150 ? 0 : 255)), variant(light => (light > 170 ? 0 : 255))];
  shots.color = base;
  return shots;
}
// IV numbers of a line, fixing the pixel font's usual misreads: "1%" → 15, "2T" → 27, "2324" → 23 24.
function ivNumbers(line) {
  const fixed = line.toUpperCase().replace(/(\\d)%/g, '$15').replace(/(\\d)T|T(\\d)/g, (match, a, b) => (a ? a + '7' : '7' + b)).replace(/(\\d)[O](\\d)?/g, (match, a, b) => a + '0' + (b || ''));
  const out = [];
  for (const token of fixed.match(/\\d+/g) || []) {
    if (token.length === 4 && Number(token.slice(0, 2)) <= 31 && Number(token.slice(2)) <= 31) out.push(Number(token.slice(0, 2)), Number(token.slice(2)));
    else if (token.length <= 2 && Number(token) <= 31) out.push(Number(token));
  }
  return out;
}
// Edit distance, to accept a letter or two read wrong (TYRAHITAR → Tyranitar).
function editDistance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}
// The nature closest to the words read ("IR GISH" → Impish): every run of 1 to 3 words glued together,
// at most "most" letters wrong and a third of the name, and only when one nature is the closest.
function closeNature(words, most) {
  let best = -1, bestScore = Infinity, tie = false;
  for (let from = 0; from < words.length; from++) for (let to = from + 1; to <= Math.min(words.length, from + 3); to++) {
    const word = words.slice(from, to).join('');
    if (word.length < 4 || word.length > 8) continue;
    NATURES.forEach((name, index) => {
      const distance = editDistance(word, name.toUpperCase());
      if (distance > most || distance > name.length / 3) return;
      const score = distance / name.length;
      if (score < bestScore - 1e-9) { best = index; bestScore = score; tie = false; }
      else if (Math.abs(score - bestScore) < 1e-9 && index !== best) tie = true;
    });
  }
  return tie ? -1 : best;
}
// What prints of the PC card or of the sheet tell: species, level, nature, IVs, moves.
function parseHuntText(texts) {
  const upper = texts.join('\\n').toUpperCase().replace(/[|]/g, 'I');
  const found = {};
  const flat = ' ' + upper.replace(/[^A-Z0-9.\\/ ]+/g, ' ').replace(/\\s+/g, ' ') + ' ';
  const names = [...huntSpecies].sort((a, b) => b.name.length - a.name.length).map(species => [species, species.name.toUpperCase().replace(/[^A-Z0-9 ]+/g, ' ').trim()]);
  const exact = names.find(([, name]) => name.length >= 4 && flat.includes(' ' + name + ' '));
  if (exact) found.species = exact[0];
  else {
    let best = null;
    for (const token of new Set(flat.split(' ').filter(word => /^[A-Z]{4,}$/.test(word)))) {
      for (const [species, name] of names) {
        if (name.includes(' ') || Math.abs(name.length - token.length) > 2) continue;
        const distance = editDistance(token, name);
        if (distance <= Math.max(1, Math.floor(name.length / 4)) && (!best || distance < best.distance)) best = { species, distance };
      }
    }
    if (best) found.species = best.species;
  }
  // "Nv. 134" is often read as "He. 134": any one or two letters with a dot before a 1–3 digit number.
  // "Nv" needs its dot: on the sheet "IV 28" is read as "NV 28".
  const named = upper.match(/(?:N[VY]\\s*\\.|N[IÍ]VEL|LV)\\s*(\\d{1,3})/);
  const level = named || upper.match(/\\b[A-Z]{1,2}[.,:]\\s*(\\d{1,3})\\b(?!\\s*%)/);
  if (level && Number(level[1]) >= 1 && Number(level[1]) <= 300) { found.level = Number(level[1]); found.levelLoose = !named; }
  // "Poder 2.953" on the PC card is the sum of the six stats.
  const power = upper.match(/P[OA]D[EA]R\\s*(\\d[.,]?\\d{3})\\b/);
  if (power) found.power = Number(power[1].replace(/[.,]/g, ''));
  // "76%": share of the IV potential (sum of the six IVs ÷ 186).
  const percent = upper.match(/\\b(\\d{1,3})\\s*%/);
  if (percent && Number(percent[1]) <= 100) found.ivPercent = Number(percent[1]);
  let nature = NATURES.findIndex(name => new RegExp('\\\\b' + name.toUpperCase() + '\\\\b').test(upper));
  if (nature < 0) {
    // On the PC card the nature closes the "Poder" line ("Poder 2 BHD Ir gish"): up to 2 letters wrong there,
    // and 1 anywhere else.
    for (const line of upper.split('\\n')) {
      const tail = line.match(/P[OA]D[EA]R[\\s\\d.,]*(.*)$/);
      if (!tail) continue;
      nature = closeNature(tail[1].split(/\\s+/).map(word => word.replace(/[^A-Z]/g, '')).filter(Boolean), 2);
      if (nature >= 0) break;
    }
    if (nature < 0) for (const word of new Set(flat.split(' ').filter(word => /^[A-Z]{5,7}$/.test(word)))) {
      nature = closeNature([word], 1);
      if (nature >= 0) break;
    }
    if (nature >= 0) found.natureGuess = true;
  }
  if (nature >= 0) found.nature = nature;
  // Sheet: "IV 29/31" six times; PC card: a line with the six IV numbers (in any of the readings).
  const sheetIvs = [...upper.matchAll(/IV\\s*(\\d{1,2})\\s*\\/\\s*31/g)].map(match => Number(match[1]));
  if (sheetIvs.length === 6) found.ivs = sheetIvs;
  else {
    let bestLine = [];
    for (const text of texts) {
      for (const line of text.split('\\n')) {
        const numbers = ivNumbers(line);
        if (numbers.length === 6) { found.lineIvs = found.lineIvs || []; found.lineIvs.push(numbers); break; }
        if (numbers.length > bestLine.length && numbers.length <= 6) bestLine = numbers;
      }
    }
    if (!found.lineIvs && bestLine.length >= 4) found.partialIvs = bestLine;
  }
  const moves = [];
  for (const [name, moveKey] of huntMoveByUpper) if (name.length >= 4 && flat.includes(' ' + name.replace(/[^A-Z0-9 ]+/g, ' ').trim() + ' ')) moves.push(moveKey);
  if (moves.length) found.moves = moves.slice(0, 4);
  return found;
}

// ---------- Reading by position (2026-12-04: the prints of a shiny Dragonite came out wrong) ----------
// Tesseract also gives each word's box. Positions say what a number is: the sheet's six big stats sit in a
// 2×3 grid, and the PC card's six IVs in one row. The same spot read in several versions of the print is
// one number, the value most read there.
const mostRead = votes => {
  const count = new Map();
  for (const value of votes) count.set(value, (count.get(value) || 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1])[0][0];
};
// Groups boxes into rows (centers within half a height), each row left to right, rows top to bottom.
function rowsOf(boxes) {
  const rows = [];
  for (const box of [...boxes].sort((a, b) => a.cy - b.cy)) {
    const row = rows.find(other => Math.abs(other.cy - box.cy) < box.h / 2);
    if (row) row.items.push(box); else rows.push({ cy: box.cy, items: [box] });
  }
  return rows.map(row => row.items.sort((a, b) => a.cx - b.cx));
}
// Same spot in several readings → one box with every value read there.
function mergeSpots(boxes) {
  const spots = [];
  for (const box of boxes) {
    const spot = spots.find(other => !other.pair === !box.pair && Math.abs(other.cx - box.cx) < Math.max(box.h, other.h) * 0.8 && Math.abs(other.cy - box.cy) < Math.max(box.h, other.h) / 2);
    if (spot) spot.votes.push(box.value); else spots.push({ ...box, votes: [box.value] });
  }
  for (const spot of spots) spot.value = mostRead(spot.votes);
  return spots;
}
const boxOf = (word, value) => ({ value, x0: word.x0, x1: word.x1, y0: word.y0, y1: word.y1, h: word.y1 - word.y0, cx: (word.x0 + word.x1) / 2, cy: (word.y0 + word.y1) / 2 });
// The sheet's "Atributos e potencial": HP, Ataque, Defesa on top, At. esp., Def. esp., Velocidade below,
// each a big number with "IV n /31" to its right.
function sheetStats(pages) {
  const numbers = [];
  for (const page of pages) for (const word of page.words) {
    const text = word.text.replace(/[.,:;]+$/, '');
    if (/^\\d{2,4}$/.test(text)) numbers.push(boxOf(word, Number(text)));
  }
  const heights = numbers.filter(box => box.value >= 100).map(box => box.h).sort((a, b) => a - b);
  if (heights.length < 6) return null;
  const tall = heights[Math.floor(heights.length * 0.75)];
  const rows = rowsOf(mergeSpots(numbers.filter(box => box.h >= tall * 0.7)));
  let grid = null;
  for (let a = 0; a < rows.length && !grid; a++) for (let b = a + 1; b < rows.length && !grid; b++) {
    const pairs = [];
    for (const top of rows[a]) {
      const low = rows[b].find(box => Math.abs(box.x0 - top.x0) < top.h * 0.8 || Math.abs(box.x1 - top.x1) < top.h * 0.8);
      if (low) pairs.push([top, low]);
    }
    if (pairs.length >= 3) grid = pairs.slice(-3);
  }
  if (!grid) return null;
  const cells = [...grid.map(pair => pair[0]), ...grid.map(pair => pair[1])];
  // The IV of each cell: the first small number to the right of the stat, before the next column.
  const step = grid[1][0].x0 - grid[0][0].x0;
  const small = [];
  for (const page of pages) for (const word of page.words) {
    const text = word.text.replace(/[^0-9]/g, '');
    if (/^\\d{1,2}$/.test(text) && Number(text) <= 31 && word.y1 - word.y0 < tall * 0.8) small.push({ ...boxOf(word, Number(text)), page });
  }
  const ivs = cells.map(cell => {
    const votes = [];
    for (const page of pages) {
      const near = small.filter(box => box.page === page && box.x0 > cell.x1 && box.x0 < cell.x0 + step * 0.95 && box.cy > cell.y0 && box.cy < cell.y1 + cell.h * 0.5)
        .sort((a, b) => a.x0 - b.x0)[0];
      if (near) votes.push(near.value);
    }
    return votes.length ? mostRead(votes) : null;
  });
  return { stats: cells.map(cell => cell.value), ivs: ivs.every(value => value !== null) ? ivs : null };
}
// A digits-only reader for single cells (one line of text, only 0–9).
let digitWorker = null;
function digitReader(Tesseract) {
  if (!digitWorker) {
    digitWorker = (async () => {
      const worker = await Tesseract.createWorker('eng');
      await worker.setParameters({ tessedit_char_whitelist: '0123456789', tessedit_pageseg_mode: '7' });
      return worker;
    })();
  }
  return digitWorker;
}
// One cell of the colored print, cleaned: the colored outline PokeAFK Tools draws around the IVs that
// count (and other bright colors) turns into background, the text turns black on white, twice the size.
// With keepColor (the orange number of "Poder"), colors stay and the text is what differs from the background.
function cellCanvas(color, box, keepColor = false) {
  const x0 = Math.round(box.x0), y0 = Math.round(box.y0), width = Math.round(box.x1 - box.x0), height = Math.round(box.y1 - box.y0);
  if (x0 < 0 || y0 < 0 || x0 + width > color.width || y0 + height > color.height || width < 6 || height < 6) return null;
  const data = color.getContext('2d', { willReadFrequently: true }).getImageData(x0, y0, width, height).data;
  const lights = [];
  const kept = [];
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const light = 0.299 * r + 0.587 * g + 0.114 * b;
    const bright = !keepColor && Math.max(r, g, b) - Math.min(r, g, b) > 80 && light > 70;
    kept.push(bright ? -1 : light);
    if (!bright) lights.push(light);
  }
  if (!lights.length) return null;
  const background = [...lights].sort((a, b) => a - b)[Math.floor(lights.length / 2)];
  const darkPage = background < 110;
  const pad = 12, zoom = 2;
  const canvas = document.createElement('canvas'); canvas.width = width * zoom + pad * 2; canvas.height = height * zoom + pad * 2;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
  const small = document.createElement('canvas'); small.width = width; small.height = height;
  const out = new ImageData(width, height);
  kept.forEach((light, index) => {
    const ink = light >= 0 && (keepColor ? Math.abs(light - background) > 60 : darkPage ? light > 140 : light < 120);
    out.data[index * 4] = out.data[index * 4 + 1] = out.data[index * 4 + 2] = ink ? 0 : 255; out.data[index * 4 + 3] = 255;
  });
  small.getContext('2d').putImageData(out, 0, 0);
  context.imageSmoothingEnabled = false;
  context.drawImage(small, pad, pad, width * zoom, height * zoom);
  return canvas;
}
// One cell read with the digits-only reader: an IV (up to 2 digits, 0–31) or, with "digits", a longer number.
async function readCell(Tesseract, color, box, digits = 2) {
  const canvas = cellCanvas(color, box, digits > 2);
  if (!canvas) return null;
  const worker = await digitReader(Tesseract);
  const { data } = await worker.recognize(canvas);
  const text = (data.text || '').replace(/\\D/g, '');
  if (!text || text.length > digits) return null;
  return digits === 2 && Number(text) > 31 ? null : { value: Number(text), confidence: data.confidence || 0 };
}
// The number after "Poder" on the PC card, read again with the digits-only reader when the full reading
// missed it ("Poder 2 BHD").
async function powerFromCrop(Tesseract, pages, color) {
  for (const page of pages) {
    const word = page.words.find(one => /^P[OA]D[EA]R$/i.test(one.text.replace(/[^A-Za-z]/g, '')));
    if (!word) continue;
    const h = word.y1 - word.y0;
    // A few widths (a cut number loses digits). The thousands dot may come out as a digit: "25869" is
    // tried as 2.869 too. The Poder check keeps the one that fits.
    const guesses = [];
    for (const width of [5.5, 6.5, 7.5]) {
      const read = await readCell(Tesseract, color, { x0: word.x1 + h * 0.2, x1: word.x1 + h * width, y0: word.y0 - h * 0.3, y1: word.y1 + h * 0.3 }, 5);
      if (!read || read.value < 100) continue;
      const text = String(read.value);
      guesses.push(read.value);
      if (text.length >= 5) guesses.push(Number(text.slice(0, -4) + text.slice(-3)));
    }
    if (guesses.length) return [...new Set(guesses)];
  }
  return [];
}
// The PC card's IV row: numbers up to 31 by position ("2719" read as one word splits in two); cells no
// reading got are read again one by one, and every cell gets one more vote from the digits-only reader.
// Returns six lists of candidate values (most read first), or null when there is no IV row.
async function cardIvSlots(Tesseract, pages, color) {
  const tokens = [];
  for (const page of pages) for (const word of page.words) {
    const numbers = ivNumbers(word.text);
    const digits = word.text.replace(/\\D/g, '');
    if (!numbers.length || digits.length > 4 || /[.,]\\d{3}/.test(word.text)) continue;
    // Two cells read as one word ("2719") stay one box until the distance between cells is known.
    if (numbers.length === 1) tokens.push(boxOf(word, numbers[0]));
    else if (numbers.length === 2) tokens.push({ ...boxOf(word, numbers[0] * 100 + numbers[1]), pair: true });
  }
  const spots = mergeSpots(tokens);
  const rows = rowsOf(spots).filter(row => row.reduce((count, box) => count + (box.pair ? 2 : 1), 0) >= 3)
    .sort((a, b) => b.reduce((count, box) => count + (box.pair ? 2 : 1), 0) - a.reduce((count, box) => count + (box.pair ? 2 : 1), 0));
  if (!rows.length) return null;
  const singles = rows[0].filter(box => !box.pair), pairs = rows[0].filter(box => box.pair);
  const median = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
  // Distance between cells: a pair spans two cells (its width = one step + one number's width); two
  // single numbers are one or more steps apart.
  const fromPair = pairs.length && singles.length ? median(pairs.map(box => box.x1 - box.x0)) - median(singles.map(box => box.x1 - box.x0)) : 0;
  const gaps = singles.slice(1).map((box, index) => box.cx - singles[index].cx).filter(gap => gap > 0);
  let step = gaps.length ? Math.min(...gaps) : fromPair;
  if (fromPair > 0 && gaps.length && Math.abs(step / fromPair - 2) < 0.3) step /= 2;
  if (!(step > 0)) return null;
  const row = [];
  for (const box of rows[0]) {
    if (!box.pair) { row.push(box); continue; }
    row.push({ ...box, cx: box.cx - step / 2, votes: box.votes.map(value => Math.floor(value / 100)) },
      { ...box, cx: box.cx + step / 2, votes: box.votes.map(value => value % 100) });
  }
  row.sort((a, b) => a.cx - b.cx);
  // Column of each known number, counted from the first one read.
  const known = new Map();
  for (const box of row) {
    const column = Math.round((box.cx - row[0].cx) / step);
    if (!known.has(column)) known.set(column, box.votes); else known.get(column).push(...box.votes);
  }
  const last = Math.max(...known.keys());
  if (last > 5) return null;
  const h = [...row].map(box => box.h).sort((a, b) => a - b)[Math.floor(row.length / 2)];
  const cy = row.reduce((sum, box) => sum + box.cy, 0) / row.length;
  const cell = column => ({ x0: row[0].cx + (column - 0.45) * step, x1: row[0].cx + (column + 0.45) * step, y0: cy - h * 0.85, y1: cy + h * 0.85 });
  // The six cells start somewhere from 5 − last columns before the first number read to the first one.
  const reads = new Map();
  for (let column = last - 5; column <= 5; column++) reads.set(column, await readCell(Tesseract, color, cell(column)));
  let best = null;
  for (let start = last - 5; start <= 0; start++) {
    let score = 0, ok = true;
    for (let column = start; column < start + 6; column++) {
      if (known.has(column)) continue;
      const read = reads.get(column);
      if (!read) { ok = false; break; }
      score += read.confidence;
    }
    if (ok && (!best || score > best.score)) best = { start, score };
  }
  const start = best ? best.start : Math.max(last - 5, Math.min(0, -Math.floor((5 - last) / 2)));
  return Array.from({ length: 6 }, (_, index) => {
    const column = start + index;
    const votes = [...(known.get(column) || [])];
    const read = reads.get(column);
    const count = new Map();
    for (const value of votes) count.set(value, (count.get(value) || 0) + 1);
    if (read) count.set(read.value, (count.get(read.value) || 0) + 0.5);
    return [...count].sort((a, b) => b[1] - a[1] || (read && b[0] === read.value) - (read && a[0] === read.value)).map(([value]) => value);
  });
}
// "Poder" is the sum of the stats: with species, level and nature known, it tells whether the Pokémon is
// shiny and, among the values read for each IV (any value for up to two IVs not read), which ones match.
function solveWithPower(found) {
  const slots = found.ivSlots || (found.ivs ? found.ivs.map(value => [value]) : null);
  if (!slots) return;
  const first = slots.map(list => (list.length ? list[0] : null));
  if (first.every(value => value !== null)) found.ivs = first;
  // The power read in full, or the guesses of the digits-only reader ("25869" may be "2.869").
  const powers = found.power ? [found.power] : found.powerGuesses || [];
  if (!powers.length || !found.species || !found.level || found.nature === undefined) return;
  const open = slots.filter(list => !list.length).length;
  if (open > 2) return;
  const lists = slots.map(list => (list.length ? list : Array.from({ length: 32 }, (_, value) => value)));
  if (lists.reduce((total, list) => total * list.length, 1) > 50000) return;
  const total = (ivs, shiny) => Object.values(statsOf(HUNT, found.species, found.level, ivs, found.nature, shiny)).reduce((a, b) => a + b, 0);
  const options = [];
  const walk = (index, ivs, rank) => {
    if (index === 6) {
      for (const shiny of [false, true]) {
        const sum = total(ivs, shiny);
        if (powers.includes(sum)) options.push({ ivs: [...ivs], shiny, rank, power: sum });
      }
      return;
    }
    lists[index].forEach((value, at) => { ivs.push(value); walk(index + 1, ivs, rank + at); ivs.pop(); });
  };
  walk(0, [], 0);
  // A nature read with letters wrong may be another one: the Poder decides when only one fits.
  if (!options.length && found.natureGuess) {
    const guessed = found.nature;
    const fits = NATURES.map((_, nature) => nature).filter(nature => {
      found.nature = nature;
      const before = options.length;
      walk(0, [], 0);
      return options.length > before;
    });
    if (fits.length === 1) { found.nature = fits[0]; options.length = 0; walk(0, [], 0); }
    else { found.nature = guessed; options.length = 0; }
  }
  if (!options.length) { if (found.power) found.powerMismatch = true; return; }
  found.power = options[0].power;
  const shinies = new Set(options.map(option => option.shiny));
  if (shinies.size === 1) { found.shiny = [...shinies][0]; found.byPower = true; }
  let kept = options;
  // The IV percent on the card keeps only the sums that round to it.
  if (found.ivPercent !== undefined) {
    const close = kept.filter(option => Math.round(option.ivs.reduce((a, b) => a + b, 0) / 186 * 100) === found.ivPercent);
    if (close.length) kept = close;
  }
  // Most-read values first.
  kept.sort((a, b) => a.rank - b.rank);
  const distinct = [...new Map(kept.map(option => [option.ivs.join('/'), option])).values()];
  found.ivs = distinct[0].ivs;
  if (distinct.length > 1 && distinct[1].rank === distinct[0].rank) found.ivChoices = distinct.slice(0, 4).map(option => option.ivs);
  delete found.partialIvs;
}
async function recognizeHuntImage(blob, say) {
    say('Lendo o print… (na primeira vez baixa o leitor de texto, ~5 MB)');
    const Tesseract = await loadTesseract();
    const shots = await prepareShots(blob);
    const pages = [];
    for (const canvas of shots) {
      const data = (await Tesseract.recognize(canvas, 'eng')).data;
      pages.push({ text: data.text || '', words: (data.words || []).map(word => ({ text: word.text, x0: word.bbox.x0, y0: word.bbox.y0, x1: word.bbox.x1, y1: word.bbox.y1 })) });
    }
    const found = parseHuntText(pages.map(page => page.text));
    const sheet = sheetStats(pages);
    if (sheet) {
      found.stats = sheet.stats;
      // On the sheet "IV 28" looks like "Nv. 28": only a level written as "Nv." counts there.
      if (found.levelLoose) delete found.level;
      if (!found.ivs && sheet.ivs) found.ivs = sheet.ivs;
    } else if (!found.ivs) {
      say('Lendo os IVs um a um…');
      const slots = await cardIvSlots(Tesseract, pages, shots.color);
      if (slots) {
        // The lines with six numbers vote too.
        for (const line of found.lineIvs || []) line.forEach((value, index) => { if (!slots[index].includes(value)) slots[index].push(value); });
        found.ivSlots = slots;
      } else if (found.lineIvs) found.ivs = found.lineIvs[0];
      if (!found.power) found.powerGuesses = await powerFromCrop(Tesseract, pages, shots.color);
    }
    if (!found.stats) solveWithPower(found);
    return found;
}
async function readHuntImage(blob) {
  const overview = document.getElementById('hunt-overview');
  if (overview) overview.open = true;
  const status = document.getElementById('hunt-status');
  const say = text => { if (status) status.textContent = text; };
  try {
    const found = await recognizeHuntImage(blob, say);
    const read = [], missing = [];
    if (found.species) { huntForm.species = found.species.name; read.push(found.species.name); } else missing.push('espécie');
    if (found.level) { huntForm.level = found.level; huntForm.trainer = Math.max(huntForm.trainer, found.level); read.push('Nv. ' + found.level); } else missing.push('nível');
    if (found.nature !== undefined) { huntForm.nature = found.nature; read.push(NATURES[found.nature]); } else if (!found.stats) missing.push('natureza');
    if (found.ivs) { huntForm.ivs = found.ivs; read.push('IVs ' + found.ivs.join('/')); }
    if (found.ivChoices) read.push('(ou ' + found.ivChoices.slice(1).map(ivs => ivs.join('/')).join(' ou ') + ')');
    else if (!found.ivs && found.ivSlots) {
      const names = HUNT_IVS.filter((_, index) => !found.ivSlots[index].length).map(([, label]) => label);
      missing.push('IV de ' + names.join(' e '));
      huntForm.ivs = found.ivSlots.map((list, index) => (list.length ? list[0] : huntForm.ivs[index]));
    } else if (!found.ivs && !found.stats) missing.push('IVs');
    if (found.shiny !== undefined) { huntForm.shiny = found.shiny; read.push(found.shiny ? 'shiny' : 'não shiny'); }
    if (found.byPower) read.push('conferido pelo Poder ' + number.format(found.power));
    else if (!found.stats && !found.power) missing.push('Poder');
    if (found.stats) {
      huntForm.stats = found.stats; huntForm.statsFrom = 'print';
      read.push('atributos ' + found.stats.join('/'));
    } else { huntForm.stats = null; huntForm.statsFrom = ''; }
    const species = huntByName.get(key(huntForm.species));
    if (found.moves && species) { huntForm.moves = found.moves; huntForm.movesFor = species.id; read.push(found.moves.map(moveKey => HUNT.moves[moveKey].name).join(', ')); }
    else if (found.species) { huntForm.moves = []; huntForm.movesFor = null; }
    huntForm.source = 'print';
    saveHunt();
    syncHuntForm();
    renderHuntResult();
    const notes = [];
    if (missing.length) notes.push('Não li: ' + missing.join(', ') + (found.stats && !found.species ? ' (ficaram os do formulário)' : '') + '.');
    if (!found.stats && found.shiny === undefined) notes.push('Não deu para saber se é shiny (o ★ ao lado do nome): marque Shiny se for.');
    if (found.powerMismatch) notes.push('O Poder ' + number.format(found.power) + ' não bate com o que li: confira natureza e IVs.');
    say(read.length ? 'Lido do print: ' + read.join(' · ') + '. ' + notes.map(note => note + ' ').join('') + 'Confira os atributos com a ficha do jogo; dá para corrigir digitando.'
      : 'Não consegui ler o print. Tente um recorte maior do cartão do PC ou da ficha.');
  } catch (error) {
    say('Erro ao ler o print: ' + error.message);
  }
}
document.addEventListener('paste', event => {
  if (state.mode !== 'hunt') return;
  const item = [...(event.clipboardData?.items || [])].find(entry => entry.type.startsWith('image/'));
  if (item) { event.preventDefault(); readHuntImage(item.getAsFile()); }
});

// ---------- Results ----------
function syncHuntPanel(species) {
  const icon = document.getElementById('hunt-species-icon');
  if (species) icon.src = iconUrl(species.id);
  icon.hidden = !species;
  const mon = species ? species.name + ' · Nv. ' + huntForm.level : 'Escolha a espécie';
  const statSummary = huntForm.stats ? { manual: 'Digitados', print: 'Do print', ficha: 'Da ficha' }[huntForm.statsFrom] || 'Exatos' : 'Calculados';
  const values = {
    overview: mon,
    pokemon: mon,
    stats: statSummary,
    moves: (species ? huntForm.moves.length : 0) + ' de 4',
    ivs: huntForm.stats ? 'Atributos exatos' : huntForm.ivs.every(value => value === 31) ? 'Todos 31' : huntForm.ivs.join(' · '),
    account: 'Nv. ' + huntForm.trainer + (huntForm.bonus ? ' · +' + number.format(huntForm.bonus) + '% XP' : ''),
  };
  for (const [id, value] of Object.entries(values)) document.querySelector('#hunt-' + id + ' .hunt-sec-meta').textContent = value;
}

function renderHuntMon(species, mon) {
  const box = document.getElementById('hunt-mon');
  if (!box) return;
  if (!species) { box.innerHTML = '<p class="empty">Escolha um Pokémon da lista.</p>'; return; }
  box.innerHTML = '<span class="pic hm-pic"><img alt="" width="96" height="96"></span><h2></h2><div class="hm-types"></div><p class="hm-gcd"></p><p class="hm-note"></p>';
  const img = box.querySelector('img'); fitSprite(img, 80); img.src = sprite(species.id, huntForm.shiny);
  box.querySelector('h2').textContent = species.name + ' · Nv. ' + mon.lv + (huntForm.shiny ? ' ★' : '');
  for (const type of species.types) { const chip = document.createElement('span'); chip.className = 'type'; chip.textContent = TYPE_NAMES[type] || type; chip.style.setProperty('--t', TYPE_COLORS[type]); box.querySelector('.hm-types').append(chip); }
  syncStatInputs(mon);
  box.querySelector('.hm-gcd').textContent = 'Um golpe a cada ' + number.format(gcdMs(HUNT.config, mon.stats.spe, mon.lv) / 1000) + ' s';
  box.querySelector('.hm-note').textContent = huntForm.source === 'print' ? 'Preenchido por um print: confira os números com a ficha do jogo.' : '';
}
// The six stat fields show the stats in use; the one being typed in is left alone.
function syncStatInputs(mon) {
  const form = document.getElementById('hunt-form');
  if (!form) return;
  HUNT_IVS.forEach(([stat], index) => {
    const field = form.elements['st' + index];
    if (field && field !== document.activeElement) field.value = mon.stats[stat];
  });
  const exact = !!huntForm.stats;
  document.getElementById('hunt-stats').classList.toggle('exact', exact);
  document.getElementById('hunt-recalc').hidden = !exact;
  document.getElementById('hunt-stat-note').textContent = !exact
    ? 'Calculados pelo nível, natureza, IVs e shiny' + (huntForm.shiny ? ' (×' + String(HUNT.config.shinyStats).replace('.', ',') + ')' : '') + '. Se a ficha do jogo mostra outro número, digite por cima.'
    : huntForm.statsFrom === 'manual' ? 'Valem os números digitados. Mudar nível, natureza, IVs ou shiny volta a calcular.'
    : huntForm.statsFrom === 'print' ? 'Lidos do print da ficha. Confira; mudar nível, natureza, IVs ou shiny volta a calcular.'
    : 'Exatos, da ficha do jogo. Mudar nível, natureza, IVs ou shiny volta a calcular.';
}
// "1", "1,4", "3+": hits each wild one takes before falling, in the pack fight.
const hitsText = row => (Number.isFinite(row.hits) ? number.format(Math.round(row.hits * 10) / 10) : '—');
const hitsTip = row => 'Golpes até cair:\\n' + row.bySpecies.filter(one => one.share >= 0.05).map(one => HUNT.species[one.dex].name + ' Nv. ' + one.level + ': '
  + (Number.isFinite(one.hits) ? number.format(Math.round(one.hits * 10) / 10) : '—') + ' (' + Math.round(one.share * 100) + '% da hunt)').join('\\n');
// Share of the Pokémon's HP lost per minute with the pack hitting, minus what it regains waiting (net).
const hurtText = row => (row.dies ? 'cai' : Number.isFinite(row.lossMinute) ? number.format(Math.round(row.lossMinute * 100)) + '%' : '—');
const pct = value => number.format(Math.round(value * 100)) + '%';
function hurtTip(row) {
  if (!Number.isFinite(row.hurtMinute)) return '';
  const lines = ['Lutando: ' + pct(row.hurtMinute) + ' da vida por minuto', 'Recupera esperando o bando: ' + pct(row.regenMinute) + ' por minuto',
    number.format(Math.round(row.hurt * 1000) / 10) + '% da vida por abate'];
  if (row.dies) lines.push('Perde mais do que as poções curam', '(uma cura a cada 7 s): o Pokémon cai');
  else if (row.potionsHour >= 0.5) lines.push('≈ ' + number.format(Math.round(row.potionsHour)) + ' Hiperpoções por hora (₽' + short(row.potionCostHour) + ')');
  return lines.join('\\n');
}
// Why a hunt is not recommended (it may be both).
function riskWhy(row) {
  const why = [];
  if (!row.fewHits) why.push('pede mais de ' + PACK.maxHits + ' golpes por abate');
  if (row.dies) why.push('perde mais vida do que as poções curam');
  else if (!(row.lossMinute <= huntForm.maxLoss + 1e-9)) why.push('perde ' + hurtText(row) + ' da vida por minuto');
  return why.join(' e ');
}
function huntPick(title, row, why) {
  const card = document.createElement('article'); card.className = 'hunt-pick';
  card.innerHTML = '<span class="hp-tag"></span><span class="pic hp-pic"><img alt="" width="96" height="96"></span><h3></h3><p class="hp-place"></p><dl></dl><p class="hp-why"></p>';
  card.querySelector('.hp-tag').textContent = title;
  const pickImg = card.querySelector('img'); fitSprite(pickImg, 72); pickImg.src = sprite(row.hunt.main, false);
  const [who, ...where] = row.hunt.name.split(' · ');
  card.querySelector('h3').textContent = where.length ? where.join(' · ') : row.hunt.name;
  card.querySelector('.hp-place').textContent = (where.length ? who + ' · ' : '') + (REGIONS[row.hunt.region] || row.hunt.region) + ' · Nv. ' + displayLevel(row.hunt.region, row.hunt.recLv);
  const facts = card.querySelector('dl');
  for (const [label, value] of [['XP por hora', '~' + short(row.xpHour)], ['Abates por hora', '~' + short(row.killsHour)], ['Golpes por abate', hitsText(row)], ['Vida perdida', hurtText(row) + ' por min']]) {
    const dt = document.createElement('dt'); dt.textContent = label; const dd = document.createElement('dd'); dd.textContent = value; facts.append(dt, dd);
  }
  card.querySelector('.hp-why').textContent = why;
  const shiny = row.shiny && shinyLine(row.shiny, 2);
  if (shiny) card.append(shiny);
  return card;
}
// The user's Pokémon as the form describes it, with these moves.
function huntMon(species, moves) {
  return makeMon(HUNT, { dex: species.id, level: huntForm.level, nature: huntForm.nature, ivs: huntForm.ivs, shiny: huntForm.shiny,
    moves, trainerLevel: huntForm.trainer, xpBonus: 1 + huntForm.bonus / 100,
    stats: huntForm.stats ? { hp: huntForm.stats[0], atk: huntForm.stats[1], def: huntForm.stats[2], spa: huntForm.stats[3], spd: huntForm.stats[4], spe: huntForm.stats[5] } : null });
}

// ---------- Best moveset (pedido do usuário, 2026-12-06) ----------
// searchMovesetSteps (hunt-sim.mjs) tries the moves the Pokémon can use: level-up moves of its line, and
// HMs, Mini TMs and the rare TMs as the user picks. It runs in slices of ~30 ms, so the page keeps
// answering; the result stays on screen while the Pokémon, the filters and the move options stay the same.
let movesetFind = null;
const MOVESET_COST = { bought: 0.03, mini: 0.01 };
const movesetKey = () => JSON.stringify([huntForm.species, huntForm.level, huntForm.nature, huntForm.ivs, huntForm.shiny, huntForm.stats,
  huntForm.trainer, huntForm.bonus, huntForm.above, String(huntForm.maxLoss), state.region, huntForm.pool]);
function movesetPool(species) {
  const pool = huntForm.pool || {};
  return huntLearnable(species.id, huntForm.level)
    .filter(([, origin]) => origin.startsWith('Nv.') || (origin === 'HM' ? pool.hm : origin === 'Mini TM' ? pool.mini : pool.tm));
}
function syncFindButton() {
  const button = document.getElementById('hunt-find');
  if (!button) return;
  const running = !!(movesetFind && movesetFind.running && movesetFind.key === movesetKey());
  button.disabled = running;
  button.textContent = running ? 'Procurando… ' + movesetFind.scored + ' movesets testados' : '✨ Achar o melhor moveset';
}
function runMovesetSearch() {
  const species = huntByName.get(key(huntForm.species));
  if (!species) return;
  const pool = movesetPool(species);
  const hunts = state.region ? HUNT.hunts.filter(hunt => hunt.region === state.region) : HUNT.hunts;
  // A move it does not know yet that costs something must pay for itself: an HM or a rare TM 3% more
  // XP per hour (the tier list's rule for HMs), a Mini TM 1% (cheap, but random and used up).
  const costs = {};
  for (const [moveKey, origin] of pool) {
    if (huntForm.moves.includes(moveKey) || origin.startsWith('Nv.')) continue;
    costs[moveKey] = origin === 'Mini TM' ? MOVESET_COST.mini : MOVESET_COST.bought;
  }
  const steps = searchMovesetSteps(HUNT, huntMon(species, huntForm.moves), pool.map(([moveKey]) => moveKey),
    { maxAbove: huntForm.above, hunts, start: huntForm.moves, costs, maxLoss: huntForm.maxLoss });
  const run = { key: movesetKey(), running: true, scored: 0, origins: new Map(pool), result: null };
  movesetFind = run;
  renderHuntResult();
  const slice = () => {
    // A newer search, or a change of the Pokémon or the filters, drops this one.
    if (movesetFind !== run) return;
    if (run.key !== movesetKey()) { movesetFind = null; syncFindButton(); return; }
    const until = performance.now() + 30;
    for (;;) {
      const step = steps.next();
      if (step.done) { run.running = false; run.result = step.value; renderHuntResult(); return; }
      run.scored = step.value;
      if (performance.now() >= until) break;
    }
    syncFindButton();
    setTimeout(slice, 0);
  };
  setTimeout(slice, 0);
}
// Where a move comes from, short: "Nv. 47", "₽2,5 mi na Loja de Celadon", "Mini TM Box", "TM Box (rara)".
function movesetOrigin(run, moveKey) {
  const origin = run.origins.get(moveKey) || '';
  const machine = HUNT.machines[moveKey];
  if (origin === 'HM') return machine && machine.price ? '₽' + short(machine.price) + ' na Loja de Celadon' : 'Loja de Celadon';
  return origin === 'TM' ? 'TM Box (rara)' : origin === 'Mini TM' ? 'Mini TM Box' : origin;
}
function movesetCard(run, best) {
  const card = document.createElement('section'); card.className = 'hunt-moveset'; card.setAttribute('aria-live', 'polite');
  const head = document.createElement('div'); head.className = 'hms-head';
  const tag = document.createElement('span'); tag.className = 'hp-tag'; tag.textContent = 'Moveset sugerido';
  head.append(tag);
  card.append(head);
  const line = (text, cls) => { const p = document.createElement('p'); if (cls) p.className = cls; p.textContent = text; card.append(p); return p; };
  if (run.running) { line('Testando os ' + run.origins.size + ' golpes que ele pode usar…', 'hms-note'); return card; }
  const result = run.result;
  if (!result || !result.row) {
    line('Nenhum moveset leva a uma hunt recomendada (até ' + PACK.maxHits + ' golpes por abate e vida perdida no limite) com esses filtros. Tente subir de nível, mostrar hunts mais acima ou aceitar mais vida perdida.');
    return card;
  }
  const current = best ? best.xpHour : 0;
  if (current >= result.value * 0.995) {
    line('Os golpes atuais já dão a melhor hunt entre os ' + run.origins.size + ' golpes que ele pode usar.');
    return card;
  }
  const use = document.createElement('button'); use.type = 'button'; use.className = 'btn-soft'; use.textContent = 'Usar este moveset';
  use.addEventListener('click', () => {
    huntForm.moves = result.moves.slice(); huntForm.shown = 30; saveHunt();
    const form = document.getElementById('hunt-form');
    if (form) fillHuntMoves(form, false);
    renderHuntResult();
  });
  head.append(use);
  const list = document.createElement('div'); list.className = 'hms-moves';
  for (const moveKey of result.moves) {
    const origin = movesetOrigin(run, moveKey);
    const item = document.createElement('div'); item.className = 'hms-move';
    const small = document.createElement('small'); small.textContent = origin + (huntForm.moves.includes(moveKey) ? ' · já tem' : '');
    const kind = run.origins.get(moveKey) || '';
    item.append(moveButton(HUNT.moves[moveKey].name, kind === 'HM' ? 'hm' : kind.includes('TM') ? 'tm' : ''), small);
    list.append(item);
  }
  card.append(list);
  const [who, ...where] = result.row.hunt.name.split(' · ');
  const gain = line('');
  const place = document.createElement('b'); place.textContent = where.length ? where.join(' · ') + ' (' + who + ')' : result.row.hunt.name;
  const xp = document.createElement('b'); xp.textContent = '~' + short(result.value) + ' XP/h';
  gain.append('Melhor hunt: ', place, ' · ', xp, current > 0
    ? ' · +' + number.format(Math.round((result.value / current - 1) * 100)) + '% sobre os golpes atuais (~' + short(current) + ')'
    : ' · com os golpes atuais nenhuma hunt passa');
  const out = huntForm.moves.filter(moveKey => !result.moves.includes(moveKey)).map(moveKey => HUNT.moves[moveKey].name);
  const notes = [];
  if (out.length) notes.push('Sai: ' + out.join(', '));
  if (result.moves.length < 4) notes.push((result.moves.length === 3 ? 'A 4ª vaga fica livre' : 'As outras vagas ficam livres') + ': golpes de status não entram na simulação, e outro golpe de dano não ajuda');
  if (notes.length) line(notes.join('. ') + '.', 'hms-note');
  return card;
}

function renderHuntResult() {
  const box = document.getElementById('hunt-result');
  if (!box) return;
  const species = huntByName.get(key(huntForm.species));
  syncHuntPanel(species);
  if (!species) { renderHuntMon(null); box.replaceChildren(); return; }
  const mon = huntMon(species, huntForm.moves);
  renderHuntMon(species, mon);
  syncFindButton();
  if (!huntForm.moves.length) { box.innerHTML = '<p class="empty">Escolha pelo menos um golpe.</p>'; return; }
  let rows = rankHunts(HUNT, mon, { maxAbove: huntForm.above });
  if (state.region) rows = rows.filter(row => row.hunt.region === state.region);
  // Hunts that need more than 2 hits per knockout (pedido do usuário, 2026-12-04): 3 to 5 wild ones hit
  // together until each falls, so they go last, apart, and are never highlighted. Same for the ones that
  // cost more HP per minute than the user accepts, or than the potions can heal (2026-12-06).
  const few = rows.filter(row => viable(row, huntForm.maxLoss));
  const byXp = [...few];
  // XP + shiny: share of the best XP per hour + SHINY_WEIGHT × share of the best shiny pace (among the hunts shown).
  for (const row of rows) row.shiny = shinyOf(row.hunt);
  const topXp = byXp.length ? byXp[0].xpHour : 0;
  const topPace = Math.max(0, ...few.map(row => row.shiny.pace));
  for (const row of rows) row.mixed = (topXp > 0 ? row.xpHour / topXp : 0) + (topPace > 0 ? SHINY_WEIGHT * row.shiny.pace / topPace : 0);
  const byMixed = [...few].sort((a, b) => b.mixed - a.mixed || b.xpHour - a.xpHour);
  const order = list => {
    if (huntForm.sort === 'shiny') return [...list].sort((a, b) => b.mixed - a.mixed || b.xpHour - a.xpHour);
    if (huntForm.sort === 'safe') return [...list].sort((a, b) => a.lossMinute - b.lossMinute || b.xpHour - a.xpHour);
    if (huntForm.sort === 'fast') return [...list].sort((a, b) => a.perKill - b.perKill || b.xpHour - a.xpHour);
    return list;
  };
  const many = rows.filter(row => !viable(row, huntForm.maxLoss));
  rows = [...order(few), ...order(many)];
  // Highlights: most XP, the safest among those with at least half of that XP, and what the game would pick.
  const picks = document.createElement('div'); picks.className = 'hunt-picks';
  const best = byXp[0];
  const fromLeague = rows.find(row => row.hunt.id === huntForm.pickedHunt);
  if (fromLeague && fromLeague !== best) picks.append(huntPick('Do Guia da Liga', fromLeague,
    viable(fromLeague, huntForm.maxLoss) ? 'Local da rota planejada.' : riskWhy(fromLeague)));
  const safest = best ? byXp.filter(row => row.xpHour >= best.xpHour * 0.5).sort((a, b) => a.lossMinute - b.lossMinute || b.xpHour - a.xpHour)[0] : null;
  const gameBest = [...rows].sort((a, b) => b.xpHour - a.xpHour).find(row => row.gameWouldShow);
  if (!best) {
    const none = document.createElement('p'); none.className = 'hunt-none';
    const fewHits = many.filter(row => row.fewHits);
    none.textContent = !many.length ? 'Nenhuma hunt com esses filtros.'
      : fewHits.length ? 'Com esses golpes, toda hunt que ele derruba em até ' + PACK.maxHits + ' golpes tira vida demais: a que menos tira perde ' + hurtText([...fewHits].sort((a, b) => a.lossMinute - b.lossMinute)[0]) + ' por minuto. Aceite mais vida perdida na barra acima, troque um golpe por um mais forte ou de área, ou suba de nível.'
      : 'Com esses golpes, nenhuma hunt derruba os selvagens em até ' + PACK.maxHits + ' golpes. A mais perto pede ' + hitsText([...many].sort((a, b) => a.hits - b.hits)[0]) + ' golpes por abate: troque um golpe por um mais forte ou de área, ou suba de nível.';
    picks.append(none);
  }
  if (best) picks.append(huntPick('Mais XP', best, (best.move ? best.move + ' é o melhor golpe aqui. ' : '') + (gameBest && gameBest !== best ? (best.xpHour >= gameBest.xpHour ? number.format(Math.round((best.xpHour / gameBest.xpHour - 1) * 100)) + '% a mais que a melhor que o jogo mostraria.' : 'O jogo mostraria uma com mais XP, mas ela ' + riskWhy(gameBest) + '.') : 'É também a que o jogo mostraria.')));
  // Best mix of XP and a good shiny, when it is another hunt and has one.
  const mixed = byMixed[0];
  if (mixed && mixed !== best && mixed.shiny.list.length) {
    const farm = mixed.shiny.list[0];
    picks.append(huntPick('XP + shiny', mixed, number.format(Math.round(mixed.xpHour / topXp * 100)) + '% da XP da melhor, com o shiny de ' + farm.name + ' (linha ' + farm.tier + ')'
      + (farm.catchHours ? ' em ' + farmHours(farm.catchHours) + ' com AFK Ball.' : '.')));
  }
  if (safest && safest !== best) picks.append(huntPick('Mais segura', safest, 'Menos vida perdida por minuto entre as que dão pelo menos metade da XP da melhor.'));
  if (gameBest && gameBest !== best) picks.append(huntPick('O jogo sugeriria', gameBest, 'A melhor em XP entre as que passam no filtro do jogo (selvagens 20 níveis abaixo com bando).' + (viable(gameBest, huntForm.maxLoss) ? '' : ' Não recomendada: ' + riskWhy(gameBest) + '.')));
  const table = document.createElement('table'); table.className = 'mvt hunt-table';
  table.innerHTML = '<thead><tr><th>Hunt</th><th>Nv. rec.</th><th title="Golpes até cada selvagem cair\\nContra o bando de 3 a 5">Golpes por abate</th><th>Por abate</th><th>Abates/h</th><th>XP/h</th><th title="Loot + lucro da venda das capturas">₽/h</th><th title="% da vida do seu Pokémon perdida por minuto\\nCom o bando batendo junto\\nMenos o que recupera esperando o bando">Vida perdida/min</th><th>Melhor golpe</th></tr></thead>';
  const body = document.createElement('tbody');
  let separated = false;
  for (const row of rows.slice(0, huntForm.shown)) {
    const ok = viable(row, huntForm.maxLoss);
    if (!ok && !separated) {
      separated = true;
      const sep = document.createElement('tr'); sep.className = 'hunt-sep';
      const cell = document.createElement('td'); cell.colSpan = 9;
      cell.textContent = 'Não recomendadas: pedem mais de ' + PACK.maxHits + ' golpes por abate (com 3 a 5 selvagens batendo juntos até cair, o abate demora e o dano soma) ou tiram mais vida do que '
        + (Number.isFinite(huntForm.maxLoss) ? pct(huntForm.maxLoss) + ' por minuto.' : 'as poções curam.');
      sep.append(cell); body.append(sep);
    }
    const line = document.createElement('tr');
    const first = document.createElement('td'); first.dataset.label = 'Hunt'; first.className = 'hunt-name';
    const icon = document.createElement('img'); icon.src = iconUrl(row.hunt.main); icon.alt = ''; icon.width = 40; icon.height = 30; icon.loading = 'lazy';
    const [who, ...where] = row.hunt.name.split(' · ');
    const name = document.createElement('span'); name.innerHTML = '<b></b><small></small>';
    name.firstChild.textContent = where.length ? where.join(' · ') : row.hunt.name;
    name.lastChild.textContent = (where.length ? who + ' · ' : '') + (REGIONS[row.hunt.region] || row.hunt.region);
    if (row.gameWouldShow) { const tag = document.createElement('span'); tag.className = 'game'; tag.textContent = 'jogo sugere'; tag.title = 'Passa no filtro do jogo\\nSelvagens 20 níveis abaixo, com bando'; name.firstChild.after(tag); }
    const shiny = shinyLine(row.shiny, 2);
    if (shiny) name.append(shiny);
    first.append(icon, name); line.append(first);
    const cells = [
      [String(displayLevel(row.hunt.region, row.hunt.recLv)) + (row.gap > 0 ? ' (+' + row.gap + ')' : ''), 'Nv. rec.'],
      [hitsText(row), 'Golpes por abate', hitsTip(row)],
      [number.format(Math.round(row.perKill * 10) / 10) + ' s', 'Por abate'],
      ['~' + short(row.killsHour), 'Abates/h'],
      ['~' + short(row.xpHour), 'XP/h'],
      ['~₽' + short(row.goldHour), '₽/h', '₽' + money.format(Math.round(row.goldHour)) + '/h · loot + lucro das capturas'
        + '\\nVenda ao balconista com VIP · 1 Ultra Ball de ₽' + HUNT.config.loot.ballValue + ' por abate'
        + '\\nMargem de ' + pct(HUNT.config.loot.margin) + ' · sem Boost de Drop'
        + '\\nCustos de cura à parte'],
      [hurtText(row), 'Vida perdida/min', hurtTip(row)],
      [row.move || '—', 'Melhor golpe'],
    ];
    for (const [text, label, tip] of cells) { const cell = document.createElement('td'); cell.textContent = text; cell.dataset.label = label; if (tip) cell.title = tip; line.append(cell); }
    if (!ok) line.className = 'risky';
    line.title = (ok ? '' : 'Não recomendada: ' + riskWhy(row) + '\\n') + 'Selvagens até o Nv. ' + row.maxWild + '\\nVantagem dos golpes: ' + number.format(Math.round(row.offense * 100) / 100) + '×\\n(tipo e mesmo tipo)';
    body.append(line);
  }
  table.append(body);
  const heading = document.createElement('h3'); heading.className = 'hunt-h'; heading.textContent = 'Todas as hunts';
  box.replaceChildren(picks, heading, table);
  if (movesetFind && movesetFind.key === movesetKey()) box.prepend(movesetCard(movesetFind, best));
  if (rows.length > huntForm.shown) {
    const more = document.createElement('button'); more.type = 'button'; more.className = 'more';
    more.textContent = 'Mostrar mais ' + Math.min(30, rows.length - huntForm.shown) + ' de ' + (rows.length - huntForm.shown);
    more.addEventListener('click', () => { huntForm.shown += 30; renderHuntResult(); });
    box.append(more);
  }
  const huntsText = rows.length + (rows.length === 1 ? ' hunt' : ' hunts') + ' (' + few.length + (few.length === 1 ? ' recomendada)' : ' recomendadas)');
  document.getElementById('count').textContent = huntsText;
  document.getElementById('hunt-count').textContent = huntsText + (state.region ? ' em ' + REGIONS[state.region] : '') + ', ' + (huntForm.above ? 'até ' + huntForm.above + ' níveis acima do Pokémon' : 'até o nível do Pokémon');
}
function renderHunt() {
  const rows = document.getElementById('rows');
  if (!document.getElementById('hunt-form')) rows.replaceChildren(huntFormElement());
  renderHuntResult();
}

// Boss tab (pedido do usuário, 2026-12-05): three groups (BOSSES → BOSS, Invasão Lendária, Raid Gigantamax),
// one button per boss in the open group (icon, name, level), "Todos" for the general list, and a line
// with the picked boss's level, HP, types, weaknesses and which defense is lower.
function renderBossPick() {
  const box = document.getElementById('boss-pick');
  box.hidden = state.mode !== 'boss' || !DATA.bossGroups.length;
  if (box.hidden) return;
  const group = BOSS_GROUPS.get(state.bossGroup) || DATA.bossGroups[0];
  const groups = document.getElementById('boss-groups');
  if (!groups.children.length) {
    for (const entry of DATA.bossGroups) {
      const button = document.createElement('button'); button.type = 'button'; button.dataset.bossGroup = entry.key;
      button.textContent = entry.name;
      groups.append(button);
    }
    groups.addEventListener('click', event => {
      const button = event.target.closest('[data-boss-group]');
      if (!button || button.dataset.bossGroup === state.bossGroup) return;
      state.bossGroup = button.dataset.bossGroup;
      // A boss in both groups (Regirock in BOSS and in the Invasão) stays picked; otherwise back to Todos.
      if (!BOSS_GROUPS.get(state.bossGroup).items.some(item => item.id === state.boss)) state.boss = '';
      render();
    });
  }
  for (const button of groups.children) button.setAttribute('aria-pressed', String(button.dataset.bossGroup === group.key));
  document.getElementById('boss-group-lead').textContent = group.lead;
  const list = document.getElementById('boss-list');
  if (list.dataset.group !== group.key) {
    list.dataset.group = group.key;
    const all = document.createElement('button'); all.type = 'button'; all.className = 'boss-btn all'; all.dataset.boss = '';
    all.innerHTML = '<span><b>Todos</b><small>alvo neutro</small></span>';
    all.title = 'Lista Boss geral\\nAlvo sem tipo, com defesas iguais';
    list.replaceChildren(all, ...group.items.map(item => {
      const boss = BOSSES.get(item.id);
      const button = document.createElement('button'); button.type = 'button'; button.className = 'boss-btn'; button.dataset.boss = item.id;
      button.innerHTML = '<span class="mon-ic"></span><span><b></b><small></small></span>';
      button.querySelector('.mon-ic').style.backgroundImage = 'url(' + iconUrl(boss.dex) + ')';
      button.querySelector('b').textContent = boss.name;
      button.querySelector('small').textContent = item.level ? 'Nv. ' + item.level : TYPE_NAMES[boss.types[0]] + (boss.types[1] ? '/' + TYPE_NAMES[boss.types[1]] : '');
      button.title = boss.name + (item.level ? ' · Nv. ' + item.level : '') + '\\nTipo: ' + typeNames(boss.types);
      return button;
    }));
    if (!list.dataset.bound) {
      list.dataset.bound = '1';
      list.addEventListener('click', event => {
        const button = event.target.closest('[data-boss]');
        if (!button) return;
        state.boss = button.dataset.boss;
        render();
      });
    }
  }
  for (const button of list.children) button.setAttribute('aria-pressed', String(button.dataset.boss === state.boss));
  // On a phone the strip scrolls sideways: bring the picked boss into view.
  const pressed = list.querySelector('[aria-pressed="true"]');
  if (pressed && list.scrollWidth > list.clientWidth) {
    const at = pressed.getBoundingClientRect().left - list.getBoundingClientRect().left;
    if (at < 0 || at + pressed.offsetWidth > list.clientWidth) list.scrollLeft += at - 8;
  }
  const info = document.getElementById('boss-info');
  const boss = BOSSES.get(state.boss);
  const item = boss && group.items.find(entry => entry.id === boss.id);
  info.hidden = !item;
  if (!item) return;
  const chip = type => {
    const t = document.createElement('span'); t.className = 'type'; t.style.setProperty('--t', TYPE_COLORS[type] || '#888');
    t.textContent = TYPE_NAMES[type] || type; return t;
  };
  const fact = (label, ...parts) => {
    const element = document.createElement('span'); element.className = 'fact';
    if (label) element.append(label + ' ');
    element.append(...parts); return element;
  };
  const who = document.createElement('span'); who.className = 'who';
  const icon = document.createElement('span'); icon.className = 'mon-ic'; icon.style.backgroundImage = 'url(' + iconUrl(boss.dex) + ')';
  who.append(icon, boss.name + (group.key === 'gmax' ? ' Gigantamax' : '') + (item.level ? ' · Nv. ' + number.format(item.level) : ''), ...boss.types.map(chip));
  const weak = Object.keys(TYPE_NAMES).map(type => [type, effectiveness(HUNT.chart, type, boss.types)])
    .filter(([, mult]) => mult >= 2).sort((a, b) => b[1] - a[1]);
  const weakParts = weak.length ? weak.map(([type, mult]) => {
    const t = chip(type); if (mult > 2) t.textContent += ' ' + mult + '×'; return t;
  }) : ['nada'];
  const bold = text => { const b = document.createElement('b'); b.textContent = text; return b; };
  const lower = boss.def === boss.spd ? 'Def e Def. Esp. iguais' : boss.def < boss.spd ? 'golpes físicos rendem mais' : 'golpes especiais rendem mais';
  info.replaceChildren(who,
    ...(item.hp ? [fact('Vida', bold(number.format(item.hp)))] : []),
    fact('Fraco a', ...weakParts),
    fact('Def', bold(String(boss.def)), '· Def. Esp.', bold(String(boss.spd)), '→ ' + lower));
}

${leaguePage}

const tierTab = document.getElementById('tier-tab');
const tierTabs = document.getElementById('tier-tabs');
const tierModes = new Set([...tierTabs.querySelectorAll('[data-mode]')].map(button => button.dataset.mode));
let lastTierMode = 'general';

function render() {
  const tierActive = tierModes.has(state.mode);
  if (tierActive) lastTierMode = state.mode;
  tierTab.setAttribute('aria-pressed', String(tierActive));
  tierTab.setAttribute('aria-expanded', String(tierActive));
  tierTabs.hidden = !tierActive;
  for (const button of document.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode));
  const leagueTab = state.mode === 'league';
  document.getElementById('league').hidden = !leagueTab;
  document.getElementById('rows').hidden = leagueTab;
  const help = document.querySelector('.help');
  if (help.dataset.help !== state.mode) {
    help.replaceChildren(HELP.get(state.mode).content.cloneNode(true));
    help.dataset.help = state.mode;
  }
  if (leagueTab) {
    for (const selector of ['.tools', '#notice', '#boss-pick']) document.querySelector(selector).hidden = true;
    document.getElementById('count').textContent = '';
    renderLeague();
    save();
    return;
  }
  for (const button of document.querySelectorAll('[data-moves]')) button.setAttribute('aria-pressed', String(button.dataset.moves === state.moves));
  for (const chip of typesBox.querySelectorAll('.chip')) chip.setAttribute('aria-pressed', String(state.types.has(chip.dataset.type)));
  for (const chip of vsBox.querySelectorAll('.chip')) chip.setAttribute('aria-pressed', String(state.vs.includes(chip.dataset.type)));
  syncFilterButton('types-btn', state.types.size);
  syncFilterButton('vs-btn', state.vs.length);
  document.getElementById('category').value = state.category;
  document.getElementById('role').value = state.role;
  const farm = state.mode === 'farm';
  const movesTab = state.mode === 'moves';
  const huntTab = state.mode === 'hunt';
  const lists = !farm && !movesTab && !huntTab;
  document.querySelector('.tools').hidden = huntTab;
  const shown = { types: !huntTab, vs: lists, region: !movesTab, lists, moves: movesTab };
  document.getElementById('types-btn').hidden = !shown.types;
  document.getElementById('types-btn').querySelector('.flabel').textContent = movesTab ? 'Tipo do golpe' : 'Tipo';
  document.getElementById('types-title').textContent = movesTab ? 'Tipo do golpe' : 'Tipo do Pokémon';
  document.getElementById('types-hint').textContent = movesTab ? 'Mostra os golpes dos tipos marcados.' : farm ? 'Mostra as linhas com algum dos tipos marcados.' : 'Mostra quem tem algum dos tipos marcados.';
  document.getElementById('vs-btn').hidden = !shown.vs;
  for (const pop of pops) if (document.querySelector('[popovertarget="' + pop.id + '"]').hidden && pop.matches(':popover-open')) pop.hidePopover();
  document.getElementById('search').hidden = huntTab;
  document.getElementById('category').hidden = !lists;
  document.getElementById('role').hidden = !lists;
  document.getElementById('clan').hidden = !lists;
  document.getElementById('clan').value = state.clan;
  document.getElementById('moveset-wrap').hidden = !lists;
  document.getElementById('notice').hidden = !lists || state.moves !== 'tm';
  for (const id of ['mvkind', 'mvorigin', 'mvsort-wrap']) document.getElementById(id).hidden = !movesTab;
  document.getElementById('region').hidden = !shown.region;
  renderBossPick();
  renderApplied(shown);
  document.getElementById('region').value = state.region;
  document.getElementById('mvsort').value = MOVE_COLUMNS.some(column => column.key === state.mvSort) && state.mvSort !== 'cooldown' && state.mvSort !== 'cast' && state.mvSort !== 'dodge' ? state.mvSort : '';
  document.getElementById('mvkind').value = state.mvKind;
  document.getElementById('mvorigin').value = state.mvOrigin;
  document.getElementById('search').placeholder = farm ? 'Buscar Pokémon ou lugar' : movesTab ? 'Buscar golpe ou efeito' : 'Buscar Pokémon';
  if (movesTab) {
    renderMoves();
    save();
    return;
  }
  if (huntTab) {
    renderHunt();
    save();
    return;
  }
  if (farm) {
    renderFarms();
    save();
    return;
  }
  const query = key(state.query.trim());
  const clanTypes = CLANS[state.clan]?.types;
  const list = DATA.entries.filter(entry => {
    const special = entry.mega || entry.legendary;
    if (state.category === 'normal' && special) return false;
    if (state.category === 'special' && !special) return false;
    if (state.role && buildOf(entry).role !== state.role) return false;
    if (state.types.size && !entry.types.some(type => state.types.has(type))) return false;
    if (clanTypes && !entry.types.some(type => clanTypes.includes(type))) return false;
    if (state.region && !entry.regions.includes(state.region)) return false;
    if (state.vs.length && bestAgainst(entry, state.vs) < 2) return false;
    return !query || key(entry.name).includes(query);
  }).sort((a, b) => buildOf(b).score - buildOf(a).score || a.name.localeCompare(b.name, 'pt-BR'));
  document.getElementById('count').textContent = list.length + ' Pokémon' + (state.moves === 'tm' ? ' · com TMs' : '');
  const allThresholds = state.moves === 'tm' ? DATA.tmThresholds : DATA.thresholds;
  const thresholds = state.mode === 'boss' && pickedBoss() ? allThresholds.bossVs[state.boss] : allThresholds[state.mode];
  const rows = document.getElementById('rows');
  rows.replaceChildren(...['S', 'A', 'B', 'C', 'D'].map(tier => {
    const row = document.createElement('section'); row.className = 'row'; row.setAttribute('aria-label', 'Tier ' + tier);
    const label = document.createElement('div'); label.className = 'label'; label.style.setProperty('--tier', 'var(--' + tier + ')');
    label.innerHTML = '<div class="label-in"><b></b><span></span></div>';
    label.querySelector('b').textContent = tier;
    label.querySelector('span').textContent = tier === 'D' ? 'abaixo de ' + number.format(thresholds.C) : 'nota ' + number.format(thresholds[tier]) + '+';
    const cards = document.createElement('div'); cards.className = 'cards';
    const members = list.filter(entry => buildOf(entry).tier === tier);
    if (members.length) cards.append(...members.map(card));
    else cards.innerHTML = '<p class="empty">Nenhum Pokémon com esses filtros.</p>';
    row.append(label, cards);
    return row;
  }));
  save();
}

function selectSection(mode) {
  if (state.mode === mode) return;
  state.mode = mode;
  render();
  window.scrollTo(0, 0);
}
tierTab.addEventListener('click', () => selectSection(lastTierMode));
for (const button of document.querySelectorAll('[data-mode]')) button.addEventListener('click', () => selectSection(button.dataset.mode));
for (const button of document.querySelectorAll('[data-moves]')) button.addEventListener('click', () => { state.moves = button.dataset.moves; render(); });
document.getElementById('category').addEventListener('change', event => { state.category = event.target.value; render(); });
document.getElementById('role').addEventListener('change', event => { state.role = event.target.value; render(); });
document.getElementById('clan').addEventListener('change', event => { state.clan = event.target.value; render(); });
document.getElementById('search').addEventListener('input', event => { state.query = event.target.value; render(); });
document.getElementById('mvsort').addEventListener('change', event => {
  state.mvSort = event.target.value;
  state.mvDir = (MOVE_COLUMNS.find(column => column.key === state.mvSort) || {}).dir || 'desc';
  render();
});
document.getElementById('mvkind').addEventListener('change', event => { state.mvKind = event.target.value; render(); });
document.getElementById('mvorigin').addEventListener('change', event => { state.mvOrigin = event.target.value; render(); });
document.getElementById('region').addEventListener('change', event => { state.region = event.target.value; render(); });
render();
</script>
</body>
</html>
`;

await writeFile(new URL('../tierlist.html', import.meta.url), html, 'utf8');
// Data of the beta page (web/, React + shadcn/ui; pedido do usuário, 2026-12-08). One JSON per tab, imported by
// the app at build time (npm run build:web); only the tabs already ported have a file.
const pageMeta = { generated: data.generated, sprites: SPRITES, pokeapiMega: POKEAPI_MEGA, regions: REGION_NAMES,
  shinyPerHour: SHINY_PER_HOUR, afkValue: snapshot.capture?.balls?.afk ?? 260,
  margin: captureMargin(snapshot.capture?.profitSchedule), lastUpdate };
await writeFile(new URL('../web/src/data/farms.json', import.meta.url), JSON.stringify({ meta: pageMeta, farms }), 'utf8');
const { farms: _farms, ...listData } = data;
await writeFile(new URL('../web/src/data/tierlist.json', import.meta.url), JSON.stringify({ ...listData, clans, help: helpPages(REPO, helpOptions), regions: REGION_NAMES, lastUpdate, repo: REPO, assets: snapshot.assets?.[0]?.split('/').pop() ?? '?' }), 'utf8');
await writeFile(new URL('../web/src/data/hunt.json', import.meta.url), JSON.stringify(huntData), 'utf8');
console.log(`tierlist.html gerado com ${entries.length} Pokémon (sem TMs e com TMs) e ${farms.length} linhas para shiny (${farms.reduce((sum, line) => sum + line.hunts.length, 0)} hunts).`);
