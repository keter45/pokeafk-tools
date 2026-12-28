// Ranks every final evolution (and Mega) in two modes:
// - pve: viable XP and vendor profit per hour across real hunts, Sinnoh's included (up to level 500).
// - pvp: an event-driven 1v1 against reference opponents using the documented combat rules
//   (stages, statuses, battle cooldowns, heals), blended with Smogon's Gen 3 references.
// Moves: level-up moves of the evolution line plus the machines passed to buildGuide (HMs; the
// separate TM list also passes the TMs). Damage moves follow the main attack stat (mainStat).
// The rules and their sources are summarised in referencia/mecanicas.md.
import {
  HIGH_CRIT, LEGENDARY_DEX, NATURES as NATURE_LIST, MIN_ACT_SECONDS, NATURE_STATS, STATS, LAST_OLD_DEX, clamp, inheritsFrom, mulberry32 as rng, normalizeName,
} from './core.mjs';
import { discTiles, modeledPower, moveHits, moveTiles, patternOf } from './patterns.mjs';
import { buildHuntData } from './hunt-data.mjs';
import { displayLevel, estimateHunt, gcdMs, huntCeiling, huntTable, makeMon, packSize, spawnRate, statsOf, viable } from './hunt-sim.mjs';

export const sourceUrl = 'https://pokeafk.io/pokepedia/';

const NATURES = NATURE_LIST.map((name, index) => ({
  name,
  up: NATURE_STATS[Math.floor(index / 5)],
  down: NATURE_STATS[index % 5],
}));

// Documented combat constants (pokeAFK combat config and Mecânicas guide).
const LEVEL = 100;
const GCD = { base: 1.2, min: 0.7, max: 2.0 };
const STAGE_SECONDS = 10;
const RECHARGE_SECONDS = 1.5;
// With 2 or more targets, each one takes 75% of the damage (combat.areaFactor); alone, 100%.
const AREA_FACTOR = 0.75;
// Hunts are fought in areas: packs of 2–3 wild Pokémon (combat.packSpawn) stand around the one being
// hit. An area move reaches more of them the more tiles it covers; a pack spreads over about
// PACK_SPREAD_TILES tiles, so a radius-2 circle or a 4-tile cone hits the whole pack.
const PACK_SIZE = 3;
const PACK_SPREAD_TILES = 12;
// Quick Hunt search: five wild Pokémon of the hunt's principal species stand together. Area moves
// reach several of them (huntTargets), knocked-out ones are replaced immediately and overkill
// damage is lost. A soft minimum blends that pace with how fast wild ones appear.
const HUNT_STANDING = 5;
const SPAWN_PER_SECOND = 2.5 / 3;
const PACE_SOFT = 4;
const DAMAGE_ROLL = 0.925;
// Almost every Pokémon can clear the early hunts. Most sustained farming happens in Hoenn and Sinnoh
// (boreal, levels 401–491; pedido do usuário, 2026-12-22). No eligible hunts between 300 and 400.
const HUNT_REGIONS = new Set(['kanto', 'johto', 'hoenn', 'outland', 'boreal']);
const HUNT_BANDS = [
  { levels: [25, 50, 75], weight: 0.10 },
  { levels: [100, 125, 150, 175], weight: 0.20 },
  { levels: [225, 250, 275, 300], weight: 0.35 },
  { levels: [425, 450, 475, 500], weight: 0.35 },
].flatMap(({ levels, weight }) => levels.map(level => ({ level, weight: weight / levels.length })));
const HUNT_CANDIDATES = 6;
const HUNT_SEARCH_SECONDS = 30;
const WILD_IV = 15;
const DODGE_SOFTEN = 0.5;
const BASE_CRIT = 1 / 16;
const HIGH_CRIT_CHANCE = 1 / 8;
const PROTECT_RETRY_SECONDS = 10;
const PROTECT_RETRY_FAIL = 0.5;
// A typical hunt wild when no hunts are given: base 80 in every stat, level 95, IVs 15.
const DEFAULT_WILD = { hp: 271, def: 171, spd: 171 };
let huntWild = DEFAULT_WILD;
// Boss score (raid Gigantamax, Invasão Lendária): one target with a lot of HP, no area, a long fight;
// the score is damage per second against a neutral target.
const BOSS_SECONDS = 120;
// Each legendary boss of BOSSES → BOSS (pedido do usuário, 2026-12-05): the same fight against the boss's
// own types and the balance of its Defense and Sp. Def (base stats, scaled so their geometric mean is the
// neutral 100: only which side is weaker matters). Assumption: the game hits the boss with the type chart
// of its species (the client gives no types to these bosses; Crystal Onix has them, capped at 2×). The
// boss's attacks take a share of the Pokémon's HP and are dodged by moving, so bulk and type defense do not
// change who is best: the list is damage per second.
export function bossTarget(row) {
  const ratio = Math.sqrt(row.stats.def / row.stats.spd);
  return Object.assign(row.types.map(typeKey), { def: 100 * ratio, spd: 100 / ratio });
}
// PvP (decided with the user): wild Pokémon do not dodge, players do. Moves that mark the ground
// before landing can be dodged; melee and target-following moves always land. A cast under ~0.4 s
// arrives before anyone can react: in the hunt, 0.3 s cones never left time and 0.6 s moves did
// (dodge script, 2026-11-22); in the arena, only warnings on screen for 450 ms or more (the cast
// plus ~100 ms) could be dodged by reacting (fight recordings, 2026-11-27; referencia/mecanicas.md).
// From there the chance grows with the cast time, up to DODGE_MAX.
const TELEGRAPH_SHAPES = new Set(['projectile', 'beam', 'dash', 'cone', 'circle', 'area', 'leap']);
const DODGE_MIN_CAST = 0.4;
const DODGE_PER_SECOND = 1.4;
const DODGE_MAX = 0.7;
// The reference opponents also throw dodgeable moves: this share of their hits is dodged, except
// while our Pokémon is casting (it cannot move) or asleep. Long casts are doubly bad in PvP.
// Melee (physical) reference uses mostly non-telegraphed hits, so incoming dodge applies mainly to special.
const INCOMING_DODGE = 0.25;
const INCOMING_DODGE_MELEE = 0.08;
// Movement (client code, player step): 267 ms per tile, 133 ms with a positive Speed stage
// (Agility, Dragon Dance…), 445 ms when paralysed. The Speed stat itself only shortens the time
// between moves. Dodging scales with how fast the Pokémon walks: ×2 boosted, ×0.6 paralysed.
const STEP_SECONDS = { normal: 0.267, boosted: 0.133, paralyzed: 0.445 };
// Area makes a move harder to dodge: leaving it takes extra steps (escapeTiles − 1) of 267 ms on top
// of the reaction time. A target-centred area (area, leap) needs about its radius in steps; a cone,
// circle or field around the user catches the target anywhere inside, about half the radius.
// Range (PvP): attacking from afar keeps the melee reference (physical) out of reach part of the time.
// Its extra miss chance is KITE_MAX × clamp((reach − 2) / 3): 2 tiles or less (melee, the game's
// manual.meleeReach) gives nothing, 5 tiles or more give the whole bonus. Estimated, not measured.
const KITE_MAX = 0.15;
// Walking faster than the melee reference (pedido do usuário, 2026-12-06: "no PvP, velocidade de movimento
// é um status muito poderoso; Agility possibilita bater e correr, desviar de golpes e manter a distância,
// evitando golpes corpo a corpo"). With a positive Speed stage (Agility, Dragon Dance) the Pokémon walks
// twice as fast (STEP_SECONDS), so the physical reference rarely reaches it: from range it attacks and steps
// back before the foe closes in; in melee it hits and runs. The foe's extra miss chance then goes from
// KITE_MAX × range share to KITE_FAST.ranged × range share + KITE_FAST.melee × the rest, in proportion to
// how much faster it walks (2× or more = all of it; the foe paralysed = 0,67 of it). Estimated, not measured.
const KITE_FAST = { ranged: 0.4, melee: 0.2 };
// Typical distance to the target in a duel, in tiles: how far a travelling move (Fire Blast, Megahorn)
// flies before it lands. Estimated, not measured.
const PVP_DISTANCE = 3;
// Main attack stat: damage moves follow the higher of Atk and Sp. Atk (base stats); within 15% the
// Pokémon is mixed and both count. Fixed-damage moves (Night Shade, Seismic Toss) always count.
const MAIN_STAT_RATIO = 1.15;
// PvP score: the 1v1 duel weighs 80% and the Gen 3 reference 20%. There is no switching in a fight
// here, so a Pokémon must win alone; Smogon tiers also reward walls and support that rely on a team.
const PVP_DUEL_WEIGHT = 0.8;
// Focus Punch "falha se o seu Pokémon levar um golpe enquanto se concentra" (1 s, game text). In a
// duel it fails when the opponent acts during the concentration; in a hunt the wild Pokémon attack
// back, and one of them at the base interval (combat.gcd.base, 1.2 s) lets it land 1 − cast/1.2 of
// the time. Only the TM list models this for now (buildGuide option focusPunchFails).
const WILD_ATTACK_SECONDS = 1.2;
// Rules of a battle against trainers (cooldowns, and the heals that share a limit per battle). The values of
// the collected game (league.arena) replace these in guideSetup: a copy kept here went stale on 2026-12-24,
// when Wish, Roost and Heal Order joined the limited heals.
let BATTLE_COOLDOWN = {
  RECOVER: 30, SOFT_BOILED: 30, MILK_DRINK: 30, SLACK_OFF: 30, MOONLIGHT: 30, MORNING_SUN: 30,
  SYNTHESIS: 30, WISH: 30, ROOST: 30, HEAL_ORDER: 30, REST: 45,
  HYPNOSIS: 20, SLEEP_POWDER: 20, SPORE: 20, SING: 20, LOVELY_KISS: 20, GRASS_WHISTLE: 20, DARK_VOID: 20,
};
let BATTLE_HEALS = 4;
let COUNTED_HEALS = new Set(['RECOVER', 'SOFT_BOILED', 'MILK_DRINK', 'SLACK_OFF', 'MOONLIGHT', 'MORNING_SUN', 'SYNTHESIS',
  'REST', 'SWALLOW', 'LIFE_DEW', 'WISH', 'ROOST', 'HEAL_ORDER']);
function useArenaRules(arena) {
  if (arena?.battleCd) BATTLE_COOLDOWN = arena.battleCd;
  if (arena?.battleHeals?.moves) COUNTED_HEALS = new Set(arena.battleHeals.moves);
  if (arena?.battleHeals?.max > 0) BATTLE_HEALS = arena.battleHeals.max;
}
const STATUS = {
  par: { gcdMult: 1.5, fail: 0.25 }, brn: { tick: 1 / 16, physMult: 0.5 }, psn: { tick: 1 / 16 },
  tox: { tick: 1 / 32, rampMax: 5 }, conf: { selfHit: 0.33 }, attract: { fail: 0.25 }, immuneSeconds: 8,
};
const TICK_SECONDS = 2;
const DUEL_SECONDS = 180;
const PVE_SECONDS = 60;
// AUTO (hunting and Ranked duels) casts a boost or a foe debuff once and only casts it again after it
// wears off, so stages never stack past what a single use gives (Swords Dance +2, Howl +1).
const HEAL_EFFECTS = new Set(['EFFECT_RESTORE_HP', 'EFFECT_SOFTBOILED', 'EFFECT_MORNING_SUN', 'EFFECT_SYNTHESIS', 'EFFECT_MOONLIGHT', 'EFFECT_WISH']);
// Expected wild Pokémon hit by one use during a hunt, from the move's shape and size.
export function huntTargets(move, pack = PACK_SIZE) {
  // The game's own tiles (patterns.mjs): cones, discs, beams, piercing lines and the drawings of Sinnoh.
  const extraTiles = moveTiles(move) - 1;
  if (extraTiles <= 0) return 1;   // melee, homing, non-piercing projectile or dash, rampage, leaps of radius 0
  // More wild ones cover more ground: PACK_SPREAD_TILES for a pack of 3, in proportion for more.
  return 1 + (pack - 1) * clamp(0, 1, extraTiles / (PACK_SPREAD_TILES * (pack - 1) / (PACK_SIZE - 1)));
}
// Damage multiplier for that many targets: up to 2 targets it grows from 100% (alone) to 2 × 75%.
export function areaMultiplier(targets) {
  return targets <= 2 ? 1 + (targets - 1) * (2 * AREA_FACTOR - 1) : targets * AREA_FACTOR;
}
export function escapeTiles(move) {
  // A drawing of its own has gaps (Cross Chop's X, Seed Bomb's checkerboard) or ends early: the steps of a
  // disc with as many tiles, capped by the plain shape's.
  const pattern = patternOf(move);
  if (pattern) {
    let size = 1;
    while (discTiles(size) < pattern.tiles.length) size++;
    return pattern.at === 'target' ? size : Math.max(1, Math.round(size / 2));
  }
  const radius = Math.max(1, Math.round(move.radius ?? 1));
  if (move.target === 'area' || move.target === 'leap') return radius;
  if (move.target === 'cone' || move.target === 'circle' || move.target === 'field') return Math.max(1, Math.round(radius / 2));
  if (move.target === 'beam') return Math.max(1, ((move.width ?? 1) - 1) / 2); // like an area of radius (width − 1) / 2
  return 1;
}
// Seconds between the warning on the ground and the hit (client code, 2026-12-01): the cast, plus the
// travel of an area move with a speed (Fire Blast 7 tiles/s, Sludge 5) or of a piercing one (Wing
// Attack, Megahorn: 16 tiles/s) up to the target, plus a delayed impact (Future Sight, 1.5 s). The
// travel uses the PvP distance (PVP_DISTANCE, capped by the move's range).
export function warningSeconds(move) {
  const travels = move.speed > 0 && (move.target === 'area' || move.pierce);
  const travel = travels ? Math.min(move.range ?? PVP_DISTANCE, PVP_DISTANCE) / move.speed : 0;
  return (move.cast ?? 0) + (move.hitSpan ?? 0) + (move.impactDelay ?? 0) + travel;
}
export function dodgeChance(move) {
  // The game flags each move as dodgeable or not; older snapshots fall back to the shape.
  const dodgeable = typeof move.dodge === 'boolean' ? move.dodge : TELEGRAPH_SHAPES.has(move.target);
  if (!dodgeable || move.target === 'melee' || move.target === 'homing') return 0;
  // Ice Shard: five stones, one per second, in a straight line from the user. Whoever moves out of the line
  // avoids the next ones (estimated as the reference opponents' own dodging).
  if (move.volley) return INCOMING_DODGE;
  return clamp(0, DODGE_MAX, (warningSeconds(move) - DODGE_MIN_CAST - (escapeTiles(move) - 1) * STEP_SECONDS.normal) * DODGE_PER_SECOND);
}
// How far the move reaches from the user, in tiles (melee and self moves: 1).
export function moveReach(move) {
  if (['melee', 'rampage', 'self', 'borrow', 'trap'].includes(move.target)) return 1;
  return Math.max(1, move.range ?? 1, move.radius ?? 0);
}
export function mainStat(stats) {
  if (stats.atk >= stats.spa * MAIN_STAT_RATIO) return 'physical';
  if (stats.spa >= stats.atk * MAIN_STAT_RATIO) return 'special';
  return 'mixed';
}
const MAJOR = new Set(['slp', 'par', 'frz', 'brn', 'psn', 'tox']);
export const FIXED_DAMAGE = { EFFECT_LEVEL_DAMAGE: () => LEVEL, EFFECT_DRAGON_RAGE: () => 40, EFFECT_SONICBOOM: () => 20 };
export const EXCLUDED_EFFECTS = new Set([
  'EFFECT_EXPLOSION', 'EFFECT_OHKO', 'EFFECT_COUNTER', 'EFFECT_MIRROR_COAT', 'EFFECT_BIDE', 'EFFECT_ENDEAVOR',
  'EFFECT_FLAIL', 'EFFECT_SPIT_UP', 'EFFECT_PSYWAVE', 'EFFECT_PRESENT', 'EFFECT_BEAT_UP', 'EFFECT_FUTURE_SIGHT',
  'EFFECT_SNORE', 'EFFECT_HIDDEN_POWER', 'EFFECT_FAKE_OUT', 'EFFECT_REVENGE', 'EFFECT_SMELLINGSALT',
  'EFFECT_MEMENTO', 'EFFECT_PERISH_SONG', // Memento faints the user; Perish Song is manual-only in pokeAFK.
]);
// Status effects the simulators understand. Moves whose effects are all outside this list
// (Hail, Sandstorm, Safeguard, Taunt, Encore, Ingrain…) cannot earn a slot.
function modeledEffect(effect) {
  if (effect.kind === 'weather') return effect.variant === 'sun' || effect.variant === 'rain';
  if (effect.kind === 'aura') return effect.variant === 'reflect' || effect.variant === 'lightScreen';
  return ['stage', 'slp', 'par', 'frz', 'brn', 'psn', 'tox', 'conf', 'attract', 'flinch', 'seed', 'shield'].includes(effect.kind);
}

// Reference opponents for the duel: a strong physical and a strong special attacker with neutral typing.
const OPPONENTS = [
  { name: 'físico', stats: { hp: 95, atk: 110, def: 90, spa: 60, spd: 90, spe: 90 }, category: 'physical' },
  { name: 'especial', stats: { hp: 95, atk: 60, def: 90, spa: 110, spd: 90, spe: 90 }, category: 'special' },
];
const OPPONENT_POWER = 70;
// Hunts and Boss average 3 seeds (keeps the full 29-boss build fast); duels average 8.
const SEEDS = [11, 23, 37];
const DUEL_SEEDS = [11, 23, 37, 41, 53, 67, 79, 97];

const TYPES = ['normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison', 'ground', 'flying',
  'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy'];
// Same chart as the game client (Gen 3 plus Fairy, patch of 2026-11-29). Ghost and Dark deal normal
// damage to Steel: the client sets both to 1 on top of the Gen 3 table (server switch `acoOff`).
const CHART = {
  normal: { half: ['rock', 'steel'], zero: ['ghost'] },
  fire: { double: ['grass', 'ice', 'bug', 'steel'], half: ['fire', 'water', 'rock', 'dragon'] },
  water: { double: ['fire', 'ground', 'rock'], half: ['water', 'grass', 'dragon'] },
  electric: { double: ['water', 'flying'], half: ['electric', 'grass', 'dragon'], zero: ['ground'] },
  grass: { double: ['water', 'ground', 'rock'], half: ['fire', 'grass', 'poison', 'flying', 'bug', 'dragon', 'steel'] },
  ice: { double: ['grass', 'ground', 'flying', 'dragon'], half: ['fire', 'water', 'ice', 'steel'] },
  fighting: { double: ['normal', 'ice', 'rock', 'dark', 'steel'], half: ['poison', 'flying', 'psychic', 'bug', 'fairy'], zero: ['ghost'] },
  poison: { double: ['grass', 'fairy'], half: ['poison', 'ground', 'rock', 'ghost'], zero: ['steel'] },
  ground: { double: ['fire', 'electric', 'poison', 'rock', 'steel'], half: ['grass', 'bug'], zero: ['flying'] },
  flying: { double: ['grass', 'fighting', 'bug'], half: ['electric', 'rock', 'steel'] },
  psychic: { double: ['fighting', 'poison'], half: ['psychic', 'steel'], zero: ['dark'] },
  bug: { double: ['grass', 'psychic', 'dark'], half: ['fire', 'fighting', 'poison', 'flying', 'ghost', 'steel', 'fairy'] },
  rock: { double: ['fire', 'ice', 'flying', 'bug'], half: ['fighting', 'ground', 'steel'] },
  ghost: { double: ['psychic', 'ghost'], half: ['dark'], zero: ['normal'] },
  dragon: { double: ['dragon'], half: ['steel'], zero: ['fairy'] },
  dark: { double: ['psychic', 'ghost'], half: ['fighting', 'dark', 'fairy'] },
  steel: { double: ['ice', 'rock', 'fairy'], half: ['fire', 'water', 'electric', 'steel'] },
  fairy: { double: ['fighting', 'dragon', 'dark'], half: ['fire', 'poison', 'steel'] },
};
function effectiveness(attack, defenders) {
  const row = CHART[attack];
  if (!row) return 1;
  return defenders.reduce((total, type) => total * (row.double?.includes(type) ? 2
    : row.half?.includes(type) ? 0.5 : row.zero?.includes(type) ? 0 : 1), 1);
}

// Competitive tiers lean on abilities and held items, which pokeAFK does not have (no held items:
// confirmed by the user, 2026-12-02). Marowak is UUBL in Gen 3 only because Thick Club doubles its Attack.
const ABILITY_TIER_OVERRIDES = {
  289: { tier: 'OU', reason: 'sem Truant no jogo' },
  308: { tier: 'NU', reason: 'sem Pure Power no jogo' },
  184: { tier: 'NU', reason: 'sem Huge Power no jogo' },
  202: { tier: 'UU', reason: 'sem Shadow Tag no jogo' },
  51: { tier: 'UU', reason: 'sem Arena Trap no jogo' },
  292: { tier: 'ZU', reason: 'sem Wonder Guard no jogo' },
  105: { tier: 'NU', reason: 'sem Thick Club (itens equipados não existem no jogo)' },
  486: { tier: 'Uber', reason: 'sem Slow Start no jogo' },
  291: { tier: 'NU', reason: 'sem Speed Boost nem Baton Pass no jogo' },
  227: { tier: 'UU', reason: 'sem Spikes nem troca no duelo' },
  242: { tier: 'UU', reason: 'sem Natural Cure nem troca no duelo' },
  277: { tier: 'NU', reason: 'sem Guts no jogo' },
  110: { tier: 'UU', reason: 'sem Levitate no jogo' },
  // Sinnoh (Gen 4 tiers), same criteria.
  437: { tier: 'UU', reason: 'sem Levitate no jogo' },
  469: { tier: 'UU', reason: 'sem Speed Boost nem Tinted Lens no jogo' },
  474: { tier: 'UU', reason: 'sem Adaptability no jogo' },
};
const TIER_POINTS = {
  AG: 100, Uber: 100, OU: 90, '(OU)': 80,   // (OU): too strong for UU, too little used for OU
  UUBL: 80, UU: 72, RUBL: 66, RU: 62, NUBL: 58, NU: 54, PUBL: 50, PU: 46, ZUBL: 43, ZU: 40,
};

export const tierShares = { S: 0.08, A: 0.25, B: 0.5, C: 0.8 };

function moveKey(move) {
  return (move.key ?? move.name).toUpperCase().replace(/[^A-Z0-9]+/g, '_');
}
function typeKey(type) {
  return typeof type === 'string' ? type.toLowerCase() : '';
}
function stageMult(stage) {
  const value = clamp(-6, 6, Math.round(stage));
  return value >= 0 ? (2 + value) / 2 : 2 / (2 - value);
}
function accuracyMult(stage) {
  const value = clamp(-6, 6, Math.round(stage));
  return value >= 0 ? (3 + value) / 3 : 3 / (3 - value);
}
export function battleStats(base, nature, level = LEVEL) {
  const stats = {};
  for (const stat of STATS) {
    const raw = Math.floor((2 * base[stat] + 31) * level / 100);
    stats[stat] = stat === 'hp' ? raw + level + 10 : raw + 5;
  }
  if (nature && nature.up !== nature.down) {
    stats[nature.up] = Math.floor(stats[nature.up] * 1.1);
    stats[nature.down] = Math.floor(stats[nature.down] * 0.9);
  }
  return stats;
}
export function gcdFor(speed, paralyzed = false, level = LEVEL) {
  const value = clamp(GCD.min, GCD.max, GCD.base * Math.sqrt((1.75 * level + 5) / Math.max(1, speed)));
  return paralyzed ? value * STATUS.par.gcdMult : value;
}

// Moves that change in the user's weather (game text, describeMove): Thunder "Na chuva, nunca erra e
// sai em 0,3 s" (combat.thunderRainMs); SolarBeam "no sol, sai na hora"; Weather Ball "No clima, vira
// ÁGUA, FOGO, PEDRA ou GELO, com poder 100" (only sun and rain are simulated).
const RAIN_THUNDER_CAST = 0.3;
function weatherVariants(move, types) {
  const key = moveKey(move);
  if (key === 'THUNDER') {
    const rain = { ...move, cast: RAIN_THUNDER_CAST };
    return { weather: { rain: { cast: RAIN_THUNDER_CAST, accuracy: 1, dodge: dodgeChance(rain) } } };
  }
  if (key === 'SOLAR_BEAM') return { weather: { sun: { cast: 0, dodge: dodgeChance({ ...move, cast: 0 }) } } };
  if (key === 'WEATHER_BALL') {
    const ball = type => ({ type, power: 100, stab: types.has(type) ? 1.5 : 1 });
    return { weather: { rain: ball('water'), sun: ball('fire') } };
  }
  return {};
}
// The move as it works now, in the user's weather.
function underWeather(move, fighter, now) {
  const weather = fighter.weather && fighter.weather.until > now ? fighter.weather.variant : null;
  const change = weather && move.weather?.[weather];
  return change ? { ...move, ...change } : move;
}
// A weather the user would profit from: a move of the boosted type or one that changes in it.
function helpsInWeather(moves, variant) {
  return moves.some(other => other.kind === 'damage'
    && (weatherMult({ weather: { variant, until: Infinity } }, other.type, 0) > 1 || Boolean(other.weather?.[variant])));
}

// Turns raw Poképédia move data into what the simulators need, or null when the move cannot be modelled.
function classify(move, types, rules = {}) {
  if (!move?.name || move.implemented === false || move.manualOnly || EXCLUDED_EFFECTS.has(move.effect)) return null;
  const key = moveKey(move);
  const rawAcc = move.alwaysHits || !move.accuracy ? 1 : clamp(0, 1, move.accuracy / 100);
  const accuracy = move.dodge ? 1 - (1 - rawAcc) * DODGE_SOFTEN : rawAcc;
  const critChance = HIGH_CRIT.has(move.effect) ? HIGH_CRIT_CHANCE : BASE_CRIT;
  const effects = (move.effects ?? []).filter(effect => effect && effect.kind);
  // Thrash, Outrage, Petal Dance: "No fim, o Pokémon fica confuso" (4 s, game text). The confusion
  // starts when the rampage ends, so it is kept apart and applied after the cast (see confuseAfter).
  const selfConfusion = effects.find(effect => effect.kind === 'conf' && effect.on === 'self');
  const base = {
    key, name: move.name, type: typeKey(move.type), category: move.category, accuracy,
    critChance, critMult: 1 + critChance,
    cooldown: Math.max(0.1, move.cooldown ?? 0), battleCooldown: BATTLE_COOLDOWN[key] ?? Math.max(0.1, move.cooldown ?? 0),
    machine: move.machine || false,
    machineCost: move.machineCost ?? (move.machine ? HM_MIN_GAIN : 0),
    cast: (move.cast ?? 0) + (move.hitSpan ?? 0),
    effects: effects.filter(effect => effect !== selfConfusion),
    sleep: effects.some(effect => effect.kind === 'slp' && effect.on === 'foe'),
    dodge: dodgeChance(move), reach: moveReach(move),
    ...(selfConfusion ? { selfConfusion: (selfConfusion.ms ?? 4000) / 1000 } : {}),
    // Dig, Fly, Dive, Bounce: "No meio do salto, quase nenhum golpe acerta o seu Pokémon".
    ...(move.target === 'leap' ? { airborne: true } : {}),
  };
  if (move.category === 'physical' || move.category === 'special') {
    const fixed = FIXED_DAMAGE[move.effect];
    const superFang = move.effect === 'EFFECT_SUPER_FANG';
    const power = modeledPower(move);
    if (!fixed && !superFang && !(Number.isFinite(power) && power > 0)) return null;
    if (!Number.isFinite(move.cooldown) || move.cooldown <= 0) return null;
    const hits = moveHits(move);
    return {
      ...base, kind: 'damage', power: power ?? 0, hits,
      fixed: fixed ? fixed() : null, levelDamage: move.effect === 'EFFECT_LEVEL_DAMAGE', superFang,
      stab: types.has(base.type) ? 1.5 : 1,
      targets: huntTargets(move),
      pveMult: areaMultiplier(huntTargets(move)),
      // Wild ones one use reaches when HUNT_STANDING stand together (hunt score).
      huntHits: Math.max(1, Math.round(huntTargets(move, HUNT_STANDING))),
      lock: move.effect === 'EFFECT_RECHARGE' ? RECHARGE_SECONDS : 0,
      recoil: move.effect === 'EFFECT_DOUBLE_EDGE' ? 1 / 3 : move.effect === 'EFFECT_RECOIL' ? 1 / 4 : 0,
      // Jump Kick, Hi Jump Kick: "Se errar, o seu Pokémon perde 1/8 da vida".
      crash: move.effect === 'EFFECT_RECOIL_IF_MISS' ? 1 / 8 : 0,
      ...weatherVariants(move, types),
      drain: move.effect === 'EFFECT_ABSORB' ? 0.5 : move.effect === 'EFFECT_DREAM_EATER' ? 0.5 : 0,
      needsSleep: move.effect === 'EFFECT_DREAM_EATER',
      ...(rules.focusPunchFails && move.effect === 'EFFECT_FOCUS_PUNCH'
        ? { focus: true, land: clamp(0, 1, 1 - base.cast / WILD_ATTACK_SECONDS) } : {}),
    };
  }
  if (move.category !== 'status') return null;
  if (HEAL_EFFECTS.has(move.effect)) return { ...base, kind: 'heal', heal: 0.5, counted: COUNTED_HEALS.has(key) };
  if (move.effect === 'EFFECT_REST') return { ...base, kind: 'heal', heal: 1, restSleep: 3, counted: true };
  if (!base.effects.some(modeledEffect)) return null;
  // Belly Drum costs half of the maximum HP, as in Gen 3.
  return { ...base, kind: 'status', hpCost: move.effect === 'EFFECT_BELLY_DRUM' ? 0.5 : 0 };
}

// Groups status moves so the loadout search only tries the best move of each kind.
function statusGroup(move) {
  const groups = [];
  for (const effect of move.effects) {
    if (effect.kind === 'stage') {
      for (const [stat, amount] of Object.entries(effect.stages ?? {})) {
        if (effect.on === 'self' && amount > 0) groups.push('self-' + stat);
        if (effect.on === 'foe' && amount < 0) groups.push('foe-' + stat);
      }
    } else if (effect.kind === 'weather') groups.push('weather-' + effect.variant);
    else if (effect.kind === 'aura') groups.push('aura-' + effect.variant);
    else if (effect.on === 'foe' || effect.kind === 'seed') groups.push('foe-' + effect.kind);
    else groups.push('self-' + effect.kind);
  }
  return [...new Set(groups)];
}
function statusStrength(move) {
  let strength = 0;
  for (const effect of move.effects) {
    const duration = (effect.ms ?? 0) / 1000;
    if (effect.kind === 'stage') {
      strength += Object.values(effect.stages ?? {}).reduce((sum, amount) => sum + Math.abs(amount), 0)
        * Math.min(1, STAGE_SECONDS / move.battleCooldown);
    } else {
      strength += (effect.chance ?? 100) / 100 * Math.min(1, duration / move.battleCooldown);
    }
  }
  // Arena sureSleep: sleep moves never miss on accuracy; prefer harder-to-dodge ones (Spore > Sleep Powder).
  return strength * (move.sleep ? 1 - move.dodge : move.accuracy);
}

function makeFighter(stats, moves, types) {
  return {
    stats, maxHp: stats.hp, hp: stats.hp, types, moves,
    ready: moves.map(() => 0), stages: {}, major: null, conf: 0, attract: 0, flinch: 0, shield: 0, lastShield: -Infinity,
    reflect: 0, lightScreen: 0, seeded: 0, sleepImmune: 0, freezeImmune: 0, heals: 0, airborne: 0,
    // When each boost move's own effect ends (move key → time). The AUTO casts a boost again only after
    // that, even if another move lowered the stat meanwhile (Leaf Storm after Growth): boosts do not stack.
    boosted: {},
  };
}
function stage(fighter, stat, now) {
  const entry = fighter.stages[stat];
  return entry && entry.until > now ? entry.value : 0;
}
function addStage(fighter, stat, amount, now) {
  const current = stage(fighter, stat, now);
  fighter.stages[stat] = { value: clamp(-6, 6, current + amount), until: now + STAGE_SECONDS };
}
// A status move that raises the user's own stats (Growth, Swords Dance, Calm Mind…).
function isBoost(move) {
  return move.kind === 'status' && move.effects.some(effect => effect.kind === 'stage' && effect.on === 'self'
    && Object.values(effect.stages ?? {}).some(amount => amount > 0));
}
function boostActive(fighter, move, now) {
  return (fighter.boosted[move.key] ?? 0) > now;
}
function markBoost(fighter, move, now) {
  if (isBoost(move)) fighter.boosted[move.key] = now + STAGE_SECONDS;
}
function majorActive(fighter, now) {
  return fighter.major && fighter.major.until > now ? fighter.major : null;
}

function applyEffect(effect, user, foe, now, random, mode) {
  if ((effect.chance ?? 100) < 100 && random() * 100 >= effect.chance) return;
  const target = effect.on === 'self' ? user : foe;
  const seconds = (effect.ms ?? 0) / 1000;
  switch (effect.kind) {
    case 'stage':
      for (const [stat, amount] of Object.entries(effect.stages ?? {})) addStage(target, stat, amount, now);
      break;
    case 'slp': case 'par': case 'frz': case 'brn': case 'psn': case 'tox': {
      if (mode === 'pve' || effect.on === 'self') return;
      if (majorActive(target, now)) return;
      if (effect.kind === 'slp' && target.sleepImmune > now) return;
      if (effect.kind === 'frz' && target.freezeImmune > now) return;
      if ((effect.kind === 'brn' && target.types.includes('fire'))
        || (effect.kind === 'frz' && target.types.includes('ice'))
        || (['psn', 'tox'].includes(effect.kind) && target.types.some(type => type === 'poison' || type === 'steel'))) return;
      if (effect.delayMs) {
        // Yawn: the target falls asleep only after the delay, if nothing else got there first.
        const at = now + effect.delayMs / 1000;
        target.pendingSleep = { at, until: at + seconds };
        return;
      }
      target.major = { kind: effect.kind, until: now + seconds, ticks: 0 };
      break;
    }
    case 'conf': target.conf = Math.max(target.conf, now + seconds); break;
    case 'attract': if (target === foe) foe.attract = Math.max(foe.attract, now + seconds); break;
    case 'flinch': target.flinch = Math.max(target.flinch, now + seconds); break;
    case 'seed': if (target === foe) foe.seeded = Math.max(foe.seeded, now + seconds); break;
    case 'shield': user.shield = Math.max(user.shield, now + seconds); break;
    case 'aura':
      if (effect.variant === 'reflect') user.reflect = Math.max(user.reflect, now + seconds);
      if (effect.variant === 'lightScreen') user.lightScreen = Math.max(user.lightScreen, now + seconds);
      break;
    case 'weather': user.weather = { variant: effect.variant, until: now + seconds }; break;
    default: break;
  }
}

function weatherMult(fighter, type, now) {
  const weather = fighter.weather && fighter.weather.until > now ? fighter.weather.variant : null;
  if (weather === 'rain') return type === 'water' ? 1.5 : type === 'fire' ? 0.5 : 1;
  if (weather === 'sun') return type === 'fire' ? 1.5 : type === 'water' ? 0.5 : 1;
  return 1;
}

// Expected damage of one use against a defender, using the Gen 3 formula the game applies.
function hitDamage(move, user, foe, now, coverage = 1, cap = 6) {
  if (move.fixed) return (move.levelDamage ? user.level ?? LEVEL : move.fixed) * move.hits * 0.6;
  if (move.superFang) return Math.max(1, Math.floor(foe.hp / 2));
  const physical = move.category === 'physical';
  const attack = user.stats[physical ? 'atk' : 'spa'] * stageMult(Math.min(cap, stage(user, physical ? 'atk' : 'spa', now)));
  const defense = foe.stats[physical ? 'def' : 'spd'] * stageMult(stage(foe, physical ? 'def' : 'spd', now));
  let damage = (Math.floor((2 * (user.level ?? LEVEL)) / 5 + 2) * move.power * attack / defense) / 50 + 2;
  damage *= move.stab * weatherMult(user, move.type, now) * coverage * 0.6;
  // Type effectiveness against a typed target (the hunt's wild ones; the duel opponents are neutral).
  if (foe.types.length) damage *= effectiveness(move.type, foe.types);
  if (physical && majorActive(user, now)?.kind === 'brn') damage *= STATUS.brn.physMult;
  if ((physical && foe.reflect > now) || (!physical && foe.lightScreen > now)) damage *= 0.5;
  return damage * move.hits * (move.critMult ?? 1);
}

// Hunting: continuous damage against packs. Follows the game's AUTO choice (strongest ready move by
// power × STAB × accuracy) and keeps self buffs and weather up when no damage move is ready.
// Chance effects (Metal Claw's 10% Attack boost, AncientPower) are rolled, so the result is averaged.
// Knockouts per hour: the Pokémon's own pace blended with the spawn rate (soft minimum).
function huntPace(capacity) {
  return capacity > 0 ? (SPAWN_PER_SECOND ** -PACE_SOFT + capacity ** -PACE_SOFT) ** (-1 / PACE_SOFT) : 0;
}
function simulatePve(stats, moves, types, target = []) {
  if (!Array.isArray(target)) return simulatePlan(stats, moves, types, target);
  const runs = SEEDS.map(seed => huntRun(stats, moves, types, rng(seed), target, { wild: huntWild }));
  const capacity = runs.reduce((sum, run) => sum + run.kills, 0) / runs.length / PVE_SECONDS;
  const result = collectRuns(runs, moves);
  return { ...result, value: huntPace(capacity) * 3600, capacity: capacity * 3600 };
}
// Stats of a level-100 Pokémon (battleStats) at another level, nature included (rounding aside).
function scaleStats(stats, level) {
  if (level === LEVEL) return stats;
  const out = {};
  for (const stat of STATS) {
    out[stat] = stat === 'hp' ? Math.floor((stats.hp - LEVEL - 10) * level / LEVEL) + level + 10
      : Math.floor((stats[stat] - 5) * level / LEVEL) + 5;
  }
  return out;
}
// Short search battles on one candidate per band. The published result comes from estimateHunt.
function simulatePlan(stats, moves, types, plan) {
  const all = [];
  let value = 0;
  let capacity = 0;
  const damage = moves.filter(move => move.kind === 'damage');
  for (const band of plan.bands) {
    const scaled = scaleStats(stats, band.level);
    const hunt = band.hunts[0];
    const run = huntRun(scaled, damage, types, rng(SEEDS[0]), hunt.types,
      { wild: hunt.wild, level: band.level, seconds: HUNT_SEARCH_SECONDS, bareDamage: true });
    all.push({ ...run, uses: moves.map(move => run.uses[damage.indexOf(move)] ?? 0) });
    const perSecond = run.kills / HUNT_SEARCH_SECONDS;
    const share = huntShare(band, hunt, 1);
    const p = PACE_SOFT;
    const pace = perSecond ? (hunt.spawn ** -p + perSecond ** -p) ** (-1 / p) : 0;
    value += band.weight * pace * share;
    capacity += band.weight * perSecond * share;
  }
  return { ...collectRuns(all, moves), value: 100 * value, capacity: 100 * capacity };
}

function huntShare(band, hunt, kph) {
  return 0.5 * kph * (hunt.xp / band.bestXp + hunt.gold / band.bestGold);
}

// The hunt's type effectiveness for a move type: one target's types, or the plan's hunts weighted.
function targetMult(target, type) {
  if (Array.isArray(target)) return target.length ? effectiveness(type, target) : 1;
  return target.bands.reduce((sum, band) => sum + band.weight * effectiveness(type, band.hunts[0].types), 0);
}
// Boss: damage per second against one target that does not go down: neutral, or a legendary boss
// (bossTarget: its types, Defense and Sp. Def).
function simulateBoss(stats, moves, types, target = []) {
  const foe = Array.isArray(target) ? target : [];
  return collectRuns(SEEDS.map(seed => huntRun(stats, moves, types, rng(seed), foe, { boss: true })), moves);
}
function collectRuns(runs, moves) {
  const byCategory = { physical: 0, special: 0 };
  const uses = moves.map(() => 0);
  for (const run of runs) {
    byCategory.physical += run.byCategory.physical;
    byCategory.special += run.byCategory.special;
    run.uses.forEach((count, index) => { uses[index] += count; });
  }
  return { value: runs.reduce((sum, run) => sum + run.value, 0) / runs.length, byCategory, uses };
}

function huntRun(stats, moves, types, random, target = [], {
  wild = null, boss = false, level = LEVEL, seconds = boss ? BOSS_SECONDS : PVE_SECONDS, bareDamage = false,
} = {}) {
  const user = makeFighter(stats, moves, types);
  user.level = level;
  // In the quick Hunt search the dummy has the principal species' defenses. Each wild one has its own HP.
  const dummy = makeFighter({ hp: Infinity, atk: 1, def: wild?.def ?? target.def ?? 100, spa: 1, spd: wild?.spd ?? target.spd ?? 100, spe: 1 }, [], target);
  const wilds = wild ? Array.from({ length: HUNT_STANDING }, () => wild.hp) : null;
  let kills = 0;
  const usedStats = new Set(moves.filter(move => move.kind === 'damage').map(move => move.category === 'physical' ? 'atk' : 'spa'));
  let now = 0;
  let gcdUntil = 0;
  let busyUntil = 0;
  let total = 0;
  const freeAt = (move, index) => Math.max(user.ready[index], busyUntil, gcdUntil);
  // The dummy never changes and the user is never burned here, so a move's damage only depends on the
  // weather and the stage of its attack stat: cached.
  const damageCache = new Map();
  const weatherCodes = new Map([['', 0]]);
  const damageOf = index => {
    const base = moves[index];
    const weather = user.weather && user.weather.until > now ? user.weather.variant : '';
    if (!weatherCodes.has(weather)) weatherCodes.set(weather, weatherCodes.size);
    const key = (index * 13 + stage(user, base.category === 'physical' ? 'atk' : 'spa', now) + 6) * 16 + weatherCodes.get(weather);
    let entry = damageCache.get(key);
    if (!entry) {
      const move = underWeather(base, user, now);
      entry = { move, damage: hitDamage(move, user, dummy, now) };
      damageCache.set(key, entry);
    }
    return entry;
  };
  // Status moves that can be a boost worth casting (the rest of the test depends on the moment).
  const buffMoves = moves.map((move, index) => ({ move, index })).filter(({ move }) => move.kind === 'status'
    && move.effects.some(effect => (effect.kind === 'stage' && effect.on === 'self'
      && Object.entries(effect.stages ?? {}).some(([stat, amount]) => amount > 0 && (usedStats.has(stat) || stat === 'spe')))
      || (effect.kind === 'weather' && helpsInWeather(moves, effect.variant))));
  const byCategory = { physical: 0, special: 0 };
  const uses = moves.map(() => 0);
  while (now < seconds) {
    const gcd = gcdFor(user.stats.spe * stageMult(stage(user, 'spe', now)), false, level);
    const isReady = (move, index) => freeAt(move, index) <= now + 1e-9;
    let choice = -1;
    let best = -1;
    moves.forEach((base, index) => {
      if (base.kind !== 'damage' || !isReady(base, index)) return;
      // The AUTO picks the ready move with highest expected damage (hits, atk/spa, def/spd, stages, type included).
      const { move, damage } = damageOf(index);
      const value = damage * move.accuracy * (move.land ?? 1);
      if (value > best) { best = value; choice = index; }
    });
    const buff = buffMoves.find(({ move, index }) => isReady(move, index)
      && !boostActive(user, move, now)
      && move.effects.some(effect => (effect.kind === 'stage' && effect.on === 'self'
        && Object.entries(effect.stages ?? {}).some(([stat, amount]) => amount > 0
          && (usedStats.has(stat) || stat === 'spe')
          && stage(user, stat, now) <= 0))
        || (effect.kind === 'weather' && !(user.weather?.until > now)
          && helpsInWeather(moves, effect.variant))))?.index ?? -1;
    // A boost that wore off is cast again before the next attack.
    const pick = buff >= 0 ? buff : choice;
    if (pick < 0) {
      const next = Math.min(...moves.map((entry, index) => (entry.kind === 'heal' ? Infinity : freeAt(entry, index))));
      now = Number.isFinite(next) && next > now ? next : now + 0.1;
      continue;
    }
    const move = underWeather(moves[pick], user, now);
    const pickDamage = move.kind === 'damage' ? damageOf(pick).damage : 0;
    uses[pick]++;
    user.ready[pick] = now + Math.max(gcd, move.cooldown);
    // Confused: each move has a 33% chance to fail and hit the Pokémon itself (game rule). The
    // turn is lost; the AUTO tries again after the interval.
    if (user.conf > now && random() < STATUS.conf.selfHit) {
      gcdUntil = now + gcd;
      busyUntil = now + MIN_ACT_SECONDS;
      now = busyUntil;
      continue;
    }
    if (move.kind === 'damage' && wilds) {
      // Hunt score: the move lands or misses; an area move hits the first huntHits wild ones (75% each
      // with 2 or more), the one in front first; a knocked-out one is replaced at full HP.
      if (random() < move.accuracy * (move.land ?? 1)) {
        const reach = Math.min(wilds.length, move.huntHits);
        const each = pickDamage * (reach >= 2 ? AREA_FACTOR : 1) * DAMAGE_ROLL;
        for (let index = 0; index < reach; index++) wilds[index] -= each;
        total += each * reach;
        byCategory[move.category] += each * reach;
        for (let index = 0; index < wilds.length; index++) {
          if (wilds[index] <= 0) { kills++; wilds[index] = wild.hp; }
        }
        wilds.sort((a, b) => a - b);
      }
    } else if (move.kind === 'damage') {
      const damage = pickDamage * move.accuracy * (boss ? 1 : move.pveMult) * (move.land ?? 1);
      total += damage;
      byCategory[move.category] += damage;
    }
    if (!bareDamage) {
      // In deterministic Boss mode, secondary effects of damaging moves only roll when the move would hit.
      const effectHits = move.kind !== 'damage' || wilds || random() < move.accuracy * (move.land ?? 1);
      if (effectHits) {
        for (const effect of move.effects) if (effect.on === 'self') applyEffect(effect, user, dummy, now, random, 'pve');
      }
    }
    markBoost(user, move, now);
    if (move.selfConfusion) user.conf = Math.max(user.conf, now + move.cast + move.selfConfusion);
    // Hyper Beam: "Depois de acertar, o seu Pokémon fica 1,5 s sem agir" (only when it hits).
    const lock = (move.lock ?? 0) * move.accuracy;
    // The move keeps the Pokémon busy for its cast (at least the action itself) and starts the interval between moves.
    busyUntil = now + Math.max(MIN_ACT_SECONDS, move.cast) + lock;
    gcdUntil = now + Math.max(gcd, move.cast) + lock;
    // Jump straight to the next moment a move is free (the loop would only find nothing to do before it).
    let next = Infinity;
    for (let index = 0; index < moves.length; index++) if (moves[index].kind !== 'heal') next = Math.min(next, freeAt(moves[index], index));
    now = next > busyUntil + 1e-9 ? next : busyUntil;
  }
  return { value: total / seconds, byCategory, uses, kills };
}

function coverageFactor(moves, stats) {
  const damaging = moves.filter(move => move.kind === 'damage' && !move.fixed && !move.superFang
    && (!move.needsSleep || hasSleepIn(moves)));
  if (!damaging.length) return 1;
  const gcd = stats ? gcdFor(stats.spe) : GCD.base;
  const eff = move => {
    const atk = stats ? stats[move.category === 'physical' ? 'atk' : 'spa'] / 100 : 1;
    const interval = Math.max(gcd, move.battleCooldown, move.cast + (move.lock ?? 0));
    const penalty = (move.focus ? 0.25 : 1) * (move.selfConfusion ? 0.8 : 1) * (move.recoil ? 0.9 : 1);
    return move.power * move.hits * move.stab * move.accuracy * (1 - move.dodge) * (move.critMult ?? 1) * atk * penalty / interval;
  };
  const scores = damaging.map(move => ({ move, value: eff(move) }));
  const strongest = Math.max(...scores.map(entry => entry.value));
  if (!(strongest > 0)) return 1;
  const average = TYPES.reduce((sum, defender) => sum + Math.max(...scores.map(({ move, value }) =>
    effectiveness(move.type, [defender]) * value / strongest)), 0) / TYPES.length;
  return clamp(0.8, 1.25, average);
}
function defenseFactor(types) {
  return clamp(0.6, 1.4, TYPES.reduce((sum, attack) => sum + effectiveness(attack, types), 0) / TYPES.length);
}

// One duel against a reference opponent. Returns 0–100: 50 + half the HP left on a win,
// half of the damage dealt on a loss, and the HP balance on a timeout.
function duel(stats, moves, types, opponent, seed, coverage = coverageFactor(moves, stats)) {
  const random = rng(seed);
  const user = makeFighter(stats, moves, types);
  const foe = makeFighter(battleStats(opponent.stats), [], []);
  const incoming = defenseFactor(types);
  let userNext = 0;
  let userGcdUntil = 0;
  // busy: the move in progress; cast: standing still, cannot dodge.
  let userBusyUntil = 0;
  let castUntil = 0;
  let lastReach = 1;
  let foeNext = 0.5;
  let nextTick = TICK_SECONDS;
  let now = 0;
  const dealt = { physical: 0, special: 0, other: 0 };
  const uses = moves.map(() => 0);

  function sleeping(fighter, at) {
    const major = majorActive(fighter, at);
    return major && (major.kind === 'slp' || major.kind === 'frz');
  }
  function wake(fighter, at) {
    const pending = fighter.pendingSleep;
    if (pending && at >= pending.at) {
      fighter.pendingSleep = null;
      if (!majorActive(fighter, at) && fighter.sleepImmune <= at && pending.until > at) {
        fighter.major = { kind: 'slp', until: pending.until, ticks: 0 };
      }
    }
    if (fighter.major && fighter.major.until <= at) {
      if (fighter.major.kind === 'slp') fighter.sleepImmune = fighter.major.until + STATUS.immuneSeconds;
      if (fighter.major.kind === 'frz') fighter.freezeImmune = fighter.major.until + STATUS.immuneSeconds;
      if (['slp', 'frz'].includes(fighter.major.kind)) fighter.major = null;
    }
  }
  // Walking speed: a positive Speed stage doubles it, paralysis slows it (see STEP_SECONDS).
  function walk(fighter, at) {
    if (majorActive(fighter, at)?.kind === 'par') return STEP_SECONDS.normal / STEP_SECONDS.paralyzed;
    return stage(fighter, 'spe', at) > 0 ? STEP_SECONDS.normal / STEP_SECONDS.boosted : 1;
  }
  // Extra miss chance of the physical (melee) reference: keeping it away by range and by walking faster.
  function kiteChance(at) {
    const range = clamp(0, 1, (lastReach - 2) / 3);
    const edge = clamp(0, 1, walk(user, at) / walk(foe, at) - 1);
    return KITE_MAX * range * (1 - edge) + edge * (KITE_FAST.ranged * range + KITE_FAST.melee * (1 - range));
  }
  function damageFoe(amount, category) {
    foe.hp -= amount;
    dealt[category] = (dealt[category] ?? 0) + amount;
  }

  function userAct() {
    wake(user, now);
    const paralyzed = majorActive(user, now)?.kind === 'par';
    const gcd = gcdFor(user.stats.spe * stageMult(stage(user, 'spe', now)), paralyzed);
    if (sleeping(user, now) || user.flinch > now) { userNext = Math.max(now + 0.1, user.major?.until ?? 0, user.flinch); return; }
    const freeAt = index => Math.max(user.ready[index], userBusyUntil, userGcdUntil);
    const ready = moves.map((move, index) => (freeAt(index) <= now + 1e-9 ? index : -1)).filter(index => index >= 0);
    const foeMajor = majorActive(foe, now);
    const attacking = new Set(moves.filter(move => move.kind === 'damage').map(move => move.category === 'physical' ? 'atk' : 'spa'));
    const relevantFoeStat = { atk: true, spa: true, def: attacking.has('atk'), spd: attacking.has('spa'), spe: true, acc: true };
    const want = index => {
      const move = underWeather(moves[index], user, now);
      if (move.kind === 'heal') return user.hp < user.maxHp * 0.5 && (!move.counted || user.heals < BATTLE_HEALS) ? 100 : -1;
      if (move.kind === 'damage') {
        if (move.needsSleep && !sleeping(foe, now)) return -1;
        const dmg = hitDamage(move, user, foe, now, coverage);
        const reliability = move.accuracy * (1 - move.dodge);
        // Prioritize finishing a low-HP opponent over spending a turn on status/debuffs.
        if (dmg >= foe.hp && reliability >= 0.5) return 110 + dmg * reliability / foe.maxHp;
        return 10 + dmg * reliability / foe.maxHp;
      }
      if (move.hpCost && user.hp <= user.maxHp * move.hpCost) return -1;
      let score = -1;
      for (const effect of move.effects) {
        if (MAJOR.has(effect.kind) && effect.on === 'foe' && !foeMajor && !foe.pendingSleep
          && !(effect.kind === 'slp' && foe.sleepImmune > now)) score = Math.max(score, 50);
        if (effect.kind === 'seed' && foe.seeded <= now) score = Math.max(score, 40);
        if (effect.kind === 'conf' && effect.on === 'foe' && foe.conf <= now) score = Math.max(score, 30);
        if (effect.kind === 'attract' && foe.attract <= now) score = Math.max(score, 30);
        if (effect.kind === 'shield' && !sleeping(foe, now)) score = Math.max(score, 45);
        if (effect.kind === 'aura' && ((effect.variant === 'reflect' && user.reflect <= now && opponent.category === 'physical')
          || (effect.variant === 'lightScreen' && user.lightScreen <= now && opponent.category === 'special'))) score = Math.max(score, 35);
        if (effect.kind === 'weather' && !(user.weather?.until > now)
          && helpsInWeather(moves, effect.variant)) score = Math.max(score, 25);
        if (effect.kind === 'stage') {
          for (const [stat, amount] of Object.entries(effect.stages ?? {})) {
            if (effect.on === 'self' && amount > 0) {
              const current = stage(user, stat, now);
              const useful = stat === 'spe' || stat === 'eva' || attacking.has(stat)
                || (stat === 'def' && opponent.category === 'physical') || (stat === 'spd' && opponent.category === 'special');
              if (useful && current <= 0 && !boostActive(user, move, now)) score = Math.max(score, 20);
            }
            if (effect.on === 'foe' && amount < 0 && relevantFoeStat[stat]
              && (stat !== 'atk' || opponent.category === 'physical') && (stat !== 'spa' || opponent.category === 'special')) {
              const current = stage(foe, stat, now);
              if (current >= 0) score = Math.max(score, 18);
            }
          }
        }
      }
      return score;
    };
    let pick = -1;
    let best = 0;
    for (const index of ready) {
      const value = want(index);
      if (value > best) { best = value; pick = index; }
    }
    if (pick < 0) {
      const pending = moves.map((move, index) => (want(index) === -1 ? Infinity : freeAt(index)))
        .filter(t => Number.isFinite(t) && t > now);
      userNext = pending.length ? Math.min(...pending) : now + 0.5;
      return;
    }
    const move = underWeather(moves[pick], user, now);
    uses[pick]++;
    user.ready[pick] = now + Math.max(gcd, move.battleCooldown);
    // The next decision comes when the move in progress ends.
    const scheduleNext = () => { userNext = Math.max(now + 0.05, userBusyUntil); };
    userBusyUntil = now + Math.max(MIN_ACT_SECONDS, move.cast) + (move.lock ?? 0);
    userGcdUntil = now + Math.max(gcd, move.cast) + (move.lock ?? 0);
    // While casting (and during a recharge) the Pokémon stands still and cannot dodge.
    castUntil = now + move.cast + (move.lock ?? 0);
    scheduleNext();
    if (move.kind === 'heal') {
      if (move.counted) user.heals++;
      user.hp = Math.min(user.maxHp, user.hp + user.maxHp * move.heal);
      if (move.restSleep) user.major = { kind: 'slp', until: now + move.restSleep, ticks: 0 };
      return;
    }
    // A move that fails before going off (paralysis, attraction, confusion) only costs the interval,
    // not the cast or the rampage.
    const lost = () => {
      userGcdUntil = now + gcd;
      userBusyUntil = now + MIN_ACT_SECONDS;
      castUntil = now;
      scheduleNext();
    };
    const failed = (paralyzed && random() < STATUS.par.fail) || (user.attract > now && random() < STATUS.attract.fail);
    if (failed) { lost(); return; }
    // Focus Punch: an opponent action during the concentration breaks it.
    if (move.focus && foeNext < castUntil && !sleeping(foe, now)) return;
    if (move.hpCost) user.hp -= user.maxHp * move.hpCost;
    if (user.conf > now && random() < STATUS.conf.selfHit) {
      user.hp -= hitDamage({ ...move, category: 'physical', power: 40, stab: 1, hits: 1, fixed: null, superFang: false, type: '' }, user, user, now);
      lost();
      return;
    }
    // Dig, Fly, Dive, Bounce: out of reach during the jump.
    if (move.airborne) user.airborne = now + move.cast;
    // Rampage: confused for 4 s after the last hit.
    if (move.selfConfusion) user.conf = Math.max(user.conf, now + move.cast + move.selfConfusion);
    if (move.kind === 'damage') lastReach = move.reach;
    const dodged = clamp(0, 1, move.dodge * walk(foe, now));
    // arena.sureSleep (Poképédia): sleep moves never miss on accuracy; only dodging, Protect or sleep immunity stop them.
    const accuracy = move.sleep ? 1 : move.accuracy * accuracyMult(stage(user, 'acc', now) - stage(foe, 'eva', now));
    const hits = random() < accuracy * (1 - dodged);
    if (!hits) {
      // Hyper Beam only locks the user after a hit; Jump Kick and Hi Jump Kick cost 1/8 of the HP on a miss.
      if (move.lock) { userGcdUntil -= move.lock; userBusyUntil -= move.lock; castUntil -= move.lock; scheduleNext(); }
      if (move.crash) user.hp -= user.maxHp * move.crash;
      return;
    }
    if (move.kind === 'damage') {
      const damage = foe.shield > now ? 0 : hitDamage(move, user, foe, now, coverage);
      damageFoe(damage, move.category);
      if (move.recoil) user.hp -= damage * move.recoil;
      if (move.drain) user.hp = Math.min(user.maxHp, user.hp + damage * move.drain);
      if (foe.major?.kind === 'frz' && move.type === 'fire') foe.major = null;
    }
    const oneOf = move.effects.filter(effect => effect.oneOf);
    const effects = move.effects.filter(effect => !effect.oneOf);
    if (oneOf.length) effects.push({ ...oneOf[Math.floor(random() * oneOf.length)] });
    for (const effect of effects) {
      if (effect.on === 'foe' && foe.shield > now) continue;
      if (effect.kind === 'shield') {
        // Protect/Detect: "de novo em menos de 10 s, pode falhar".
        const retry = now - user.lastShield < PROTECT_RETRY_SECONDS;
        user.lastShield = now;
        if (retry && random() < PROTECT_RETRY_FAIL) continue;
      }
      applyEffect(effect, user, foe, now, random, 'pvp');
    }
    markBoost(user, move, now);
  }

  function foeAct() {
    wake(foe, now);
    const paralyzed = majorActive(foe, now)?.kind === 'par';
    const gcd = gcdFor(foe.stats.spe * stageMult(stage(foe, 'spe', now)), paralyzed);
    foeNext = now + gcd;
    if (sleeping(foe, now)) { foeNext = Math.max(foeNext, foe.major.until); return; }
    if (foe.flinch > now) return;
    if ((paralyzed && random() < STATUS.par.fail) || (foe.attract > now && random() < STATUS.attract.fail)) return;
    const move = { kind: 'damage', category: opponent.category, power: OPPONENT_POWER, stab: 1.5, hits: 1, type: '', critMult: 1 + BASE_CRIT };
    if (foe.conf > now && random() < STATUS.conf.selfHit) {
      damageFoe(hitDamage({ ...move, category: 'physical', power: 40, stab: 1, critMult: 1 }, foe, foe, now), 'other');
      return;
    }
    if (random() >= accuracyMult(stage(foe, 'acc', now) - stage(user, 'eva', now))) return;
    if (now >= castUntil && !sleeping(user, now)) {
      const baseDodge = opponent.category === 'physical' ? INCOMING_DODGE_MELEE : INCOMING_DODGE;
      if (random() < clamp(0, 1, baseDodge * walk(user, now))) return;
      if (opponent.category === 'physical' && random() < kiteChance(now)) return;
    }
    if (user.shield > now || user.airborne > now) return;
    user.hp -= hitDamage(move, foe, user, now, incoming);
  }

  function tick() {
    for (const [fighter, other] of [[user, foe], [foe, user]]) {
      const major = majorActive(fighter, now);
      if (major?.kind === 'brn' || major?.kind === 'psn') fighter.hp -= fighter.maxHp * STATUS.brn.tick;
      if (major?.kind === 'tox') {
        major.ticks = Math.min(STATUS.tox.rampMax, major.ticks + 1);
        fighter.hp -= fighter.maxHp * STATUS.tox.tick * major.ticks;
      }
      if (fighter === foe && fighter.seeded > now) {
        const drained = fighter.maxHp / 16;
        damageFoe(drained, 'other');
        other.hp = Math.min(other.maxHp, other.hp + drained);
      }
    }
  }

  const foeStart = foe.hp;
  while (now < DUEL_SECONDS && user.hp > 0 && foe.hp > 0) {
    now = Math.min(userNext, foeNext, nextTick);
    if (now === nextTick) { tick(); nextTick += TICK_SECONDS; }
    else if (now === userNext) userAct();
    else foeAct();
  }
  const userLeft = Math.max(0, user.hp) / user.maxHp;
  const foeLost = clamp(0, 1, (foeStart - Math.max(0, foe.hp)) / foeStart);
  const score = foe.hp <= 0 && user.hp > 0 ? 50 + 50 * userLeft
    : user.hp <= 0 ? 50 * foeLost
      : 50 + 25 * (foeLost - (1 - userLeft));
  return { score, dealt, uses };
}

// floor (search only): stops as soon as the average cannot pass it, even winning every duel left at full
// HP. The result then carries pruned and, in value, the highest average it could still reach.
function simulatePvp(stats, moves, types, _target = [], floor = -Infinity) {
  const coverage = coverageFactor(moves, stats);
  const duels = OPPONENTS.length * DUEL_SEEDS.length;
  let left = duels;
  let total = 0;
  const dealt = { physical: 0, special: 0 };
  const uses = moves.map(() => 0);
  for (const opponent of OPPONENTS) {
    for (const seed of DUEL_SEEDS) {
      const result = duel(stats, moves, types, opponent, seed, coverage);
      total += result.score;
      left--;
      if (left && (total + 100 * left) / duels <= floor) return { value: (total + 100 * left) / duels, pruned: true };
      dealt.physical += result.dealt.physical;
      dealt.special += result.dealt.special;
      result.uses.forEach((count, index) => { uses[index] += count; });
    }
  }
  return { value: total / duels, byCategory: dealt, uses };
}

const SIMULATORS = { pve: simulatePve, pvp: simulatePvp, boss: simulateBoss };

// A strong move with a cost: confusion after a rampage, recharge, recoil, HP lost on a miss, a stat
// drop on the user, a long cast, Focus Punch or an HP cost (Belly Drum). The loadout search also tries the set without it.
function hasDrawback(move) {
  return Boolean(move.selfConfusion || move.lock || move.recoil || move.crash || move.focus || move.hpCost
    || (move.cast ?? 0) >= 1
    || move.effects?.some(effect => effect.kind === 'stage' && effect.on === 'self'
      && Object.values(effect.stages ?? {}).some(amount => amount < 0)));
}

// Picks up to four moves: best damage sets first, then swaps in status moves while they help.
// Then, for each move with a drawback in the result, searches again without it: a weaker move that
// does not stop the Pokémon from acting may win (pedido do usuário, 2026-12-02).
// The duel search (2026-12-28) also starts from the best set with each candidate attack and from single
// attacks, and tries every attack: from three starts it stopped at worse sets (Roserade with TMs: 78.5, not 100).
function bestLoadout(mode, stats, pool, types, tryWithout = 2, target = [], memo = new Map()) {
  const wide = mode === 'pvp';
  const simulate = SIMULATORS[mode];
  const damage = pool.filter(move => move.kind === 'damage' && (mode === 'pvp' || (!move.fixed && !move.superFang && !move.needsSleep)));
  const gcd = gcdFor(stats.spe);
  const versus = move => ((mode === 'pve' || mode === 'boss') && !move.fixed ? targetMult(target, move.type) : 1);
  const standalone = move => (move.fixed ?? move.power) * move.stab * move.accuracy * move.hits * (move.critMult ?? 1) * versus(move)
    * (mode === 'pve' ? move.pveMult : mode === 'boss' ? 1 : 1 - move.dodge) * (move.land ?? 1)
    * (move.fixed ? 1 : stats[move.category === 'physical' ? 'atk' : 'spa'] / 100
      / ((move.category === 'physical' ? target.def : target.spd) ?? 100) * 100)
    / Math.max(gcd, move.cast, mode === 'pvp' ? move.battleCooldown : move.cooldown);
  const ranked = [...damage].sort((a, b) => standalone(b) - standalone(a));
  const powerScore = move => move.power * move.hits * move.stab * (move.critMult ?? 1) * versus(move)
    * (move.fixed ? 1 : stats[move.category === 'physical' ? 'atk' : 'spa']
      / ((move.category === 'physical' ? target.def : target.spd) ?? 100));
  const byPower = [...damage].sort((a, b) => powerScore(b) - powerScore(a));
  const typeBest = new Map();
  for (const move of ranked) if (!typeBest.has(move.type)) typeBest.set(move.type, move);
  const airborne = damage.filter(move => move.airborne);
  const debuffHits = mode === 'pvp'
    ? damage.filter(move => move.effects?.some(effect => effect.on === 'foe'
      && (['slp', 'par', 'brn', 'flinch'].includes(effect.kind) || (effect.kind === 'stage' && (effect.stages?.acc ?? 0) < 0))))
    : [];
  const damageCandidates = [...new Set([
    ...ranked.slice(0, 8), ...byPower.slice(0, 3), ...airborne.slice(0, 2), ...debuffHits.slice(0, 2),
    ...(mode === 'pvp' ? [...typeBest.values()].slice(0, 3) : []),
  ])];

  const others = pool.filter(move => move.kind !== 'damage');
  const groups = new Map();
  const accurateGroups = new Map();
  for (const move of others) {
    const keys = move.kind === 'heal' ? ['heal'] : statusGroup(move);
    for (const key of keys) {
      if (mode !== 'pvp' && !(key.startsWith('self-') && ['self-atk', 'self-spa', 'self-spe'].includes(key)) && !key.startsWith('weather-')) continue;
      if (mode !== 'pvp' && key.startsWith('weather-') && !['weather-sun', 'weather-rain'].includes(key)) continue;
      const current = groups.get(key);
      const strength = move.kind === 'heal' ? move.heal : statusStrength(move);
      if (!current || strength > current.strength) groups.set(key, { move, strength });
      if (mode === 'pvp' && move.accuracy >= 0.99) {
        const acc = accurateGroups.get(key);
        if (!acc || strength > acc.strength) accurateGroups.set(key, { move, strength });
      }
    }
  }
  const statusCandidates = [...new Set([
    ...[...groups.values()].map(entry => entry.move),
    ...[...accurateGroups.values()].map(entry => entry.move),
  ])];

  // memo: duels already fought, shared with the searches without a move (same Pokémon, smaller pool).
  const cache = new Map();
  const evaluate = (moves, floor = -Infinity) => {
    const id = moves.map(move => move.key).sort().join('|');
    let result = cache.get(id) ?? (wide ? memo.get(id) : undefined);
    if (!result || (result.pruned && result.value > floor)) {
      result = { moves, ...simulate(stats, moves, types, target, floor) };
      if (wide) memo.set(id, result);
    }
    cache.set(id, result);
    return result;
  };

  const size = Math.min(4, damageCandidates.length);
  const bases = [];
  // Duels: a set only matters among the 3 best or as the best one with some attack, so it may stop early below both.
  const bestWith = new Map();
  const top = [];
  const evaluateBase = moves => {
    if (!wide) return evaluate(moves);
    const floor = top.length < 3 ? -Infinity : Math.min(top[2], ...moves.map(move => bestWith.get(move) ?? -Infinity));
    const result = evaluate(moves, floor);
    if (result.pruned) return result;
    for (const move of moves) bestWith.set(move, Math.max(bestWith.get(move) ?? -Infinity, result.value));
    top.push(result.value);
    top.sort((a, b) => b - a).splice(3);
    return result;
  };
  const choose = (start, chosen) => {
    if (chosen.length === size) {
      const result = evaluateBase(chosen);
      if (!result.pruned) bases.push(result);
      return;
    }
    for (let i = start; i <= damageCandidates.length - (size - chosen.length); i++) choose(i + 1, [...chosen, damageCandidates[i]]);
  };
  if (size) choose(0, []);
  else bases.push(evaluate([]));
  bases.sort((a, b) => b.value - a.value);

  // Hill climb from the best damage sets, swapping any slot for any candidate (attacks included),
  // so a better attack is not missed once a status move has taken a slot.
  const swapCandidates = [...new Set([...statusCandidates, ...damageCandidates, ...(wide ? damage : [])])];
  const starts = bases.slice(0, 3);
  if (wide && damageCandidates.length) {
    for (const move of damageCandidates) starts.push(bases.find(entry => entry.moves.includes(move)));
    for (const move of damageCandidates.slice(0, 6)) starts.push(evaluate([move]));
    for (const move of statusCandidates) starts.push(evaluate([move, damageCandidates[0]]));
  }
  let best = bases[0];
  const ends = [];
  const visited = new Set();
  for (const start of new Set(starts.filter(Boolean))) {
    let current = start;
    for (let round = 0; round < (wide ? 8 : 4); round++) {
      // Another climb already went through here: it ends in the same place.
      if (wide && visited.has(current)) break;
      visited.add(current);
      let improved = null;
      for (const candidate of swapCandidates) {
        if (current.moves.includes(candidate)) continue;
        const slots = current.moves.length < 4 ? [current.moves.length] : current.moves.map((_, index) => index);
        for (const slot of slots) {
          const moves = [...current.moves];
          moves[slot] = candidate;
          if (!moves.some(move => move.kind === 'damage')) continue;
          const bar = improved?.value ?? current.value * 1.005;
          const result = evaluate(moves, bar);
          if (!result.pruned && result.value > bar) improved = result;
        }
      }
      // Leaving a slot empty: the AUTO greedily uses any ready move, so a weaker one can delay the best
      // (Mega Salamence's Dragon Claw holding back a 4× Aerial Ace). A free slot can beat any filler.
      if (current.moves.length > 1) {
        for (let slot = 0; slot < current.moves.length; slot++) {
          const moves = current.moves.filter((_, index) => index !== slot);
          if (!moves.some(move => move.kind === 'damage')) continue;
          const bar = improved?.value ?? current.value * 1.005;
          const result = evaluate(moves, bar);
          if (!result.pruned && result.value > bar) improved = result;
        }
      }
      if (!improved) break;
      current = improved;
    }
    if (current.value > best.value) best = current;
    ends.push(current);
  }

  // HMs and rare TMs cost HM_MIN_GAIN (3%); cheap Mini TMs (Mini TM Box) cost MINI_TM_MIN_GAIN (1%).
  // Keep a machine only when a cheaper or free move in its slot, or an empty slot, would lose more than its cost.
  const dropMachines = best => {
    for (let index = 0; index < best.moves.length; index++) {
      const currentMove = best.moves[index];
      if (!currentMove.machine) continue;
      const cost = currentMove.machineCost ?? HM_MIN_GAIN;
      const options = [null, ...pool.filter(move => (move.machineCost ?? 0) < cost && !best.moves.includes(move)
        && (mode === 'pvp' || (!move.fixed && !move.superFang && !move.needsSleep)))];
      let replacement = null;
      for (const option of options) {
        const moves = option ? best.moves.map((move, at) => (at === index ? option : move))
          : best.moves.filter((_, at) => at !== index);
        if (!moves.some(move => move.kind === 'damage')) continue;
        const extraCost = option ? (option.machineCost ?? 0) : 0;
        // Just under the lowest value accepted below.
        const bar = Math.max(best.value * (1 - (cost - extraCost)) - 1e-9, replacement?.value ?? -Infinity);
        const result = evaluate(moves, bar);
        if (!result.pruned && result.value >= best.value * (1 - (cost - extraCost)) && (!replacement || result.value > replacement.value)) replacement = result;
      }
      if (replacement) {
        best = replacement;
        index = -1;
      }
    }
    return best;
  };
  // Duels: a set full of TMs may lose more to this than the next one, so the best few ends are compared after it.
  best = wide ? [...new Set([best, ...ends.sort((a, b) => b.value - a.value)])].slice(0, 5).map(dropMachines)
    .reduce((a, b) => (b.value > a.value ? b : a)) : dropMachines(best);
  let alternatives = [...cache.values()].filter(entry => !entry.pruned).sort((a, b) => b.value - a.value).slice(0, 3);
  if (tryWithout > 0) {
    for (const move of best.moves.filter(hasDrawback)) {
      const other = bestLoadout(mode, stats, pool.filter(entry => entry !== move), types, tryWithout - 1, target, memo);
      if (other.best.value > best.value) {
        best = other.best;
        alternatives = [...new Set([...other.alternatives, ...alternatives])].sort((a, b) => b.value - a.value).slice(0, 3);
      }
    }
  }
  return { best, alternatives };
}
const HM_MIN_GAIN = 0.03;
const MINI_TM_MIN_GAIN = 0.01;

// Utility ranking for non-damage spare/filler moves so we prefer heals, buffs and real utility over Leer/Growl.
function utilityRank(move, coreMoves) {
  if (move.kind === 'heal') return 100;
  if (move.kind !== 'status') return 0;
  let best = 10;
  for (const effect of move.effects ?? []) {
    if (effect.kind === 'stage' && effect.on === 'self' && Object.values(effect.stages ?? {}).some(v => v > 0)) {
      best = Math.max(best, 85);
    } else if (effect.kind === 'weather' && helpsInWeather(coreMoves, effect.variant)) {
      best = Math.max(best, 80);
    } else if (effect.kind === 'shield' || effect.kind === 'aura') {
      best = Math.max(best, 75);
    } else if (['slp', 'par', 'brn', 'tox', 'seed', 'conf'].includes(effect.kind)) {
      best = Math.max(best, 70);
    } else if (effect.kind === 'stage' && effect.on === 'foe' && (effect.stages?.acc ?? 0) < 0) {
      best = Math.max(best, 55);
    } else if (effect.kind === 'stage' && effect.on === 'foe') {
      best = Math.max(best, 30);
    }
  }
  return best;
}

const hasSleepIn = list => list.some(move => move.effects?.some(effect => effect.kind === 'slp' && effect.on === 'foe'));
const machineLabel = move => (move.machine === 'hm' ? 'HM' : move.machine === 'mini' ? 'Mini' : move.machine === 'tm' ? 'TM' : null);

// Moves the fight never used (AUTO keeps picking Thrash or Outrage, for example) give way to backups:
// first free damage attacks of a type not covered yet, then cheap Mini TMs, then useful utility/status
// moves that do not hurt the rotation. Never forces a move that drops the score when a harmless option exists.
const NEW_TYPE_BONUS = 1.25;
function fillSlots(mode, best, pool, stats, types, target = [], customEval = null) {
  const evalFn = customEval ?? (trial => SIMULATORS[mode](stats, trial, types, target).value);
  const worth = move => (move.fixed
    ? move.fixed * move.hits * 0.6 * 100 / LEVEL
    : move.power * move.stab * move.hits * stats[move.category === 'physical' ? 'atk' : 'spa'] / 100) * move.accuracy
    * ((mode === 'pve' || mode === 'boss') && !move.fixed ? targetMult(target, move.type) : 1)
    / (move.fixed ? 1 : ((move.category === 'physical' ? target.def : target.spd) ?? 100) / 100);
  const validBackupDamage = (move, list) => move.kind === 'damage' && !move.fixed && !move.superFang
    && (!move.needsSleep || hasSleepIn(list));
  // Expensive HMs/rare TMs are never used purely as filler; cheap Mini TMs may fill when free damage runs out.
  const freeDamage = pool.filter(move => !move.machine && move.kind === 'damage' && !move.fixed && !move.superFang);
  const miniDamage = pool.filter(move => move.machine === 'mini' && move.kind === 'damage' && !move.fixed && !move.superFang);
  const freeUtility = pool.filter(move => !move.machine && move.kind !== 'damage');
  let current = [...best.moves];
  let value = best.value;
  const slots = [
    ...best.moves.map((move, index) => ((best.uses?.[index] ?? 1) > 0 ? -1 : index)).filter(index => index >= 0),
    ...Array.from({ length: Math.max(0, 4 - best.moves.length) }, () => null),
  ];
  for (const slot of slots) {
    const others = current.filter((_, index) => index !== slot);
    const covered = new Set(others.filter(move => move.kind === 'damage').map(move => move.type));
    const score = move => worth(move) * (covered.has(move.type) ? 1 : NEW_TYPE_BONUS);
    const rankedFree = freeDamage.filter(move => !current.includes(move) && validBackupDamage(move, others))
      .sort((a, b) => score(b) - score(a)).slice(0, 6);
    const rankedMini = miniDamage.filter(move => !current.includes(move) && validBackupDamage(move, others))
      .sort((a, b) => score(b) - score(a)).slice(0, 4);
    const rankedUtility = freeUtility.filter(move => !current.includes(move))
      .sort((a, b) => utilityRank(b, others) - utilityRank(a, others)).slice(0, 6);
    const goodUtility = rankedUtility.filter(move => utilityRank(move, others) >= 55);
    const weakUtility = rankedUtility.filter(move => utilityRank(move, others) < 55);
    const candidates = [...rankedFree, ...rankedMini, ...goodUtility, ...weakUtility];
    let fallback = null;
    let accepted = false;
    const minShare = mode === 'pve' ? 0.99 : 0.995;
    for (const move of candidates) {
      const trial = slot === null ? [...current, move] : current.map((other, index) => (index === slot ? move : other));
      const result = evalFn(trial);
      if (result >= value * minShare) {
        current = trial;
        value = Math.max(value, result);
        accepted = true;
        break;
      }
      if (!fallback || result > fallback.result) fallback = { trial, result };
    }
    if (!accepted && slot === null && fallback) {
      current = fallback.trial;
      value = fallback.result;
    }
  }
  return { moves: current.map(move => move.name), moveObjs: current, value };
}

// Greedily identifies filler (optional) slots: moves whose removal (starting from 0-use or lowest-impact)
// keeps >= 99% of the full moveset's score. Also picks up to 4 safe, diverse alternatives for those slots.
function analyzeFillers(mode, shownMoves, pool, rawEval, usesByName = null) {
  if (shownMoves.length <= 1) return { fillers: [], alts: [] };
  const cache = new Map();
  const evalFn = list => {
    // In Hunt (groupFight), non-damaging moves do not run, so key only by damaging moves.
    const relevant = mode === 'pve' ? list.filter(move => move.kind === 'damage') : list;
    const id = relevant.map(move => move.key).sort().join('|');
    if (!cache.has(id)) cache.set(id, rawEval(list));
    return cache.get(id);
  };
  const full = evalFn(shownMoves);
  if (!(full > 0)) return { fillers: [], alts: [] };
  let core = [...shownMoves];
  // First strip moves with 0 uses if removing them keeps >= 99% of the score.
  if (usesByName) {
    for (const move of shownMoves) {
      if ((usesByName.get(move.name) ?? 0) > 0) continue;
      const without = core.filter(item => item !== move);
      if (!without.some(item => item.kind === 'damage')) continue;
      if (evalFn(without) >= full * 0.99) core = without;
    }
  }
  // Then greedily drop any remaining lowest-impact move while core keeps >= 99% of full score.
  while (core.length > 1) {
    let bestDrop = null;
    for (const move of core) {
      const without = core.filter(item => item !== move);
      if (!without.some(item => item.kind === 'damage')) continue;
      const score = evalFn(without);
      if (score >= full * 0.99 && (!bestDrop || score > bestDrop.score)) bestDrop = { without, score };
    }
    if (!bestDrop) break;
    core = bestDrop.without;
  }
  const coreSet = new Set(core);
  const fillers = shownMoves.filter(move => !coreSet.has(move)).map(move => move.name);
  if (!fillers.length) return { fillers: [], alts: [] };

  const shownSet = new Set(shownMoves);
  const coreTypes = new Set(core.filter(move => move.kind === 'damage').map(move => move.type));
  const coreHasSleep = hasSleepIn(core);
  const reasonOf = move => {
    if (move.kind === 'heal') return 'cura';
    if (move.kind === 'status') {
      const rank = utilityRank(move, core);
      if (rank >= 80) return 'reforço';
      if (rank >= 55) return 'utilidade';
      return null;
    }
    if (move.fixed || move.superFang || (move.needsSleep && !coreHasSleep)) return null;
    if (mode === 'pve' && move.targets >= 1.5) return 'área';
    if (!coreTypes.has(move.type)) return 'cobertura';
    return 'dano';
  };
  const priorityOf = (move, reason) => {
    const base = { área: 500, cobertura: 420, cura: 380, reforço: 350, utilidade: 300, dano: 200 }[reason] ?? 0;
    const power = move.kind === 'damage' ? (move.power * move.stab * move.hits * move.accuracy) : utilityRank(move, core) * 1.5;
    const costPenalty = move.machine === 'hm' || move.machine === 'tm' ? 60 : move.machine === 'mini' ? 15 : 0;
    return base + power - costPenalty;
  };
  const candidates = pool
    .filter(move => !shownSet.has(move))
    .map(move => ({ move, reason: reasonOf(move) }))
    .filter(item => item.reason)
    .sort((a, b) => priorityOf(b.move, b.reason) - priorityOf(a.move, a.reason));

  const alts = [];
  const reasonCounts = new Map();
  const tryAdd = minShare => {
    for (const { move, reason } of candidates) {
      if (alts.length >= 4) break;
      if (alts.some(item => item.name === move.name)) continue;
      if ((reasonCounts.get(reason) ?? 0) >= 2) continue;
      if (evalFn([...core, move]) < full * minShare) continue;
      const tag = machineLabel(move);
      alts.push({ name: move.name, reason, ...(tag ? { machine: tag } : {}) });
      reasonCounts.set(reason, (reasonCounts.get(reason) ?? 0) + 1);
    }
  };
  tryAdd(0.985);
  // If every extra attack slightly delays AUTO, still show practical coverage/utility alternatives.
  if (alts.length < 2) tryAdd(0.93);
  return { fillers, alts };
}

// Refines a Hunt moveset directly against the real scoreHunt simulation (groupFight), covering both
// early bands (critical for C/D Pokémon) and late bands (S/A/B), with memoization.
// Climb limits: rounds per start, and hunts per band shared between the starts.
const SEARCH_ROUNDS = 6;
const SEARCH_ANCHORS = 6;
function refineHuntMoveset(data, species, initialMoves, pool, plan, neutralStats, types, huntBandsList = null) {
  const fastLevels = new Set([50, 100, 150, 225, 275, 300, 450, 500]);
  const fastPlan = {
    bands: plan.bands.filter(band => fastLevels.has(band.level))
      .map(band => ({ ...band, hunts: band.hunts.slice(0, 2) })),
  };
  let searchPlan = fastPlan.bands.length ? fastPlan : plan;
  // With the band list, the search is anchored on the hunts that actually decide each band: the exact
  // winners (XP, ₽, balance) of the current moveset plus the top 2 candidates. The candidates alone are
  // often all out of reach and turned the search away from the best moves (Hariyama without Earthquake).
  const exactPlan = huntBandsList ? { bands: huntBandsList, exact: true } : null;
  const rowCache = new Map();
  const planAround = list => {
    const keys = list.filter(move => move.kind === 'damage').map(move => move.key);
    const exact = scoreHunt(data, species, keys, exactPlan, false, rowCache);
    const picked = pickHunts(list, types, neutralStats, huntBandsList);
    return {
      score: exact.score,
      plan: {
        bands: picked.bands.map((band, idx) => {
          const won = exact.bands[idx];
          const winners = [won?.xp?.target, won?.gold?.target, won?.balanced?.target].filter(Boolean);
          return { ...band, hunts: [...new Map([...winners, ...band.hunts.slice(0, 2)].map(item => [item.hunt.id, item])).values()] };
        }),
      },
    };
  };
  const fastOf = full => ({ bands: full.bands.filter(band => fastLevels.has(band.level)) });
  const cache = new Map();
  const evalFast = list => {
    const damage = list.filter(move => move.kind === 'damage');
    const id = damage.map(move => move.key).sort().join('|');
    if (!cache.has(id)) cache.set(id, scoreHunt(data, species, damage.map(move => move.key), searchPlan, false, rowCache).score);
    return cache.get(id);
  };
  const costOf = list => list.reduce((sum, move) => sum + (move.machineCost ?? 0), 0);
  const gcd = gcdFor(neutralStats.spe);
  const allDamage = pool.filter(move => move.kind === 'damage' && !move.fixed && !move.superFang && !move.needsSleep);
  const rankScore = move => move.power * move.stab * move.hits * move.accuracy * (move.critMult ?? 1) * move.pveMult
    * neutralStats[move.category === 'physical' ? 'atk' : 'spa'] / Math.max(gcd, move.cast, move.cooldown);
  const sorted = [...allDamage].sort((a, b) => rankScore(b) - rankScore(a));
  const areaBest = allDamage.filter(move => move.targets >= 1.5).sort((a, b) => rankScore(b) - rankScore(a));
  // The hardest single uses too: a move with a long cooldown ranks low per second, but a pack that falls in one
  // use less can be what opens a band (Fire Blast on Blissey, 2026-12-26).
  const useScore = move => rankScore(move) * Math.max(gcd, move.cast, move.cooldown);
  const hardest = [...allDamage].sort((a, b) => useScore(b) - useScore(a));
  const damagePool = [...new Set([...sorted.slice(0, 12), ...areaBest.slice(0, 6), ...hardest.slice(0, 6), ...allDamage.filter(move => move.airborne)])];

  // One hill climb: swaps, additions and removals of one move, on the hunts of searchPlan, re-anchored on the
  // winners of each new moveset. Returns the moveset with the best exact score it went through.
  const netOf = (list, score) => score * (1 - costOf(list));
  // Hunts that won a band for any moveset tried so far, by level: a moveset is also judged on hunts that only
  // other movesets had reached.
  const anchors = new Map();
  let allBands = false;
  const anchorOn = full => {
    for (const band of full.bands) {
      const known = anchors.get(band.level) ?? new Map();
      for (const target of band.hunts) if (known.size < SEARCH_ANCHORS) known.set(target.hunt.id, target);
      anchors.set(band.level, known);
    }
    searchPlan = { bands: (allBands ? full : fastOf(full)).bands.map(band => ({
      ...band, hunts: [...new Map([...band.hunts.map(item => [item.hunt.id, item]), ...anchors.get(band.level)]).values()],
    })) };
    cache.clear();
  };
  const climb = start => {
    let current = start;
    let around = exactPlan ? planAround(current) : null;
    let best = around ? { list: current, score: around.score, plan: around.plan } : null;
    if (around) anchorOn(around.plan);
    let bestScore = evalFast(current);
    for (let round = 0; round < SEARCH_ROUNDS; round++) {
      let improved = null;
      if (current.length > 1) {
        for (let i = 0; i < current.length; i++) {
          const trial = current.filter((_, idx) => idx !== i);
          const score = evalFast(trial);
          const savedCost = current[i].machineCost ?? 0;
          const needed = bestScore * (1 - savedCost + 0.002);
          if (score >= needed && (!improved || score > improved.score)) improved = { list: trial, score };
        }
      }
      const slots = current.length < 4 ? [current.length, ...current.map((_, i) => i)] : current.map((_, i) => i);
      for (const cand of damagePool) {
        if (current.includes(cand)) continue;
        for (const slot of slots) {
          const trial = slot === current.length ? [...current, cand] : current.map((m, i) => (i === slot ? cand : m));
          const extraCost = Math.max(0, costOf(trial) - costOf(current));
          const score = evalFast(trial);
          if (score > bestScore * (1 + extraCost + 0.005) && (!improved || score > improved.score)) improved = { list: trial, score };
        }
      }
      if (!improved) break;
      current = improved.list;
      bestScore = improved.score;
      if (exactPlan) {
        // Re-anchor on the new moveset's winners; keep the moveset with the best exact score.
        around = planAround(current);
        if (netOf(current, around.score) > netOf(best.list, best.score)) best = { list: current, score: around.score, plan: around.plan };
        anchorOn(around.plan);
        bestScore = evalFast(current);
      }
    }
    return best ?? { list: current, score: bestScore, plan: null };
  };

  const usable = initialMoves.filter(move => move.kind === 'damage' && !move.fixed && !move.superFang && !move.needsSleep);
  const starts = [usable.length ? usable : damagePool.slice(0, 1)];
  if (exactPlan) {
    // A single start stops at the nearest good moveset (2026-12-25: Starmie without Psychic scored 66.7 instead
    // of 77.1, and any small change of the rules moved tiers at random). The others: the strongest move of each
    // type, the strongest moves per second and per use, and the widest ones.
    const byType = [...new Map([...sorted].reverse().map(move => [move.type, move])).values()].sort((x, y) => rankScore(y) - rankScore(x));
    starts.push(byType.slice(0, 4), sorted.slice(0, 4), areaBest.slice(0, 4), hardest.slice(0, 4));
  }
  const tried = new Set();
  let best = null;
  const consider = start => {
    const id = start.map(move => move.key).sort().join('|');
    if (!start.length || tried.has(id)) return;
    tried.add(id);
    const found = climb(start);
    if (!best || netOf(found.list, found.score) > netOf(best.list, best.score)) best = found;
  };
  for (const start of starts) consider(start);
  // Once more from the winner, now on every band and judged on the hunts every start reached.
  if (exactPlan) { allBands = true; tried.clear(); consider(best.list); }
  let current = best.list;

  // Verify against the winners plan of the chosen moveset (exact winners + top candidates) before the exact final score.
  const finalPlan = best.plan ?? plan;
  const evalOn = huntPlan => list => scoreHunt(data, species, list.filter(move => move.kind === 'damage').map(move => move.key), huntPlan, false, rowCache).score;
  const fullEval = evalOn(finalPlan);
  // Whether a move (or a machine's 3%) is worth keeping is decided on the exact score when there is one.
  const dropEval = exactPlan ? evalOn(exactPlan) : fullEval;
  let dropScore = dropEval(current);
  for (let i = 0; i < current.length; i++) {
    if (current.length <= 1) break;
    const trial = current.filter((_, idx) => idx !== i);
    const score = dropEval(trial);
    const dropThreshold = current[i].machine ? dropScore * (1 - (current[i].machineCost ?? HM_MIN_GAIN)) : dropScore * 1.01;
    if (score >= dropThreshold) {
      current = trial;
      dropScore = score;
      i = -1;
    }
  }
  const fullScore = fullEval(current);

  // Pad to 4 moves without dropping the refined full-plan scoreHunt result.
  const fullCache = new Map();
  const cachedFull = list => {
    const damage = list.filter(move => move.kind === 'damage');
    const id = damage.map(move => move.key).sort().join('|');
    if (!fullCache.has(id)) fullCache.set(id, fullEval(damage));
    return fullCache.get(id);
  };
  const filled = fillSlots('pve', { moves: current, value: fullScore, uses: current.map(() => 1) },
    pool, neutralStats, types, finalPlan, cachedFull);
  return { moves: filled.moves, moveObjs: filled.moveObjs, score: filled.value };
}

// All eligible hunts define each ideal. The quick search models the principal wild Pokémon (including bulk and wildStarSign).
function huntBands(data) {
  const bands = HUNT_BANDS.map(band => ({ ...band, hunts: [], bestXp: 0, bestGold: 0 }));
  for (const hunt of data.hunts) {
    if (!HUNT_REGIONS.has(hunt.region) || hunt.mode || hunt.hand) continue;
    const recLv = displayLevel(hunt.region, hunt.recLv);
    const band = bands.find(({ level }) => recLv > level - 25 && recLv <= level);
    if (!band) continue;
    const table = huntTable(hunt);
    const slot = hunt.slots.find(entry => entry.on === table && entry.dex === hunt.main)
      ?? hunt.slots.filter(entry => entry.on === table).sort((a, b) => b.w - a.w)[0];
    const species = data.species[slot?.dex];
    if (!species) continue;
    const mid = Math.round((slot.lv[0] + slot.lv[1]) / 2);
    const level = displayLevel(hunt.region, mid);
    const spawn = spawnRate(data.config, packSize(hunt.recLv));
    const ceiling = huntCeiling(data, {}, hunt);
    const gold = hunt.goldPerKill;
    const goldCeiling = gold * spawn * 3600;
    const wildStar = data.config.wildStarSign?.[hunt.region] ?? 0;
    const wild = statsOf(data, species, level, STATS.map(() => WILD_IV), 0, false, wildStar);
    const bulk = data.overrides?.[hunt.id]?.bulk ?? 1;
    if (bulk !== 1) for (const key of ['hp', 'def', 'spd']) wild[key] = Math.max(1, Math.round(wild[key] * bulk));
    band.hunts.push({
      hunt, recLv, dex: species.id, types: species.types, wild, spawn,
      xp: ceiling / (spawn * 3600), gold, xpCeiling: ceiling, goldCeiling,
    });
    band.bestXp = Math.max(band.bestXp, ceiling);
    band.bestGold = Math.max(band.bestGold, goldCeiling);
  }
  return bands.filter(band => band.hunts.length).map(band => ({
    ...band,
    byXp: [...band.hunts].sort((a, b) => b.xpCeiling - a.xpCeiling),
    byGold: [...band.hunts].sort((a, b) => b.goldCeiling - a.goldCeiling),
  }));
}
// Type pairs of the hunts' main wild ones (Mega forms included), the most common first.
const STRONG_COUNT = 3;
function huntCombos(rows, hunts, megaForms = []) {
  const byId = new Map(rows.map(row => [row.id, row]));
  const megas = new Map(megaForms.map(mega => [mega.baseId + ':' + mega.form, mega]));
  const counts = new Map();
  for (const hunt of hunts) {
    const slot = hunt.slots?.find(entry => entry.dex === hunt.main);
    const species = (slot?.fm && megas.get(hunt.main + ':' + slot.fm)) || byId.get(hunt.main);
    if (!species?.types?.length) continue;
    const types = species.types.map(typeKey).sort();
    const key = types.join('/');
    counts.set(key, { types, hunts: (counts.get(key)?.hunts ?? 0) + 1 });
  }
  return [...counts.values()].sort((a, b) => b.hunts - a.hunts || a.types.join().localeCompare(b.types.join()));
}
// Approximate the two strongest attacks in rotation and prefer hunts that look viable.
// Keep candidates for both objectives even when the most lucrative hunt gives less XP.
function pickHunts(moves, types, stats, bands) {
  const damage = moves.filter(move => move.kind === 'damage' && !move.fixed && !move.superFang && !move.needsSleep);
  return {
    bands: bands.map(band => {
      const user = makeFighter(scaleStats(stats, band.level), [], types);
      user.level = band.level;
      const gcd = gcdFor(user.stats.spe, false, band.level);
      const ranked = band.hunts.map(hunt => {
        const foe = makeFighter(hunt.wild, [], hunt.types);
        let first = 0, second = 0, packDamage = 0;
        for (const move of damage) {
          const reach = move.huntHits;
          const hit = hitDamage(move, user, foe, 0) * move.accuracy * (reach > 1 ? AREA_FACTOR : 1);
          const dps = Math.min(hit, hunt.wild.hp) * reach / Math.max(gcd, move.cooldown, move.cast);
          if (dps > first) { second = first; first = dps; }
          else second = Math.max(second, dps);
          packDamage = Math.max(packDamage, hit * Math.min(1, reach / 3));
        }
        const rate = Math.min(hunt.spawn, (first + second) / hunt.wild.hp);
        const risk = Math.max(0.5, ...hunt.types.map(type => effectiveness(type, types)));
        const clear = Math.min(1, 2 * packDamage / hunt.wild.hp);
        const pace = rate * 3600 * clear / Math.max(1, Math.sqrt(risk));
        const safety = Math.min(Math.max(1, hunt.wild.hp) / Math.max(1, packDamage), 100) * Math.sqrt(risk);
        return { hunt, xp: pace * hunt.xp, gold: pace * hunt.gold, score: huntShare(band, hunt, pace), safety };
      });
      const combined = [...ranked].sort((a, b) => b.score - a.score);
      const xp = [...ranked].sort((a, b) => b.xp - a.xp);
      const gold = [...ranked].sort((a, b) => b.gold - a.gold);
      const safest = ranked.reduce((a, b) => b.safety < a.safety || (b.safety === a.safety && b.score > a.score) ? b : a);
      const candidates = new Set([combined[0], xp[0], gold[0], safest]);
      for (const row of combined) {
        if (candidates.size >= HUNT_CANDIDATES) break;
        candidates.add(row);
      }
      return { ...band, hunts: [...candidates].map(entry => entry.hunt) };
    }),
  };
}

// Smooth efficiency ramp for Hunt scoring: full credit up to 2.05 hits/kill, linear taper to 0 at 2.60,
// and 0 if the Pokémon dies or exceeds maxLoss (100% HP/min). Avoids binary cliff noise around 2.05 hits.
const HITS_FULL = 2.05;
const HITS_ZERO = 2.6;
// Headroom above the spawn cap (pedido do usuário, 2026-12-15: elétricos fracos como Plusle empatavam
// com Raikou, porque acima do ritmo de aparição a força a mais não contava). capacity ÷ spawn on a log
// scale: 1× (just keeps up) costs `weight` of the hunt's value, `full`× or more costs nothing. Estimated.
const HUNT_HEADROOM = { weight: 0.1, full: 6 };
function huntHeadroom(row) {
  const ratio = row.spawnHour > 0 ? row.capacityHour / row.spawnHour : 0;
  const share = clamp(0, 1, Math.log(Math.max(1, ratio)) / Math.log(HUNT_HEADROOM.full));
  return 1 - HUNT_HEADROOM.weight * (1 - share);
}
function huntEfficiency(row) {
  if (row.dies || row.lossMinute > 1 + 1e-9) return 0;
  const headroom = huntHeadroom(row);
  if (row.hits <= HITS_FULL) return headroom;
  if (row.hits >= HITS_ZERO) return 0;
  return headroom * (HITS_ZERO - row.hits) / (HITS_ZERO - HITS_FULL);
}

// rowCache: optional Map shared by the calls of one search; the same moveset against the same hunt comes back
// in many plans. Without trackMoves only.
function scoreHunt(data, species, moves, plan, trackMoves = false, rowCache = null) {
  const form = { id: species.id, base: species.stats, types: species.types.map(typeKey) };
  let value = 0;
  const movesKey = rowCache && [...moves].sort().join('|');
  const bands = plan.bands.map(band => {
    const mon = makeMon(data, { dex: form.id, level: band.level, moves, species: form });
    const evalOne = target => {
      const cacheKey = rowCache && band.level + ':' + target.hunt.id + ':' + movesKey;
      const known = rowCache?.get(cacheKey);
      if (known) return known;
      const result = evalFresh(target);
      rowCache?.set(cacheKey, result);
      return result;
    };
    const evalFresh = target => {
      const row = estimateHunt(data, mon, target.hunt, { trackMoves });
      const eff = huntEfficiency(row);
      const effXp = row.xpHour * eff;
      const effGold = Math.max(0, row.netGoldHour) * eff;
      const effMean = 0.5 * (effXp / band.bestXp + effGold / band.bestGold);
      return { ...row, target, viable: viable(row), eff, effXp, effGold, effMean };
    };
    let xp = null, gold = null, balanced = null;
    const rows = [];
    const consider = row => {
      rows.push(row);
      if (!(row.eff > 0)) return;
      if (!xp || row.effXp > xp.effXp) xp = row;
      if (!gold || row.effGold > gold.effGold) gold = row;
      if (!balanced || row.effMean > balanced.effMean) balanced = row;
    };
    if (plan.exact && band.byXp && band.byGold) {
      // Exact branch-and-bound over all eligible hunts in the band (guaranteed optimal XP and net Gold).
      const evaluated = new Map();
      const getRow = target => {
        let row = evaluated.get(target.hunt.id);
        if (!row) {
          row = evalOne(target);
          evaluated.set(target.hunt.id, row);
          consider(row);
        }
        return row;
      };
      for (const target of band.byXp) {
        if (xp && target.xpCeiling <= xp.effXp) break;
        getRow(target);
      }
      for (const target of band.byGold) {
        if (gold && target.goldCeiling <= gold.effGold) break;
        getRow(target);
      }
    } else {
      for (const target of band.hunts) consider(evalOne(target));
    }
    const fraction = 0.5 * ((xp?.effXp ?? 0) / band.bestXp + (gold?.effGold ?? 0) / band.bestGold);
    value += band.weight * fraction;
    return { lv: band.level, fraction, xp, gold, balanced, rows, gcd: gcdMs(data.config, mon.stats.spe, mon.lv) };
  });
  return { score: Math.round(1000 * value) / 10, bands };
}

function huntOptions(bands) {
  return bands.map(({ lv, xp, gold, balanced }) => ({
    lv, options: [...new Set([xp, gold, balanced].filter(Boolean))].map(row => ({
      hunt: row.hunt.name, region: row.hunt.region, recLv: row.target.recLv, dex: row.target.dex, types: row.target.types,
      kph: Math.round(row.killsHour), xph: Math.round(row.xpHour), gph: Math.round(row.goldHour),
      hits: Math.round(100 * row.hits) / 100, viable: row.viable,
    })),
  }));
}

function huntWhy(bands, tier) {
  const facts = [];
  const coverage = new Map();
  for (const { balanced } of bands) for (const [name, use] of balanced?.moveUses ?? []) {
    const entry = coverage.get(name) ?? { uses: 0, targets: 0 };
    entry.uses += use.uses;
    entry.targets += use.targets;
    coverage.set(name, entry);
  }
  const ranked = [...coverage].sort((a, b) => b[1].uses - a[1].uses);
  const area = ranked.find(([, entry]) => entry.targets / entry.uses >= 1.5);
  const fmt = value => value.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  if (area) facts.push(`${area[0]} acerta ${fmt(area[1].targets / area[1].uses)} alvos por uso, em média.`);
  const late = bands.at(-1);
  facts.push(`No Nv. ${late.lv}, um golpe a cada ${fmt(late.gcd / 1000)} s de intervalo base.`);
  const totalUses = ranked.reduce((sum, [, entry]) => sum + entry.uses, 0);
  if (ranked[1]?.[1].uses >= 0.2 * totalUses) facts.push(`Revezam: ${ranked[0][0]} e ${ranked[1][0]}.`);
  const fast = bands.filter(({ balanced }) => balanced?.killsHour >= balanced?.spawnHour * 0.95 && balanced.hits <= 1.05).length;
  if (fast) facts.push(`Quase no ritmo máximo, com 1 golpe por abate em ${fast} de ${bands.length} faixas.`);
  const worst = bands.reduce((out, band) => !out || band.fraction <= out.fraction ? band : out, null);
  if (tier === 'B' || !worst.balanced) {
    const reason = worst.balanced ? `rende ${fmt(Math.round(worst.fraction * 100))}% do ideal de XP e ₽.`
      : 'nenhuma das hunts testadas passa nos limites de golpes e vida.';
    facts.push(`Faixa mais fraca, Nv. ${worst.lv}: ${reason}`);
  } else {
    const xp = bands.reduce((a, b) => (b.xp?.xpHour ?? 0) > (a.xp?.xpHour ?? 0) ? b : a);
    const gold = bands.reduce((a, b) => (b.gold?.goldHour ?? 0) > (a.gold?.goldHour ?? 0) ? b : a);
    facts.push(`Melhor XP/h no Nv. ${xp.lv}. Melhor ₽/h no Nv. ${gold.lv}.`);
  }
  return facts;
}

function recommend(mode, base, pool, types, target = []) {
  const neutral = battleStats(base);
  const search = target;
  const searchPool = Array.isArray(target) ? pool : pool.filter(move => move.kind === 'damage');
  const searched = bestLoadout(mode, neutral, searchPool, types, 2, search);
  const best = searched.best;
  const alternatives = searched.alternatives;
  const simulate = SIMULATORS[mode];
  const physical = best.byCategory.physical ?? 0;
  const special = best.byCategory.special ?? 0;
  // Attack stats carrying at least 23% of the damage are never lowered by a nature and lead the IVs.
  const offense = [['atk', physical], ['spa', special]]
    .filter(([, amount]) => physical + special > 0 && amount >= 0.23 * (physical + special))
    .sort((a, b) => b[1] - a[1]).map(([stat]) => stat);

  // Sensitivity: which stats move the result the most (+10% each, like a nature).
  const gains = STATS.map(stat => {
    const boosted = { ...neutral, [stat]: Math.floor(neutral[stat] * 1.1) };
    return [stat, simulate(boosted, best.moves, types, search).value - searched.best.value];
  }).sort((a, b) => b[1] - a[1]);
  const topGain = gains[0][1];
  const sensitive = topGain > 0
    ? gains.filter(([, gain]) => gain > 0 && gain >= topGain * 0.3).map(([stat]) => stat)
    : [];
  const priority = [...new Set([...offense, ...sensitive])].slice(0, 4);

  const natureScores = NATURES.filter(nature => nature.up !== nature.down && !offense.includes(nature.down)).map(nature => {
    const stats = battleStats(base, nature);
    const value = Math.max(...alternatives.map(entry => simulate(stats, entry.moves, types, search).value));
    return { ...nature, value };
  }).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, 'en'));
  const natures = natureScores.slice(0, 3).map(nature => nature.name);
  // The shown moveset (backups included) and its own result: the score must match what is shown.
  const filled = fillSlots(mode, best, pool, neutral, types, target);
  const usesMap = new Map(best.moves.map((move, index) => [move.name, best.uses?.[index] ?? 0]));
  const fillerInfo = mode === 'pve' && !Array.isArray(target)
    ? { fillers: [], alts: [] }
    : analyzeFillers(mode, filled.moveObjs, pool, trial => simulate(neutral, trial, types, target).value, usesMap);

  const share = physical + special > 0 ? Math.max(physical, special) / (physical + special) : 0;
  const hasStatus = best.moves.some(move => move.kind !== 'damage');
  const role = physical + special === 0 ? 'support'
    : share >= 0.77 ? (physical >= special ? 'physical' : 'special') : 'mixed';
  return {
    value: filled.value, role, priority, natures, moves: filled.moves,
    ...(fillerInfo.fillers.length ? { fillers: fillerInfo.fillers } : {}),
    ...(fillerInfo.alts.length ? { alts: fillerInfo.alts } : {}),
    status: hasStatus,
  };
}

function lineageMoves(id, byId, predecessors) {
  const moves = new Map();
  const visited = new Set();
  function visit(dex) {
    if (visited.has(dex)) return;
    visited.add(dex);
    for (const move of byId.get(dex)?.moves ?? []) {
      if (!move.name || move.natural === false || (move.method && !['level', 'level-up'].includes(move.method))) continue;
      const key = moveKey(move);
      if (!moves.has(key)) moves.set(key, move);
    }
    for (const parent of predecessors.get(dex) ?? []) if (inheritsFrom(dex, parent)) visit(parent);
  }
  visit(id);
  return Array.from(moves.values());
}

// Compares Smogon's Gen 3 sets with the natural move pool: a set only helps as much as it can be built.
function competitiveReference(dex, pool, competitive) {
  const entry = competitive?.species?.[dex];
  if (!entry) return null;
  const override = ABILITY_TIER_OVERRIDES[dex];
  const tier = override?.tier ?? entry.tier;
  const available = new Set(pool.map(move => normalizeName(move.name)));
  let bestSet = null;
  for (const set of entry.sets ?? []) {
    const covered = set.slots.filter(options => options.some(option => available.has(option))).length;
    const coverage = covered / set.slots.length;
    const priority = set.generation >= 3 ? 1 : 0.9;
    if (!bestSet || coverage * priority > bestSet.coverage * bestSet.priority) {
      bestSet = { ...set, covered, coverage, priority };
    }
  }
  let randomCoverage = null;
  if (entry.randomMoves?.length) {
    randomCoverage = entry.randomMoves.filter(move => available.has(move)).length / entry.randomMoves.length;
  }
  const coverage = bestSet ? bestSet.coverage : randomCoverage ?? 0.5;
  const tierPoints = TIER_POINTS[tier] ?? 35;
  const levelPoints = entry.randomLevel ? clamp(0, 100, (100 - entry.randomLevel) / 30 * 100) : null;
  const strength = levelPoints === null || override ? tierPoints : 0.6 * tierPoints + 0.4 * levelPoints;
  const missing = bestSet
    ? bestSet.slots.map((options, index) => options.some(option => available.has(option)) ? null : bestSet.labels[index]).filter(Boolean)
    : [];
  return {
    tier: tier ?? null, ...(override ? { tierNote: override.reason } : {}),
    points: Math.round(strength * (0.4 + 0.6 * coverage) * 10) / 10,
    coverage: Math.round(coverage * 100) / 100,
    ...(bestSet ? { set: bestSet.name, format: bestSet.format, generation: bestSet.generation,
      covered: bestSet.covered, slots: bestSet.slots.length, missing } : {}),
  };
}

function speciesProfile(species, pool, competitiveDex, competitive, rules = {}) {
  if (!STATS.every(stat => Number.isFinite(species.stats?.[stat]) && species.stats[stat] > 0)
      || !Array.isArray(species.types) || !species.types.length || !pool.length) return null;
  const types = species.types.map(typeKey);
  const typeSet = new Set(types);
  const moves = pool.map(move => classify(move, typeSet, rules)).filter(Boolean);
  const reference = competitiveDex ? competitiveReference(competitiveDex, pool, competitive) : null;
  if (!moves.some(move => move.kind === 'damage' && !move.fixed && !move.superFang)) {
    // Transform, Sketch, Counter or Present only: nothing the simulators can measure.
    const names = pool.filter(move => move.implemented !== false && !move.manualOnly).map(move => move.name).slice(0, 4);
    const empty = { value: 0, role: 'support', priority: ['hp', 'def', 'spd'], natures: [], moves: names, status: true };
    return {
      id: species.id, name: species.name, types: species.types, stats: species.stats, unmeasured: true,
      pve: { ...empty, kph: 0 }, pvp: { ...empty, duel: 0, ...(reference ? { smogon: reference } : {}) }, boss: { ...empty, dps: 0 },
      ...(species.baseId ? { baseId: species.baseId, isMega: true } : {}),
    };
  }

  const huntStats = battleStats(species.stats);
  const searchPlan = rules.huntBands?.length ? pickHunts(moves, types, huntStats, rules.huntBands) : null;
  const pve = recommend('pve', species.stats, moves, types, searchPlan ?? []);
  let plan = null;
  let huntResult = null;
  if (searchPlan) {
    const initial = pve.moves.map(name => moves.find(move => move.name === name)).filter(Boolean);
    const refined = refineHuntMoveset(rules.huntData, species, initial, moves, searchPlan, huntStats, types, rules.huntBands);
    pve.moves = refined.moves;
    const shown = refined.moveObjs;
    plan = { bands: rules.huntBands, exact: true };
    huntResult = scoreHunt(rules.huntData, species, shown.map(move => move.key), plan, true);
    pve.score = huntResult.score;
    pve.levels = huntOptions(huntResult.bands);
    const usesByName = new Map();
    for (const band of huntResult.bands) {
      for (const [name, use] of band.balanced?.moveUses ?? []) usesByName.set(name, (usesByName.get(name) ?? 0) + use.uses);
    }
    // For filler analysis, test the exact winning hunts of each band merged with top 2 picked candidates (fast & accurate).
    const picked = pickHunts(shown, types, huntStats, rules.huntBands);
    const fillerPlan = {
      bands: picked.bands.map((band, idx) => {
        const winners = [huntResult.bands[idx].xp?.target, huntResult.bands[idx].gold?.target, huntResult.bands[idx].balanced?.target].filter(Boolean);
        const merged = [...new Map([...winners, ...band.hunts.slice(0, 2)].map(item => [item.hunt.id, item])).values()];
        return { ...band, hunts: merged };
      }),
    };
    const fillerInfo = analyzeFillers('pve', shown, moves,
      trial => scoreHunt(rules.huntData, species, trial.map(move => move.key), fillerPlan).score, usesByName);
    if (fillerInfo.fillers.length) pve.fillers = fillerInfo.fillers;
    if (fillerInfo.alts.length) pve.alts = fillerInfo.alts;
  }
  // "Forte contra" (pedido do usuário, 2026-12-03): the type pairs of real hunt wild ones that the shown
  // hunt moveset hits 4×, the most common in the hunts first.
  if (rules.huntCombos) {
    const attacks = pve.moves.map(name => moves.find(move => move.name === name))
      .filter(move => move?.kind === 'damage' && !move.fixed && !move.superFang).map(move => move.type);
    pve.strong = rules.huntCombos
      .filter(combo => combo.types.length > 1 && attacks.some(type => effectiveness(type, combo.types) >= 4))
      .slice(0, STRONG_COUNT).map(combo => combo.types);
  }
  const pvp = recommend('pvp', species.stats, moves, types);
  // Boss (decisão do usuário, 2026-12-02): no move that costs HP (Belly Drum) until the model has a way
  // to heal it back (a teammate that heals, or the user healing itself); in the Invasão Lendária potions
  // do not work, and the boss fight does not simulate HP.
  const bossPool = moves.filter(move => !move.hpCost);
  const boss = recommend('boss', species.stats, bossPool, types);
  // Against each legendary boss (rules.bosses): its own moveset search, without the nature and IV
  // sensitivity (those stay the general boss ones).
  if (rules.bosses) {
    const neutral = battleStats(species.stats);
    boss.vs = Object.fromEntries(rules.bosses.map(({ id, target }) => {
      const searched = bestLoadout('boss', neutral, bossPool, types, 2, target);
      const filled = fillSlots('boss', searched.best, bossPool, neutral, types, target);
      return [id, { dps: filled.value, moves: filled.moves }];
    }));
  }
  // Moves that come only from an HM or a TM for this species (a level-up move with the same name is not one).
  const machineNames = new Set(moves.filter(move => move.machine).map(move => move.name));
  pve.machine = pve.moves.filter(name => machineNames.has(name));
  pvp.machine = pvp.moves.filter(name => machineNames.has(name));
  boss.machine = boss.moves.filter(name => machineNames.has(name));
  for (const versus of Object.values(boss.vs ?? {})) versus.machine = versus.moves.filter(name => machineNames.has(name));
  // Warnings shown with the moveset (decisão do usuário, 2026-12-02): Belly Drum stays in the hunt list,
  // but the hunt does not simulate HP, and each use costs half of it.
  for (const [mode, build] of [['pve', pve], ['pvp', pvp], ['boss', boss]]) {
    const warn = moves.filter(move => move.hpCost && build.moves.includes(move.name)).map(move => mode === 'pve'
      ? `${move.name} gasta ${Math.round(move.hpCost * 100)}% da vida a cada uso (recarga de ${move.cooldown} s; o Ataque fica no máximo por ${STAGE_SECONDS} s). Na caça, conte com poções a cada uso.`
      : mode === 'boss'
        ? `${move.name} gasta ${Math.round(move.hpCost * 100)}% da vida a cada uso, e na Invasão Lendária as poções não funcionam.`
        : `${move.name} gasta ${Math.round(move.hpCost * 100)}% da vida a cada uso; na luta, só rende com a vida acima da metade.`);
    // Fewer than 4 moves: only when the species has nothing else free to use (fillSlots fills every slot).
    if (build.moves.length < 4) {
      const count = build.moves.length === 1 ? '1 golpe' : `${build.moves.length} golpes`;
      warn.push(`Só ${count}: a espécie não tem outros golpes por nível (HMs e TMs só entram quando rendem).`);
    }
    if (warn.length) build.warn = warn;
  }
  return {
    id: species.id, name: species.name, types: species.types, stats: species.stats,
    // keepPools: every move the species can use (keys), for build-reference.mjs.
    ...(rules.keepPools ? { pool: moves.map(move => move.key) } : {}),
    pve: Object.defineProperties({ ...pve, ...(!plan ? { kph: Math.round(pve.value) } : {}) }, {
      plan: { value: plan }, huntResult: { value: huntResult },
    }),
    pvp: { ...pvp, duel: Math.round(pvp.value * 10) / 10, ...(reference ? { smogon: reference } : {}) },
    boss: { ...boss, dps: Math.round(boss.value * 10) / 10 },
    ...(species.baseId ? { baseId: species.baseId, isMega: true } : {}),
  };
}

const pvp_unmeasured = 'Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero.';
const ROLE_NAMES = { physical: 'físico', special: 'especial', mixed: 'misto', support: 'de suporte' };

function quantile(sorted, share) {
  if (!sorted.length) return 0;
  const index = clamp(0, sorted.length - 1, Math.floor(share * (sorted.length - 1)));
  return sorted[index];
}

function finishScores(profiles) {
  const normal = profiles.filter(profile => !profile.isMega && !LEGENDARY_DEX.has(Number(profile.id)));
  const topKph = Math.max(1, ...normal.map(profile => profile.pve.kph ?? 0));
  const topBoss = Math.max(...normal.map(profile => profile.boss.dps));
  for (const profile of profiles) {
    profile.pve.score ??= Math.round(1000 * (profile.pve.kph ?? 0) / topKph) / 10;
    profile.boss.score = Math.round(1000 * profile.boss.dps / topBoss) / 10;
    const smogon = profile.pvp.smogon?.points;
    profile.pvp.score = Math.round((smogon === undefined ? profile.pvp.duel
      : PVP_DUEL_WEIGHT * profile.pvp.duel + (1 - PVP_DUEL_WEIGHT) * smogon) * 10) / 10;
    // General list (pedido do usuário, 2026-12-03): the average of the three scores, equal weights.
    profile.general = { score: Math.round((profile.pve.score + profile.boss.score + profile.pvp.score) / 3 * 10) / 10 };
  }
  const thresholds = {};
  // Each legendary boss: 100 = the normal species with the most damage against it; tiers by percentile.
  const bossIds = Object.keys(normal.find(profile => profile.boss.vs)?.boss.vs ?? {});
  if (bossIds.length) thresholds.bossVs = {};
  for (const id of bossIds) {
    const top = Math.max(...normal.map(profile => profile.boss.vs?.[id]?.dps ?? 0));
    for (const profile of profiles) {
      const versus = profile.boss.vs?.[id];
      if (versus) versus.score = Math.round(1000 * versus.dps / top) / 10;
    }
    const scores = normal.map(profile => profile.boss.vs?.[id]?.score ?? 0).sort((a, b) => b - a);
    const cut = Object.fromEntries(Object.entries(tierShares).map(([tier, share]) => [tier, quantile(scores, share)]));
    cut.D = 0;
    thresholds.bossVs[id] = cut;
    for (const profile of profiles) {
      const versus = profile.boss.vs?.[id];
      if (versus) {
        versus.tier = ['S', 'A', 'B', 'C'].find(tier => versus.score >= cut[tier]) ?? 'D';
        versus.dps = Math.round(versus.dps * 10) / 10;
      }
    }
  }
  for (const mode of ['pve', 'pvp', 'boss', 'general']) {
    const scores = normal.map(profile => profile[mode].score).sort((a, b) => b - a);
    thresholds[mode] = Object.fromEntries(Object.entries(tierShares)
      .map(([tier, share]) => [tier, quantile(scores, share)]));
    thresholds[mode].D = 0;
    for (const profile of profiles) {
      const score = profile[mode].score;
      profile[mode].tier = ['S', 'A', 'B', 'C'].find(tier => score >= thresholds[mode][tier]) ?? 'D';
    }
  }
  for (const profile of profiles) {
    const pve = profile.pve;
    if (profile.unmeasured) {
      pve.note = pvp_unmeasured;
      profile.pvp.note = pvp_unmeasured;
      profile.boss.note = pvp_unmeasured;
      delete pve.value;
      delete profile.pvp.value;
      delete profile.boss.value;
      continue;
    }
    if (pve.levels) {
      pve.note = 'XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.';
      if (['S', 'A', 'B'].includes(pve.tier)) pve.why = huntWhy(pve.huntResult.bands, pve.tier);
    } else pve.note = `Abates estimados por hora na caça: ${pve.kph.toLocaleString('pt-BR')} (no máximo ${Math.round(SPAWN_PER_SECOND * 3600).toLocaleString('pt-BR')}, o ritmo em que os selvagens aparecem)`
      + (pve.status ? ', com golpe de reforço mantido ativo.' : '.')
      + (pve.role === 'mixed' ? ' Usa dano físico e especial.' : '');
    const boss = profile.boss;
    boss.note = `Dano estimado por segundo contra um alvo só (boss): ${boss.dps.toLocaleString('pt-BR')}`
      + (boss.status ? ', com golpe de reforço mantido ativo.' : '.');
    const pvp = profile.pvp;
    const smogon = pvp.smogon;
    let note = `Duelo de referência: ${pvp.duel.toLocaleString('pt-BR')}/100 (perfil ${ROLE_NAMES[pvp.role]}).`;
    if (smogon) {
      const genLabel = `Gen ${smogon.generation ?? (Number(profile.id) > LAST_OLD_DEX ? 4 : 3)}`;
      note += ` ${genLabel}: ${smogon.tier ?? 'sem tier'}${smogon.tierNote ? ` (${smogon.tierNote})` : ''}`;
      if (smogon.set) {
        note += `; set "${smogon.set}" com ${smogon.covered}/${smogon.slots} golpes por nível`
          + (smogon.missing.length ? ` (faltam ${smogon.missing.join(', ')})` : '');
      }
      note += '.';
    }
    pvp.note = note;
    for (const mode of [pve, pvp, boss]) {
      delete mode.value;
    }
  }
  return thresholds;
}

// machines: optional HM/TM entries ({ move, dex }) whose moves join the pool of compatible species.
// focusPunchFails: Focus Punch fails when hit during its concentration (used by the TM list).
// exclude: move keys left out of every pool; only: profile ids to build (both used to price a move:
// the same Pokémon with and without it, see build-reference.mjs). With only, tiers are not meaningful.
// The typical hunt wild for the hunt score: the median HP and defenses of the main species of the hardest
// hunts a level-LEVEL Pokémon would farm (recommended level from 2 below to 8 above: the XP of a knockout
// grows with the wild one's level, so a Pokémon that keeps up goes as high as it can), mid level, IVs 15.
export function typicalWild(rows, hunts) {
  const byId = new Map(rows.map(row => [row.id, row]));
  const picked = [];
  for (const hunt of hunts ?? []) {
    if (!(hunt.recLv >= LEVEL - 2 && hunt.recLv <= LEVEL + 8)) continue;
    const main = byId.get(hunt.main);
    const slot = hunt.slots?.find(entry => entry.dex === hunt.main);
    if (!main?.stats || !slot?.lv) continue;
    const level = Math.round((slot.lv[0] + slot.lv[1]) / 2);
    const stat = base => Math.floor((2 * base + 15) * level / 100);
    picked.push({ hp: stat(main.stats.hp) + level + 10, def: stat(main.stats.def) + 5, spd: stat(main.stats.spd) + 5 });
  }
  if (picked.length < 5) return DEFAULT_WILD;
  const median = key => { const sorted = picked.map(entry => entry[key]).sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)]; };
  return { hp: median('hp'), def: median('def'), spd: median('spd'), hunts: picked.length };
}

// bosses: the legendary bosses (snapshot.bosses, { id, dex }); each profile gets boss.vs[id] (moveset,
// damage per second, score and tier against that boss). Only the page uses it (slow: one search per boss).
// Everything one species profile needs (rules, move pools). Sets huntWild, the wild one of the quick search.
function guideSetup(rows, { megaForms = [], competitive = null, machines = [], focusPunchFails = false, exclude = null, keepPools = false, snapshot = null, hunts = snapshot?.hunts ?? null, huntData = snapshot ? buildHuntData(snapshot, CHART) : null, bosses = null } = {}) {
  useArenaRules(snapshot?.league?.arena);
  const rules = { focusPunchFails, keepPools, huntData, huntBands: huntData ? huntBands(huntData) : null,
    huntCombos: hunts ? huntCombos(rows, hunts, megaForms) : null,
    bosses: bosses ? bosses.map(boss => ({ id: boss.id, target: bossTarget(rows.find(row => row.id === boss.dex)) })) : null };
  huntWild = hunts ? typicalWild(rows, hunts) : DEFAULT_WILD;
  const machineMoves = dex => machines.filter(entry => entry.dex.includes(Number(dex)))
    .map(entry => ({
      ...entry.move, level: 0,
      machine: entry.mini ? 'mini' : (entry.item?.startsWith('hm-') ? 'hm' : 'tm'),
      machineCost: entry.mini ? MINI_TM_MIN_GAIN : HM_MIN_GAIN,
    }));
  const byId = new Map(rows.map(row => [row.id, row]));
  if (byId.size !== rows.length) throw new Error('A Poképédia retornou números de Pokédex duplicados.');
  const predecessors = new Map();
  for (const species of rows) {
    for (const evolution of species.evolutions ?? []) {
      const parents = predecessors.get(evolution) ?? [];
      parents.push(species.id);
      predecessors.set(evolution, parents);
    }
  }
  const poolFor = dex => {
    const pool = lineageMoves(dex, byId, predecessors);
    const known = new Set(pool.map(move => move.key));
    const all = [...pool, ...machineMoves(dex).filter(move => !known.has(move.key))];
    return exclude ? all.filter(move => !exclude.has(move.key)) : all;
  };
  const normalProfile = id => {
    const row = byId.get(id);
    return (row && speciesProfile(row, poolFor(id), id, competitive, rules)) || null;
  };
  // Megas did not exist in Gen 3 Smogon; do not penalize them by inheriting the base form's Gen 3 tier.
  const megaProfile = mega => (mega.movesFromBase && byId.has(mega.baseId)
    && speciesProfile(mega, poolFor(mega.baseId), null, competitive, rules)) || null;
  return { byId, normalProfile, megaProfile };
}

// Final species of each line (what the lists rank), in Pokédex order of the rows.
function finalSpecies(rows) {
  const byId = new Map(rows.map(row => [row.id, row]));
  const memo = new Map();
  const path = new Set();
  function finalIds(id) {
    if (memo.has(id)) return memo.get(id);
    if (path.has(id)) throw new Error('A Poképédia retornou um ciclo de evoluções no número ' + id + '.');
    const species = byId.get(id);
    if (!species) return [id];
    path.add(id);
    const evolutions = species.evolutions ?? [];
    const finals = evolutions.length ? [...new Set(evolutions.flatMap(finalIds))] : [id];
    path.delete(id);
    memo.set(id, finals);
    return finals;
  }
  const species = Object.fromEntries(rows.map(row => [row.id, { name: row.name, finals: finalIds(row.id) }]));
  return { species, finalDex: new Set(Object.values(species).flatMap(row => row.finals)) };
}

// Ids buildGuide profiles (final species, then Megas), for splitting the work (scripts/guide-parallel.mjs).
export function guideProfileIds(rows, { megaForms = [] } = {}) {
  return [...finalSpecies(rows).finalDex].map(String).concat(megaForms.map(mega => String(mega.id)));
}

// Profiles of chosen ids, not finished (no scores or tiers); buildGuide's precomputed takes them back.
// Returns a function, so a worker prepares the rules once and profiles one id at a time.
export function guideProfiler(rows, options) {
  const setup = guideSetup(rows, options);
  const megas = new Map((options.megaForms ?? []).map(mega => [String(mega.id), mega]));
  return ids => {
    const out = {};
    for (const id of ids) out[id] = megas.has(String(id)) ? setup.megaProfile(megas.get(String(id))) : setup.normalProfile(Number(id));
    return out;
  };
}

// precomputed: {id: profile or null} from guideProfiler (other processes); the rest is computed here.
export function buildGuide(rows, options = {}) {
  const { megaForms = [], competitive = null, only = null, precomputed = null } = options;
  const setup = guideSetup(rows, options);
  const fromCache = id => (precomputed && id in precomputed ? precomputed[id] : undefined);
  const { species, finalDex } = finalSpecies(rows);
  const profiles = {};
  const missingProfiles = [];
  for (const id of finalDex) {
    if (only && !only.has(String(id))) continue;
    const cached = fromCache(String(id));
    const profile = cached !== undefined ? cached : setup.normalProfile(id);
    if (profile) profiles[id] = profile;
    else missingProfiles.push(id);
  }

  const variantsByBase = new Map();
  for (const mega of megaForms) {
    if (only && !only.has(String(mega.id))) continue;
    const cached = fromCache(String(mega.id));
    const profile = cached !== undefined ? cached : setup.megaProfile(mega);
    if (!profile) {
      missingProfiles.push(mega.id);
      continue;
    }
    profiles[mega.id] = profile;
    const variants = variantsByBase.get(mega.baseId) ?? [];
    variants.push(mega.id);
    variantsByBase.set(mega.baseId, variants);
  }

  for (const row of Object.values(species)) {
    const variants = row.finals.flatMap(id => variantsByBase.get(id) ?? []);
    if (variants.length) row.variants = variants;
  }
  const tierThresholds = finishScores(Object.values(profiles));
  return {
    sourceUrl, competitiveSources: competitive?.sources ?? null,
    tierThresholds, species, profiles, missingProfiles, huntWild,
  };
}

// Simulators for auditar-tierlist.mjs (looks for moves that add far more together than alone).
export const INTERNALS = { simulatePve, simulatePvp, simulateBoss, scoreHunt, huntBands, classify, typeKey, CHART };

export const LEAGUE_COMBAT = {
  classify, makeFighter, rng, stage, stageMult, accuracyMult, applyEffect, majorActive, isBoost,
  boostActive, markBoost, underWeather, helpsInWeather, hitDamage, effectiveness, gcdFor, STATUS,
};

// Model constants, listed in referencia/ by build-reference.mjs.
export const MODEL = {
  GCD, RECHARGE_SECONDS, AREA_FACTOR, PACK_SIZE, PACK_SPREAD_TILES,
  DODGE_MIN_CAST, DODGE_PER_SECOND, DODGE_MAX, DODGE_SOFTEN, INCOMING_DODGE, INCOMING_DODGE_MELEE,
  STEP_SECONDS, KITE_MAX, KITE_FAST, PVP_DISTANCE, PROTECT_RETRY_SECONDS, PROTECT_RETRY_FAIL,
  CONFUSION_FAIL: STATUS.conf.selfHit, CONFUSION_SECONDS: 4, CRASH_HP: 1 / 8,
  MIN_ACT_SECONDS, MAIN_STAT_RATIO, PVP_DUEL_WEIGHT, WILD_ATTACK_SECONDS, HM_MIN_GAIN, NEW_TYPE_BONUS,
  PVE_SECONDS, DUEL_SECONDS, OPPONENT_POWER, tierShares,
  HUNT_STANDING, HUNT_HEADROOM, SPAWN_PER_SECOND, PACE_SOFT, DAMAGE_ROLL, BOSS_SECONDS, HUNT_BANDS, HUNT_CANDIDATES, HUNT_SEARCH_SECONDS, WILD_IV,
};
