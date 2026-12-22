// Pure browser + Node domain primitives shared across modelo/, scripts/ and web/.
// Zero Node APIs and zero external imports so Vite can bundle it directly into tierlist.html.

export const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];

// Nature index n raises NATURE_STATS[floor(n / 5)] and lowers NATURE_STATS[n % 5] (the game's Br).
export const NATURE_STATS = ['atk', 'def', 'spe', 'spa', 'spd'];
export const NATURES = [
  'Hardy', 'Lonely', 'Brave', 'Adamant', 'Naughty',
  'Bold', 'Docile', 'Relaxed', 'Impish', 'Lax',
  'Timid', 'Hasty', 'Serious', 'Jolly', 'Naive',
  'Modest', 'Mild', 'Quiet', 'Bashful', 'Rash',
  'Calm', 'Gentle', 'Sassy', 'Careful', 'Quirky',
];

export const LEGENDARY_DEX = new Set([
  144, 145, 146, 150, 151,
  243, 244, 245, 249, 250, 251,
  377, 378, 379, 380, 381, 382, 383, 384, 385, 386,
  480, 481, 482, 483, 484, 485, 486, 487, 488, 489, 490, 491, 492, 493,
]);

export const MULTI_HITS = { EFFECT_MULTI_HIT: 3, EFFECT_DOUBLE_HIT: 2, EFFECT_TWINEEDLE: 2, EFFECT_TRIPLE_KICK: 3 };
export const HIGH_CRIT = new Set(['EFFECT_HIGH_CRITICAL', 'EFFECT_RAZOR_WIND', 'EFFECT_SKY_ATTACK', 'EFFECT_BLAZE_KICK', 'EFFECT_POISON_TAIL']);
// Moves that do not wait their turn (Quick Attack, Mach Punch, ExtremeSpeed, Fake Out, Protect, Detect):
// "Sai mesmo logo depois de outro golpe (não espera a vez)". The client neither waits for nor starts the
// interval between moves for them (gcdUntil in main-*.js), so they slot in between the other moves, each on
// its own cooldown. They only take the time of the action itself: a dash of 2–5 tiles at 16 tiles/s is
// 0.13–0.31 s. Any move also keeps the Pokémon busy at least this long. Estimated, not measured.
export const OFF_GCD_SECONDS = 0.2;
export const STAR_BONUS = [0, 0.2, 0.5, 1, 1, 1];
export const LAB_BASE_LEVEL = 10;
export const LAB_MAX_LEVEL = 15;

export const POKEAPI_SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
export const POKEAPI_MEGA = {
  '3-mega': 10033, '6-mega-x': 10034, '6-mega-y': 10035, '9-mega': 10036, '15-mega': 10090, '18-mega': 10073,
  '65-mega': 10037, '80-mega': 10071, '94-mega': 10038, '115-mega': 10039, '127-mega': 10040, '130-mega': 10041,
  '142-mega': 10042, '181-mega': 10045, '208-mega': 10072, '212-mega': 10046, '214-mega': 10047, '229-mega': 10048,
  '248-mega': 10049, '254-mega': 10065, '257-mega': 10050, '260-mega': 10064, '282-mega': 10051, '302-mega': 10066,
  '303-mega': 10052, '306-mega': 10053, '308-mega': 10054, '310-mega': 10055, '319-mega': 10070, '323-mega': 10087,
  '334-mega': 10067, '354-mega': 10056, '359-mega': 10057, '362-mega': 10074, '373-mega': 10089, '376-mega': 10076,
  '428-mega': 10088, '445-mega': 10058, '448-mega': 10059, '460-mega': 10060, '475-mega': 10068,
};

export const clamp = (min, max, value) => Math.max(min, Math.min(max, value));

// Small deterministic PRNG (Mulberry32) so Node and browser produce identical simulations.
export function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// Gen 3 spellings that differ from the names used by Smogon/Showdown.
const MOVE_ALIASES = { highjumpkick: 'hijumpkick', feintattack: 'faintattack' };
export function normalizeName(name) {
  const key = String(name).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  return MOVE_ALIASES[key] ?? key;
}

// IV class bonus (j1): all six original IVs summing 186 (6×31) give +5%; from 163 up, a linear part of it.
export function ivBonus(ivs) {
  if (!ivs || ivs.length !== 6) return 1;
  const sum = ivs.reduce((total, value) => total + clamp(0, 31, Math.floor(value || 0)), 0);
  return sum >= 186 ? 1.05 : sum >= 163 ? 1 + 0.025 * (sum - 163) / 22 : 1;
}

// Lab Boost IV bonus: +1 per level up to 10, then +0.5 per level up to 15 (+12.5 max).
export function labIvBonusOf(labLevel) {
  const lv = clamp(0, LAB_MAX_LEVEL, Math.floor(labLevel || 0));
  return lv <= LAB_BASE_LEVEL ? lv : LAB_BASE_LEVEL + (lv - LAB_BASE_LEVEL) * 0.5;
}

// Exact pokeAFK stat calculation (Gen 3 without EVs, nature ±10%, (shiny + Star Sign) * ivBonus(original IVs)).
export function calcStats(base, level, ivs, { nature = 0, shiny = false, shinyStats = 1.5, starSign = 0, labLevel = 0, isShedinja = false } = {}) {
  const labAdd = labLevel ? labIvBonusOf(labLevel) : 0;
  const mult = (Math.max(shiny ? shinyStats : 1, 1) + (STAR_BONUS[starSign] ?? 0)) * ivBonus(ivs);
  const safeNat = clamp(0, NATURES.length - 1, Math.floor(nature || 0));
  const up = NATURE_STATS[Math.floor(safeNat / 5)];
  const down = NATURE_STATS[safeNat % 5];
  const stat = (value, iv, key) => {
    const raw = Math.floor((2 * value + iv + labAdd) * level / 100) + 5;
    return up === down ? raw : Math.floor(raw * (key === up ? 1.1 : key === down ? 0.9 : 1));
  };
  return {
    hp: isShedinja ? 1 : Math.floor((Math.floor((2 * base.hp + ivs[0] + labAdd) * level / 100) + level + 10) * mult),
    atk: Math.floor(stat(base.atk, ivs[1], 'atk') * mult),
    def: Math.floor(stat(base.def, ivs[2], 'def') * mult),
    spa: Math.floor(stat(base.spa, ivs[3], 'spa') * mult),
    spd: Math.floor(stat(base.spd, ivs[4], 'spd') * mult),
    spe: Math.floor(stat(base.spe, ivs[5], 'spe') * mult),
  };
}

// Base machine pool shared across scripts: Celadon HMs + Mini TM Box TMs (rare TM Box TMs stay in the TM list).
export const cheapMachinesOf = snapshot => [
  ...(snapshot.hms ?? []),
  ...(snapshot.tms ?? []).filter(tm => tm.mini),
];

// Since the Sinnoh patch the game counts lines in two ways (Xn in selectStyle-*.js): a species of the first
// 386 ignores pre-evolutions that came later (Mr. Mime does not learn Mime Jr.'s moves), and the later ones
// inherit from their whole line (Magnezone learns Magneton's). It holds for moves and for the capture stage.
export const LAST_OLD_DEX = 386;
export const inheritsFrom = (dex, parent) => dex > LAST_OLD_DEX || parent <= LAST_OLD_DEX;

// Direct parent lookup (child dex -> first parent dex) from Poképédia species list.
export function evolutionParents(speciesList) {
  const parent = new Map();
  for (const species of speciesList) {
    for (const into of species.evolutions ?? []) {
      if (!parent.has(into)) parent.set(into, species.id);
    }
  }
  return parent;
}
