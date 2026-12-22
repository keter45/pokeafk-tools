// Capture price and expected ball count, as the game computes them (selectStyle and main modules of
// pokeAFK, guide "Captura"). Rules come from pokepedia-data.json → capture (collected from the game).
//
// The chance of each ball grows with the ₽ already spent on balls for that species since its last
// capture ("Sorte acumulada"), is certain once that spend reaches certainAt × price, and uses a
// discrete ball-by-ball curve (rule 2: start = 0.289, power = 1.5). Common Pokémon use the current
// profitSchedule margin (5%); shinies and rare IVs use profitSchedule.from (Gs(0) = 10%).

import { LAST_OLD_DEX } from './core.mjs';

const RULE2_START = 0.289;
const RULE2_POWER = 1.5;
const EXACT_BALL_LIMIT = 1e5;
const BLOCK_MAX = 32768;

// Capture margin on a date (capture.profitSchedule: from, stepPerDay since start, never past to).
export function captureMargin(schedule, date = new Date()) {
  if (!schedule) return 0;
  const days = Math.max(0, Math.floor((date - new Date(schedule.start + 'T00:00:00-03:00')) / 86400000));
  const value = schedule.from + schedule.stepPerDay * days;
  const clamped = schedule.stepPerDay < 0 ? Math.max(schedule.to, value) : Math.min(schedule.to, value);
  return Math.round(clamped * 1e6) / 1e6;
}

// Shinies and rare IVs use Gs(0) = profitSchedule.from (10%) in the game's capture calculator.
export function shinyCaptureMargin(schedule) {
  return schedule ? Math.round(schedule.from * 1e6) / 1e6 : 0;
}

function simpson(certainAt, fn) {
  const step = certainAt / 2000;
  let sum = 0;
  for (let i = 0; i <= 2000; i++) sum += (i === 0 || i === 2000 ? 1 : i % 2 ? 4 : 2) * fn(i * step);
  return sum * step / 3;
}

function solveDecreasing(fn, target, hi = 1) {
  let lo = 0;
  for (let i = 0; i < 400 && fn(hi) > target; i++) { lo = hi; hi *= 2; }
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (fn(mid) > target) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

function expectedPokeSpend(p0, k, cap, pokeValue, power = 1) {
  let spent = 0;
  let surv = 1;
  let mean = 0;
  while (surv > 1e-12) {
    const p = spent + pokeValue >= cap ? 1 : Math.min(1, p0 + k * (power === 1 ? spent : spent ** power));
    spent += pokeValue;
    mean += surv * p * spent;
    surv *= 1 - p;
  }
  return mean;
}

const slope1Cache = new Map();
function slope1(certainAt, margin) {
  const key = `${certainAt}|${margin}`;
  if (slope1Cache.has(key)) return slope1Cache.get(key);
  let lo = 0;
  let hi = 50;
  const target = 1 / (1 + margin);
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    const mean = simpson(certainAt, r => Math.exp(-(r / 2 + mid * r * r / 2)));
    if (mean > target) lo = mid; else hi = mid;
  }
  const value = (lo + hi) / 2;
  slope1Cache.set(key, value);
  return value;
}

const slope2Cache = new Map();
function slope2(certainAt, margin) {
  const key = `${certainAt}|${margin}`;
  if (slope2Cache.has(key)) return slope2Cache.get(key);
  const startHalf = RULE2_START / 2;
  const exp = RULE2_POWER + 1;
  const value = solveDecreasing(k => simpson(certainAt, r => Math.exp(-(startHalf * r + k * r ** exp / exp))), 1 / (1 + margin), 50);
  slope2Cache.set(key, value);
  return value;
}

function rule1Params(price, margin, certainAt, pokeValue) {
  const p0 = Math.min(1, pokeValue / (2 * price));
  let k;
  if (price >= 3000) {
    k = slope1(certainAt, margin) * pokeValue / (price * price);
  } else {
    const target = price / (1 + margin);
    const cap = certainAt * price;
    if (expectedPokeSpend(p0, 0, cap, pokeValue) <= target) k = 0;
    else {
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (expectedPokeSpend(p0, mid, cap, pokeValue) > target) lo = mid; else hi = mid;
      }
      k = hi;
    }
  }
  return { p0, k };
}

function rule2Params(price, margin, certainAt, pokeValue) {
  const r1 = rule1Params(price, margin, certainAt, pokeValue);
  const p0 = r1.p0 * RULE2_START;
  const cap = certainAt * price;
  if (price >= 3000) return { p0, k: slope2(certainAt, margin) * pokeValue / (price ** (RULE2_POWER + 1)), legacy: false };
  const target = expectedPokeSpend(r1.p0, r1.k, cap, pokeValue);
  if (expectedPokeSpend(p0, 1e30, cap, pokeValue, RULE2_POWER) > target
    || expectedPokeSpend(p0, 0, cap, pokeValue, RULE2_POWER) < target) {
    return { ...r1, legacy: true };
  }
  return { p0, k: solveDecreasing(k => expectedPokeSpend(p0, k, cap, pokeValue, RULE2_POWER), target, 1e-6), legacy: false };
}

const geometricMean = (prob, count) => (prob <= 0 ? count : prob >= 1 ? 1 : -Math.expm1(count * Math.log1p(-prob)) / prob);

function approxMeanThrows(probAt, ballValue, guaranteed, blocks) {
  const step = Math.ceil((guaranteed - 1) / blocks);
  let survLow = 1;
  let survHigh = 1;
  let meanLow = 0;
  let meanHigh = 0;
  for (let i = 0; i < guaranteed - 1; i += step) {
    const count = Math.min(step, guaranteed - 1 - i);
    const pStart = probAt(i * ballValue);
    const pEnd = probAt((i + count - 1) * ballValue);
    meanLow += survLow * geometricMean(pEnd, count);
    meanHigh += survHigh * geometricMean(pStart, count);
    survLow *= Math.exp(count * Math.log1p(-pEnd));
    survHigh *= Math.exp(count * Math.log1p(-pStart));
  }
  meanLow += survLow;
  meanHigh += survHigh;
  const value = (meanLow + meanHigh) / 2;
  return { value, error: Math.max(0, (meanHigh - meanLow) / 2) + value * 1e-10 };
}

const meanBallsCache = new Map();
// Exact expected number of balls with VIP from zero accumulated luck (rule 2, matching the game's
// capture calculator LC/Mj in main-*.js and Dx in selectStyle-*.js).
export function meanCaptureBalls(price, ballValue, margin, capture = {}) {
  if (!(price > 0) || !(ballValue > 0)) return null;
  const certainAt = capture.certainAt ?? 3;
  const pokeValue = capture.balls?.poke ?? 5;
  const key = `${certainAt}|${pokeValue}|${price}|${ballValue}|${margin}`;
  if (meanBallsCache.has(key)) return meanBallsCache.get(key);

  const cap = certainAt * price;
  const guaranteed = Math.max(1, Math.ceil(cap / ballValue));
  const nPoke = ballValue / pokeValue;
  const params = rule2Params(price, margin, certainAt, pokeValue);
  const probAt = spent => {
    if (spent + ballValue >= cap) return 1;
    const u = Math.min(1, params.p0 + params.k * (params.legacy ? spent : spent ** RULE2_POWER));
    return Math.min(1, 1 - Math.pow(1 - u, nPoke));
  };

  let result;
  if (guaranteed <= EXACT_BALL_LIMIT) {
    let surv = 1;
    let sum = 0;
    let comp = 0;
    for (let i = 0; i < guaranteed; i++) {
      const y = surv - comp;
      const t = sum + y;
      comp = t - sum - y;
      sum = t;
      surv *= 1 - probAt(i * ballValue);
      if (surv === 0) break;
    }
    result = sum;
  } else {
    let blocks = 2048;
    let approx;
    do {
      approx = approxMeanThrows(probAt, ballValue, guaranteed, blocks);
      if (approx.error <= approx.value * 1e-4 || blocks >= BLOCK_MAX) break;
      blocks *= 2;
    } while (true);
    result = approx.value;
  }
  meanBallsCache.set(key, result);
  return result;
}

// The game's level price: log-log interpolation between the curve points (and past the last one).
export function levelPrice(curve, level) {
  if (!(level > curve[0][0])) return curve[0][1];
  let index = curve.findIndex(([at]) => at >= level);
  if (index < 0) index = curve.length - 1;
  const [[x0, y0], [x1, y1]] = [curve[index - 1], curve[index]];
  return y0 * Math.pow(y1 / y0, Math.log(level / x0) / Math.log(x1 / x0));
}

// Rounded like the game: to 5 below 100, 10 below 1000, 100 below 10000, then 1000.
export const roundPrice = value => {
  const step = value < 100 ? 5 : value < 1000 ? 10 : value < 10000 ? 100 : 1000;
  return Math.max(step, Math.round(value / step) * step);
};

export function captureRules(snapshot) {
  const { capture } = snapshot;
  if (!capture) return null;
  const byId = new Map(snapshot.species.map(species => [species.id, species]));
  const parent = new Map();
  const children = new Map();
  for (const species of snapshot.species) {
    for (const into of species.evolutions) {   // dex numbers in pokepedia-data.json
      if (!parent.has(into)) parent.set(into, species.id);
      children.set(species.id, [...(children.get(species.id) ?? []), into]);
    }
  }

  // The species' own capture factor (the game's capture price does not use the pre-evolutions').
  const factor = dex => {
    const tier = byId.get(dex)?.catchTier;
    if (tier === undefined) return undefined;
    return capture.first.includes(dex) ? capture.groups.first : capture.groups[tier];
  };
  // [stage in the line, length of the line], counting pre-evolutions from other generations.
  // Species up to 386 do not see the relatives of Sinnoh (inheritsFrom in core.mjs), in either direction.
  const stageOf = dex => {
    const inLine = other => dex > LAST_OLD_DEX || other <= LAST_OLD_DEX;
    let root = dex;
    let stage = 1;
    for (const seen = new Set(); inLine(parent.get(root) ?? Infinity) && parent.has(root) && !seen.has(root);) { seen.add(root); root = parent.get(root); stage++; }
    const depth = (id, left) => (left > 0 ? 1 + Math.max(0, ...(children.get(id) ?? []).filter(inLine).map(next => depth(next, left - 1))) : 1);
    return [stage, depth(root, 5)];
  };
  // Level the Pokémon arrives at: Johto/Hoenn by stage, other regions fixed, Kanto 70–80% of the wild one.
  const caughtLevel = (dex, region, wildLevel) => {
    const byStage = capture.caughtStageLevel?.[region];
    if (byStage) {
      const [stage, length] = stageOf(dex);
      const level = byStage[length]?.[stage - 1];
      if (level) return Math.min(capture.maxLevel ?? 100, level);
    }
    const fixed = capture.caughtRegionLevel?.[region];
    if (fixed) return Math.min(capture.maxLevel ?? 100, fixed);
    const [low, high] = capture.caughtLevel;
    return Math.min(capture.caughtMaxLevel, capture.maxLevel ?? 100, Math.max(5, Math.round(wildLevel * (low + high) / 2)));
  };
  // Johto and Hoenn have a minimum, higher on three-stage lines that end in a Tier 1 (the starters).
  const regionFloor = dex => {
    const floor = (capture.regionFloor ?? []).find(entry => dex >= entry.dex[0] && dex <= entry.dex[1]);
    return floor ? (floor.lines.includes(dex) ? floor.strong : floor.min) : 0;
  };
  const price = (dex, level) => {
    const own = factor(dex);
    if (own === undefined || !(level >= 1)) return 0;
    const common = roundPrice(levelPrice(capture.curve, level) * own);
    return Math.max(common, capture.speciesCatch?.[dex] ?? 0, regionFloor(dex));
  };
  // A species in a hunt: the game's calculator uses the middle of its levels there.
  const inHunt = (hunt, dex) => {
    const levels = hunt.slots.filter(slot => slot.dex === dex).flatMap(slot => slot.lv);
    if (!levels.length) return null;
    const level = caughtLevel(dex, hunt.region, (Math.min(...levels) + Math.max(...levels)) / 2);
    const value = price(dex, level);
    return value ? { dex, level, price: value } : null;
  };
  return { factor, caughtLevel, price, inHunt };
}
