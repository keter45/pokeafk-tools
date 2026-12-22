// Collects Gen 3 (ADV) competitive references from Smogon and Pokémon Showdown into competitive-data.json.
// Older generations are only used when Smogon has no Gen 3 analysis for the species. Sinnoh's species
// (387–493) did not exist in Gen 3, so they use the Gen 4 (DPP) references.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { normalizeName } from '../modelo/core.mjs';
import { writeAtomic } from './io.mjs';

export { normalizeName };

export const competitiveSources = {
  gen3Sets: 'https://data.pkmn.cc/sets/gen3.json',
  gen2Sets: 'https://data.pkmn.cc/sets/gen2.json',
  gen1Sets: 'https://data.pkmn.cc/sets/gen1.json',
  gen3Tiers: 'https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/mods/gen3/formats-data.ts',
  gen3Random: 'https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/random-battles/gen3/sets.json',
  gen4Sets: 'https://data.pkmn.cc/sets/gen4.json',
  gen4Tiers: 'https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/mods/gen4/formats-data.ts',
  gen4Random: 'https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/random-battles/gen4/sets.json',
};
const GEN3_LAST_DEX = 386;

// Gen 3 spellings that differ from the names used by Smogon.
const SPECIES_ALIASES = { 29: 'nidoranf', 32: 'nidoranm' };

async function download(url, parse) {
  const response = await fetch(url, { headers: { 'user-agent': 'pokeafk-market-filtros data collector' } });
  if (!response.ok) throw new Error(`Falha ao baixar ${url}: HTTP ${response.status}`);
  return parse === 'json' ? response.json() : response.text();
}

function parseTiers(source, generation) {
  const tiers = {};
  for (const [, id, tier] of source.matchAll(/^\t(\w+): \{\s*\n\s*tier: "([^"]+)"/gm)) tiers[id] = tier;
  if (Object.keys(tiers).length < 300) throw new Error('A tabela de tiers da Gen ' + generation + ' veio incompleta.');
  return tiers;
}

function collectSets(table, generation) {
  const byName = new Map();
  for (const [name, formats] of Object.entries(table)) {
    const sets = [];
    for (const [format, entries] of Object.entries(formats)) {
      for (const [label, set] of Object.entries(entries)) {
        if (!Array.isArray(set.moves) || !set.moves.length) continue;
        sets.push({
          generation, format, name: label,
          slots: set.moves.map(slot => [].concat(slot).map(normalizeName)),
          labels: set.moves.map(slot => [].concat(slot).join(' / ')),
        });
      }
    }
    if (sets.length) byName.set(normalizeName(name), sets);
  }
  return byName;
}

export async function collectCompetitive(gameSpecies) {
  const [gen3, gen2, gen1, tierSource, random3, gen4, tierSource4, random4] = await Promise.all([
    download(competitiveSources.gen3Sets, 'json'),
    download(competitiveSources.gen2Sets, 'json'),
    download(competitiveSources.gen1Sets, 'json'),
    download(competitiveSources.gen3Tiers, 'text'),
    download(competitiveSources.gen3Random, 'json'),
    download(competitiveSources.gen4Sets, 'json'),
    download(competitiveSources.gen4Tiers, 'text'),
    download(competitiveSources.gen4Random, 'json'),
  ]);
  const tiers3 = parseTiers(tierSource, 3);
  const tiers4 = parseTiers(tierSource4, 4);
  const setsByGeneration = [collectSets(gen3, 3), collectSets(gen2, 2), collectSets(gen1, 1)];

  const sinnohSets = [collectSets(gen4, 4)];

  const species = {};
  for (const { id, name } of gameSpecies) {
    const key = SPECIES_ALIASES[id] ?? normalizeName(name);
    const sinnoh = id > GEN3_LAST_DEX;
    const tiers = sinnoh ? tiers4 : tiers3;
    const random = sinnoh ? random4 : random3;
    const sets = (sinnoh ? sinnohSets : setsByGeneration).map(table => table.get(key)).find(Boolean) ?? [];
    const randomEntry = random[key];
    const entry = {
      tier: tiers[key] ?? null,
      ...(randomEntry ? {
        randomLevel: randomEntry.level,
        randomMoves: [...new Set(randomEntry.sets.flatMap(set => set.movepool).map(normalizeName))],
      } : {}),
      sets,
    };
    if (entry.tier || entry.sets.length || entry.randomLevel) species[id] = entry;
  }
  return { sources: competitiveSources, collectedAt: new Date().toISOString().slice(0, 10), species };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const snapshot = JSON.parse(await readFile(new URL('../dados/pokepedia-data.json', import.meta.url), 'utf8'));
  const result = await collectCompetitive(snapshot.species);
  const target = new URL('../dados/competitive-data.json', import.meta.url);
  const rows = Object.entries(result.species).map(([id, entry]) => `    ${JSON.stringify(id)}: ${JSON.stringify(entry)}`);
  const text = `{\n  "sources": ${JSON.stringify(result.sources)},\n  "collectedAt": ${JSON.stringify(result.collectedAt)},\n  "species": {\n${rows.join(',\n')}\n  }\n}\n`;
  await writeAtomic(target, text);
  const withSets = Object.values(result.species).filter(entry => entry.sets.length).length;
  console.log(`${Object.keys(result.species).length} espécies com referência competitiva, ${withSets} com sets da Smogon.`);
}
