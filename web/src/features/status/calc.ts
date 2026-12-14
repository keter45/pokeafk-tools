import { LAB_MAX_LEVEL, STAR_BONUS, calcStats, ivBonus as coreIvBonus, labIvBonusOf as coreLabIvBonusOf } from '../../../../modelo/core.mjs';
import { gcdMs } from '../../../../modelo/hunt-sim.mjs';
import { clamp } from '@/lib/format';
import {
  NATURE_NAMES, STAT_FULL, STAT_KEYS, STAT_SHORT,
  natureEffect as baseNatureEffect, natureLabel as baseNatureLabel,
  type StatKey,
} from '@/lib/pokemon';
import { HUNT, type HuntSpecies } from '../hunt/data';
import { LIST } from '../tierlist/data';

export { LAB_MAX_LEVEL, NATURE_NAMES, STAT_FULL, STAT_KEYS, STAT_SHORT, type StatKey };
export type AttackFocus = 'auto' | 'physical' | 'special' | 'mixed';
export type ResolvedFocus = 'physical' | 'special' | 'mixed';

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
  key: 'shiny' | 'nature' | 'ivs' | 'lab' | 'star' | 'level' | 'species';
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

export function natureEffect(index: number): NatureEffect {
  const safe = clamp(0, NATURE_NAMES.length - 1, Math.floor(index || 0));
  const eff = baseNatureEffect(safe);
  return { name: eff.name, up: eff.up as Exclude<StatKey, 'hp'> | null, down: eff.down as Exclude<StatKey, 'hp'> | null, neutral: eff.neutral };
}

export const natureLabel = (index: number) => baseNatureLabel(clamp(0, NATURE_NAMES.length - 1, Math.floor(index || 0)), 'short');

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
  const ivBonus = coreIvBonus(cleanIvs);
  const labIvBonus = coreLabIvBonusOf(labLevel);

  const shinyMult = build.shiny ? (HUNT.config.shinyStats ?? 1.5) : 1;
  const starBonus = STAR_BONUS[starSign] ?? 0;
  const globalMult = (shinyMult + starBonus) * ivBonus;

  const stats = calcStats(species.base, level, cleanIvs, {
    nature: build.nature,
    shiny: build.shiny,
    shinyStats: HUNT.config.shinyStats ?? 1.5,
    starSign,
    labLevel,
    isShedinja: species.id === 292,
  }) as Record<StatKey, number>;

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
