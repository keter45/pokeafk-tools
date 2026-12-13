import { NATURES, gcdMs } from '../../../../modelo/hunt-sim.mjs';
import { HUNT, type HuntSpecies } from '../hunt/data';
import { LIST } from '../tierlist/data';

export type StatKey = 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe';
export type AttackFocus = 'auto' | 'physical' | 'special' | 'mixed';
export type ResolvedFocus = 'physical' | 'special' | 'mixed';

export const STAT_KEYS: StatKey[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
export const STAT_SHORT: Record<StatKey, string> = {
  hp: 'HP',
  atk: 'Atq',
  def: 'Def',
  spa: 'At. E',
  spd: 'Df. E',
  spe: 'Vel',
};
export const STAT_FULL: Record<StatKey, string> = {
  hp: 'HP',
  atk: 'Ataque',
  def: 'Defesa',
  spa: 'Atq. Esp.',
  spd: 'Def. Esp.',
  spe: 'Velocidade',
};

export const NATURE_NAMES = NATURES as string[];
const NATURE_STATS: Exclude<StatKey, 'hp'>[] = ['atk', 'def', 'spe', 'spa', 'spd'];
const STAR_BONUS = [0, 0.2, 0.5, 1];
const LAB_BASE_LEVEL = 10;
export const LAB_MAX_LEVEL = 15;
export const STAR_MAX_LEVEL = 3;

export interface MonBuild {
  species: string;
  level: number;
  ivs: [number, number, number, number, number, number];
  nature: number;
  shiny: boolean;
  labLevel: number;
  starSign: number;
}

export interface NatureEffect {
  name: string;
  up: Exclude<StatKey, 'hp'> | null;
  down: Exclude<StatKey, 'hp'> | null;
  neutral: boolean;
}

export interface ComputedMon {
  species: HuntSpecies;
  build: MonBuild;
  stats: Record<StatKey, number>;
  power: number;
  gcdMs: number;
  attacksPerSec: number;
  ivSum: number;
  ivPct: number;
  ivTier: 1 | 2 | 3 | 4 | 5;
  ivBonus: number;
  labIvBonus: number;
  shinyMult: number;
  starBonus: number;
  globalMult: number;
  nature: NatureEffect;
  offense: number;
  dpsIndex: number;
  physBulk: number;
  specBulk: number;
  bulkIndex: number;
  focus: ResolvedFocus;
}

export interface FactorBreakdown {
  key: 'shiny' | 'nature' | 'ivs' | 'ivBonus' | 'lab' | 'star' | 'level' | 'species';
  label: string;
  detail: string;
  dpsPct: number;
  powerPct: number;
}

export interface ComparisonSummary {
  a: ComputedMon;
  b: ComputedMon;
  focus: ResolvedFocus;
  dpsDiffPct: number;
  offenseDiffPct: number;
  cadenceDiffPct: number;
  bulkDiffPct: number;
  powerDiff: number;
  powerDiffPct: number;
  winner: 'a' | 'b' | 'tie';
  /** Equivalent level the weaker Pokémon would need to match the stronger one's effective DPS. */
  equivalentLevel: {
    weaker: 'a' | 'b';
    currentLevel: number;
    neededLevel: number;
    deltaLevels: number;
    capped: boolean;
  } | null;
  factors: FactorBreakdown[];
}

const clamp = (min: number, max: number, value: number) => Math.max(min, Math.min(max, value));

export function natureEffect(index: number): NatureEffect {
  const safe = clamp(0, NATURE_NAMES.length - 1, Math.floor(index || 0));
  const up = NATURE_STATS[Math.floor(safe / 5)];
  const down = NATURE_STATS[safe % 5];
  const neutral = up === down;
  return { name: NATURE_NAMES[safe], up: neutral ? null : up, down: neutral ? null : down, neutral };
}

export function natureLabel(index: number): string {
  const eff = natureEffect(index);
  if (eff.neutral || !eff.up || !eff.down) return `${eff.name} (neutra)`;
  return `${eff.name} (+${STAT_SHORT[eff.up]} −${STAT_SHORT[eff.down]})`;
}

/** Game IV tier (F2 in selectStyle-*.js): based on average of the 6 original IVs. */
export function ivTierOf(ivs: readonly number[]): 1 | 2 | 3 | 4 | 5 {
  const sum = ivs.reduce((acc, v) => acc + clamp(0, 31, Math.floor(v || 0)), 0);
  const avg = ivs.length ? sum / ivs.length : 0;
  if (avg <= 10) return 5;
  if (avg <= 16) return 4;
  if (avg <= 22) return 3;
  if (avg <= 27) return 2;
  return 1;
}

/** Game IV class bonus (N3 in selectStyle-*.js): +5% at 186/186, linear 0..+2.5% from 163 to 185. */
export function ivBonusOf(ivs: readonly number[]): number {
  if (ivs.length !== 6) return 1;
  const sum = ivs.reduce((acc, v) => acc + clamp(0, 31, Math.floor(v || 0)), 0);
  if (sum >= 186) return 1.05;
  if (sum >= 163) return 1 + (0.025 * (sum - 163)) / 22;
  return 1;
}

/** Game Lab Boost effective IV bonus (zP in selectStyle-*.js): +1/lv up to 10, +0.5/lv from 11 to 15. */
export function labIvBonusOf(labLevel: number): number {
  const lv = clamp(0, LAB_MAX_LEVEL, Math.floor(labLevel || 0));
  return Math.min(lv, LAB_BASE_LEVEL) + Math.max(0, lv - LAB_BASE_LEVEL) / 2;
}

const ROLE_BY_ID = new Map<string, string>(
  LIST.entries.map(entry => [String(entry.id), entry.general?.role ?? entry.pve?.role ?? '']),
);

/** Detects the primary attacking profile of a species from the Tier List or its base stats. */
export function detectFocus(species: HuntSpecies): ResolvedFocus {
  const role = ROLE_BY_ID.get(String(species.id));
  if (role === 'physical' || role === 'special' || role === 'mixed') return role;
  const atk = species.base.atk ?? 0;
  const spa = species.base.spa ?? 0;
  const hi = Math.max(atk, spa);
  const lo = Math.min(atk, spa);
  if (hi > 0 && (hi - lo) / hi < 0.15) return 'mixed';
  return atk >= spa ? 'physical' : 'special';
}

export function resolveFocus(focus: AttackFocus, species: HuntSpecies): ResolvedFocus {
  return focus === 'auto' ? detectFocus(species) : focus;
}

/**
 * Exact pokeAFK stat calculation (LD -> M3 in selectStyle-*.js):
 * - Gen 3 formula without EVs, using effective IVs (IV + Lab Boost bonus)
 * - Nature ±10% rounded down
 * - Global multiplier: (shinyMult + starSignBonus) * ivBonus(original IVs)
 */
export function computeMonStats(species: HuntSpecies, build: MonBuild, focusMode: AttackFocus = 'auto'): ComputedMon {
  const level = clamp(1, 1000, Math.round(build.level || 1));
  const cleanIvs = build.ivs.map(v => clamp(0, 31, Math.floor(v || 0))) as [number, number, number, number, number, number];
  const labLevel = clamp(0, LAB_MAX_LEVEL, Math.floor(build.labLevel || 0));
  const starSign = clamp(0, STAR_MAX_LEVEL, Math.floor(build.starSign || 0));
  const nat = natureEffect(build.nature);

  const ivSum = cleanIvs.reduce((acc, v) => acc + v, 0);
  const ivPct = (ivSum / 186) * 100;
  const ivTier = ivTierOf(cleanIvs);
  const ivBonus = ivBonusOf(cleanIvs);
  const labIvBonus = labIvBonusOf(labLevel);
  const effIvs = cleanIvs.map(v => v + labIvBonus);

  const shinyMult = build.shiny ? (HUNT.config.shinyStats ?? 1.5) : 1;
  const starBonus = STAR_BONUS[starSign] ?? 0;
  const globalMult = (shinyMult + starBonus) * ivBonus;

  const base = species.base;
  const calcNonHp = (baseVal: number, effIv: number, key: Exclude<StatKey, 'hp'>) => {
    const raw = Math.floor(((2 * baseVal + effIv) * level) / 100) + 5;
    const withNat = nat.neutral ? raw : Math.floor(raw * (key === nat.up ? 1.1 : key === nat.down ? 0.9 : 1));
    return Math.floor(withNat * globalMult);
  };

  const hp = species.id === 292
    ? 1
    : Math.floor((Math.floor(((2 * base.hp + effIvs[0]) * level) / 100) + level + 10) * globalMult);

  const stats: Record<StatKey, number> = {
    hp,
    atk: calcNonHp(base.atk, effIvs[1], 'atk'),
    def: calcNonHp(base.def, effIvs[2], 'def'),
    spa: calcNonHp(base.spa, effIvs[3], 'spa'),
    spd: calcNonHp(base.spd, effIvs[4], 'spd'),
    spe: calcNonHp(base.spe, effIvs[5], 'spe'),
  };

  const power = stats.hp + stats.atk + stats.def + stats.spa + stats.spd + stats.spe;
  const gcd = gcdMs(HUNT.config, stats.spe, level);
  const attacksPerSec = 1000 / gcd;

  const focus = resolveFocus(focusMode, species);
  const offense = focus === 'physical' ? stats.atk : focus === 'special' ? stats.spa : (stats.atk + stats.spa) / 2;
  const dpsIndex = offense * attacksPerSec;
  const physBulk = stats.hp * stats.def;
  const specBulk = stats.hp * stats.spd;
  const bulkIndex = Math.sqrt(physBulk * specBulk);

  return {
    species,
    build: { ...build, level, ivs: cleanIvs, labLevel, starSign },
    stats,
    power,
    gcdMs: gcd,
    attacksPerSec,
    ivSum,
    ivPct,
    ivTier,
    ivBonus,
    labIvBonus,
    shinyMult,
    starBonus,
    globalMult,
    nature: nat,
    offense,
    dpsIndex,
    physBulk,
    specBulk,
    bulkIndex,
    focus,
  };
}

export function pctDelta(from: number, to: number): number {
  if (from <= 0) return to > 0 ? 100 : 0;
  return ((to - from) / from) * 100;
}

/** Finds the level at which `weaker` matches or exceeds `targetDps`. */
function findEquivalentLevel(weaker: ComputedMon, targetDps: number, focus: ResolvedFocus): { neededLevel: number; capped: boolean } {
  const maxLv = 1000;
  let lo = weaker.build.level;
  let hi = maxLv;
  const atMax = computeMonStats(weaker.species, { ...weaker.build, level: maxLv }, focus);
  if (atMax.dpsIndex < targetDps) return { neededLevel: maxLv, capped: true };
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const probe = computeMonStats(weaker.species, { ...weaker.build, level: mid }, focus);
    if (probe.dpsIndex >= targetDps) hi = mid;
    else lo = mid + 1;
  }
  return { neededLevel: lo, capped: false };
}

/**
 * Compares Pokémon B against Pokémon A (positive deltas mean B > A).
 * Also computes counterfactual factor breakdown (Shiny, Nature, IVs, Lab, Star Sign, Level, Species).
 */
export function compareMons(
  speciesA: HuntSpecies,
  buildA: MonBuild,
  speciesB: HuntSpecies,
  buildB: MonBuild,
  focusMode: AttackFocus = 'auto',
): ComparisonSummary {
  const a = computeMonStats(speciesA, buildA, focusMode);
  const b = computeMonStats(speciesB, buildB, focusMode);
  const resolvedFocus = a.focus;

  const dpsDiffPct = pctDelta(a.dpsIndex, b.dpsIndex);
  const offenseDiffPct = pctDelta(a.offense, b.offense);
  const cadenceDiffPct = pctDelta(a.attacksPerSec, b.attacksPerSec);
  const bulkDiffPct = pctDelta(a.bulkIndex, b.bulkIndex);
  const powerDiff = b.power - a.power;
  const powerDiffPct = pctDelta(a.power, b.power);

  let winner: 'a' | 'b' | 'tie' = 'tie';
  if (Math.abs(dpsDiffPct) >= 0.05) {
    winner = dpsDiffPct > 0 ? 'b' : 'a';
  } else if (Math.abs(powerDiffPct) >= 0.05) {
    winner = powerDiffPct > 0 ? 'b' : 'a';
  }

  let equivalentLevel: ComparisonSummary['equivalentLevel'] = null;
  if (Math.abs(dpsDiffPct) >= 0.25) {
    const weakerKey: 'a' | 'b' = dpsDiffPct > 0 ? 'a' : 'b';
    const weaker = weakerKey === 'a' ? a : b;
    const stronger = weakerKey === 'a' ? b : a;
    const eq = findEquivalentLevel(weaker, stronger.dpsIndex, weaker.focus);
    const deltaLevels = eq.neededLevel - weaker.build.level;
    if (deltaLevels > 0 || eq.capped) {
      equivalentLevel = {
        weaker: weakerKey,
        currentLevel: weaker.build.level,
        neededLevel: eq.neededLevel,
        deltaLevels,
        capped: eq.capped,
      };
    }
  }

  // Factor breakdown (isolated impact of swapping each individual attribute from A to B).
  const factors: FactorBreakdown[] = [];

  if (speciesA.id !== speciesB.id) {
    const swapped = computeMonStats(speciesB, a.build, focusMode);
    factors.push({
      key: 'species',
      label: 'Espécie',
      detail: `${speciesA.name} → ${speciesB.name}`,
      dpsPct: pctDelta(a.dpsIndex, swapped.dpsIndex),
      powerPct: pctDelta(a.power, swapped.power),
    });
  }

  if (a.build.level !== b.build.level) {
    const swapped = computeMonStats(speciesA, { ...a.build, level: b.build.level }, focusMode);
    factors.push({
      key: 'level',
      label: 'Nível',
      detail: `Nv. ${a.build.level} → Nv. ${b.build.level}`,
      dpsPct: pctDelta(a.dpsIndex, swapped.dpsIndex),
      powerPct: pctDelta(a.power, swapped.power),
    });
  }

  if (a.build.shiny !== b.build.shiny) {
    const swapped = computeMonStats(speciesA, { ...a.build, shiny: b.build.shiny }, focusMode);
    factors.push({
      key: 'shiny',
      label: 'Shiny',
      detail: b.build.shiny ? 'Normal → Shiny (×1,5)' : 'Shiny → Normal',
      dpsPct: pctDelta(a.dpsIndex, swapped.dpsIndex),
      powerPct: pctDelta(a.power, swapped.power),
    });
  }

  if (a.build.nature !== b.build.nature) {
    const swapped = computeMonStats(speciesA, { ...a.build, nature: b.build.nature }, focusMode);
    factors.push({
      key: 'nature',
      label: 'Natureza',
      detail: `${a.nature.name} → ${b.nature.name}`,
      dpsPct: pctDelta(a.dpsIndex, swapped.dpsIndex),
      powerPct: pctDelta(a.power, swapped.power),
    });
  }

  const ivsDiffer = a.build.ivs.some((val, idx) => val !== b.build.ivs[idx]);
  if (ivsDiffer) {
    const swapped = computeMonStats(speciesA, { ...a.build, ivs: b.build.ivs }, focusMode);
    const bonusNote = a.ivBonus !== b.ivBonus
      ? ` · bônus IV ${((b.ivBonus - 1) * 100).toFixed(1).replace('.', ',')}%`
      : '';
    factors.push({
      key: 'ivs',
      label: 'IVs',
      detail: `${a.ivSum}/186 → ${b.ivSum}/186${bonusNote}`,
      dpsPct: pctDelta(a.dpsIndex, swapped.dpsIndex),
      powerPct: pctDelta(a.power, swapped.power),
    });
  }

  if (a.build.labLevel !== b.build.labLevel) {
    const swapped = computeMonStats(speciesA, { ...a.build, labLevel: b.build.labLevel }, focusMode);
    factors.push({
      key: 'lab',
      label: 'Lab Boost',
      detail: `+${a.build.labLevel} → +${b.build.labLevel}`,
      dpsPct: pctDelta(a.dpsIndex, swapped.dpsIndex),
      powerPct: pctDelta(a.power, swapped.power),
    });
  }

  if (a.build.starSign !== b.build.starSign) {
    const swapped = computeMonStats(speciesA, { ...a.build, starSign: b.build.starSign }, focusMode);
    factors.push({
      key: 'star',
      label: 'Star Sign',
      detail: `SS ${a.build.starSign} → SS ${b.build.starSign}`,
      dpsPct: pctDelta(a.dpsIndex, swapped.dpsIndex),
      powerPct: pctDelta(a.power, swapped.power),
    });
  }

  // Sort factors by absolute DPS impact descending so the biggest driver appears first.
  factors.sort((x, y) => Math.abs(y.dpsPct) - Math.abs(x.dpsPct) || Math.abs(y.powerPct) - Math.abs(x.powerPct));

  return {
    a,
    b,
    focus: resolvedFocus,
    dpsDiffPct,
    offenseDiffPct,
    cadenceDiffPct,
    bulkDiffPct,
    powerDiff,
    powerDiffPct,
    winner,
    equivalentLevel,
    factors,
  };
}
