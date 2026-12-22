// Exact tiles of the game's move shapes and the power of its conditional moves (Sinnoh patch, 2026-12-22).
// Copied from selectStyle-*.js: discs ("ei"), cones ("ub"), the pattern table ("ld") and the power rules
// ("ge", "yb"). No imports: the page loads this file too, through hunt-sim.mjs.

// Tile lists are [front, side]: "front" is the direction the user faces, one tile ahead = 1.
const square = (radius, keep) => {
  const tiles = [];
  for (let front = -radius; front <= radius; front++) {
    for (let side = -radius; side <= radius; side++) if (keep(front, side)) tiles.push([front, side]);
  }
  return tiles;
};
const notOrigin = (front, side) => front !== 0 || side !== 0;
const abs = Math.abs;
const block = (front, half = 1) => square(half, () => true).map(([f, s]) => [f + front, s]);

// Distance test of the game (mo): a disc of radius r takes in every tile with d² ≤ r² + r (3×3 for r = 1).
export const inReach = (front, side, radius) => front * front + side * side <= radius * radius + radius;
export function discTiles(radius) {
  return square(radius, (front, side) => inReach(front, side, radius)).length;
}
// A cone opens 90° and is cut by a straight front, not by an arc: 3, 5, 7… tiles per row.
export const coneTiles = radius => (radius + 1) ** 2 - 1;

const PATTERNS = {
  slash: { at: 'front', tiles: [[1, 1], [1, 0], [2, 0], [2, -1], [3, -1], [3, -2]] },
  fan: { at: 'front', tiles: [[1, 0], [2, 0], [3, 0], [1, -1], [2, -1], [1, 1], [2, 1], [3, -2], [3, 2]] },
  snow: { at: 'front', tiles: square(4, (f, s) => ((f === 1 || f === 2) && abs(s) <= 1) || (f >= 3 && abs(s) <= 2)) },
  hammer: { at: 'front', tiles: [[1, 0], [2, -1], [2, 0], [2, 1], [3, -1], [3, 0], [3, 1]] },
  tornado: { at: 'front', tiles: square(6, (f, s) => (f === 1 && s === 0) || ((f === 2 || f === 3) && abs(s) <= 1) || (f >= 4 && abs(s) <= 2)) },
  tail: { at: 'front', tiles: [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [2, -1], [2, 0], [2, 1]] },
  gust: { at: 'front', tiles: [[1, -1], [1, 0], [1, 1], [2, 0], [3, 0]] },
  dragonHammer: { at: 'front', tiles: [[1, 0], [2, 0], [3, 0], [4, 0], ...block(6)] },
  gemRay: { at: 'front', tiles: [[1, -2], [1, -1], [1, 0], [1, 1], [1, 2], [2, -1], [2, 0], [2, 1], [3, -1], [3, 0], [3, 1], [4, 0], [5, 0], [6, 0]] },
  funnel: { at: 'front', tiles: [...block(2), [4, 0], [5, 0]] },
  cross: { at: 'front', tiles: [[1, -1], [1, 1], [2, 0], [3, -1], [3, 1]] },
  rays3: { at: 'self', tiles: square(3, (f, s) => notOrigin(f, s) && (f === 0 || s === 0 || abs(f) === abs(s))) },
  pound: { at: 'self', tiles: square(2, (f, s) => notOrigin(f, s) && abs(f) + abs(s) <= 2) },
  diamond2: { at: 'self', tiles: square(2, (f, s) => abs(f) + abs(s) === 2) },
  rings3: { at: 'self', tiles: square(3, notOrigin) },
  x2: { at: 'target', tiles: [...block(0), [-2, -2], [-2, 2], [2, -2], [2, 2]] },
  judgment: { at: 'target', tiles: square(3, (f, s) => Math.max(abs(f), abs(s)) <= 1 || f === 0 || s === 0) },
  rift: { at: 'target', tiles: [[-3, 3], [-2, 2], [-1, 1], [0, 0], [1, -1], [2, -2], [3, -3], [-2, 1], [-1, 2], [-1, 0], [0, 1], [0, -1], [1, 0], [1, -2], [2, -1]] },
  claws: { at: 'target', tiles: square(3, (f, s) => (abs(f) <= 2 && abs(s) <= 1) || (abs(f) === 3 && (s === 0 || abs(s) === 2))) },
  splat: { at: 'target', tiles: square(2, (f, s) => abs(f) + abs(s) <= 2) },
  seeds: { at: 'target', tiles: square(2, (f, s) => (f + s) % 2 === 0) },
  plus1: { at: 'target', tiles: square(1, (f, s) => abs(f) + abs(s) <= 1) },
  swarm: { at: 'target', tiles: [[0, 0], [0, -2], [-2, 1], [2, 1]] },
};
const semicircles = new Map();
const semicircle = radius => {
  if (!semicircles.has(radius)) {
    semicircles.set(radius, { at: 'front', tiles: square(radius, (f, s) => f >= 0 && notOrigin(f, s) && inReach(f, s, radius)) });
  }
  return semicircles.get(radius);
};
export const KNOWN_PATTERNS = [...Object.keys(PATTERNS), 'semicircle'];

// Tiles of a move with its own drawing, or null when it uses the plain shape (cone, disc, line).
export function patternOf(move) {
  if (!move.pattern) return null;
  return move.pattern === 'semicircle' ? semicircle(move.radius ?? 2) : PATTERNS[move.pattern] ?? null;
}

const keyed = new Map();
function patternSet(pattern) {
  if (!keyed.has(pattern)) keyed.set(pattern, new Set(pattern.tiles.map(([front, side]) => front + ',' + side)));
  return keyed.get(pattern);
}
// True when the tile (relative to the user, or to the target when at = "target") is in the drawing.
export function patternCovers(pattern, front, side) {
  return patternSet(pattern).has(Math.round(front) + ',' + Math.round(side));
}

// Tiles a move covers, the target's included; 1 for moves that only reach their target.
export function moveTiles(move) {
  const pattern = patternOf(move);
  if (pattern) return pattern.tiles.length;
  const radius = Math.max(0, Math.round(move.radius ?? 1));
  switch (move.target ?? move.shape) {
    case 'cone': return coneTiles(Math.max(1, radius));
    case 'circle': case 'field': return discTiles(Math.max(1, radius)) - 1;
    // Radius 0 (Close Combat, U-turn, Shadow Sneak): the leap lands on the target alone. Rain (Attack
    // Order): one wave per second, each on its own tiles; whoever stands still takes a single wave.
    case 'area': case 'leap': return discTiles(radius);
    case 'beam': return (move.range ?? 6) * (move.width ?? 1);
    case 'dash': case 'projectile': return move.pierce ? (move.range ?? 4) : 1;
    default: return 1;
  }
}

// ---------- Power the model uses for moves whose power depends on the fight ----------
// The game's rules (ge): Punishment 60 + 20 per boost of the target; Crush Grip and Wring Out 120 → 60 with
// the target's HP; Fling 40, 60 or 80 at random; Trump Card 40, 50, 60, 80, 200 in turns; Payback doubles if
// the target hit the user in the last 3 s, Assurance if it took any hit in the last 2 s; Metal Burst × 1,5 if
// the user was hit in the last 3 s. The averages below are estimates, except Fling and Trump Card.
const MODEL_POWER = {
  PUNISHMENT: 60,          // neither wild ones nor the reference opponents raise their stats
  CRUSH_GRIP: 80, WRING_OUT: 80,
  FLING: 60,
  TRUMP_CARD: 86,          // the average of the five cards, as the game's own estimate does
  PAYBACK: 90,             // 50, doubled nearly always: everyone in the fight hits back within 3 s
  ASSURANCE: 80,           // 50, doubled after any other hit on the same target
  METAL_BURST: 85,         // 60 × 1,5 nearly always
  DRAGON_RUSH: 75,         // half on the handle of the hammer, full on its head
};
export const modeledPower = move => MODEL_POWER[move.key] ?? move.combatPower ?? move.power;

// Hits of one use. Volley (Ice Shard): n stones, one per second, the last one with double power.
const HIT_COUNT = { EFFECT_MULTI_HIT: 3, EFFECT_DOUBLE_HIT: 2, EFFECT_TWINEEDLE: 2 };
export const moveHits = move => (move.volley ? move.volley + 1
  : move.hits ?? move.estimatedHits ?? HIT_COUNT[move.effect] ?? 1);

// Aqua Ring heals 10% at once and 10% every 2 s, 50% in all: the same total as the other heals.
