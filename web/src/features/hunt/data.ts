import huntData from '@/data/hunt.json';
import { inheritsFrom } from '../../../../modelo/core.mjs';
import { huntTable } from '../../../../modelo/hunt-sim.mjs';
import { searchKey } from '@/lib/format';

// Data of the hunt simulation (modelo/hunt-data.mjs → web/src/data/hunt.json).
export interface HuntSpecies {
  id: number | string; baseId?: number; mega?: boolean; name: string; key: string;
  types: string[]; base: Record<string, number>; expYield: number; learn: [number, string][]; evolutions: number[];
}
export interface HuntMove { name: string; type: string; category: string; power?: number; accuracy?: number; cd?: number; shape?: string; range?: number; effect?: string }
export interface HuntMachine { kind: string; dex: number[]; price?: number; mini?: boolean; box?: string }
export interface HuntSpot { id: string; region: string; name: string; recLv: number; main: number; badge: number; slots: { dex: number; lv: number[]; w: number; on: string }[] }
export interface HuntData {
  species: Record<string, HuntSpecies>; moves: Record<string, HuntMove>; machines: Record<string, HuntMachine>; hunts: HuntSpot[];
  chart: Record<string, { double?: string[]; half?: string[]; zero?: string[] }>;
  config: { shinyStats: number; loot: { ballValue: number; margin: number }; [key: string]: unknown };
}

export const HUNT = huntData as unknown as HuntData;
export const huntSpecies = Object.values(HUNT.species)
  .sort((a, b) => Number(a.baseId ?? a.id) - Number(b.baseId ?? b.id) || (a.mega ? 1 : 0) - (b.mega ? 1 : 0) || a.name.localeCompare(b.name));
export const huntByName = new Map(huntSpecies.map(species => [searchKey(species.name), species]));
export const huntMoveByName = new Map(Object.entries(HUNT.moves).map(([moveKey, move]) => [move.name, moveKey]));
export const huntMoveByUpper = new Map(Object.entries(HUNT.moves).map(([moveKey, move]) => [move.name.toUpperCase(), moveKey]));
const parent = new Map<number, number>();
for (const species of huntSpecies) {
  if (species.mega) continue;
  for (const into of species.evolutions) if (!parent.has(into) && inheritsFrom(into, Number(species.id))) parent.set(into, Number(species.id));
}

/** Moves the Pokémon can use: level-up moves of its line up to its level, and compatible HMs and TMs (Megas use their base species). */
export function huntLearnable(dex: number | string, level: number): [string, string][] {
  const baseDex = HUNT.species[String(dex)]?.baseId ?? Number(dex);
  const out = new Map<string, string>();
  for (let at: number | undefined = baseDex, seen = new Set<number>(); at && !seen.has(at); seen.add(at), at = parent.get(at)) {
    for (const [learnedAt, moveKey] of HUNT.species[at]?.learn ?? []) if (learnedAt <= level && !out.has(moveKey)) out.set(moveKey, 'Nv. ' + learnedAt);
  }
  for (const [moveKey, machine] of Object.entries(HUNT.machines)) if (machine.dex.includes(baseDex) && !out.has(moveKey)) out.set(moveKey, machine.mini ? 'Mini TM' : machine.kind);
  return [...out].filter(([moveKey]) => HUNT.moves[moveKey]).sort((a, b) => HUNT.moves[a[0]].name.localeCompare(HUNT.moves[b[0]].name));
}

// Wild species that appear on the simulated table of at least one hunt, with evolution search terms.
export interface HuntTargetSpecies { dex: number; name: string; huntIds: string[]; searchExtra: string }
const targetMap = new Map<number, Set<string>>();
for (const hunt of HUNT.hunts) {
  const table = huntTable(hunt);
  for (const slot of hunt.slots) {
    if (slot.on !== table || !HUNT.species[slot.dex]) continue;
    if (!targetMap.has(slot.dex)) targetMap.set(slot.dex, new Set());
    targetMap.get(slot.dex)!.add(hunt.id);
  }
}
const evoNames = (dex: number): string[] => {
  const names: string[] = [];
  const queue = [...(HUNT.species[dex]?.evolutions ?? [])];
  const seen = new Set<number>([dex]);
  while (queue.length) {
    const next = queue.shift()!;
    if (seen.has(next)) continue;
    seen.add(next);
    const sp = HUNT.species[next];
    if (sp) { names.push(sp.name); queue.push(...(sp.evolutions ?? [])); }
  }
  return names;
};
export const huntTargetSpecies: HuntTargetSpecies[] = [...targetMap.entries()]
  .map(([dex, ids]) => ({
    dex,
    name: HUNT.species[dex].name,
    huntIds: [...ids],
    searchExtra: evoNames(dex).join(' '),
  }))
  .sort((a, b) => a.dex - b.dex);
export const huntTargetByDex = new Map(huntTargetSpecies.map(item => [item.dex, item]));
