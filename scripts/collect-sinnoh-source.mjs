// Collects Gen 4 (Sinnoh, #387–#493) official Pokémon data + 5 classic Sinnoh Megas + Smogon DPP
// competitive references from Pokémon Showdown / pkmn.cc into dados/sinnoh-source.json.
// Used ONLY by the hypothetical Sinnoh preview (scripts/build-sinnoh-preview.mjs); never touches
// the real game catalog (dados/pokepedia-data.json) or the userscript.
//
//   node scripts/collect-sinnoh-source.mjs                  downloads fresh from Showdown / pkmn.cc
//   node scripts/collect-sinnoh-source.mjs --local <dir>    reads pre-downloaded files from <dir>

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { normalizeName } from '../modelo/core.mjs';
import { writeAtomic } from './io.mjs';

export const SINNOH_SOURCES = {
  pokedex: 'https://play.pokemonshowdown.com/data/pokedex.json',
  moves: 'https://play.pokemonshowdown.com/data/moves.json',
  learnsets: 'https://play.pokemonshowdown.com/data/learnsets.json',
  gen4Tiers: 'https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/mods/gen4/formats-data.ts',
  gen4Sets: 'https://data.pkmn.cc/sets/gen4.json',
  gen4Random: 'https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/random-battles/gen4/sets.json',
};

export const SINNOH_LEGENDARY_DEX = new Set([
  480, 481, 482, 483, 484, 485, 486, 487, 488, 489, 490, 491, 492, 493,
]);

// Classic Gen 6 Mega Evolutions of Sinnoh species (all have PokeAPI sprites).
export const SINNOH_MEGA_POKEAPI = {
  '428-mega': 10088,
  '445-mega': 10058,
  '448-mega': 10059,
  '460-mega': 10060,
  '475-mega': 10068,
};

// Gen 4 base stats that were altered in Gen 6–9 (pokeAFK uses pre-Gen 6 base stats with Fairy types).
const GEN4_STAT_RESTORE = {
  398: { spd: 50 },          // Staraptor (Gen 6: 50 -> 60)
  407: { def: 55 },          // Roserade (Gen 6: 55 -> 65)
  488: { def: 120, spd: 130 }, // Cresselia (Gen 9: 120/130 -> 110/120)
};

// Gen 4 base power values that changed in later gens (for new Gen 4 moves not already in pokeAFK).
const GEN4_POWER_RESTORE = {
  aurasphere: 90,
  dragonpulse: 90,
  dracometeor: 140,
  magmastorm: 120,
  suckerpunch: 80,
  chatter: 60,
  darkvoid: 0,
};

async function loadInputs(localDir) {
  const fetchText = async (file, url) => {
    if (localDir) return readFile(join(localDir, file), 'utf8');
    const res = await fetch(url, { headers: { 'user-agent': 'pokeafk-market-filtros sinnoh collector' } });
    if (!res.ok) throw new Error(`Falha ao baixar ${url}: HTTP ${res.status}`);
    return res.text();
  };
  const [pokedexText, movesText, learnsetsText, tierSource, setsText, randomText] = await Promise.all([
    fetchText('pokedex.json', SINNOH_SOURCES.pokedex),
    fetchText('moves.json', SINNOH_SOURCES.moves),
    fetchText('learnsets.json', SINNOH_SOURCES.learnsets),
    fetchText('gen4-formats-data.ts', SINNOH_SOURCES.gen4Tiers),
    fetchText('gen4-sets.json', SINNOH_SOURCES.gen4Sets),
    fetchText('gen4-random.json', SINNOH_SOURCES.gen4Random),
  ]);
  return {
    pokedex: JSON.parse(pokedexText),
    moves: JSON.parse(movesText),
    learnsets: JSON.parse(learnsetsText),
    tierSource,
    gen4Sets: JSON.parse(setsText),
    gen4Random: JSON.parse(randomText),
  };
}

function parseTiers(source) {
  const tiers = {};
  for (const [, id, tier] of source.matchAll(/^\t(\w+): \{\s*\n\s*tier: "([^"]+)"/gm)) tiers[id] = tier;
  return tiers;
}

function collectSets(table) {
  const byName = new Map();
  for (const [name, formats] of Object.entries(table)) {
    const sets = [];
    for (const [format, entries] of Object.entries(formats)) {
      for (const [label, set] of Object.entries(entries)) {
        if (!Array.isArray(set.moves) || !set.moves.length) continue;
        sets.push({
          generation: 4, format, name: label,
          slots: set.moves.map(slot => [].concat(slot).map(normalizeName)),
          labels: set.moves.map(slot => [].concat(slot).join(' / ')),
        });
      }
    }
    if (sets.length) byName.set(normalizeName(name), sets);
  }
  return byName;
}

function learnsetFor(learnsets, id) {
  const raw = learnsets[id]?.learnset ?? {};
  const levelMap = new Map();
  const tmSet = new Set();
  for (const [mvId, codes] of Object.entries(raw)) {
    for (const code of codes) {
      if (code.startsWith('4L')) {
        const lv = Number(code.slice(2));
        if (Number.isFinite(lv)) {
          const prev = levelMap.get(mvId);
          if (prev === undefined || lv < prev) levelMap.set(mvId, lv);
        }
      } else if (code === '4M') {
        tmSet.add(mvId);
      }
    }
  }
  return {
    levelMoves: [...levelMap.entries()].map(([mvId, lv]) => [lv, mvId]).sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1])),
    tmMoves: [...tmSet].sort(),
  };
}

export async function collectSinnohSource(localDir = null) {
  const { pokedex, moves, learnsets, tierSource, gen4Sets, gen4Random } = await loadInputs(localDir);
  const byName = new Map(Object.entries(pokedex).filter(([, p]) => !p.forme).map(([id, p]) => [p.name, { id, ...p }]));
  const sinnohBase = Object.entries(pokedex)
    .filter(([, p]) => p.num >= 387 && p.num <= 493 && !p.forme)
    .sort((a, b) => a[1].num - b[1].num);

  const usedMoves = new Set();
  const species = sinnohBase.map(([id, p]) => {
    const pre = p.prevo ? byName.get(p.prevo) : null;
    const evos = (p.evos ?? [])
      .map(name => byName.get(name)?.num)
      .filter(num => num && num <= 493);
    const { levelMoves, tmMoves } = learnsetFor(learnsets, id);
    for (const [, mvId] of levelMoves) usedMoves.add(mvId);
    for (const mvId of tmMoves) usedMoves.add(mvId);
    const baseStats = { ...p.baseStats, ...(GEN4_STAT_RESTORE[p.num] ?? {}) };
    return {
      id: p.num,
      key: id,
      name: p.name,
      types: p.types.map(t => t.toLowerCase()),
      stats: { hp: baseStats.hp, atk: baseStats.atk, def: baseStats.def, spa: baseStats.spa, spd: baseStats.spd, spe: baseStats.spe },
      ...(pre ? { prevo: pre.num, prevoName: pre.name } : {}),
      evolutions: evos,
      ...(SINNOH_LEGENDARY_DEX.has(p.num) ? { legendary: true } : {}),
      levelMoves,
      tmMoves,
    };
  });

  const megaForms = Object.entries(pokedex)
    .filter(([, p]) => p.num >= 387 && p.num <= 493 && p.forme === 'Mega' && SINNOH_MEGA_POKEAPI[`${p.num}-mega`])
    .sort((a, b) => a[1].num - b[1].num)
    .map(([, p]) => ({
      id: `${p.num}-mega`,
      baseId: p.num,
      form: 'mega',
      name: `Mega ${p.baseSpecies}`,
      types: p.types.map(t => t.toLowerCase()),
      stats: { hp: p.baseStats.hp, atk: p.baseStats.atk, def: p.baseStats.def, spa: p.baseStats.spa, spd: p.baseStats.spd, spe: p.baseStats.spe },
      pokeapi: SINNOH_MEGA_POKEAPI[`${p.num}-mega`],
      movesFromBase: true,
    }));

  // Extract metadata for every move referenced in Sinnoh learnsets.
  const moveCatalog = {};
  for (const mvId of [...usedMoves].sort()) {
    const m = moves[mvId];
    if (!m) continue;
    moveCatalog[mvId] = {
      id: m.num,
      name: m.name,
      type: m.type.toLowerCase(),
      category: m.category.toLowerCase(),
      power: GEN4_POWER_RESTORE[mvId] ?? m.basePower ?? 0,
      accuracy: m.accuracy === true ? 0 : (m.accuracy ?? 100),
      priority: m.priority ?? 0,
      target: m.target ?? 'normal',
      ...(m.critRatio > 1 ? { highCrit: true } : {}),
      ...(m.multihit ? { multihit: m.multihit } : {}),
      ...(m.recoil ? { recoil: m.recoil } : {}),
      ...(m.drain ? { drain: m.drain } : {}),
      ...(m.heal ? { heal: m.heal } : {}),
      ...(m.boosts ? { boosts: m.boosts } : {}),
      ...(m.self?.boosts ? { selfBoosts: m.self.boosts } : {}),
      ...(m.self?.volatileStatus ? { selfVolatile: m.self.volatileStatus } : {}),
      ...(m.status ? { status: m.status } : {}),
      ...(m.volatileStatus ? { volatileStatus: m.volatileStatus } : {}),
      ...(m.secondary ? { secondary: {
        ...(m.secondary.chance ? { chance: m.secondary.chance } : {}),
        ...(m.secondary.status ? { status: m.secondary.status } : {}),
        ...(m.secondary.volatileStatus ? { volatileStatus: m.secondary.volatileStatus } : {}),
        ...(m.secondary.boosts ? { boosts: m.secondary.boosts } : {}),
        ...(m.secondary.self?.boosts ? { selfBoosts: m.secondary.self.boosts } : {}),
      } } : {}),
      ...(m.flags?.recharge ? { recharge: true } : {}),
      ...(m.flags?.charge ? { charge: true } : {}),
      ...(m.flags?.contact ? { contact: true } : {}),
    };
  }

  // Competitive Gen 4 references in the exact shape rank-pokemon.mjs expects.
  const tiers = parseTiers(tierSource);
  const setsMap = collectSets(gen4Sets);
  const competitive = {
    sources: { gen4Sets: SINNOH_SOURCES.gen4Sets, gen4Tiers: SINNOH_SOURCES.gen4Tiers, gen4Random: SINNOH_SOURCES.gen4Random },
    species: {},
  };
  for (const sp of species) {
    const key = normalizeName(sp.name);
    const sets = setsMap.get(key) ?? [];
    const rand = gen4Random[key];
    const entry = {
      tier: tiers[key] ?? null,
      ...(rand ? {
        randomLevel: rand.level,
        randomMoves: [...new Set((rand.sets ?? []).flatMap(s => s.movepool ?? []).map(normalizeName))],
      } : {}),
      sets,
    };
    if (entry.tier || entry.sets.length || entry.randomLevel) competitive.species[sp.id] = entry;
  }

  return {
    collectedAt: new Date().toISOString().slice(0, 10),
    sources: SINNOH_SOURCES,
    species,
    megaForms,
    moves: moveCatalog,
    competitive,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const localIdx = process.argv.indexOf('--local');
  const localDir = localIdx >= 0 ? process.argv[localIdx + 1] : null;
  const result = await collectSinnohSource(localDir);
  const target = new URL('../dados/sinnoh-source.json', import.meta.url);
  await writeAtomic(target, JSON.stringify(result, null, 2) + '\n');
  console.log(`Sinnoh source salvo: ${result.species.length} espécies, ${result.megaForms.length} Megas, ${Object.keys(result.moves).length} golpes, ${Object.keys(result.competitive.species).length} referências Gen 4.`);
}
