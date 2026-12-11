import { NATURES } from '../../../../modelo/hunt-sim.mjs';
import { searchKey } from '@/lib/format';
import { LIST } from '../tierlist/data';
import { REGIONS } from '../farms/data';
import { HUNT, huntByName, huntLearnable, huntMoveByName, huntMoveByUpper, type HuntSpecies } from './data';

// The form of the Sugestão de hunt. Saved under the same key as tierlist.html ("pafk-hunt"), so both pages
// open the same Pokémon; the region is kept here too (the old page keeps it with its filters).
export type HuntSort = 'xp' | 'gold' | 'shiny' | 'safe' | 'fast';
export interface HuntForm {
  species: string; level: number; nature: number; ivs: number[]; shiny: boolean; moves: string[]; movesFor: number | string | null;
  trainer: number; bonus: number; dropBonus: number; above: number; aboveV?: number; maxLoss: number; sort: HuntSort; shown: number; onlyOk?: boolean;
  targetDex?: number | null; targetHunt?: string;
  stats: number[] | null; statsFrom: '' | 'manual' | 'print' | 'ficha'; source: string;
  pool: { hm: boolean; mini: boolean; tm: boolean }; sections: Record<string, boolean>; pickedHunt: string; region: string;
}
export const HUNT_IVS: [string, string][] = [['hp', 'HP'], ['atk', 'Atq'], ['def', 'Def'], ['spa', 'At. E'], ['spd', 'Df. E'], ['spe', 'Vel']];
export const NATURE_NAMES = NATURES as string[];
const STORE = 'pafk-hunt';
const ABOVE_VERSION = 2;

const DEFAULT: HuntForm = {
  species: 'Tyranitar', level: 100, nature: 3, ivs: [31, 31, 31, 31, 31, 31], shiny: false, moves: [], movesFor: null, trainer: 100, bonus: 0, dropBonus: 0,
  above: Infinity, aboveV: ABOVE_VERSION, maxLoss: 1, sort: 'xp', shown: 30, onlyOk: false, targetDex: null, targetHunt: '', stats: null, statsFrom: '', source: '', pool: { hm: true, mini: true, tm: false },
  sections: {}, pickedHunt: '', region: 'all',
};

export const speciesOf = (form: HuntForm): HuntSpecies | undefined => huntByName.get(searchKey(form.species.trim()));

/** Starting moves: the recommended Hunt moveset when the species has one, else its strongest attacks. */
export function defaultMoves(species: HuntSpecies, level: number) {
  const usable = new Set(huntLearnable(species.id, level).map(([moveKey]) => moveKey));
  const entry = LIST.entries.find(item => String(item.id) === String(species.id));
  const recommended = entry ? entry.pve.moves.map(name => huntMoveByName.get(name)).filter((moveKey): moveKey is string => !!moveKey && usable.has(moveKey)) : [];
  if (recommended.length) return recommended.slice(0, 4);
  const stab = (moveKey: string) => (HUNT.moves[moveKey].power ?? 0) * (species.types.includes(HUNT.moves[moveKey].type) ? 1.5 : 1);
  return [...usable].filter(moveKey => HUNT.moves[moveKey].power).sort((a, b) => stab(b) - stab(a)).slice(0, 4);
}

/** Moves valid for the species and level; defaults when the species changed. */
export function withMoves(form: HuntForm, reset = false): HuntForm {
  const species = speciesOf(form);
  if (!species) return { ...form, moves: [] };
  if (reset || !form.moves.length || form.movesFor !== species.id) return { ...form, moves: defaultMoves(species, form.level), movesFor: species.id };
  return form;
}

export function loadForm(): HuntForm {
  let saved: Partial<HuntForm> = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { /* keep the default */ }
  const form: HuntForm = { ...DEFAULT, ...saved };
  if (form.maxLoss === null) form.maxLoss = Infinity; // saved as null: "até as poções darem conta"
  if (form.above === null || form.above === undefined || (saved.aboveV ?? 0) < ABOVE_VERSION) {
    form.above = Infinity;
  }
  form.aboveV = ABOVE_VERSION;
  form.species = huntByName.get(searchKey(String(form.species ?? '')))?.name ?? '';
  return withMoves({ ...form, shown: 30 });
}

export function saveForm(form: HuntForm) {
  try { localStorage.setItem(STORE, JSON.stringify({ ...form, aboveV: ABOVE_VERSION })); } catch { /* private mode */ }
}

function parseIntList(raw: string | null, min: number, max: number): number[] | null {
  if (!raw) return null;
  const parts = raw.split(',').map(part => part.trim());
  if (parts.length !== 6 || parts.some(part => !/^\d+$/.test(part))) return null;
  const values = parts.map(Number);
  return values.every(value => value >= min && value <= max) ? values : null;
}

/**
 * A Pokémon in the address (the userscript's "Simular hunts" link on the game's sheet, or a shared link):
 * #hunt?dex=248&lv=134&shiny=1&stats=475,467,358,283,329,220&moves=ROCK SLIDE|CRUNCH&ivs=…&nat=Naughty&trainer=…
 */
export function fromQuery(form: HuntForm, query: string): HuntForm {
  if (!query) return form;
  const params = new URLSearchParams(query);
  const next: HuntForm = { ...form };
  const rawDex = params.get('dex') ?? '';
  const species = HUNT.species[rawDex] ?? HUNT.species[Number(rawDex)];
  const speciesChanged = Boolean(species && species.name !== form.species);
  if (species) { next.species = species.name; next.moves = []; next.movesFor = null; }
  const level = Number(params.get('lv'));
  if (level >= 1) next.level = Math.min(1000, Math.round(level));
  const trainer = Number(params.get('trainer'));
  next.trainer = trainer >= 1 ? Math.min(99999, Math.round(trainer)) : Math.max(next.trainer, next.level);
  if (params.has('bonus')) next.bonus = Math.max(0, Number(params.get('bonus')) || 0);
  if (params.has('drop')) next.dropBonus = Math.max(0, Number(params.get('drop')) || 0);
  if (params.has('region') && Object.hasOwn(REGIONS, params.get('region')!)) next.region = params.get('region')!;
  next.pickedHunt = params.get('local') ?? '';
  if (params.has('target')) {
    const tDex = Number(params.get('target'));
    next.targetDex = tDex >= 1 && HUNT.species[tDex] ? tDex : null;
    next.targetHunt = params.get('thunt') ?? '';
  }
  if (params.has('shiny') || species) next.shiny = params.get('shiny') === '1';
  const ivs = parseIntList(params.get('ivs'), 0, 31);
  if (ivs) next.ivs = ivs;
  else if (speciesChanged) next.ivs = [...DEFAULT.ivs];
  const nature = NATURE_NAMES.findIndex(name => name.toLowerCase() === String(params.get('nat') || '').toLowerCase());
  if (nature >= 0) next.nature = nature;
  else if (speciesChanged) next.nature = 0;
  const stats = parseIntList(params.get('stats'), 1, 99999);
  next.stats = stats;
  next.statsFrom = next.stats ? 'ficha' : '';
  const moves = (params.get('moves') || '').split('|').map(name => huntMoveByUpper.get(name.trim().toUpperCase())).filter((key): key is string => !!key);
  if (moves.length && species) { next.moves = moves.slice(0, 4); next.movesFor = species.id; }
  next.source = params.get('src') || 'link';
  next.shown = 30;
  return withMoves(next);
}

export function shareLink(form: HuntForm) {
  const species = speciesOf(form);
  const base = location.href.split('#')[0];
  if (!species) return base + '#hunt';
  const params = new URLSearchParams({ dex: String(species.id), lv: String(form.level), trainer: String(form.trainer) });
  if (form.bonus) params.set('bonus', String(form.bonus));
  if (form.dropBonus) params.set('drop', String(form.dropBonus));
  if (form.shiny) params.set('shiny', '1');
  else params.set('shiny', '0');
  params.set('ivs', form.ivs.join(','));
  params.set('nat', NATURE_NAMES[form.nature]);
  if (form.stats) params.set('stats', form.stats.join(','));
  if (form.targetDex) { params.set('target', String(form.targetDex)); if (form.targetHunt) params.set('thunt', form.targetHunt); }
  params.set('moves', form.moves.map(moveKey => HUNT.moves[moveKey].name.toUpperCase()).join('|'));
  return base + '#hunt?' + params.toString();
}
