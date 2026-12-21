// Maps Gen 4 (Sinnoh) moves that do not yet exist in pokeAFK to estimated combat parameters
// following the exact conventions observed in dados/pokepedia-data.json.
// Moves that ALREADY exist in pokepedia-data.json always use their real in-game data untouched.
// Pure JS (no Node APIs).

import { normalizeName } from './core.mjs';

const STAGE_MS = 10000;
const STATUS_MS = { par: 6000, slp: 2500, frz: 2000, brn: 8000, psn: 10000, tox: 10000, conf: 4000, flinch: 500 };

// Moves with mechanics not modelled or variable/unimplemented in pokeAFK.
const UNIMPLEMENTED_GEN4 = new Set([
  'captivate', 'luckychant', 'healblock', 'copycat', 'worryseed', 'healingwish', 'embargo',
  'gravity', 'trickroom', 'stealthrock', 'toxicspikes', 'defog', 'lunardance', 'psychoshift',
  'heartswap', 'mefirst', 'acupressure', 'magnetrise', 'aquaring', 'lastresort', 'naturalgift',
  'fling', 'gyroball', 'metalburst', 'wringout', 'crushgrip', 'punishment', 'grassknot',
  'feint', 'switcheroo', 'tailwind', 'gastroacid', 'powertrick', 'powerswap', 'guardswap',
  'miracleeye', 'snatch', 'skillswap', 'flash', 'nightmare', 'secretpower', 'facade',
  'return', 'frustration',
]);

// Explicit estimates for iconic Gen 4 moves, matched against closest real pokeAFK equivalents.
// Shape, cooldown, cast, range, radius, dodge and offGcd mirror real moves in pokepedia-data.json.
const GEN4_OVERRIDES = {
  // Fighting
  closecombat: { target: 'melee', cooldown: 8, cast: 0, range: 1, dodge: false, effects: [{ kind: 'stage', on: 'self', stages: { def: -1, spd: -1 }, ms: STAGE_MS }] },
  aurasphere: { target: 'homing', cooldown: 4, cast: 0.2, range: 6, dodge: false, alwaysHits: true },
  focusblast: { target: 'area', cooldown: 12, cast: 0.8, range: 6, radius: 2, dodge: true, effects: [{ kind: 'stage', on: 'foe', stages: { spd: -1 }, chance: 10, ms: STAGE_MS }] },
  drainpunch: { target: 'melee', cooldown: 4, cast: 0, range: 1, dodge: false, effect: 'EFFECT_ABSORB' },
  hammerarm: { target: 'melee', cooldown: 4, cast: 0, range: 1, dodge: false, effects: [{ kind: 'stage', on: 'self', stages: { spe: -1 }, ms: STAGE_MS }] },
  forcepalm: { target: 'melee', cooldown: 2, cast: 0, range: 1, dodge: false, effects: [{ kind: 'par', on: 'foe', chance: 30, ms: STATUS_MS.par }] },
  wakeupslap: { target: 'melee', cooldown: 2.7, cast: 0, range: 1, dodge: false },
  vacuumwave: { target: 'dash', cooldown: 1.3, cast: 0, range: 3, dodge: true, offGcd: true },

  // Dragon
  dracometeor: { target: 'cone', cooldown: 12, cast: 0.5, range: 4, radius: 4, dodge: true, effects: [{ kind: 'stage', on: 'self', stages: { spa: -2 }, ms: STAGE_MS }] },
  dragonpulse: { target: 'beam', cooldown: 4, cast: 0.4, range: 7, dodge: true },
  dragonrush: { target: 'dash', cooldown: 4, cast: 0.5, range: 5, dodge: true, effects: [{ kind: 'flinch', on: 'foe', chance: 20, ms: STATUS_MS.flinch }] },
  roaroftime: { target: 'beam', cooldown: 10, cast: 0.6, range: 8, dodge: true, effect: 'EFFECT_RECHARGE' },
  spacialrend: { target: 'cone', cooldown: 6, cast: 0.4, range: 4, radius: 4, dodge: true, effect: 'EFFECT_HIGH_CRITICAL' },

  // Ground / Rock
  earthpower: { target: 'area', cooldown: 6, cast: 0.6, range: 6, radius: 1, dodge: true, effects: [{ kind: 'stage', on: 'foe', stages: { spd: -1 }, chance: 10, ms: STAGE_MS }] },
  mudbomb: { target: 'area', cooldown: 4, cast: 0.5, range: 5, radius: 1, dodge: true },
  stoneedge: { target: 'area', cooldown: 6, cast: 0.6, range: 6, radius: 1, dodge: true, effect: 'EFFECT_HIGH_CRITICAL' },
  headsmash: { target: 'dash', cooldown: 4, cast: 0.5, range: 5, dodge: true, effect: 'EFFECT_DOUBLE_EDGE' },
  rockwrecker: { target: 'area', cooldown: 10, cast: 0.6, range: 6, radius: 2, dodge: true, effect: 'EFFECT_RECHARGE' },
  powergem: { target: 'projectile', cooldown: 2.7, cast: 0.2, range: 6, dodge: true },
  rockpolish: { target: 'self', cooldown: 4, cast: 0, dodge: false, effects: [{ kind: 'stage', on: 'self', stages: { spe: 2 }, ms: STAGE_MS }] },

  // Fire / Water / Grass / Electric / Ice
  flareblitz: { target: 'dash', cooldown: 3, cast: 0.5, range: 5, dodge: true, effect: 'EFFECT_DOUBLE_EDGE', effects: [{ kind: 'brn', on: 'foe', chance: 10, ms: STATUS_MS.brn }] },
  lavaplume: { target: 'circle', cooldown: 5, cast: 0.4, radius: 2, dodge: true, effects: [{ kind: 'brn', on: 'foe', chance: 30, ms: STATUS_MS.brn }] },
  magmastorm: { target: 'area', cooldown: 12, cast: 0.8, range: 6, radius: 2, dodge: true },
  firefang: { target: 'melee', cooldown: 2, cast: 0, range: 1, dodge: false, effects: [{ kind: 'brn', on: 'foe', chance: 10, ms: STATUS_MS.brn }, { kind: 'flinch', on: 'foe', chance: 10, ms: STATUS_MS.flinch }] },
  aquatail: { target: 'melee', cooldown: 4, cast: 0, range: 1, dodge: false },
  aquajet: { target: 'dash', cooldown: 1.3, cast: 0, range: 3, dodge: true, offGcd: true },
  brine: { target: 'projectile', cooldown: 2.7, cast: 0.2, range: 6, dodge: true },
  woodhammer: { target: 'dash', cooldown: 3, cast: 0.5, range: 5, dodge: true, effect: 'EFFECT_DOUBLE_EDGE' },
  seedflare: { target: 'area', cooldown: 12, cast: 0.8, range: 6, radius: 2, dodge: true, effects: [{ kind: 'stage', on: 'foe', stages: { spd: -2 }, chance: 40, ms: STAGE_MS }] },
  thunderfang: { target: 'melee', cooldown: 2, cast: 0, range: 1, dodge: false, effects: [{ kind: 'par', on: 'foe', chance: 10, ms: STATUS_MS.par }, { kind: 'flinch', on: 'foe', chance: 10, ms: STATUS_MS.flinch }] },
  chargebeam: { target: 'beam', cooldown: 4, cast: 0.4, range: 7, dodge: true, effects: [{ kind: 'stage', on: 'self', stages: { spa: 1 }, chance: 70, ms: STAGE_MS }] },
  shockwave: { target: 'homing', cooldown: 2, cast: 0.2, range: 6, dodge: false, alwaysHits: true },
  icefang: { target: 'melee', cooldown: 2, cast: 0, range: 1, dodge: false, effects: [{ kind: 'frz', on: 'foe', chance: 10, ms: STATUS_MS.frz }, { kind: 'flinch', on: 'foe', chance: 10, ms: STATUS_MS.flinch }] },
  iceshard: { target: 'dash', cooldown: 1.3, cast: 0, range: 3, dodge: true, offGcd: true },
  avalanche: { target: 'melee', cooldown: 2.7, cast: 0, range: 1, dodge: false },

  // Flying / Bug / Poison
  bravebird: { target: 'dash', cooldown: 3, cast: 0.5, range: 5, dodge: true, effect: 'EFFECT_DOUBLE_EDGE' },
  airslash: { target: 'cone', cooldown: 4, cast: 0.3, range: 4, radius: 3, dodge: true, effects: [{ kind: 'flinch', on: 'foe', chance: 30, ms: STATUS_MS.flinch }] },
  pluck: { target: 'melee', cooldown: 2, cast: 0, range: 1, dodge: false },
  chatter: { target: 'cone', cooldown: 2.7, cast: 0.3, range: 3, radius: 3, dodge: true, effects: [{ kind: 'conf', on: 'foe', chance: 100, ms: STATUS_MS.conf }] },
  roost: { target: 'self', cooldown: 20, cast: 0, dodge: false, effect: 'EFFECT_RESTORE_HP' },
  xscissor: { target: 'melee', cooldown: 2.7, cast: 0, range: 1, dodge: false },
  bugbuzz: { target: 'cone', cooldown: 4, cast: 0.3, range: 4, radius: 4, dodge: true, effects: [{ kind: 'stage', on: 'foe', stages: { spd: -1 }, chance: 10, ms: STAGE_MS }] },
  bugbite: { target: 'melee', cooldown: 1.6, cast: 0, range: 1, dodge: false },
  uturn: { target: 'dash', cooldown: 2.7, cast: 0.3, range: 4, dodge: true },
  attackorder: { target: 'melee', cooldown: 4, cast: 0, range: 1, dodge: false, effect: 'EFFECT_HIGH_CRITICAL' },
  defendorder: { target: 'self', cooldown: 6, cast: 0, dodge: false, effects: [{ kind: 'stage', on: 'self', stages: { def: 1, spd: 1 }, ms: STAGE_MS }] },
  healorder: { target: 'self', cooldown: 20, cast: 0, dodge: false, effect: 'EFFECT_RESTORE_HP' },
  poisonjab: { target: 'melee', cooldown: 2.7, cast: 0, range: 1, dodge: false, effects: [{ kind: 'psn', on: 'foe', chance: 30, ms: STATUS_MS.psn }] },
  crosspoison: { target: 'melee', cooldown: 2.7, cast: 0, range: 1, dodge: false, effect: 'EFFECT_HIGH_CRITICAL', effects: [{ kind: 'psn', on: 'foe', chance: 10, ms: STATUS_MS.psn }] },

  // Steel / Psychic / Ghost / Dark / Normal
  ironhead: { target: 'melee', cooldown: 2.7, cast: 0, range: 1, dodge: false, effects: [{ kind: 'flinch', on: 'foe', chance: 30, ms: STATUS_MS.flinch }] },
  flashcannon: { target: 'beam', cooldown: 4, cast: 0.4, range: 7, dodge: true, effects: [{ kind: 'stage', on: 'foe', stages: { spd: -1 }, chance: 10, ms: STAGE_MS }] },
  bulletpunch: { target: 'dash', cooldown: 1.3, cast: 0, range: 2, dodge: true, offGcd: true },
  mirrorshot: { target: 'projectile', cooldown: 2.7, cast: 0.2, range: 6, dodge: true },
  magnetbomb: { target: 'homing', cooldown: 2, cast: 0.2, range: 6, dodge: false, alwaysHits: true },
  zenheadbutt: { target: 'melee', cooldown: 2.7, cast: 0, range: 1, dodge: false, effects: [{ kind: 'flinch', on: 'foe', chance: 20, ms: STATUS_MS.flinch }] },
  psychocut: { target: 'melee', cooldown: 2.7, cast: 0, range: 1, dodge: false, effect: 'EFFECT_HIGH_CRITICAL' },
  shadowclaw: { target: 'melee', cooldown: 2.7, cast: 0, range: 1, dodge: false, effect: 'EFFECT_HIGH_CRITICAL' },
  shadowsneak: { target: 'dash', cooldown: 1.3, cast: 0, range: 3, dodge: true, offGcd: true },
  shadowforce: { target: 'leap', cooldown: 8, cast: 1, range: 5, radius: 1, dodge: true },
  ominouswind: { target: 'cone', cooldown: 12, cast: 0.3, range: 3, radius: 3, dodge: true, effects: [{ kind: 'stage', on: 'self', stages: { atk: 1, def: 1, spa: 1, spd: 1, spe: 1 }, chance: 10, ms: STAGE_MS }] },
  nightslash: { target: 'melee', cooldown: 2.7, cast: 0, range: 1, dodge: false, effect: 'EFFECT_HIGH_CRITICAL' },
  suckerpunch: { target: 'dash', cooldown: 3, cast: 0, range: 3, dodge: true, offGcd: true },
  assurance: { target: 'melee', cooldown: 2, cast: 0, range: 1, dodge: false },
  payback: { target: 'melee', cooldown: 2, cast: 0, range: 1, dodge: false },
  nastyplot: { target: 'self', cooldown: 4, cast: 0, dodge: false, effects: [{ kind: 'stage', on: 'self', stages: { spa: 2 }, ms: STAGE_MS }] },
  darkvoid: { target: 'circle', cooldown: 10, cast: 0.4, radius: 2, dodge: true, effect: 'EFFECT_SLEEP', effects: [{ kind: 'slp', on: 'foe', ms: STATUS_MS.slp }] },
  gigaimpact: { target: 'dash', cooldown: 10, cast: 0.6, range: 5, dodge: true, effect: 'EFFECT_RECHARGE' },
  rockclimb: { target: 'dash', cooldown: 4, cast: 0.4, range: 5, dodge: true, effects: [{ kind: 'conf', on: 'foe', chance: 20, ms: STATUS_MS.conf }] },
  doublehit: { target: 'melee', cooldown: 2, cast: 0, range: 1, dodge: false, hits: 2, effect: 'EFFECT_DOUBLE_HIT' },
  judgment: { target: 'circle', cooldown: 6, cast: 0.5, radius: 3, dodge: true },
};

/**
 * Returns a pokeAFK-shaped move object for a Gen 4 move id:
 * - If the move already exists in pokepedia-data.json, returns the exact real in-game move (`estimated: false`).
 * - Otherwise builds a transparent estimated move following pokeAFK patterns (`estimated: true`).
 */
export function resolveSinnohMove(mvId, meta, gameMovesByName) {
  if (!meta) return null;
  const norm = normalizeName(meta.name);
  const existing = gameMovesByName.get(norm);
  if (existing) return { ...existing, estimated: false };

  const key = meta.name.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  if (UNIMPLEMENTED_GEN4.has(mvId)) {
    return {
      id: meta.id, key, name: meta.name, type: meta.type, category: meta.category,
      power: null, powerMode: 'unimplemented', accuracy: meta.accuracy || 100,
      cooldown: null, target: null, range: null, effect: null, implemented: false, estimated: true,
    };
  }

  const override = GEN4_OVERRIDES[mvId];
  if (override) {
    const isStatus = meta.category === 'status';
    const alwaysHits = override.alwaysHits ?? meta.accuracy === 0;
    return {
      id: meta.id, key, name: meta.name, type: meta.type, category: meta.category,
      power: isStatus ? null : (meta.power || null),
      powerMode: isStatus ? 'status' : 'standard',
      accuracy: alwaysHits ? 100 : (meta.accuracy ?? 100),
      ...(alwaysHits ? { alwaysHits: true } : {}),
      cooldown: override.cooldown,
      target: override.target,
      range: override.range ?? null,
      ...(override.radius !== undefined ? { radius: override.radius } : {}),
      ...(override.cast ? { cast: override.cast } : {}),
      dodge: override.dodge,
      ...(override.offGcd ? { offGcd: true } : {}),
      ...(override.hits ? { hits: override.hits } : {}),
      effect: override.effect ?? (isStatus ? 'EFFECT_STATUS' : 'EFFECT_HIT'),
      ...(override.effects?.length ? { effects: override.effects } : {}),
      implemented: true,
      estimated: true,
    };
  }

  // Generic fallback for any other Gen 4 move
  if (meta.category === 'status' || !(meta.power > 0)) {
    return {
      id: meta.id, key, name: meta.name, type: meta.type, category: meta.category,
      power: null, powerMode: 'unimplemented', accuracy: meta.accuracy || 100,
      cooldown: null, target: null, range: null, effect: null, implemented: false, estimated: true,
    };
  }
  const physical = meta.category === 'physical';
  const power = meta.power;
  const cd = power >= 120 ? 10 : power >= 90 ? 4 : power >= 70 ? 2.7 : 2;
  const isArea = meta.target === 'allAdjacent' || meta.target === 'allAdjacentFoes';
  const target = isArea ? 'circle' : physical ? 'melee' : 'projectile';
  return {
    id: meta.id, key, name: meta.name, type: meta.type, category: meta.category,
    power, powerMode: 'standard', accuracy: meta.accuracy || 100,
    ...(meta.accuracy === 0 ? { alwaysHits: true } : {}),
    cooldown: cd, target, range: target === 'melee' ? 1 : 6,
    ...(isArea ? { radius: 2 } : {}),
    ...(target !== 'melee' ? { cast: 0.3 } : {}),
    dodge: target !== 'melee',
    effect: meta.highCrit ? 'EFFECT_HIGH_CRITICAL' : meta.recoil ? 'EFFECT_RECOIL' : meta.drain ? 'EFFECT_ABSORB' : 'EFFECT_HIT',
    implemented: true,
    estimated: true,
  };
}
