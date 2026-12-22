// What a move looks like on the ground: the squares it takes and when each one is hit (pedido do usuário,
// 2026-12-22). Used by the drawing in the page's move dialog. Rules read in the client: tiles in "fle", "ub",
// "ei", "Ab" and "Ob" (selectStyle-*.js); timing in "SF", "kF", "Pbe" and "drawTelegraphs" (main-*.js).
// No Node APIs: the page imports this file.
import { inReach, patternOf } from './patterns.mjs';

// Fields of the combat table the drawing needs, besides shape, range and radius.
const FIELDS = ['cast', 'speed', 'pattern', 'width', 'pierce', 'hits', 'hitSpan', 'impactDelay', 'volley', 'ripple', 'rain', 'spin', 'back', 'follow', 'stick', 'push'];
export function drawFields(move) {
  return Object.fromEntries(FIELDS.filter(key => move[key]).map(key => [key, move[key]]));
}

const PROJECTILE_SPEED = 10, DASH_SPEED = 16; // tiles per second when the table has none (client defaults)
const WAVE_SECONDS = 1, SPIN_SECONDS = 0.5;   // "1 por segundo" (volley, rain) and spin × 0,5 s (describeMove)

const box = (radius, keep) => {
  const tiles = [];
  for (let front = -radius; front <= radius; front++) {
    for (let side = -radius; side <= radius; side++) if (keep(front, side)) tiles.push([front, side]);
  }
  return tiles;
};
const disc = radius => box(radius, (front, side) => inReach(front, side, radius));
const line = (range, side = 0) => Array.from({ length: range }, (_, i) => [i + 1, side]);

// Squares of the move as [front, side] from the user, who faces "front". Moves aimed at a spot get it at
// their full range. target: the distance of the target drawn straight ahead, or null (self, field).
export function moveBoard(move) {
  const range = move.range ?? 1, radius = move.radius ?? 1;
  const pattern = patternOf(move);
  const shifted = tiles => tiles.map(([front, side]) => [front + range, side]);
  const ahead = tiles => ({ tiles, target: Math.max(0, ...tiles.filter(([, side]) => side === 0).map(([front]) => front)) || null });
  if (pattern) return pattern.at === 'target' ? { tiles: shifted(pattern.tiles), target: range } : ahead(pattern.tiles);
  switch (move.shape) {
    case 'cone': return ahead(box(radius, (front, side) => front > 0 && Math.abs(side) <= front));
    case 'circle': return ahead(disc(radius));
    case 'field': return { tiles: disc(radius), target: null };
    case 'area': case 'leap': case 'trap': return { tiles: shifted(disc(radius)), target: range };
    case 'beam': {
      const half = Math.floor((move.width ?? 1) / 2);
      const rows = Array.from({ length: 2 * half + 1 }, (_, i) => line(range, i - half));
      return { tiles: rows.flat(), target: range };
    }
    case 'projectile': case 'dash': return { tiles: line(range), target: range };
    case 'homing': return { tiles: [[range, 0]], target: range };
    case 'melee': return { tiles: [[1, 0]], target: 1 };
    case 'rampage': return ahead(box(1, (front, side) => front !== 0 || side !== 0));
    case 'self': return { tiles: [[0, 0]], target: null };
    default: return null; // borrow: whatever move it calls
  }
}

// Which squares each wave of the rain takes (Ob in the client; the server draws a new seed every use).
function rainWave(tiles, wave, waves) {
  let seed = 19349663;
  const next = () => { seed = (Math.imul(seed ^ seed >>> 15, 2246822519) + 2654435769) >>> 0; return seed; };
  const order = tiles.map((_, i) => [next(), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const mine = new Set(order.filter((_, i) => i % waves === wave).map(([, i]) => i));
  return tiles.filter((_, i) => mine.has(i));
}

/**
 * The move over time, in seconds from the moment it is used:
 * - waves: { tiles, start, land, center, marked } — the mark fills from the center from start to land;
 * - hits: { tile, at } — when each square is struck;
 * - flights: { from, to, start, end, body } — a shot, or the Pokémon itself (dash, leap);
 * - phases: { kind, seconds } — cast, wait, travel, waves; end: the last hit; estimated: the server alone
 *   knows the pace of the waves.
 */
export function moveTimeline(move) {
  const board = moveBoard(move);
  if (!board) return null;
  const { tiles, target } = board;
  const cast = move.cast ?? 0, delay = move.impactDelay ?? 0, range = move.range ?? 1;
  const aimed = ['area', 'leap', 'trap'].includes(move.shape);
  const center = aimed ? [range, 0] : [0, 0];
  const marked = !['self', 'field'].includes(move.shape);
  const shot = move.shape === 'projectile' || move.shape === 'dash';
  const speed = move.speed ?? (move.shape === 'dash' ? DASH_SPEED : PROJECTILE_SPEED);
  const travel = shot || (move.shape === 'area' && move.speed) ? range / speed : 0;
  const waves = [], hits = [], flights = [];
  const strike = (list, at) => { for (const tile of list) hits.push({ tile, at }); };

  if (shot) {
    const shots = move.volley ?? 1;
    for (let i = 0; i < shots; i++) {
      const start = i * WAVE_SECONDS, out = start + cast;
      // The mark of a shot that goes through everyone lasts until it reaches the end; the others end as it leaves.
      waves.push({ tiles, start, land: out + (move.pierce ? travel : 0), center, marked });
      const body = move.shape === 'dash';
      flights.push({ from: [0, 0], to: [body && !move.pierce ? Math.max(0, range - 1) : range, 0], start: out, end: out + travel, body });
      if (move.pierce) for (const tile of tiles) hits.push({ tile, at: out + tile[0] / speed });
      else strike([[range, 0]], out + travel);
    }
  } else if (move.ripple) {
    for (let i = 0; i < move.ripple; i++) {
      const ring = tiles.filter(([front, side]) => Math.max(Math.abs(front), Math.abs(side)) === i + 1);
      waves.push({ tiles: ring, start: i * cast, land: (i + 1) * cast, center, marked });
      strike(ring, (i + 1) * cast);
    }
  } else if (move.rain) {
    for (let i = 0; i < move.rain; i++) {
      const wave = rainWave(tiles, i, move.rain);
      waves.push({ tiles: wave, start: i * WAVE_SECONDS, land: i * WAVE_SECONDS + cast, center, marked });
      strike(wave, i * WAVE_SECONDS + cast);
    }
  } else if (move.spin || move.hitSpan) {
    const count = move.spin ?? move.hits ?? 1;
    const step = move.spin ? SPIN_SECONDS : move.hitSpan / count;
    const first = move.spin ? cast : step;
    for (let i = 0; i < count; i++) {
      waves.push({ tiles, start: i ? first + (i - 1) * step : 0, land: first + i * step, center, marked });
      strike(tiles, first + i * step);
    }
  } else {
    const land = cast + travel + delay;
    waves.push({ tiles, start: 0, land, center, marked });
    strike(tiles, land);
    if (travel) flights.push({ from: [0, 0], to: center, start: cast, end: cast + travel, body: false });
    if (move.shape === 'leap') flights.push({ from: [0, 0], to: [Math.max(0, range - 1), 0], start: 0, end: land, body: true, air: true });
  }

  const end = Math.max(...hits.map(hit => hit.at));
  const firstCast = move.hitSpan && !move.spin ? 0 : cast;
  const phases = [
    { kind: 'cast', seconds: firstCast }, { kind: 'travel', seconds: travel }, { kind: 'wait', seconds: delay },
  ];
  phases.push({ kind: 'waves', seconds: end - phases.reduce((sum, phase) => sum + phase.seconds, 0) });
  return {
    tiles, target, waves, hits, flights, end, phases: phases.filter(phase => phase.seconds > 0.001),
    push: move.push ?? 0, back: Boolean(move.back), estimated: Boolean(move.ripple || (move.hitSpan && !move.spin)),
  };
}
