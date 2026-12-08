import huntData from '@/data/hunt.json';
import { searchKey } from '@/lib/format';

// Data of the hunt simulation (modelo/hunt-data.mjs → web/src/data/hunt.json).
export interface HuntSpecies { id: number; name: string; key: string; types: string[]; base: Record<string, number>; expYield: number; learn: [number, string][]; evolutions: number[] }
export interface HuntMove { name: string; type: string; category: string; power?: number; accuracy?: number; cd?: number; shape?: string; range?: number; effect?: string }
export interface HuntMachine { kind: string; dex: number[]; price?: number; mini?: boolean }
export interface HuntSpot { id: string; region: string; name: string; recLv: number; main: number; badge: number; slots: { dex: number; lv: number[]; w: number; on: string }[] }
export interface HuntData {
  species: Record<string, HuntSpecies>; moves: Record<string, HuntMove>; machines: Record<string, HuntMachine>; hunts: HuntSpot[];
  chart: Record<string, { double?: string[]; half?: string[]; zero?: string[] }>;
  config: { shinyStats: number; loot: { ballValue: number; margin: number }; [key: string]: unknown };
}

export const HUNT = huntData as unknown as HuntData;
export const huntSpecies = Object.values(HUNT.species).sort((a, b) => a.id - b.id);
export const huntByName = new Map(huntSpecies.map(species => [searchKey(species.name), species]));
export const huntMoveByName = new Map(Object.entries(HUNT.moves).map(([moveKey, move]) => [move.name, moveKey]));
export const huntMoveByUpper = new Map(Object.entries(HUNT.moves).map(([moveKey, move]) => [move.name.toUpperCase(), moveKey]));
const parent = new Map<number, number>();
for (const species of huntSpecies) for (const into of species.evolutions) if (!parent.has(into)) parent.set(into, species.id);

/** Moves the Pokémon can use: level-up moves of its line up to its level, and compatible HMs and TMs. */
export function huntLearnable(dex: number, level: number): [string, string][] {
  const out = new Map<string, string>();
  for (let at: number | undefined = dex, seen = new Set<number>(); at && !seen.has(at); seen.add(at), at = parent.get(at)) {
    for (const [learnedAt, moveKey] of HUNT.species[at]?.learn ?? []) if (learnedAt <= level && !out.has(moveKey)) out.set(moveKey, 'Nv. ' + learnedAt);
  }
  for (const [moveKey, machine] of Object.entries(HUNT.machines)) if (machine.dex.includes(dex) && !out.has(moveKey)) out.set(moveKey, machine.mini ? 'Mini TM' : machine.kind);
  return [...out].filter(([moveKey]) => HUNT.moves[moveKey]).sort((a, b) => HUNT.moves[a[0]].name.localeCompare(HUNT.moves[b[0]].name));
}
