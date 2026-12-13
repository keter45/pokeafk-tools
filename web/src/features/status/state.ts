import { searchKey } from '@/lib/format';
import { huntByName, HUNT, type HuntSpecies } from '../hunt/data';
import { LAB_MAX_LEVEL, NATURE_NAMES, STAR_MAX_LEVEL, type AttackFocus, type MonBuild } from './calc';

const STORE = 'pafk-status-calc';

export interface StatusCalcState {
  syncSpeciesLevel: boolean;
  focus: AttackFocus;
  onlyDiffs: boolean;
  a: MonBuild;
  b: MonBuild;
}

export const DEFAULT_STATE: StatusCalcState = {
  syncSpeciesLevel: true,
  focus: 'auto',
  onlyDiffs: false,
  a: {
    species: 'Tyranitar',
    level: 100,
    ivs: [31, 31, 31, 31, 31, 31],
    nature: 3, // Adamant (+Atq -At.E)
    shiny: false,
    labLevel: 0,
    starSign: 0,
  },
  b: {
    species: 'Tyranitar',
    level: 100,
    ivs: [20, 20, 20, 20, 20, 20],
    nature: 0, // Hardy (neutra)
    shiny: true,
    labLevel: 0,
    starSign: 0,
  },
};

export const speciesByName = (name: string): HuntSpecies | undefined =>
  huntByName.get(searchKey(String(name ?? '').trim()));

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) ? Math.max(min, Math.min(max, Math.round(num))) : fallback;
}

function sanitizeBuild(raw: Partial<MonBuild> | undefined, fallback: MonBuild): MonBuild {
  const sp = speciesByName(raw?.species ?? '')?.name ?? fallback.species;
  const ivsRaw = Array.isArray(raw?.ivs) && raw.ivs.length === 6 ? raw.ivs : fallback.ivs;
  const ivs = ivsRaw.map((v, idx) => clampInt(v, 0, 31, fallback.ivs[idx])) as MonBuild['ivs'];
  return {
    species: sp,
    level: clampInt(raw?.level, 1, 1000, fallback.level),
    ivs,
    nature: clampInt(raw?.nature, 0, NATURE_NAMES.length - 1, fallback.nature),
    shiny: typeof raw?.shiny === 'boolean' ? raw.shiny : fallback.shiny,
    labLevel: clampInt(raw?.labLevel, 0, LAB_MAX_LEVEL, fallback.labLevel),
    starSign: clampInt(raw?.starSign, 0, STAR_MAX_LEVEL, fallback.starSign),
  };
}

export function loadStatusState(): StatusCalcState {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || '{}') as Partial<StatusCalcState>;
    const syncSpeciesLevel = typeof saved.syncSpeciesLevel === 'boolean' ? saved.syncSpeciesLevel : DEFAULT_STATE.syncSpeciesLevel;
    const focus: AttackFocus = saved.focus === 'physical' || saved.focus === 'special' || saved.focus === 'mixed' ? saved.focus : 'auto';
    const onlyDiffs = typeof saved.onlyDiffs === 'boolean' ? saved.onlyDiffs : false;
    const a = sanitizeBuild(saved.a, DEFAULT_STATE.a);
    const bRaw = sanitizeBuild(saved.b, DEFAULT_STATE.b);
    const b = syncSpeciesLevel ? { ...bRaw, species: a.species, level: a.level } : bRaw;
    return { syncSpeciesLevel, focus, onlyDiffs, a, b };
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveStatusState(state: StatusCalcState): void {
  try {
    localStorage.setItem(STORE, JSON.stringify(state));
  } catch {
    /* private mode */
  }
}

function parseIvString(raw: string | null): MonBuild['ivs'] | null {
  if (!raw) return null;
  const parts = raw.split(',').map(part => part.trim());
  if (parts.length !== 6 || parts.some(part => !/^\d+$/.test(part))) return null;
  const vals = parts.map(Number);
  return vals.every(v => v >= 0 && v <= 31) ? (vals as MonBuild['ivs']) : null;
}

function parseNatureParam(raw: string | null): number | null {
  if (!raw) return null;
  const idx = NATURE_NAMES.findIndex(name => name.toLowerCase() === raw.trim().toLowerCase());
  if (idx >= 0) return idx;
  if (/^\d+$/.test(raw.trim())) {
    const num = Number(raw.trim());
    if (num >= 0 && num < NATURE_NAMES.length) return num;
  }
  return null;
}

function parseSpeciesParam(raw: string | null): string | null {
  if (!raw) return null;
  const byId = HUNT.species[raw] ?? HUNT.species[Number(raw)];
  if (byId) return byId.name;
  return speciesByName(raw)?.name ?? null;
}

/** Reads a shared comparison link (#status?a=...&b=...). */
export function fromStatusQuery(state: StatusCalcState, query: string): StatusCalcState {
  if (!query) return state;
  const p = new URLSearchParams(query);
  const nextA = { ...state.a };
  const nextB = { ...state.b };

  const spA = parseSpeciesParam(p.get('a'));
  const spB = parseSpeciesParam(p.get('b'));
  if (spA) nextA.species = spA;
  if (spB) nextB.species = spB;
  else if (spA) nextB.species = spA;

  if (p.has('alv')) nextA.level = clampInt(p.get('alv'), 1, 1000, nextA.level);
  if (p.has('blv')) nextB.level = clampInt(p.get('blv'), 1, 1000, nextB.level);
  else if (p.has('alv')) nextB.level = nextA.level;

  const aIvs = parseIvString(p.get('aiv'));
  const bIvs = parseIvString(p.get('biv'));
  if (aIvs) nextA.ivs = aIvs;
  if (bIvs) nextB.ivs = bIvs;

  const aNat = parseNatureParam(p.get('anat'));
  const bNat = parseNatureParam(p.get('bnat'));
  if (aNat !== null) nextA.nature = aNat;
  if (bNat !== null) nextB.nature = bNat;

  if (p.has('as')) nextA.shiny = p.get('as') === '1';
  if (p.has('bs')) nextB.shiny = p.get('bs') === '1';
  if (p.has('alab')) nextA.labLevel = clampInt(p.get('alab'), 0, LAB_MAX_LEVEL, 0);
  if (p.has('blab')) nextB.labLevel = clampInt(p.get('blab'), 0, LAB_MAX_LEVEL, 0);
  if (p.has('ass')) nextA.starSign = clampInt(p.get('ass'), 0, STAR_MAX_LEVEL, 0);
  if (p.has('bss')) nextB.starSign = clampInt(p.get('bss'), 0, STAR_MAX_LEVEL, 0);

  const f = p.get('f');
  const focus: AttackFocus = f === 'physical' || f === 'special' || f === 'mixed' ? f : state.focus;
  const syncSpeciesLevel = nextA.species === nextB.species && nextA.level === nextB.level;

  return { ...state, syncSpeciesLevel, focus, a: nextA, b: nextB };
}

export function shareStatusLink(state: StatusCalcState): string {
  const base = location.href.split('#')[0];
  const spA = speciesByName(state.a.species);
  const spB = speciesByName(state.b.species);
  if (!spA || !spB) return base + '#status';
  const p = new URLSearchParams({
    a: String(spA.id),
    alv: String(state.a.level),
    aiv: state.a.ivs.join(','),
    anat: NATURE_NAMES[state.a.nature],
    as: state.a.shiny ? '1' : '0',
    b: String(spB.id),
    blv: String(state.b.level),
    biv: state.b.ivs.join(','),
    bnat: NATURE_NAMES[state.b.nature],
    bs: state.b.shiny ? '1' : '0',
  });
  if (state.a.labLevel) p.set('alab', String(state.a.labLevel));
  if (state.b.labLevel) p.set('blab', String(state.b.labLevel));
  if (state.a.starSign) p.set('ass', String(state.a.starSign));
  if (state.b.starSign) p.set('bss', String(state.b.starSign));
  if (state.focus !== 'auto') p.set('f', state.focus);
  return base + '#status?' + p.toString();
}
