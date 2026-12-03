// Hunt suggestion (pedido do usuário, 2026-12-02): the user's own Pokémon (species, level, nature,
// IVs, shiny, 4 moves) against every hunt of the game, with the formulas of the game's own "Caças"
// page (Mecânicas → Caças, function OMe/G3 in main-*.js, read 2026-12-02; see referencia/caca-do-jogo.md).
//
// No imports and no Node APIs: build-tierlist-page.mjs inlines this file into tierlist.html (the
// "export" keywords are stripped there), and the same code runs in Node for tests. No backticks or
// template strings in this file: it is pasted inside the page's template literal.
//
// data = {
//   species: {id: {name, types, base:{hp,atk,def,spa,spd,spe}, expYield, learn:[[level, moveKey]]}},
//   moves: {key: {name, type, category, power, accuracy, cd, cast, shape, dodge, effect, alwaysHits}},
//   hunts: [{id, region, name, recLv, main, slots:[{dex, lv:[a,b], w, on}]}],
//   chart: {attackType: {double:[], half:[], zero:[]}},
//   config: {gcd:{base,min,max} (ms), dmgScale, areaFactor, dodgeSoften, packFrom, shinyStats,
//            koExpMult, koExpCut:{dex: mult}, koExpFloor:{region: xp}, veteran:{perLevels, bonus, max}},
//   overrides: {huntId: {bulk, xp:{dex: mult}}}   (optional, per-hunt tweaks of the game)
// }

export const NATURES = ['Hardy', 'Lonely', 'Brave', 'Adamant', 'Naughty', 'Bold', 'Docile', 'Relaxed', 'Impish',
  'Lax', 'Timid', 'Hasty', 'Serious', 'Jolly', 'Naive', 'Modest', 'Mild', 'Quiet', 'Bashful', 'Rash', 'Calm',
  'Gentle', 'Sassy', 'Careful', 'Quirky'];
// Nature index n raises NATURE_STATS[floor(n / 5)] and lowers NATURE_STATS[n % 5] (the game's Br).
const NATURE_STATS = ['atk', 'def', 'spe', 'spa', 'spd'];
// The game's constants of the estimate (wc and SN in main-*.js).
export const ESTIMATE = {
  setupS: 1.4, perTtk: 1.2, floorS: 1.8, floorPackS: 2.6, areaTargets: 0.65,
  mob: [1, 1, 1.35, 3, 4.4, 5.6, 5.2],      // incoming damage multiplier by pack size
  maxTtkS: 14, maxHurt: 0.25,               // the game only suggests hunts within these
  above: 8,                                 // and at most 8 levels above the Pokémon
  calmGap: 1, mobGap: 20,                   // wild ones at least this many levels below (no pack / pack)
  rand: 92.5,                               // average damage roll
  // Real pace (not the game's page): knockouts are capped by how fast wild ones appear. The two rates are
  // blended with a soft minimum, (spawn^-p + capacity^-p)^(-1/p), p fitted to the user's Tyranitar at Burned
  // Tower (2026-12-02): capacity ~5,300 an hour, 2,929 knockouts an hour measured of 3,000 spawned.
  paceSoft: 4,
};
// Hoenn levels are shown remapped (Fr in selectStyle-*.js): 175–275 → 200–300.
const HOENN = { from: 175, to: 275, low: 200, high: 300 };
const AREA_SHAPES = new Set(['cone', 'circle', 'area', 'beam']);
const HITS = { EFFECT_MULTI_HIT: 3, EFFECT_DOUBLE_HIT: 2, EFFECT_TWINEEDLE: 2, EFFECT_TRIPLE_KICK: 3 };
const HIGH_CRIT = new Set(['EFFECT_HIGH_CRITICAL', 'EFFECT_RAZOR_WIND', 'EFFECT_SKY_ATTACK', 'EFFECT_BLAZE_KICK', 'EFFECT_POISON_TAIL']);

const clamp = (min, max, value) => Math.max(min, Math.min(max, value));

export function displayLevel(region, level) {
  return region !== 'hoenn' ? level : Math.round(HOENN.low + (level - HOENN.from) * (HOENN.high - HOENN.low) / (HOENN.to - HOENN.from));
}

// IV class bonus (j1): all six IVs summing 186 (all 31) give +5%; from 163 up, a linear part of it.
function ivBonus(ivs) {
  if (!ivs || ivs.length !== 6) return 1;
  const sum = ivs.reduce((total, value) => total + clamp(0, 31, Math.floor(value || 0)), 0);
  return sum >= 186 ? 1.05 : sum >= 163 ? 1 + 0.025 * (sum - 163) / 22 : 1;
}

// Stats at a level (z1): Gen 3 formula without EVs, nature ±10%, times the shiny multiplier and the IV bonus.
export function statsOf(data, species, level, ivs, nature = 0, shiny = false) {
  const base = species.base;
  const mult = Math.max(shiny ? data.config.shinyStats : 1, 1) * ivBonus(ivs);
  const up = NATURE_STATS[Math.floor(nature / 5)];
  const down = NATURE_STATS[nature % 5];
  const stat = (value, iv, key) => {
    const raw = Math.floor((2 * value + iv) * level / 100) + 5;
    return up === down ? raw : Math.floor(raw * (key === up ? 1.1 : key === down ? 0.9 : 1));
  };
  return {
    hp: species.id === 292 ? 1 : Math.floor((Math.floor((2 * base.hp + ivs[0]) * level / 100) + level + 10) * mult),
    atk: Math.floor(stat(base.atk, ivs[1], 'atk') * mult),
    def: Math.floor(stat(base.def, ivs[2], 'def') * mult),
    spa: Math.floor(stat(base.spa, ivs[3], 'spa') * mult),
    spd: Math.floor(stat(base.spd, ivs[4], 'spd') * mult),
    spe: Math.floor(stat(base.spe, ivs[5], 'spe') * mult),
  };
}

// Interval between moves (Ny), in ms.
export function gcdMs(config, speed, level) {
  const { base, min, max } = config.gcd;
  return Math.round(clamp(min, max, base * Math.sqrt((1.75 * level + 5) / Math.max(1, speed))));
}

function effectiveness(chart, type, defenders) {
  const row = chart[type];
  if (!row) return 1;
  let total = 1;
  for (const defender of new Set(defenders)) {
    total *= row.double?.includes(defender) ? 2 : row.half?.includes(defender) ? 0.5 : row.zero?.includes(defender) ? 0 : 1;
  }
  return total;
}

// Damage of one hit (Ly + J1): Gen 3 formula, STAB, type, average roll, × dmgScale, area and pack factors.
export function hitDamage(data, move, attacker, defender, { pack = 1, targets = 1, rand = ESTIMATE.rand } = {}) {
  const eff = effectiveness(data.chart, move.type, defender.types);
  if (eff === 0) return 0;
  const scale = data.config.dmgScale * (targets >= 2 ? data.config.areaFactor : 1) * pack;
  if (move.effect === 'EFFECT_LEVEL_DAMAGE') return Math.max(1, Math.round(attacker.lv * scale));
  if (move.effect === 'EFFECT_DRAGON_RAGE') return Math.max(1, Math.round(40 * scale));
  if (move.effect === 'EFFECT_SONICBOOM') return Math.max(1, Math.round(20 * scale));
  const power = move.power ?? 0;
  if (power <= 0) return 0;
  const special = move.category === 'special';
  const attack = special ? attacker.stats.spa : attacker.stats.atk;
  let defense = Math.max(1, special ? defender.stats.spd : defender.stats.def);
  if (move.effect === 'EFFECT_EXPLOSION') defense = Math.max(1, Math.floor(defense / 2));
  let damage = Math.floor(Math.floor(Math.floor(2 * attacker.lv / 5 + 2) * power * attack / defense) / 50) + 2;
  if (attacker.types.includes(move.type)) damage = Math.floor(damage * 1.5);
  damage = Math.floor(damage * eff);
  damage = Math.floor(damage * rand / 100);
  damage = Math.max(1, damage);
  return Math.max(1, Math.round(damage * scale));
}

// Chance to land (Py): accuracy, with the miss chance halved for moves that mark the ground.
function landChance(data, move) {
  if (!move.accuracy || move.alwaysHits) return 1;
  const accuracy = move.accuracy / 100;
  return clamp(0, 1, move.dodge ? 1 - (1 - accuracy) * data.config.dodgeSoften : accuracy);
}
const critBonus = move => 1 / (HIGH_CRIT.has(move.effect) ? 8 : 16);

// Sustained damage per second (G3): the strongest move as often as its cooldown lets it, the next one in
// the time left, and so on, filling one move per interval.
export function sustainedDps(data, attacker, defender, moveKeys, { pack = 1, area = false, blows = true } = {}) {
  const gcd = gcdMs(data.config, attacker.stats.spe, attacker.lv);
  const rows = moveKeys.map(key => data.moves[key]).filter(move => move && (move.power > 0 || ['EFFECT_LEVEL_DAMAGE', 'EFFECT_DRAGON_RAGE', 'EFFECT_SONICBOOM'].includes(move.effect))
    && (!area || AREA_SHAPES.has(move.shape)))
    .map(move => ({
      move,
      damage: hitDamage(data, move, attacker, defender, { pack, targets: area ? 2 : 1 }) * landChance(data, move)
        * (1 + critBonus(move)) * (blows ? HITS[move.effect] ?? 1 : 1),
      cooldown: Math.max(gcd, Math.round((move.cd ?? 0) * 1000)),
    }))
    .sort((a, b) => b.damage - a.damage);
  let free = 1 / gcd;
  let total = 0;
  for (const row of rows) {
    const rate = Math.min(free, 1 / row.cooldown);
    total += rate * row.damage;
    free -= rate;
    if (free <= 0) break;
  }
  return { dps: total * 1000, best: rows[0]?.move ?? null };
}

// Knockouts per second the Pokémon can deal: each move's hit counts as HP ÷ hits needed (a hit that
// overkills is worth one knockout, two hits of 60% are worth one), area moves reach "targets" wild ones,
// and the rotation is filled like G3 (best value first, one move per interval).
export function killCapacity(data, attacker, defender, moveKeys, targets = 1) {
  const gcd = gcdMs(data.config, attacker.stats.spe, attacker.lv);
  const hp = Math.max(1, defender.stats.hp);
  const rows = moveKeys.map(key => data.moves[key]).filter(move => move && (move.power > 0 || ['EFFECT_LEVEL_DAMAGE', 'EFFECT_DRAGON_RAGE', 'EFFECT_SONICBOOM'].includes(move.effect)))
    .map(move => {
      const reach = targets > 1 && AREA_SHAPES.has(move.shape) ? targets : 1;
      const blows = HITS[move.effect] ?? 1;
      const hit = hitDamage(data, move, attacker, defender, { targets: reach }) * blows;
      const kills = hit > 0 ? 1 / Math.ceil(hp / hit) : 0;
      return { move, value: kills * reach * landChance(data, move), cooldown: Math.max(gcd, Math.round((move.cd ?? 0) * 1000)) };
    })
    .sort((a, b) => b.value - a.value);
  let free = 1 / gcd;
  let total = 0;
  for (const row of rows) {
    const rate = Math.min(free, 1 / row.cooldown);
    total += rate * row.value;
    free -= rate;
    if (free <= 0) break;
  }
  return total * 1000;
}

// Wild ones appearing per second for one trainer ("Faixas das caças"): from band packFrom on, groups of
// packSize every packEveryMs; before that, one every everyMs.
export function spawnRate(config, band) {
  const spawn = config.spawn;
  if (!spawn) return Infinity;
  if (band >= spawn.packFrom) return (spawn.packSize.reduce((a, b) => a + b, 0) / spawn.packSize.length) / (spawn.packEveryMs / 1000);
  return 1 / (spawn.everyMs / 1000);
}

// Wild ones standing for one trainer at once: max(wildsPerPlayer, band + quotaPlus).
const standing = (config, band) => config.spawn ? Math.max(config.spawn.wildsPerPlayer, band + config.spawn.quotaPlus) : band;

// Pack size by the hunt's recommended level (xy): 1 to 6, one more every 10 levels from level 5.
export const packSize = recLv => clamp(1, 6, Math.ceil((recLv - 5) / 10));

// The last 4 moves a wild one learned by its level (ME); hunts can override them.
function wildMoves(data, species, level, huntId) {
  const fixed = data.overrides?.[huntId]?.moves?.[species.id];
  if (fixed) return fixed;
  const out = [];
  for (const [at, key] of species.learn) {
    if (at > level) break;
    if (!out.includes(key)) { out.push(key); if (out.length > 4) out.shift(); }
  }
  return out;
}

// XP of one knockout (xE + Q1), with the hunt's own multiplier for that species (ly).
function xpOf(data, species, level, region, huntId) {
  const cut = data.config.koExpCut?.[species.id] ?? 1;
  const raw = Math.floor(species.expYield * cut * level / 7);
  const xp = Math.max(1, Math.round(raw * data.config.koExpMult), data.config.koExpFloor?.[region] ?? 0);
  const mult = data.overrides?.[huntId]?.xp?.[species.id];
  return mult !== undefined ? Math.max(1, Math.round(xp * mult)) : xp;
}

// Main table of a hunt: where most of its weight is (land, surf or a rod).
export function huntTable(hunt) {
  const weight = new Map();
  for (const slot of hunt.slots) weight.set(slot.on, (weight.get(slot.on) ?? 0) + slot.w);
  return [...weight].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'land';
}

// One hunt for one Pokémon (OMe): time per knockout, knockouts and XP per hour, damage taken.
export function estimateHunt(data, mon, hunt) {
  const table = huntTable(hunt);
  const slots = hunt.slots.filter(slot => slot.on === table && !slot.fm && data.species[slot.dex]);
  const totalWeight = slots.reduce((sum, slot) => sum + slot.w, 0) || 1;
  const pack = packSize(hunt.recLv);
  const areaGain = 1 + ESTIMATE.areaTargets * (Math.min(pack, 6) - 1);
  const bulk = data.overrides?.[hunt.id]?.bulk ?? 1;
  let ttkSum = 0;
  let incoming = 0;
  let xpKill = 0;
  let offense = 0;
  let capacityTime = 0;
  const targets = pack > 1 ? Math.min(standing(data.config, pack), areaGain) : 1;
  const bestMoves = new Map();
  for (const slot of slots) {
    const share = slot.w / totalWeight;
    const species = data.species[slot.dex];
    const middle = Math.round((slot.lv[0] + slot.lv[1]) / 2);
    const level = displayLevel(hunt.region, middle);
    const stats = statsOf(data, species, level, [15, 15, 15, 15, 15, 15], 0, false);
    if (bulk !== 1) for (const key of ['hp', 'def', 'spd']) stats[key] = Math.max(1, Math.round(stats[key] * bulk));
    const wild = { lv: level, types: species.types, stats };
    const single = sustainedDps(data, mon, wild, mon.moves);
    const area = pack > 1 ? sustainedDps(data, mon, wild, mon.moves, { area: true }).dps * areaGain : 0;
    const dps = Math.max(single.dps, area);
    ttkSum += share * (dps > 0 ? wild.stats.hp / dps : Infinity);
    const capacity = killCapacity(data, mon, wild, mon.moves, targets);
    capacityTime += share * (capacity > 0 ? 1 / capacity : Infinity);
    incoming += share * sustainedDps(data, wild, mon, wildMoves(data, species, level, hunt.id), { pack: 1 / Math.max(1, pack) }).dps;
    xpKill += share * xpOf(data, species, middle, hunt.region, hunt.id);
    // Type edge of the best move against it, like the game's notes (LMe): effectiveness × STAB.
    let edge = mon.moves.length ? 0 : 1;
    let edgeMove = null;
    for (const key of mon.moves) {
      const move = data.moves[key];
      if (!move || !(move.power > 0)) continue;
      const value = effectiveness(data.chart, move.type, species.types) * (mon.types.includes(move.type) ? 1.5 : 1);
      // Ties (Bite and Crunch against the same type) go to the stronger move.
      if (value > edge || (value === edge && edgeMove && move.power > data.moves[mon.moves.find(other => data.moves[other]?.name === edgeMove)].power)) {
        edge = value; edgeMove = move.name;
      }
    }
    if (edgeMove) bestMoves.set(edgeMove, (bestMoves.get(edgeMove) ?? 0) + share);
    offense += share * edge;
  }
  // The game's page (qMe): its own time per knockout, used only for "the game would suggest".
  const floor = pack >= data.config.packFrom ? ESTIMATE.floorPackS : ESTIMATE.floorS;
  const gamePerKill = Number.isFinite(ttkSum) ? Math.max(floor, ESTIMATE.setupS + ESTIMATE.perTtk * ttkSum) : Infinity;
  const gameHurt = Number.isFinite(gamePerKill) ? ESTIMATE.mob[Math.min(pack, 6)] * incoming * gamePerKill / mon.stats.hp : Infinity;
  // Real pace: the spawn rate, or less when the Pokémon can't keep up.
  const spawn = spawnRate(data.config, pack);
  const capacity = Number.isFinite(capacityTime) && capacityTime > 0 ? 1 / capacityTime : 0;
  const p = ESTIMATE.paceSoft;
  const rate = capacity > 0 ? (Number.isFinite(spawn) ? (spawn ** -p + capacity ** -p) ** (-1 / p) : capacity) : 0;
  const perKill = rate > 0 ? 1 / rate : Infinity;
  const killsHour = rate * 3600;
  const hurt = Number.isFinite(perKill) ? ESTIMATE.mob[Math.min(pack, 6)] * incoming * perKill / mon.stats.hp : Infinity;
  const maxWild = Math.max(0, ...slots.map(slot => displayLevel(hunt.region, slot.lv[1])));
  const gap = displayLevel(hunt.region, hunt.recLv) - mon.lv;
  return {
    hunt, pack, ttk: ttkSum, perKill, killsHour, hurt, spawnHour: spawn * 3600, capacityHour: capacity * 3600, gamePerKill, gameHurt, xpKill, xpHour: killsHour * xpKill * (mon.xpBonus ?? 1),
    offense, move: [...bestMoves].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null, gap, maxWild,
    // Would the game's own page suggest it? (level, pace and damage limits of qMe)
    gameWouldShow: gap <= ESTIMATE.above
      && maxWild - mon.lv <= -(pack >= data.config.packFrom ? ESTIMATE.mobGap : ESTIMATE.calmGap)
      && gamePerKill <= ESTIMATE.maxTtkS && gameHurt <= ESTIMATE.maxHurt,
  };
}

// A Pokémon as the user describes it.
// stats: the exact current stats read from the game's sheet (nature, shiny, IVs and lab boost included);
// without them, they come from level, nature, IVs and shiny.
export function makeMon(data, { dex, level, nature = 0, ivs = [31, 31, 31, 31, 31, 31], shiny = false, moves = [], trainerLevel = level, xpBonus = 1, stats = null }) {
  const species = data.species[dex];
  const veteran = data.config.veteran
    ? Math.min(data.config.veteran.max, Math.floor(Math.max(0, trainerLevel - level) / data.config.veteran.perLevels) * data.config.veteran.bonus) : 0;
  return {
    dex, lv: level, types: species.types, stats: stats ?? statsOf(data, species, level, ivs, nature, shiny), moves,
    xpBonus: xpBonus * (1 + veteran),
  };
}

// Every hunt, best XP per hour first.
export function rankHunts(data, mon, { maxAbove = ESTIMATE.above } = {}) {
  return data.hunts
    .map(hunt => estimateHunt(data, mon, hunt))
    .filter(row => row.gap <= maxAbove && Number.isFinite(row.perKill))
    .sort((a, b) => b.xpHour - a.xpHour);
}
