import { readFile } from 'node:fs/promises';
import { cheapMachinesOf } from '../modelo/core.mjs';
import { buildGuideParallel } from './guide-parallel.mjs';
import { captureMargin, captureRules, meanCaptureBalls } from '../modelo/capture.mjs';
import { formatTable, writeAtomic } from './io.mjs';

const dataFile = new URL('../dados/pokepedia-data.json', import.meta.url);
const guideFile = new URL('../src/data/guide.js', import.meta.url);
const dexFile = new URL('../src/data/dex.js', import.meta.url);
const captureFile = new URL('../src/data/capture.js', import.meta.url);
const start = '/* GUIDE_DATA_START */';
const end = '/* GUIDE_DATA_END */';

const snapshot = JSON.parse(await readFile(dataFile, 'utf8'));
const rows = Array.isArray(snapshot) ? snapshot : snapshot.species;
if (!Array.isArray(rows) || rows.length === 0) {
  throw new Error('A Poképédia não forneceu espécies para compilar.');
}

// competitive-data.json comes from collect-competitive.mjs (Smogon/Showdown Gen 3 references).
const competitive = JSON.parse(await readFile(new URL('../dados/competitive-data.json', import.meta.url), 'utf8'));
// HMs (Celadon Store) and cheap Mini TMs (Mini TM Box) count in the base list; rare TM Box TMs stay in the TM list.
const cheapMachines = cheapMachinesOf(snapshot);
const guide = await buildGuideParallel(rows, { megaForms: snapshot.megaForms ?? [], competitive, machines: cheapMachines, snapshot });
const profiles = Object.values(guide.profiles);
if (profiles.length === 0
  || Object.values(guide.species).some(species => species.finals.some(id => !guide.profiles[id]))) {
  throw new Error('O guia precisa de perfis válidos para todas as evoluções finais que referencia.');
}

// Keep only what the userscript reads; the notes already carry the knockouts, DPS, duel and Smogon details.
const EMBEDDED = ['tier', 'score', 'role', 'priority', 'natures', 'moves', 'fillers', 'note', 'warn'];
for (const profile of Object.values(guide.profiles)) {
  delete profile.unmeasured;
  delete profile.types;
  delete profile.baseId;
  for (const mode of ['pve', 'pvp', 'boss']) {
    const build = profile[mode];
    const smogon = build.smogon;
    profile[mode] = Object.fromEntries(EMBEDDED.filter(field => build[field] !== undefined).map(field => [field, build[field]]));
    if (build.alts?.length) {
      profile[mode].alts = build.alts.map(({ name, reason }) => ({ name, reason }));
    }
    // The userscript shows only the target types (huntTargetsText).
    if (build.levels) {
      const options = [...build.levels].reverse().flatMap(band => band.options);
      const targets = new Map(options.map(({ types }) => [types.slice().sort().join('/'), { types }]));
      profile[mode].targets = [...targets.values()].slice(0, 3);
    }
    if (smogon) {
      profile[mode].smogon = { tier: smogon.tier, ...(smogon.slots ? { covered: smogon.covered, slots: smogon.slots } : {}) };
    }
  }
}
// General list: only the tier and the score (the badge's first segment).
for (const profile of Object.values(guide.profiles)) profile.general = { tier: profile.general.tier, score: profile.general.score };
const species = Object.fromEntries(Object.entries(guide.species).map(([id, row]) => [
  id,
  { finals: row.finals, ...(row.variants?.length ? { variants: row.variants } : {}) },
]));
const fields = [
  `"species": ${formatTable(species)}`,
  `"profiles": ${formatTable(guide.profiles)}`,
];
const payload = `{\n    ${fields.join(',\n    ')}\n  }`;

// Species by dex number, "Name:firstType", for the account monitor (sprite of the wild Pokémon,
// which the HUD shows only by name).
const dex = [''];
for (const row of rows) dex[row.id] = `${row.name}:${row.types[0]}`;
const dexPayload = JSON.stringify([...dex].map(entry => entry ?? ''));

// Capture price and exact VIP average Ultra Balls of each hunt's main Pokémon, for the badge next
// to its name in the MAPA: {huntId: [dex, level on capture, price, averageUltraBalls]}, plus what
// the userscript needs for the guaranteed count (see capture.mjs and the game's "Captura" guide).
const rules = captureRules(snapshot);
const commonMargin = captureMargin(snapshot.capture?.profitSchedule);
const ultraBallValue = snapshot.capture?.balls?.ultra ?? 130;
const captureHunts = {};
for (const hunt of snapshot.hunts ?? []) {
  const entry = rules?.inHunt(hunt, hunt.main);
  if (!entry) continue;
  const mean = meanCaptureBalls(entry.price, ultraBallValue, commonMargin, snapshot.capture);
  captureHunts[hunt.id] = [entry.dex, entry.level, entry.price, Math.max(1, Math.round(mean))];
}
const capturePayload = JSON.stringify({
  certainAt: snapshot.capture?.certainAt ?? 3,
  ultraBallValue,
  hunts: captureHunts,
});

// The tables were laid out for a nested scope; the source files sit at the top level.
const guideText = `const MARKET_GUIDE = ${start} ${payload} ${end};`.replace(/\n {2}/g, '\n');
await writeAtomic(guideFile, '// Gerado por build-data.mjs a partir de pokepedia-data.json e competitive-data.json. Não edite à mão.\n'
  + `${guideText}\n`);
await writeAtomic(dexFile, '// Gerado por build-data.mjs: espécies por número da Pokédex, "Nome:tipo". Não edite à mão.\n'
  + `const DEX = /* DEX_DATA_START */ ${dexPayload} /* DEX_DATA_END */;\n`);
await writeAtomic(captureFile, '// Gerado por build-data.mjs: preço de captura do Pokémon principal de cada hunt. Não edite à mão.\n'
  + `const CAPTURE = /* CAPTURE_DATA_START */ ${capturePayload} /* CAPTURE_DATA_END */;\n`);

console.log(`${Object.keys(species).length} espécies, ${profiles.length} perfis compilados.`);
console.log('Rode node scripts/build-userscript.mjs para montar poke-tools.user.js.');
