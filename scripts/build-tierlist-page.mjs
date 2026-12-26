// Computes the data of the page tierlist.html (the React + shadcn/ui app in web/) and writes one JSON per
// section in web/src/data/: tier lists (general, hunt, boss with every boss, competitive; without and with
// TMs), shiny farms, moves, hunt suggestion and the League guide. `npm run build --prefix web` then builds
// tierlist.html from them. Two move sets: the original one (level-up moves + Celadon HMs) and a separate
// list that also counts the TMs (they only drop at random from the TM Box, so the original list leaves them out).
import { readFile, writeFile } from 'node:fs/promises';
import { LAST_OLD_DEX, LEGENDARY_DEX as LEGENDARY, POKEAPI_MEGA, POKEAPI_SPRITES as SPRITES, cheapMachinesOf } from '../modelo/core.mjs';
import { INTERNALS } from '../modelo/rank-pokemon.mjs';
import { buildGuides } from './guide-parallel.mjs';
import { buildFarms, REGION_NAMES, SHINY_PER_HOUR, shinySpots } from '../modelo/farms.mjs';
import { describeMove, moveMetrics, moveTiers } from '../modelo/moves-info.mjs';
import { drawFields } from '../modelo/move-preview.mjs';
import { buildHuntData } from '../modelo/hunt-data.mjs';
import { buildLeagueData } from '../modelo/league-data.mjs';
import { helpPages } from './tierlist-help.mjs';

const snapshot = JSON.parse(await readFile(new URL('../dados/pokepedia-data.json', import.meta.url), 'utf8'));

// Pokémon images from PokeAPI/sprites (pedido do usuário, 2026-12-03), not from the game: the art
// (shiny in shiny/) and the Gen 7 icons. PokeAPI numbers the Megas apart (POKEAPI_MEGA in modelo/core.mjs).
// A new Mega in the game needs its number there, or it shows the base form.
for (const mega of snapshot.megaForms ?? []) {
  if (!POKEAPI_MEGA[mega.id]) console.warn(`Sem imagem do PokeAPI para ${mega.id} (${mega.name}): acrescente em POKEAPI_MEGA.`);
}
const competitive = JSON.parse(await readFile(new URL('../dados/competitive-data.json', import.meta.url), 'utf8'));
// Last balance update (atualizar-tierlist.mjs), shown in the footer with the update button.
const lastUpdate = await readFile(new URL('../referencia/patches/ultima.json', import.meta.url), 'utf8')
  .then(JSON.parse).catch(() => null);
const REPO = 'https://github.com/keter45/pokeafk-tools';
const helpOptions = {
  shinyPerHour: SHINY_PER_HOUR, outlandMult: snapshot.shiny?.outlandMult ?? 2, afkValue: snapshot.capture?.balls?.afk ?? 260,
};
const huntData = buildHuntData(snapshot, INTERNALS.CHART);
const leagueData = buildLeagueData(snapshot);
// Boss tab (pedido do usuário, 2026-12-05): the best against each boss of three groups: BOSSES → BOSS (17
// legendaries), the Invasão Lendária (legendaries, Deoxys included) and the guild's Raid Gigantamax (11).
// Each species is one target, simulated once (Regirock is in BOSS and in the Invasão); ids are dex numbers.
const bossTargetDex = [...new Set([...(snapshot.bosses ?? []).map(boss => boss.dex), ...(snapshot.invasion?.dex ?? []),
  ...(snapshot.gigantamax ?? []).map(entry => entry.dex)])];
const bosses = bossTargetDex.length ? bossTargetDex.map(dex => ({ id: String(dex), dex })) : null;
// Both lists at once, in parallel worker threads (guide-parallel.mjs).
const pageOptions = { megaForms: snapshot.megaForms, competitive, snapshot, huntData, bosses };
const [guide, tmGuide] = await buildGuides([
  { rows: snapshot.species, options: { ...pageOptions, machines: cheapMachinesOf(snapshot) } },
  { rows: snapshot.species, options: { ...pageOptions, machines: [...(snapshot.hms ?? []), ...(snapshot.tms ?? [])], focusPunchFails: true } },
]);

const byId = new Map(snapshot.species.map(species => [species.id, species]));
const hmNames = new Set((snapshot.hms ?? []).map(hm => hm.move.name));
const miniTmNames = new Set((snapshot.tms ?? []).filter(tm => tm.mini).map(tm => tm.move.name));
const tmNames = new Set((snapshot.tms ?? []).map(tm => tm.move.name));

// General list (pedido do usuário, 2026-12-03): the average of the three scores; the card shows each tier.
const general = profile => ({ tier: profile.general.tier, score: profile.general.score, role: profile.pve.role });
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
  const trimLevels = levels => levels.map(({ lv, options }) => ({
    lv,
    options: options.map(({ hunt, region, recLv, dex, kph, xph, gph }) => ({ hunt, region, recLv, dex, kph, xph, gph })),
  }));
  const mode = (build, kind) => ({
    tier: build.tier, score: build.score, role: build.role, moves: build.moves, machine: build.machine ?? [],
    ...(build.fillers?.length ? { fillers: build.fillers } : {}),
    ...(build.alts?.length ? { alts: build.alts } : {}),
    natures: build.natures, priority: build.priority,
    ...(kind !== 'pve' && build.note ? { note: build.note } : {}),
    ...(build.warn ? { warn: build.warn } : {}),
    ...(build.levels ? { levels: trimLevels(build.levels) } : {}),
    ...(build.why ? { why: build.why } : {}),
    ...(build.strong?.length ? { strong: build.strong } : {}),
    ...(build.smogon ? { gen3: build.smogon.tier, ...(dex > LAST_OLD_DEX ? { gen: 4 } : {}), covered: build.smogon.covered, slots: build.smogon.slots } : {}),
    ...(build.vs ? { vs: build.vs } : {}),
  });
  return {
    id: String(profile.id), dex, name: profile.name, types: profile.types.map(type => type.toLowerCase()),
    mega: Boolean(profile.isMega), legendary: LEGENDARY.has(dex), regions: lineRegions(dex),
    wiki: `https://pokeafk.io/pokepedia/pokemon/${key}`,
    pve: mode(profile.pve, 'pve'), pvp: mode(profile.pvp, 'pvp'), boss: mode(profile.boss, 'boss'), general: general(profile),
    tm: { pve: mode(tmGuide.profiles[profile.id].pve, 'pve'), pvp: mode(tmGuide.profiles[profile.id].pvp, 'pvp'), boss: mode(tmGuide.profiles[profile.id].boss, 'boss'), general: general(tmGuide.profiles[profile.id]) },
  };
});

const farms = buildFarms(snapshot, guide).map(line => ({
  ...line,
  wiki: `https://pokeafk.io/pokepedia/pokemon/${byId.get(line.dex)?.key ?? line.dex}`,
}));
// Every move of the game once: level-up (how many species learn it), HM or TM.
const moveSources = new Map();
const addMove = (move, { species, machine, box }) => {
  const entry = moveSources.get(move.key) ?? { move, learn: new Set(), machine: null };
  if (species) entry.learn.add(species);
  if (machine) entry.machine = machine;
  if (box) entry.box = box;
  moveSources.set(move.key, entry);
};
for (const species of snapshot.species) {
  for (const move of species.moves ?? []) {
    if (move.natural === false || (move.method && !['level', 'level-up'].includes(move.method))) continue;
    addMove(move, { species: species.id });
  }
}
for (const hm of snapshot.hms ?? []) addMove(hm.move, { machine: 'HM' });
for (const tm of snapshot.tms ?? []) addMove(tm.move, { machine: 'TM', box: tm.box });
const round = (value, digits = 2) => (Number.isFinite(value) ? Math.round(value * 10 ** digits) / 10 ** digits : null);
const moveRows = [...moveSources.values()].map(({ move, learn, machine, box }) => {
  const metrics = moveMetrics(move);
  return {
    name: move.name, type: move.type, category: move.category, power: move.power ?? null, hits: metrics.hits,
    accuracy: move.alwaysHits || !move.accuracy ? null : move.accuracy, cooldown: move.cooldown ?? null, cast: round(metrics.cast),
    shape: move.target, range: move.range ?? null, radius: move.radius ?? null, reach: metrics.reach, draw: drawFields(move),
    tiles: metrics.tiles, targets: round(metrics.targets), huntMult: round(metrics.huntMult), dodge: round(metrics.dodge),
    damage: metrics.damage ?? null, dps: round(metrics.dps, 1), hunt: metrics.hunt ?? null, pvp: metrics.pvp ?? null,
    kind: metrics.kind, fixed: metrics.fixed, variable: move.powerMode === 'variable',
    learn: learn.size, machine, ...(box ? { box } : {}), desc: describeMove(move),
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

const listData = {
  generated: new Date().toISOString().slice(0, 10), thresholds: guide.tierThresholds, tmThresholds: tmGuide.tierThresholds,
  hms: [...hmNames], miniTms: [...miniTmNames], tms: [...tmNames], entries, moves: moveRows, bosses: bossRows, bossGroups,
};

// Data of the page (web/, React + shadcn/ui; pedido do usuário, 2026-12-08): one JSON per section, imported by the app.
const pageMeta = {
  generated: listData.generated, sprites: SPRITES, pokeapiMega: POKEAPI_MEGA, regions: REGION_NAMES,
  shinyPerHour: SHINY_PER_HOUR, afkValue: snapshot.capture?.balls?.afk ?? 260, shinySpots: shinySpots(snapshot),
};
await writeFile(new URL('../web/src/data/farms.json', import.meta.url), JSON.stringify({ meta: pageMeta, farms }), 'utf8');
await writeFile(new URL('../web/src/data/tierlist.json', import.meta.url), JSON.stringify({ ...listData, clans, help: helpPages(REPO, helpOptions), regions: REGION_NAMES, lastUpdate, repo: REPO, assets: snapshot.assets?.[0]?.split('/').pop() ?? '?' }), 'utf8');
await writeFile(new URL('../web/src/data/hunt.json', import.meta.url), JSON.stringify(huntData), 'utf8');
await writeFile(new URL('../web/src/data/league.json', import.meta.url), JSON.stringify(leagueData), 'utf8');
console.log(`Dados da página gravados em web/src/data/ com ${entries.length} Pokémon (sem TMs e com TMs) e ${farms.length} linhas para shiny (${farms.reduce((sum, line) => sum + line.hunts.length, 0)} hunts). Monte tierlist.html com npm run build --prefix web.`);
