// Hunt suggestion (pedido do usuário, 2026-12-02): the user's own Pokémon (species, level, nature,
// IVs, shiny, 4 moves) against every hunt of the game, with the formulas of the game's own "Caças"
// page (Mecânicas → Caças, function OMe/G3 in main-*.js, read 2026-12-02; see referencia/caca-do-jogo.md).
//
// No imports and no Node APIs: the page (web/src/features/hunt) imports this file in the browser, and the
// same code runs in Node for build-tierlist-page.mjs, the League model and tests.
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

import {
  HIGH_CRIT, MULTI_HITS as HITS, NATURES, OFF_GCD_SECONDS, calcStats, clamp, mulberry32 as seeded,
} from './core.mjs';
import { patternCovers, patternOf } from './patterns.mjs';

export { NATURES };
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
  // Tower (2026-12-02): 2,929 knockouts an hour measured of 3,000 spawned; the pack fight (2026-12-04) gives
  // it a capacity of ~6,800 an hour, so p = 3,1 (it was 4 with the old capacity, ~5,300).
  paceSoft: 3.1,
};
// Hoenn levels are shown remapped (Fr in selectStyle-*.js): 175–275 → 200–300.
const HOENN = { from: 175, to: 275, low: 200, high: 300 };
const AREA_SHAPES = new Set(['cone', 'circle', 'area', 'beam']);

export function displayLevel(region, level) {
  return region !== 'hoenn' ? level : Math.round(HOENN.low + (level - HOENN.from) * (HOENN.high - HOENN.low) / (HOENN.to - HOENN.from));
}

// Stats at a level (z1/q3): Gen 3 formula without EVs, nature ±10%, times (shiny + Star Sign) and the IV bonus.
export function statsOf(data, species, level, ivs, nature = 0, shiny = false, starSign = 0) {
  return calcStats(species.base, level, ivs, {
    nature,
    shiny,
    shinyStats: data.config.shinyStats,
    starSign,
    isShedinja: species.id === 292,
  });
}

// Interval between moves (Ny), in ms.
export function gcdMs(config, speed, level) {
  const { base, min, max } = config.gcd;
  return Math.round(clamp(min, max, base * Math.sqrt((1.75 * level + 5) / Math.max(1, speed))));
}

export function effectiveness(chart, type, defenders) {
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
// Hits of one use; a volley's last stone counts twice (Ice Shard: 5 stones, 6 hits' worth).
const blowsOf = move => (move.volley ? move.volley + 1 : move.hits ?? HITS[move.effect] ?? 1);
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
        * (1 + critBonus(move)) * (blows ? move.volley ? blowsOf(move) : HITS[move.effect] ?? 1 : 1),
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

// ---------- Pack fight (pedido do usuário, 2026-12-04) ----------
// In a hunt 3 to 5 wild ones stand at once and all of them hit the Pokémon until they fall, either around
// it or in two groups (3 on one side, 2 on the other). So the number of hits each one takes matters more
// than the damage per second: 1 or 2 hits clear the pack before it does much; 3 or more leave 5 of them
// hitting for a long time. groupFight plays one pack: the Pokémon uses the ready move the AUTO picks
// (most damage on its target), each move reaches the wild ones its shape covers (cone, circle, area
// around the target, beam, piercing dash), and every wild one still standing deals its share of damage.
// Positions in tiles; the Pokémon at (0, 0). Estimates: the game's exact spawn spots are not modeled.
export const PACK = {
  sizes: [3, 5],          // wild ones at once from the pack band on (user: 3 to 5)
  calmSizes: [2, 3],      // before it (one appears every 1,5 s; they pile up a little)
  seeds: 6,               // random layouts per size and arrangement
  maxS: 60,               // a pack still standing after this counts only its knockouts
  coneHalf: Math.PI / 4,  // cones are a quarter of a disc (90°)
  maxHits: 2,             // hunts that need more hits per knockout are not recommended
  // Costs of strong moves (as in rank-pokemon.mjs, from the game's texts): after a rampage (Thrash,
  // Outrage, Petal Dance) the Pokémon is confused for selfConf seconds, and each move then has 33% to fail
  // and hit itself (a 40-power typeless blow), costing only the interval; Hyper Beam locks it for 1,5 s
  // after a hit (added 2026-12-06 with the moveset search, which otherwise favored them).
  confusionFail: 0.33, confusionPower: 40, rechargeS: 1.5,
  // HP the hunt may cost per minute, after the regeneration while no wild one fights it (pedido do
  // usuário, 2026-12-06: "o pokemon morre e n mata o alvo"). Above it the hunt is not recommended; the
  // page lets the user change it. 100% = a full HP bar each minute, about 2,5 Hiperpoções per minute on a
  // 480 HP Pokémon (~₽180 mil por hora). Losing more than the potions can heal (one every 7 s) is death.
  maxLoss: 1,
};
const DAMAGING = move => move && (move.power > 0 || ['EFFECT_LEVEL_DAMAGE', 'EFFECT_DRAGON_RAGE', 'EFFECT_SONICBOOM'].includes(move.effect));
// "around": each one in a random direction, 1 to 2 tiles away. "sides": two groups on opposite sides,
// 2 tiles away, the members of a group side by side.
function layout(kind, size, random) {
  const out = [];
  if (kind === 'around') {
    for (let i = 0; i < size; i++) {
      const angle = random() * 2 * Math.PI, distance = 1 + random();
      out.push({ x: Math.cos(angle) * distance, y: Math.sin(angle) * distance });
    }
    return out;
  }
  const angle = random() * 2 * Math.PI;
  const groups = [Math.ceil(size / 2), Math.floor(size / 2)];
  groups.forEach((count, side) => {
    const ux = Math.cos(angle + side * Math.PI), uy = Math.sin(angle + side * Math.PI);
    for (let i = 0; i < count; i++) {
      const offset = i - (count - 1) / 2;
      out.push({ x: ux * 2 - uy * offset, y: uy * 2 + ux * offset });
    }
  });
  return out;
}
// Wild ones a move reaches when aimed at "target" (positions in tiles, half a tile of tolerance). Moves
// with a drawing of their own (patterns.mjs) hit exactly its tiles; the target always counts, because the
// AUTO steps to where the move lands on it.
function reached(move, target, alive) {
  const radius = (move.radius ?? 1) + 0.5;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const len = Math.hypot(target.x, target.y) || 1;
  const ux = target.x / len, uy = target.y / len;
  const along = wild => wild.x * ux + wild.y * uy;
  const side = wild => -wild.x * uy + wild.y * ux;
  const across = wild => Math.abs(side(wild));
  const pattern = patternOf(move);
  if (pattern) {
    return alive.filter(wild => wild === target || (pattern.at === 'target'
      ? patternCovers(pattern, wild.x - target.x, wild.y - target.y) : patternCovers(pattern, along(wild), side(wild))));
  }
  switch (move.shape) {
    case 'circle': case 'field':
      return alive.filter(wild => (move.shape === 'field' && !move.radius) || Math.hypot(wild.x, wild.y) <= radius);
    case 'cone':
      // 90° in front, cut by a straight line and not by an arc (coneTiles in patterns.mjs).
      return alive.filter(wild => along(wild) <= radius
        && Math.acos(clamp(-1, 1, along(wild) / (Math.hypot(wild.x, wild.y) || 1))) <= PACK.coneHalf + 1e-9);
    case 'area': case 'leap':
      return alive.filter(wild => dist(wild, target) <= radius);
    case 'beam':
      return alive.filter(wild => along(wild) > 0 && along(wild) <= (move.range ?? 8) + 0.5 && across(wild) <= (move.width ?? 1) / 2);
    case 'dash':
      return move.pierce ? alive.filter(wild => along(wild) > 0 && along(wild) <= (move.range ?? 4) + 0.5 && across(wild) <= 0.5) : [target];
    case 'projectile':
      return move.pierce ? alive.filter(wild => along(wild) > 0 && along(wild) <= (move.range ?? 5) + 0.5 && across(wild) <= 0.5) : [target];
    default:
      return [target];
  }
}
const huntStageMult = stage => {
  const value = clamp(-6, 6, Math.round(stage));
  return value >= 0 ? (2 + value) / 2 : 2 / (2 - value);
};
// One pack of "size" wild ones of one species: time to clear it, damage taken, hits per knockout.
function fightPack(data, mon, wild, wildDps, kind, size, seed, moveUses, share) {
  const random = seeded(seed);
  const gcd = gcdMs(data.config, mon.stats.spe, mon.lv) / 1000;
  const moves = mon.moves.map(key => data.moves[key]).filter(DAMAGING).map(move => ({
    move, ready: 0, blows: blowsOf(move),
    // act: how long the Pokémon is busy with the move; turn: the interval it starts (none off the GCD).
    act: Math.max(OFF_GCD_SECONDS, (move.cast ?? 0) + (move.offGcd ? 0 : move.hitSpan ?? 0)),
    turn: move.offGcd ? 0 : Math.max(gcd, (move.cast ?? 0) + (move.hitSpan ?? 0)),
    cooldown: Math.max(move.offGcd ? OFF_GCD_SECONDS : gcd, move.cd ?? 0),
    land: landChance(data, move), crit: critBonus(move),
  }));
  const wilds = layout(kind, size, random).map(spot => ({ ...spot, hp: wild.stats.hp, hits: 0 }));
  let time = 0, gcdUntil = 0, busyUntil = 0, hurt = 0, kills = 0, hitsOnKilled = 0, confused = 0;
  const stages = {};
  const stageOf = stat => (stages[stat] && stages[stat].until > time ? stages[stat].value : 0);
  const addStage = (stat, amount, seconds) => {
    stages[stat] = { value: clamp(-6, 6, stageOf(stat) + amount), until: time + seconds };
  };
  const stagedMon = () => {
    const atkS = stageOf('atk'), spaS = stageOf('spa');
    if (!atkS && !spaS) return mon;
    return {
      ...mon,
      stats: {
        ...mon.stats,
        atk: Math.max(1, Math.round(mon.stats.atk * huntStageMult(atkS))),
        spa: Math.max(1, Math.round(mon.stats.spa * huntStageMult(spaS))),
      },
    };
  };
  const incomingMult = () => {
    const defS = stageOf('def');
    return defS < 0 ? 0.5 + 0.5 / huntStageMult(defS) : 1;
  };
  // Damage of a move only changes with the stage of its attack stat and with one target or more: cached.
  const damageCache = new Map();
  const dmgOf = (row, targets) => {
    const stat = row.move.category === 'special' ? 'spa' : 'atk';
    const key = ((row.index * 13 + stageOf(stat) + 6) << 1) + (targets >= 2 ? 1 : 0);
    let value = damageCache.get(key);
    if (value === undefined) {
      value = hitDamage(data, row.move, stagedMon(), wild, { targets });
      damageCache.set(key, value);
    }
    return value;
  };
  moves.forEach((row, index) => { row.index = index; });
  const selfHit = hitDamage(data, { power: PACK.confusionPower, category: 'physical', type: '' }, mon, { ...mon, types: [] });
  while (moves.length && time < PACK.maxS) {
    const alive = wilds.filter(one => one.hp > 0);
    if (!alive.length) break;
    // The AUTO: nearest wild one, ready move with the most damage on it.
    const target = alive.reduce((best, one) => (Math.hypot(one.x, one.y) < Math.hypot(best.x, best.y) ? one : best));
    // Off-GCD moves slot in between the others (only the action in progress holds them back).
    const freeAt = row => Math.max(row.ready, busyUntil, row.move.offGcd ? 0 : gcdUntil);
    const ready = moves.filter(row => freeAt(row) <= time + 1e-9);
    if (!ready.length) {
      const next = Math.min(...moves.map(freeAt));
      hurt += alive.length * wildDps * incomingMult() * (next - time);
      time = next;
      continue;
    }
    const pick = ready.reduce((best, row) => {
      const focusFactor = row.move.focus ? Math.max(0, 1 - (row.move.cast ?? 1) / 1.2) ** alive.length : 1;
      const value = row.blows * row.land * focusFactor * dmgOf(row, 1);
      return !best || value > best.value ? { row, value } : best;
    }, null).row;
    pick.ready = time + pick.cooldown;
    if (confused > time && random() < PACK.confusionFail) {
      // The failed move only costs the normal interval (off the GCD, just the action).
      const step = OFF_GCD_SECONDS;
      hurt += selfHit + alive.length * wildDps * incomingMult() * step;
      if (!pick.move.offGcd) gcdUntil = time + gcd;
      busyUntil = time + step;
      time += step;
      continue;
    }
    if (pick.move.selfConf) confused = Math.max(confused, time + pick.act + pick.move.selfConf);
    let lock = 0;
    const focusHeld = !pick.move.focus || random() < Math.max(0, 1 - (pick.move.cast ?? 1) / 1.2) ** alive.length;
    if (focusHeld && random() < pick.land) {
      if (pick.move.effect === 'EFFECT_RECHARGE') lock = PACK.rechargeS;
      let actualDealt = 0;
      if (pick.move.shape === 'rampage' || pick.move.volley) {
        // Rampage (game guide): 3 hits in 2.4 s; in AUTO each hit goes to a nearby wild one at random.
        // Volley (Ice Shard): one stone per second at the nearest wild one, the last with double power.
        const touched = new Set();
        const count = pick.move.volley ?? pick.blows;
        for (let blow = 0; blow < count; blow++) {
          const left = wilds.filter(one => one.hp > 0);
          if (!left.length) break;
          const close = left.filter(one => Math.hypot(one.x, one.y) <= 2.5);
          const pool = close.length ? close : left;
          const one = pick.move.volley ? left.reduce((best, wild) => (Math.hypot(wild.x, wild.y) < Math.hypot(best.x, best.y) ? wild : best))
            : pool[Math.floor(random() * pool.length)];
          touched.add(one);
          one.hits++;
          const prev = one.hp;
          const dealt = dmgOf(pick, 1) * (random() < pick.crit ? 2 : 1) * (pick.move.volley && blow === count - 1 ? 2 : 1);
          one.hp -= dealt;
          actualDealt += Math.min(prev, dealt);
          if (one.hp <= 0) { kills++; hitsOnKilled += one.hits; }
        }
        if (moveUses && touched.size) {
          const use = moveUses.get(pick.move.name) ?? { uses: 0, targets: 0 };
          use.uses += share;
          use.targets += touched.size * share;
          moveUses.set(pick.move.name, use);
        }
      } else {
        const hit = reached(pick.move, target, alive);
        if (moveUses && hit.length) {
          const use = moveUses.get(pick.move.name) ?? { uses: 0, targets: 0 };
          use.uses += share;
          use.targets += hit.length * share;
          moveUses.set(pick.move.name, use);
        }
        const damage = dmgOf(pick, hit.length);
        for (const one of hit) {
          one.hits++;
          for (let blow = 0; blow < pick.blows && one.hp > 0; blow++) {
            const prev = one.hp;
            const dealt = damage * (random() < pick.crit ? 2 : 1);
            one.hp -= dealt;
            actualDealt += Math.min(prev, dealt);
          }
          if (one.hp <= 0) { kills++; hitsOnKilled += one.hits; }
        }
      }
      if (pick.move.recoil) hurt += actualDealt * pick.move.recoil;
      if (pick.move.drain) hurt = Math.max(0, hurt - actualDealt * pick.move.drain);
      if (pick.move.selfDebuff) {
        for (const [stat, amount] of Object.entries(pick.move.selfDebuff.stages ?? {})) {
          addStage(stat, amount, pick.move.selfDebuff.s);
        }
      }
    } else if (focusHeld && pick.move.crash) {
      hurt += mon.stats.hp * pick.move.crash;
    }
    const step = pick.act + lock;
    // Every wild one standing during the move hits back (the ones that just fell stop).
    hurt += wilds.filter(one => one.hp > 0).length * wildDps * incomingMult() * step;
    busyUntil = time + step;
    if (!pick.move.offGcd) gcdUntil = time + pick.turn + lock;
    time += step;
  }
  // The pack ends when the interval of the last move does (the next pack waits for it, as before).
  return { time: Math.max(time, gcdUntil), hurt, kills, hits: hitsOnKilled };
}
// All layouts of one species' pack, summed.
export function groupFight(data, mon, wild, wildDps, band, moveUses, share) {
  const sizes = band >= (data.config.spawn?.packFrom ?? data.config.packFrom) ? PACK.sizes : PACK.calmSizes;
  const total = { time: 0, hurt: 0, kills: 0, hits: 0 };
  let seed = 1;
  for (const size of sizes) for (const kind of ['around', 'sides']) for (let i = 0; i < PACK.seeds; i++) {
    const one = fightPack(data, mon, wild, wildDps, kind, size, seed++, moveUses, share);
    for (const key in total) total[key] += one[key];
  }
  return total;
}

// ---------- Continuous hunt (pedido do usuário, 2026-12-22: "aproximar da realidade") ----------
// groupFight clears one pack at a time and rests in between, so it hides most of the damage: in the game
// the next pack arrives every 3 s whether the last one fell or not. streamFight plays one hunt without
// pauses, in the server's own ticks: wild ones appear up to the quota, notice the Pokémon, walk to it and hit
// it; the AUTO walks to its target; both dodge rules, potions, regeneration and fainting count.
// Used by the page's hunt suggestion only ({ fight: 'stream' }); the tier list and the League still use the
// pack fight until this one is calibrated with measured hunts (referencia/caca-do-jogo.md).
export const STREAM = {
  // From the game's configuration (socialLinks-*.js, read 2026-12-22).
  tick: 0.1,              // tickMs
  step: 0.267,            // stepMs.walk, both sides
  radius: 6,              // estimate from the video: the grass patch is smaller than huntRadius (9)
  away: 5, near: 1,       // spawnAway from the Pokémon; a pack appears on neighbouring tiles (video; packSpawn.near is 2)
  sight: 6, assist: 5,    // a wild one joins the fight when it sees the Pokémon or a neighbour is fighting
  dodgeFrom: 0.517,       // dodgeReactMs (250 ms) + one step: the shortest warning a wild one can walk out of
  look: 5,                // an idle one looks around every 5 ticks (idleAiMs 500 ms)
  healBelow: 0.7,         // "Usar Poção abaixo de" of the AUTO (25, 50, 70 or 90%; off by default)
  // Status effects (table Ag of selectStyle-*.js); durations come with each move.
  dotEvery: 2, burn: 1 / 16, toxic: 1 / 32, toxicMax: 5, trap: 1 / 16, trapImmune: 4, immune: 8,
  parGcd: 1.5, parFail: 0.25, parStep: 0.445, burnAttack: 0.5,
  // Choices of a fighter (combat.ai).
  best: 0.85, buffAbove: 0.5, foeAbove: 0.6, basicGcds: 2, selfKoBelow: 0.5,
  reviveFrac: 0.5,        // Reviver: back with half the HP (an automation, off by default; here at once and free)
  // Estimates.
  meleeReach: 1.5,        // next to the target, diagonals included
  warmupS: 30,            // the field fills up before counting
  seconds: 240,           // counted time (against 6.000 s: ~2% off in knockouts, 1 hunt in 87 changes sides)
  faintsHour: 1,          // more than this = the Pokémon can't hold the hunt
};
// The 8 tiles around the Pokémon: two wild ones never share one.
const AROUND = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const RANGED = new Set(['projectile', 'beam', 'dash', 'area', 'leap', 'homing', 'target']);
const moveReachOf = move => (['cone', 'circle'].includes(move.shape) ? (move.radius ?? 1) + 0.5
  : RANGED.has(move.shape) ? (move.range ?? 5) + 0.5 : move.shape === 'field' ? 99 : STREAM.meleeReach);
// Steps a wild one needs to leave the marked tiles (1 for a line).
function stepsToLeave(move, wild, target) {
  const edge = (move.radius ?? 1) + 0.5;
  if (move.shape === 'circle') return Math.max(1, Math.ceil(edge - Math.hypot(wild.x, wild.y)));
  if (move.shape === 'area' || move.shape === 'leap') return Math.max(1, Math.ceil(edge - Math.hypot(wild.x - target.x, wild.y - target.y)));
  if (move.shape === 'cone') return Math.max(1, Math.ceil(Math.min(edge - Math.hypot(wild.x, wild.y), 0.5 + Math.hypot(wild.x, wild.y) / 2)));
  return Math.max(1, Math.ceil((move.width ?? 1) / 2));
}
// Kinds of foe that a status never takes (Gen 3).
const STATUS_IMMUNE = { brn: ['fire'], psn: ['poison', 'steel'], tox: ['poison', 'steel'], frz: ['ice'], par: [], slp: [] };
// What a wild one attacks with when none of its moves does anything (basicGcds): about 1 HP on a Tyranitar in the video.
const BASIC = { name: '', type: 'normal', category: 'physical', power: 40, shape: 'melee', cd: 0 };
// The moves of a wild one against the Pokémon: damage of each (already divided by the pack), reach and effects.
function wildAttacks(data, kind, mon) {
  const { wild, scale } = kind;
  const gcd = gcdMs(data.config, wild.stats.spe, wild.lv) / 1000;
  const rows = kind.moves.map(key => data.moves[key]).filter(Boolean).map((move, index) => ({
    move, index, damage: DAMAGING(move) ? hitDamage(data, move, wild, mon, { pack: scale }) : 0, blows: blowsOf(move),
    land: landChance(data, move), crit: critBonus(move), reach: moveReachOf(move), special: move.category === 'special',
    act: (move.cast ?? 0) + (move.hitSpan ?? 0), fall: move.impactDelay ?? 0, cooldown: Math.max(gcd, move.cd ?? 0), fx: move.fx ?? [],
    sleeper: move.effect === 'EFFECT_DREAM_EATER', bomb: move.effect === 'EFFECT_EXPLOSION',
  })).filter(row => row.damage > 0 || (!DAMAGING(row.move) && row.fx.some(fx => fx.k !== 'stage' || fx.st)))
    .sort((a, b) => b.damage * b.blows * b.land - a.damage * a.blows * a.land);
  const basic = { move: BASIC, index: 4, damage: hitDamage(data, BASIC, { ...wild, types: [] }, mon, { pack: scale }), blows: 1, land: 1, crit: 1 / 16,
    reach: STREAM.meleeReach, special: false, act: 0, cooldown: gcd * STREAM.basicGcds, fx: [] };
  return { gcd, rows, basic };
}
// kinds: [{share, wild:{lv, types, stats}, moves, scale, index}] of the hunt's table. heal: {hp, mistHp, cooldownS, regen}.
export function streamFight(data, mon, kinds, band, { heal, moveUses = null, seconds = STREAM.seconds, seed = 11 } = {}) {
  const random = seeded(seed);
  const { tick } = STREAM;
  const spawn = data.config.spawn;
  const packs = band >= spawn.packFrom;
  const every = (packs ? spawn.packEveryMs : spawn.everyMs) / 1000;
  const quota = Math.max(spawn.wildsPerPlayer, band + spawn.quotaPlus);
  const evade = spawn.dodge?.[Math.min(6, band)] ?? 0;
  const gcd = gcdMs(data.config, mon.stats.spe, mon.lv) / 1000;
  const speed = tick / STREAM.step;
  const maxHp = mon.stats.hp;
  const moves = mon.moves.map(key => data.moves[key]).filter(DAMAGING).map((move, index) => ({
    move, index, ready: 0, blows: blowsOf(move), reach: moveReachOf(move),
    act: Math.max(OFF_GCD_SECONDS, (move.cast ?? 0) + (move.hitSpan ?? 0)),
    land: landChance(data, move), crit: critBonus(move),
  }));
  // The AUTO makes one action per turn: Quick Attack, Bullet Punch… also take one (seen in the video of 2026-12-22,
  // 8 actions in a row 1.0 to 1.4 s apart). With every move recharging it hits with a basic attack, worth two turns.
  const basic = { move: BASIC, index: 7, ready: 0, blows: 1, reach: STREAM.meleeReach, act: OFF_GCD_SECONDS, land: 1, crit: 1 / 16 };
  const out = { kills: 0, hits: 0, hurt: 0, regen: 0, healed: 0, potions: 0, mists: 0, faints: 0, blows: 0, dodged: 0, standing: 0, seconds, byKind: kinds.map(() => ({ kills: 0, hits: 0 })) };
  if (!moves.length || !kinds.length) return out;
  const boosts = mon.moves.map(key => data.moves[key]).filter(move => move && !DAMAGING(move) && move.fx?.some(fx => fx.self && fx.k === 'stage'))
    .map(move => ({ move, ready: 0, until: 0, fx: move.fx.find(fx => fx.self && fx.k === 'stage'), act: Math.max(OFF_GCD_SECONDS, move.cast ?? 0) }));
  const attacks = kinds.map(kind => wildAttacks(data, kind, mon));
  // Status of the Pokémon: one of burn, poison, paralysis, sleep or freeze at a time; trap and leech seed apart.
  let major = null, sleepImmune = 0, trap = null, trapImmune = 0, seeded_ = null, rooted = 0;
  const has = kind => major?.kind === kind && major.until > time;
  const asleep = () => has('slp') || has('frz');
  const stages = {};
  let time = 0;
  const stageOf = stat => (stages[stat] && stages[stat].until > time ? stages[stat].value : 0);
  const cache = new Map();
  const damageOf = (row, kind, many) => {
    const stage = stageOf(row.move.category === 'special' ? 'spa' : 'atk');
    const key = ((kind.index * 8 + row.index) * 13 + stage + 6) * 2 + (many ? 1 : 0);
    let value = cache.get(key);
    if (value === undefined) {
      const mult = huntStageMult(stage);
      const who = row === basic ? { ...mon, types: [], stats: { ...mon.stats, atk: Math.round(mon.stats.atk * mult) } } : stage ? { ...mon, stats: { ...mon.stats, atk: Math.round(mon.stats.atk * mult), spa: Math.round(mon.stats.spa * mult) } } : mon;
      value = hitDamage(data, row.move, who, kind.wild, { targets: many ? 2 : 1 });
      cache.set(key, value);
    }
    return row.move.category === 'physical' && has('brn') ? Math.max(1, Math.round(value * STREAM.burnAttack)) : value;
  };
  const selfHit = hitDamage(data, { power: PACK.confusionPower, category: 'physical', type: '' }, mon, { ...mon, types: [] });
  // Damage varies from 85 to 100% (hitDamage uses the average): without it a move that leaves 1% of the HP never knocks out.
  const roll = () => (85 + random() * 15) / ESTIMATE.rand;
  // The Pokémon stays at (0, 0): when it walks, everything else shifts.
  let wilds = [];
  const home = { x: 0, y: 0 };
  const shift = (dx, dy) => {
    home.x -= dx; home.y -= dy;
    for (const wild of wilds) { wild.x -= dx; wild.y -= dy; wild.slot = -1; }
  };
  // Species by turn, in proportion to their share (no luck in the mix).
  const debt = kinds.map(() => 0);
  const nextKind = () => {
    let best = 0;
    kinds.forEach((kind, i) => { debt[i] += kind.share; if (debt[i] > debt[best]) best = i; });
    debt[best] -= 1;
    return kinds[best];
  };
  const place = () => {
    let x = 0, y = 0;
    for (let tries = 0; tries < 12; tries++) {
      const angle = random() * 2 * Math.PI, far = STREAM.radius * Math.sqrt(random());
      x = home.x + Math.cos(angle) * far; y = home.y + Math.sin(angle) * far;
      if (x * x + y * y >= STREAM.away * STREAM.away) break;
    }
    return [x, y];
  };
  let packCount = 0, nextSpawn = 0, busyUntil = 0, gcdUntil = 0, healAt = 0, confused = 0, target = null, hp = maxHp, pending = null;
  const lose = amount => { hp -= amount; if (time >= STREAM.warmupS) out.hurt += amount; };
  const strike = () => {
    const { row, aim } = pending;
    pending = null;
    const { move } = row;
    const counted = time >= STREAM.warmupS;
    const focusHeld = !move.focus || random() < Math.max(0, 1 - (move.cast ?? 1) / 1.2) ** wilds.filter(wild => wild.slot >= 0).length;
    if (!focusHeld) return;
    if (random() >= row.land * (stageOf('acc') < 0 ? 3 / (3 - stageOf('acc')) : 1)) { if (move.crash) lose(maxHp * move.crash); return; }
    if (move.effect === 'EFFECT_RECHARGE') { busyUntil = time + PACK.rechargeS; gcdUntil = Math.max(gcdUntil, busyUntil); }
    const goal = aim.hp > 0 ? aim : wilds.reduce((best, wild) => (!best || Math.hypot(wild.x, wild.y) < Math.hypot(best.x, best.y) ? wild : best), null);
    if (!goal) return;
    const warning = (move.cast ?? 0) + (move.hitSpan ?? 0) + (move.impactDelay ?? 0)
      + (move.speed && (move.shape === 'area' || move.pierce) ? Math.hypot(goal.x, goal.y) / move.speed : 0);
    const steps = move.dodge && warning >= STREAM.dodgeFrom ? 1 + Math.floor((warning - STREAM.dodgeFrom) / STREAM.step) : 0;
    const escapes = wild => steps > 0 && evade > 0 && !wild.move && random() < evade && steps >= stepsToLeave(move, wild, goal);
    let dealtAll = 0;
    const hit = (wild, damage, blows) => {
      wild.hits++;
      wild.awake = true;
      for (let blow = 0; blow < blows && wild.hp > 0; blow++) {
        const dealt = Math.min(wild.hp, damage * roll() * (random() < row.crit ? 2 : 1));
        wild.hp -= dealt; dealtAll += dealt;
      }
    };
    let touched = 0;
    if (move.shape === 'rampage' || move.volley) {
      const count = move.volley ?? row.blows;
      for (let blow = 0; blow < count; blow++) {
        const left = wilds.filter(wild => wild.hp > 0);
        if (!left.length) break;
        const close = left.filter(wild => Math.hypot(wild.x, wild.y) <= 2.5);
        const one = move.volley ? (goal.hp > 0 ? goal : left[0]) : (close.length ? close : left)[Math.floor(random() * (close.length || left.length))];
        if (move.volley && escapes(one)) continue;
        hit(one, damageOf(row, one.kind, false) * (move.volley && blow === count - 1 ? 2 : 1), 1);
        touched++;
      }
    } else {
      const inside = reached(move, goal, wilds).filter(wild => !escapes(wild));
      for (const wild of inside) hit(wild, damageOf(row, wild.kind, inside.length >= 2), row.blows);
      touched = inside.length;
    }
    if (moveUses && counted) {
      const use = moveUses.get(move.name) ?? { uses: 0, targets: 0 };
      use.uses++; use.targets += touched;
      moveUses.set(move.name, use);
    }
    if (move.recoil) lose(dealtAll * move.recoil);
    if (move.drain) hp = Math.min(maxHp, hp + dealtAll * move.drain);
    if (move.selfDebuff) for (const [stat, amount] of Object.entries(move.selfDebuff.stages ?? {})) {
      stages[stat] = { value: clamp(-6, 6, stageOf(stat) + amount), until: time + move.selfDebuff.s };
    }
    if (move.selfConf) confused = Math.max(confused, time + move.selfConf);
    // A dash or a leap leaves the Pokémon next to the target.
    if (move.shape === 'dash' || move.shape === 'leap') {
      const far = Math.hypot(goal.x, goal.y);
      // Wing Attack and the like go through the wild ones and end on a free tile, up to their range.
      const along = move.pierce && move.shape === 'dash' ? move.range ?? far : far > STREAM.meleeReach ? far - 1 : 0;
      if (along && far > 0.01) shift(goal.x * along / far, goal.y * along / far);
    }
    if (dealtAll > 0) {
      wilds = wilds.filter(wild => {
        if (wild.hp > 0) return true;
        if (counted) { out.kills++; out.hits += wild.hits; out.byKind[wild.kind.index].kills++; out.byKind[wild.kind.index].hits += wild.hits; }
        return false;
      });
    }
  };
  // One effect of a wild one's move on the Pokémon.
  const suffer = fx => {
    if (random() >= fx.c) return;
    if (fx.k === 'stage') {
      for (const [stat, amount] of Object.entries(fx.st)) stages[stat] = { value: clamp(-6, 6, stageOf(stat) + amount), until: time + fx.s };
    } else if (fx.k === 'conf') confused = Math.max(confused, time + fx.s);
    else if (fx.k === 'flinch') { pending = null; busyUntil = Math.max(busyUntil, time + fx.s); }
    else if (fx.k === 'root') rooted = Math.max(rooted, time + fx.s);
    else if (fx.k === 'seed') { if (!seeded_ || seeded_.until <= time) seeded_ = { until: time + fx.s, next: time + STREAM.dotEvery }; }
    else if (fx.k === 'trap') { if (trapImmune <= time) { trap = { until: time + fx.s, next: time + 1 }; trapImmune = time + fx.s + STREAM.trapImmune; } }
    else if (!(major && major.until > time) && !STATUS_IMMUNE[fx.k]?.some(type => mon.types.includes(type))) {
      const sleep = fx.k === 'slp' || fx.k === 'frz';
      if (sleep && sleepImmune > time) return;
      major = { kind: fx.k, until: time + fx.s, next: time + STREAM.dotEvery, ramp: 0 };
      if (sleep) { sleepImmune = major.until + STREAM.immune; pending = null; }
    }
  };
  // A status move is worth a turn: the Pokémon above 60% of its HP and without the effect yet; own boosts once.
  const worth = (row, wild) => (row.damage > 0 ? !(row.sleeper && !has('slp')) && !(row.bomb && wild.hp > wild.kind.wild.stats.hp * STREAM.selfKoBelow)
    : row.fx.some(fx => (fx.self ? fx.k === 'stage' && wild.boostUntil <= time && wild.hp >= wild.kind.wild.stats.hp * STREAM.buffAbove
      : hp > maxHp * STREAM.foeAbove && (fx.k === 'stage' ? Object.keys(fx.st).some(stat => stageOf(stat) > -6) : fx.k === 'conf' ? confused <= time
        : fx.k === 'trap' ? trapImmune <= time : fx.k === 'seed' ? !(seeded_?.until > time) : fx.k === 'root' ? rooted <= time : !(major && major.until > time)
          && !((fx.k === 'slp' || fx.k === 'frz') && sleepImmune > time) && !STATUS_IMMUNE[fx.k]?.some(type => mon.types.includes(type))))));
  // A wild one acts: a useful status move first, else its best damaging move (85%) or another ready one.
  const wildActs = (wild, far) => {
    const { gcd: wildGcd, rows, basic } = attacks[wild.kind.index];
    let first = null, second = null, status = null;
    for (const row of rows) {
      if (!worth(row, wild) || (wild.spent[row.index] ?? 0) > time) continue;
      if (row.reach + 1e-9 < far || (wild.ready[row.index] ?? 0) > time + 1e-9) continue;
      if (!row.damage) status ??= row; else if (!first) first = row; else second ??= row;
    }
    const pick = status ?? (first && second && random() >= STREAM.best ? second : first) ?? (far <= STREAM.meleeReach ? basic : null);
    if (!pick) return false;
    wild.ready[pick.index] = time + pick.cooldown;
    // A drop on the Pokémon is not repeated by the same wild one while it lasts; those of others add up.
    if (!pick.damage) for (const fx of pick.fx) if (fx.k === 'stage' && !fx.self) wild.spent[pick.index] = time + fx.s;
    wild.next = time + Math.max(pick === basic ? pick.cooldown : wildGcd, pick.act);
    wild.hitAt = time + pick.act + (pick.fall ?? 0); wild.move = pick; wild.aim = [home.x, home.y];
    return true;
  };
  const wildHits = wild => {
    const row = wild.move;
    wild.move = null;
    // A marked move falls where the Pokémon was: walking or dashing away meanwhile avoids it ("DESVIOU").
    if (row.move.dodge && Math.hypot(home.x - wild.aim[0], home.y - wild.aim[1])
      >= (['area', 'leap', 'circle', 'cone'].includes(row.move.shape) ? (row.move.radius ?? 1) + 0.5 : 1)) { if (time >= STREAM.warmupS) out.dodged++; return; }
    if (random() >= row.land) return;
    if (time >= STREAM.warmupS) out.blows++;
    for (let blow = 0; blow < row.blows && row.damage; blow++) {
      const own = wild.boostUntil > time ? huntStageMult(wild.boost[row.special ? 'spa' : 'atk'] ?? 0) : 1;
      lose(row.damage * roll() * (random() < row.crit ? 2 : 1) * own / huntStageMult(stageOf(row.special ? 'spd' : 'def')));
    }
    if (row.bomb) wild.hp = 0;
    const group = row.fx.filter(fx => fx.one);
    const only = group.length ? group[Math.floor(random() * group.length)] : null;
    for (const fx of row.fx) {
      if (fx.one && fx !== only) continue;
      if (fx.self) { wild.boost = fx.st ?? {}; wild.boostUntil = time + fx.s; } else suffer(fx);
    }
  };
  const end = STREAM.warmupS + seconds;
  for (let ticks = 0; time < end; ticks++) {
    const counted = time >= STREAM.warmupS;
    if (time >= nextSpawn - 1e-9) {
      nextSpawn += every;
      const size = packs ? spawn.packSize[packCount++ % spawn.packSize.length] : 1; // by turn: no luck in the pace
      const [x, y] = place();
      for (let i = 0; i < size && wilds.length < quota; i++) {
        const kind = nextKind();
        wilds.push({ kind, hp: kind.wild.stats.hp * (1 + (random() * 2 - 1) * (kind.spread ?? 0)), hits: 0, awake: false, slot: -1, ready: [], spent: [], next: 0, hitAt: 0, move: null, boost: {}, boostUntil: 0,
          x: x + (i ? (random() * 2 - 1) * STREAM.near : 0), y: y + (i ? (random() * 2 - 1) * STREAM.near : 0) });
      }
    }
    if (pending && time >= pending.at - 1e-9) strike();
    // Wild ones: notice, walk, hit.
    let fighting = false, used = 0; // used: bit mask of the taken tiles around the Pokémon
    for (const wild of wilds) if (wild.slot >= 0) used |= 1 << wild.slot;
    const look = ticks % STREAM.look === 0;
    for (const wild of wilds) {
      const far = Math.sqrt(wild.x * wild.x + wild.y * wild.y);
      if (wild.move) { fighting = true; if (time >= wild.hitAt - 1e-9) wildHits(wild); continue; }
      if (wild.awake && time >= wild.next - 1e-9 && wildActs(wild, far)) { fighting = true; continue; }
      if (wild.slot >= 0) { fighting = true; continue; }
      if (!wild.awake) {
        if (!look) continue;
        wild.awake = far <= STREAM.sight
          || wilds.some(other => other.slot >= 0 && Math.hypot(other.x - wild.x, other.y - wild.y) <= STREAM.assist);
        if (!wild.awake) continue;
      }
      fighting = true;
      if (far <= 2) {
        let best = -1, gap = Infinity;
        for (let i = 0; i < AROUND.length; i++) {
          if (used & (1 << i)) continue;
          const dx = wild.x - AROUND[i][0], dy = wild.y - AROUND[i][1], distance = dx * dx + dy * dy;
          if (distance < gap) { gap = distance; best = i; }
        }
        if (best >= 0) { wild.slot = best; used |= 1 << best; [wild.x, wild.y] = AROUND[best]; }
      } else { const move = Math.min(speed, far - 1.9) / far; wild.x -= wild.x * move; wild.y -= wild.y * move; }
    }
    if (wilds.some(wild => wild.hp <= 0)) wilds = wilds.filter(wild => wild.hp > 0);
    if (major && major.until > time && time >= major.next - 1e-9) {
      major.next += STREAM.dotEvery;
      if (major.kind === 'brn' || major.kind === 'psn') lose(maxHp * STREAM.burn);
      else if (major.kind === 'tox') { major.ramp = Math.min(STREAM.toxicMax, major.ramp + 1); lose(maxHp * STREAM.toxic * major.ramp); }
    }
    if (trap && trap.until > time - 1e-9 && time >= trap.next - 1e-9) { trap.next += 1; lose(maxHp * STREAM.trap); }
    if (seeded_ && seeded_.until > time && time >= seeded_.next - 1e-9) { seeded_.next += STREAM.dotEvery; lose(maxHp * STREAM.burn); }
    if (!fighting && hp < maxHp) {
      const back = Math.min(maxHp - hp, heal.regen * maxHp * tick);
      hp += back; if (counted) out.regen += back;
    }
    if (hp > 0 && hp < maxHp * STREAM.healBelow && time >= healAt) {
      const mist = heal.mistHp && maxHp - hp > heal.hp;
      const back = Math.min(maxHp - hp, mist ? heal.mistHp : heal.hp);
      hp += back; healAt = time + heal.cooldownS;
      if (counted) { if (mist) out.mists++; else out.potions++; out.healed += back; }
    }
    if (hp <= 0) { hp = maxHp * STREAM.reviveFrac; major = trap = seeded_ = null; if (counted) out.faints++; }
    if (counted) out.standing += wilds.length * tick;
    // The AUTO: the nearest wild one its moves can hurt; the strongest ready move that reaches it, or a walk.
    if (!pending && wilds.length && time >= busyUntil - 1e-9 && !asleep()) {
      const slow = stageOf('spe');
      const turn = (slow ? gcdMs(data.config, mon.stats.spe * huntStageMult(slow), mon.lv) / 1000 : gcd) * (has('par') ? STREAM.parGcd : 1);
      if (!target || target.hp <= 0 || target.slot < 0) {
        let gap = Infinity;
        target = null;
        for (const wild of wilds) {
          const far = Math.hypot(wild.x, wild.y);
          if (far < gap && moves.some(row => damageOf(row, wild.kind, false) > 0)) { gap = far; target = wild; }
        }
      }
      // Its own boosts (Calm Mind, Swords Dance…) once, again when the effect ends (premissa do usuário).
      const boost = target && time >= gcdUntil - 1e-9 && hp >= maxHp * STREAM.buffAbove
        ? boosts.find(row => row.ready <= time && row.until <= time && (Math.hypot(target.x, target.y) <= STREAM.sight)) : null;
      if (boost) {
        boost.ready = time + Math.max(turn, boost.move.cd ?? 0); boost.until = time + boost.fx.s;
        busyUntil = time + boost.act; gcdUntil = time + Math.max(turn, boost.act);
        if (boost.move.hpCost) lose(maxHp * boost.move.hpCost);
        for (const [stat, amount] of Object.entries(boost.fx.st)) stages[stat] = { value: clamp(-6, 6, stageOf(stat) + amount), until: boost.until };
      } else if (target) {
        const far = Math.hypot(target.x, target.y);
        let pick = null, best = 0, wait = true;
        for (const row of moves) {
          if (Math.max(row.ready, gcdUntil) > time + 1e-9) continue;
          const value = row.blows * row.land * damageOf(row, target.kind, false);
          if (value <= 0) continue;
          wait = false;
          if (row.reach + 1e-9 >= far && value > best) { best = value; pick = row; }
        }
        if (!pick && wait && far <= basic.reach && time >= gcdUntil - 1e-9 && damageOf(basic, target.kind, false) > 0) pick = basic;
        if (pick) {
          pick.ready = time + Math.max(turn, pick.move.cd ?? 0);
          const lock = pick === basic ? turn * STREAM.basicGcds : turn;
          const stuck = has('par') && random() < STREAM.parFail;
          if (stuck || (confused > time && random() < PACK.confusionFail)) {
            if (!stuck) lose(selfHit);
            busyUntil = time + OFF_GCD_SECONDS;
            gcdUntil = time + turn;
          } else {
            busyUntil = time + pick.act;
            gcdUntil = time + Math.max(lock, pick.act);
            pending = { row: pick, aim: target, at: busyUntil };
          }
        } else if (far > STREAM.meleeReach && (!wait || far > 2) && rooted <= time) {
          const move = Math.min(has('par') ? tick / STREAM.parStep : speed, far - 1) / far;
          shift(target.x * move, target.y * move);
        }
      }
    }
    time += tick;
  }
  out.standing /= seconds;
  return out;
}

// Wild ones appearing per second for one trainer ("Faixas das caças"): from band packFrom on, groups of
// packSize every packEveryMs; before that, one every everyMs.
export function spawnRate(config, band) {
  const spawn = config.spawn;
  if (!spawn) return Infinity;
  if (band >= spawn.packFrom) return (spawn.packSize.reduce((a, b) => a + b, 0) / spawn.packSize.length) / (spawn.packEveryMs / 1000);
  return 1 / (spawn.everyMs / 1000);
}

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

// A wild one of a slot at the middle of its levels: IVs 15, Hardy, with the hunt's own bulk.
function wildOf(data, hunt, slot, species) {
  const level = displayLevel(hunt.region, Math.round((slot.lv[0] + slot.lv[1]) / 2));
  const stats = statsOf(data, species, level, [15, 15, 15, 15, 15, 15], 0, false, data.config.wildStarSign?.[hunt.region] ?? 0);
  const bulk = data.overrides?.[hunt.id]?.bulk ?? 1;
  if (bulk !== 1) for (const key of ['hp', 'def', 'spd']) stats[key] = Math.max(1, Math.round(stats[key] * bulk));
  return { lv: level, types: species.types, stats };
}

// One hunt for one Pokémon (OMe): time per knockout, knockouts and XP per hour, damage taken.
// fight: 'pack' (one pack at a time) or 'stream' (the continuous hunt).
export function estimateHunt(data, mon, hunt, { trackMoves = false, fight: mode = 'pack', seconds } = {}) {
  const stream = mode === 'stream' && !!data.config.spawn;
  const table = huntTable(hunt);
  const slots = hunt.slots.filter(slot => slot.on === table && !slot.fm && data.species[slot.dex]);
  const totalWeight = slots.reduce((sum, slot) => sum + slot.w, 0) || 1;
  const pack = packSize(hunt.recLv);
  const areaGain = 1 + ESTIMATE.areaTargets * (Math.min(pack, 6) - 1);
  const dmgMult = data.overrides?.[hunt.id]?.dmg ?? 1;
  let ttkSum = 0;
  let incoming = 0;
  let xpKill = 0;
  let offense = 0;
  let capacityTime = 0;
  let hurtPerKill = 0;
  let hitsPerKill = 0;
  const bySpecies = [];
  const kinds = [];
  const bestMoves = new Map();
  const moveUses = trackMoves ? new Map() : null;
  for (const slot of slots) {
    const share = slot.w / totalWeight;
    const species = data.species[slot.dex];
    const middle = Math.round((slot.lv[0] + slot.lv[1]) / 2);
    const wild = wildOf(data, hunt, slot, species);
    const level = wild.lv;
    const single = sustainedDps(data, mon, wild, mon.moves);
    const area = pack > 1 ? sustainedDps(data, mon, wild, mon.moves, { area: true }).dps * areaGain : 0;
    const dps = Math.max(single.dps, area);
    ttkSum += share * (dps > 0 ? wild.stats.hp / dps : Infinity);
    // Each wild one deals 1 ÷ band of its damage ("Dano de cada um" of the hunt bands), scaled by Outland tune.dmg.
    const offenseOf = sustainedDps(data, wild, mon, wildMoves(data, species, level, hunt.id), { pack: dmgMult / Math.max(1, pack) });
    const wildDps = offenseOf.dps;
    incoming += share * wildDps;
    if (stream) {
      // Levels within the slot: HP and defenses both follow the level, so what it takes to knock out varies twice as much.
      const spread = (displayLevel(hunt.region, slot.lv[1]) - displayLevel(hunt.region, slot.lv[0])) / Math.max(1, level);
      kinds.push({ index: kinds.length, share, wild, spread, moves: wildMoves(data, species, level, hunt.id), scale: dmgMult / Math.max(1, pack) });
      bySpecies.push({ dex: species.id, share, level, hits: Infinity });
    } else {
      const fight = groupFight(data, mon, wild, wildDps, pack, moveUses, share);
      capacityTime += share * (fight.kills > 0 ? fight.time / fight.kills : Infinity);
      hurtPerKill += share * (fight.kills > 0 ? fight.hurt / fight.kills / mon.stats.hp : Infinity);
      hitsPerKill += share * (fight.kills > 0 ? fight.hits / fight.kills : Infinity);
      bySpecies.push({ dex: species.id, share, level, hits: fight.kills > 0 ? fight.hits / fight.kills : Infinity });
    }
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
  let rate = capacity > 0 ? (Number.isFinite(spawn) ? (spawn ** -p + capacity ** -p) ** (-1 / p) : capacity) : 0;
  const heal = data.config.heal ?? { regenPerSec: 0.01, cooldownMs: 7000, potionHp: 200, potionPrice: 1200 };
  let run = null;
  if (stream) {
    const sacred = heal.sacred && mon.lv >= heal.sacred.monLv && heal.sacred.regions?.includes(hunt.region);
    const mist = sacred && heal.mist && mon.lv >= heal.mist.monLv && heal.mist.regions?.includes(hunt.region);
    run = streamFight(data, mon, kinds, pack, { moveUses, ...(seconds ? { seconds } : {}),
      heal: { hp: sacred ? heal.sacred.hp : heal.potionHp, mistHp: mist ? heal.mist.hp : 0, cooldownS: heal.cooldownMs / 1000, regen: heal.regenPerSec } });
    rate = Math.min(spawn, run.kills / run.seconds);
    hitsPerKill = run.kills ? run.hits / run.kills : Infinity;
    hurtPerKill = run.kills ? run.hurt / run.kills / mon.stats.hp : Infinity;
    bySpecies.forEach((one, i) => { const { kills, hits } = run.byKind[i]; if (kills) one.hits = hits / kills; });
  }
  const perKill = rate > 0 ? 1 / rate : Infinity;
  const killsHour = rate * 3600;
  // Damage taken: what the pack deals while it stands, per knockout and per minute (share of the HP).
  const hurt = hurtPerKill;
  const hurtMinute = Number.isFinite(hurt) ? hurt * rate * 60 : Infinity;
  // Net loss: the Pokémon regains HP while no wild one fights it, the share of the time the pace leaves
  // it waiting for the next pack (1 − pace ÷ capacity). Potions heal the rest, one every cooldownMs at most.
  // In Outland/Frontier, Poção Sagrada (Nv. 200+, 600 PS / ₽720) and Poção da Névoa (Nv. 300+, 1.000 PS / ₽1.500) apply.
  const idle = capacity > 0 ? clamp(0, 1, 1 - rate / capacity) : 0;
  const regenMinute = run ? run.regen / run.seconds * 60 / mon.stats.hp : heal.regenPerSec * 60 * idle;
  const lossMinute = Number.isFinite(hurtMinute) ? Math.max(0, hurtMinute - regenMinute) : Infinity;
  const hpLostMin = lossMinute * mon.stats.hp;
  const maxPerMin = hp => 60000 / heal.cooldownMs * hp;
  let potion = { name: 'Hiperpoção', hp: heal.potionHp, price: heal.potionPrice };
  if (heal.sacred && mon.lv >= heal.sacred.monLv && heal.sacred.regions?.includes(hunt.region)) {
    potion = { name: 'Poção Sagrada', hp: heal.sacred.hp, price: heal.sacred.price };
    if (heal.mist && mon.lv >= heal.mist.monLv && heal.mist.regions?.includes(hunt.region) && hpLostMin > maxPerMin(potion.hp)) {
      potion = { name: 'Poção da Névoa', hp: heal.mist.hp, price: heal.mist.price };
    }
  }
  const potionsHour = run ? (run.potions + run.mists) / run.seconds * 3600 : hpLostMin * 60 / potion.hp;
  const potionCostHour = run ? (run.potions * (potion.hp === heal.mist?.hp ? heal.sacred.price : potion.price) + run.mists * (heal.mist?.price ?? 0)) / run.seconds * 3600
    : potionsHour * potion.price;
  const faintsHour = run ? run.faints / run.seconds * 3600 : 0;
  const dies = !(hpLostMin <= maxPerMin(potion.hp)) || faintsHour > STREAM.faintsHour;
  const maxWild = Math.max(0, ...slots.map(slot => displayLevel(hunt.region, slot.lv[1])));
  const gap = displayLevel(hunt.region, hunt.recLv) - mon.lv;
  const captureKill = data.config.loot ? data.config.loot.ballValue * data.config.loot.margin : 0;
  const baseGoldKill = (mon.trainerLevel < data.config.loot?.beginnerEnd ? hunt.beginnerGoldPerKill : hunt.goldPerKill) ?? 0;
  const lootKill = Math.max(0, baseGoldKill - captureKill);
  const dropBonus = mon.dropBonus ?? 1;
  const goldKill = lootKill * dropBonus + captureKill;
  const goldHour = killsHour * goldKill;
  const netGoldHour = goldHour - potionCostHour;
  return {
    hunt, pack, ttk: ttkSum, perKill, killsHour, hurt, hurtMinute, regenMinute, lossMinute,
    potionName: potion.name, potionsHour, potionCostHour, dies, hits: hitsPerKill, bySpecies,
    fewHits: hitsPerKill <= PACK.maxHits + 0.05, spawnHour: spawn * 3600, capacityHour: capacity * 3600, gamePerKill, gameHurt, xpKill, xpHour: killsHour * xpKill * (mon.xpBonus ?? 1),
    offense, move: [...bestMoves].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null, gap, maxWild,
    goldKill, goldHour, netGoldHour, moveUses, faintsHour, standing: run?.standing ?? null, blowsHour: run ? run.blows / run.seconds * 3600 : null, dodgedHour: run ? run.dodged / run.seconds * 3600 : null,
    // Would the game's own page suggest it? (level, pace and damage limits of qMe)
    gameWouldShow: gap <= ESTIMATE.above
      && maxWild - mon.lv <= -(pack >= data.config.packFrom ? ESTIMATE.mobGap : ESTIMATE.calmGap)
      && gamePerKill <= ESTIMATE.maxTtkS && gameHurt <= ESTIMATE.maxHurt,
  };
}

// A Pokémon as the user describes it.
// stats: the exact current stats read from the game's sheet (nature, shiny, IVs and lab boost included);
// without them, they come from level, nature, IVs and shiny.
export function makeMon(data, { dex, level, nature = 0, ivs = [31, 31, 31, 31, 31, 31], shiny = false, moves = [], trainerLevel = level, xpBonus = 1, dropBonus = 1, stats = null, species = data.species[dex] }) {
  const veteran = data.config.veteran
    ? Math.min(data.config.veteran.max, Math.floor(Math.max(0, trainerLevel - level) / data.config.veteran.perLevels) * data.config.veteran.bonus) : 0;
  return {
    dex, lv: level, trainerLevel, types: species.types, stats: stats ?? statsOf(data, species, level, ivs, nature, shiny), moves,
    xpBonus: xpBonus * (1 + veteran), dropBonus,
  };
}

// Recommended: few hits per knockout and an HP loss the potions can follow, within maxLoss per minute.
export const viable = (row, maxLoss = PACK.maxLoss) => row.fewHits && !row.dies && row.lossMinute <= maxLoss + 1e-9;

// Every hunt, best XP per hour first.
export function rankHunts(data, mon, { maxAbove = ESTIMATE.above, hunts = data.hunts, trackMoves = false, fight = 'pack' } = {}) {
  return hunts
    .filter(hunt => displayLevel(hunt.region, hunt.recLv) - mon.lv <= maxAbove)
    .map(hunt => estimateHunt(data, mon, hunt, { trackMoves, fight }))
    .filter(row => Number.isFinite(row.perKill))
    .sort((a, b) => b.xpHour - a.xpHour);
}

// ---------- Best moveset for the hunts (pedido do usuário, 2026-12-06) ----------
// The most XP per hour a hunt can give: every wild one that appears knocked out at once (the pace never
// passes the spawn rate). It does not depend on the moves, so it bounds the search below.
export function huntCeiling(data, mon, hunt) {
  const table = huntTable(hunt);
  const slots = hunt.slots.filter(slot => slot.on === table && !slot.fm && data.species[slot.dex]);
  const total = slots.reduce((sum, slot) => sum + slot.w, 0) || 1;
  let xpKill = 0;
  for (const slot of slots) xpKill += slot.w / total * xpOf(data, data.species[slot.dex], Math.round((slot.lv[0] + slot.lv[1]) / 2), hunt.region, hunt.id);
  return spawnRate(data.config, packSize(hunt.recLv)) * 3600 * xpKill * (mon.xpBonus ?? 1);
}
export function huntGoldCeiling(data, mon, hunt) {
  const captureKill = data.config.loot ? data.config.loot.ballValue * data.config.loot.margin : 0;
  const baseGoldKill = (mon.trainerLevel < data.config.loot?.beginnerEnd ? hunt.beginnerGoldPerKill : hunt.goldPerKill) ?? 0;
  const lootKill = Math.max(0, baseGoldKill - captureKill);
  return spawnRate(data.config, packSize(hunt.recLv)) * 3600 * (lootKill * (mon.dropBonus ?? 1) + captureKill);
}
// The moveset (up to 4 of "pool") whose best recommended hunt (viable: at most PACK.maxHits hits per knockout and maxLoss)
// gives the most XP per hour (or net gold per hour when objective === 'gold'). Only damaging moves count.
// costs: {moveKey: share} for moves that cost something to learn (an HM, a TM): a moveset with them must
// give that share more XP/₽ per hour (each one) to win, like HM_MIN_GAIN in the tier list (3%), so a free
// level-up move is not swapped for a bought one over a tiny gain.
// allowNonViable: when optimizing a single chosen hunt, prioritize making it viable (tier 2), then
// surviving with potions (tier 1), then highest metric (tier 0) so the user always gets the best moveset for it.
export function* searchMovesetSteps(data, mon, pool, { maxAbove = ESTIMATE.above, hunts = data.hunts, fight = 'pack', start = mon.moves, costs = {}, maxLoss = PACK.maxLoss, objective = 'xp', allowNonViable = false } = {}) {
  // Damaging moves only, strongest first (on a neutral target), so good swaps are tried early.
  const neutral = { lv: mon.lv, types: [], stats: mon.stats };
  const moves = [...new Set(pool)].filter(key => DAMAGING(data.moves[key]))
    .map(key => ({ key, dps: sustainedDps(data, mon, neutral, [key]).dps }))
    .sort((a, b) => b.dps - a.dps).map(item => item.key);
  if (!moves.length) return null;
  const metric = objective === 'gold' ? row => row.netGoldHour : row => row.xpHour;
  const ceilingOf = objective === 'gold' ? hunt => huntGoldCeiling(data, mon, hunt) : hunt => huntCeiling(data, mon, hunt);
  const list = (allowNonViable ? hunts : hunts.filter(hunt => displayLevel(hunt.region, hunt.recLv) - mon.lv <= maxAbove))
    .map(hunt => ({ hunt, ceiling: ceilingOf(hunt) }))
    .sort((a, b) => b.ceiling - a.ceiling);
  if (!list.length) return null;
  // Hits a knockout needs at least with these moves (HP ÷ average damage of the strongest one), per species of
  // the hunt: hunts that can't fall in PACK.maxHits hits are skipped without simulating them.
  const needs = new Map();
  const minHits = (hunt, set) => {
    let slots = needs.get(hunt.id);
    if (!slots) {
      const table = huntTable(hunt);
      const rows = hunt.slots.filter(slot => slot.on === table && !slot.fm && data.species[slot.dex]);
      const total = rows.reduce((sum, slot) => sum + slot.w, 0) || 1;
      slots = rows.map(slot => {
        const species = data.species[slot.dex];
        const wild = wildOf(data, hunt, slot, species);
        return { share: slot.w / total, hits: new Map(moves.map(key => {
          const move = data.moves[key];
          const blows = move.volley ? 2 : move.shape === 'rampage' ? 1 : blowsOf(move);
          return [key, wild.stats.hp / (hitDamage(data, move, mon, wild) * blows * (1 + critBonus(move)))];
        })) };
      });
      needs.set(hunt.id, slots);
    }
    return slots.reduce((sum, slot) => sum + slot.share * Math.max(1, Math.min(...set.map(key => slot.hits.get(key) ?? Infinity))), 0);
  };
  const factor = set => set.reduce((product, key) => product * (1 + (costs[key] ?? 0)), 1);
  const adjusted = (val, cost) => (val >= 0 ? val / cost : val * cost);
  // value(set, floor): the best hunt with these moves, looking only at hunts whose ceiling passes "floor"
  // (the value to beat). A result at or below its floor only says "not better than floor"; above it, it is
  // exact. Cached per moveset with the floor it was computed for.
  const cache = new Map();
  // A generator: it stops after each simulated hunt, so the page can breathe in the middle of a moveset.
  let scored = 0;
  const value = function* (set, floor = 0) {
    const id = [...set].sort().join('|');
    const known = cache.get(id);
    if (known && (allowNonViable || known.value > known.floor || floor >= known.floor)) return known;
    const one = { ...mon, moves: set };
    let best = { value: -Infinity, tier: -1, row: null, floor };
    for (const item of list) {
      if (!allowNonViable && item.ceiling <= Math.max(best.value, floor)) break;
      if (!allowNonViable && minHits(item.hunt, set) > PACK.maxHits + 0.1) continue;
      const row = estimateHunt(data, one, item.hunt, { fight });
      yield scored;
      if (!Number.isFinite(row.perKill)) continue;
      const ok = viable(row, maxLoss);
      if (!allowNonViable && !ok) continue;
      const tier = ok ? 2 : !row.dies ? 1 : 0;
      const score = metric(row);
      if (tier > best.tier || (tier === best.tier && score > best.value)) best = { value: score, tier, row, floor };
    }
    if (!best.row) { best.value = 0; best.tier = -1; }
    cache.set(id, best);
    return best;
  };
  const seeds = [start.filter(key => moves.includes(key)).slice(0, 4), moves.slice(0, 4)];
  if (allowNonViable && list.length === 1) {
    const main = data.species[list[0].hunt.main];
    if (main) {
      const target = { lv: list[0].hunt.recLv, types: main.types, stats: statsOf(data, main, list[0].hunt.recLv, [15, 15, 15, 15, 15, 15], 0, false) };
      const byMain = moves.map(key => ({ key, dps: sustainedDps(data, mon, target, [key]).dps }))
        .sort((a, b) => b.dps - a.dps).slice(0, 4).map(item => item.key);
      if (byMain.length) seeds.push(byMain);
    }
  }
  const uniqueSeeds = [];
  const seenSeeds = new Set();
  for (const seed of seeds) {
    if (!seed.length) continue;
    const key = [...seed].sort().join('|');
    if (!seenSeeds.has(key)) { seenSeeds.add(key); uniqueSeeds.push(seed); }
  }
  const better = (candRes, candSet, ref) => {
    if (!candRes.row) return false;
    if (!ref || !ref.row) return true;
    if (candRes.tier !== ref.tier) return candRes.tier > ref.tier;
    const candAdj = adjusted(candRes.value, factor(candSet));
    return candAdj > ref.score + Math.max(Math.abs(ref.score) * 1e-6, 1e-6);
  };
  let best = null;
  for (const seed of uniqueSeeds) {
    let set = seed;
    let current = yield* value(set);
    let score = current.row ? adjusted(current.value, factor(set)) : -Infinity;
    for (let round = 0; round < 12; round++) {
      let next = null;
      const tries = [];
      for (let slot = 0; slot < set.length; slot++) {
        tries.push(set.filter((_, index) => index !== slot));
        for (const key of moves) if (!set.includes(key)) tries.push(set.map((old, index) => (index === slot ? key : old)));
      }
      if (set.length < 4) for (const key of moves) if (!set.includes(key)) tries.push([...set, key]);
      for (const candidate of tries) {
        if (!candidate.length) continue;
        const ref = next ? { row: next.result.row, tier: next.result.tier, score: next.score } : { row: current.row, tier: current.tier, score };
        if (allowNonViable) {
          const result = yield* value(candidate, -Infinity);
          if (better(result, candidate, ref)) next = { set: candidate, result, score: adjusted(result.value, factor(candidate)) };
        } else {
          // The XP/₽ per hour this candidate must pass: the best score so far times its own cost.
          const floor = (next ? next.score : score) * (1 + 1e-6) * factor(candidate);
          const result = yield* value(candidate, floor);
          if (result.value > floor) next = { set: candidate, result, score: result.value / factor(candidate) };
        }
        yield ++scored;
      }
      if (!next) break;
      set = next.set; current = next.result; score = next.score;
    }
    if (!best || better(current, set, { row: best.row, tier: best.tier, score: best.score })) {
      best = { moves: set, value: current.value, row: current.row, score, tier: current.tier };
    }
  }
  return best;
}
