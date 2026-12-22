import { OFF_GCD_SECONDS } from './core.mjs';
import { LEAGUE_COMBAT } from './rank-pokemon.mjs';
import { displayLevel, estimateHunt, huntTable, makeMon, statsOf, viable } from './hunt-sim.mjs';

const LEAGUE_STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
const leagueClamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function leagueXpAt(data, level, dex) {
  const { curves, anchors, bonus, trainerSlowdown } = data.xp;
  const minimum = n => Math.min(...Object.values(curves).map(curve => curve[n]));
  const curve = curves[data.pokemon[dex]?.growthRate] ?? curves.medium_fast;
  const base = n => {
    if (n <= 1) return 0;
    if (n <= 100) return dex ? curve[n] : minimum(n);
    const max = curve[100];
    return Math.floor((dex ? max : minimum(100)) + 0.03 * max * (n * (n + 1) - 10100) / 200);
  };
  const segment = (x, length, total, first = 0) => x <= 0 ? 0
    : Math.round(first * x + (total - first * length) * (x / length) * ((x - 1) / (length - 1)));
  const { start, middle, target, extraAtMiddle, extraAtTarget } = bonus;
  const a = middle - start;
  const b = target - middle;
  const slope = extraAtMiddle - segment(a - 1, a, extraAtMiddle);
  const second = extraAtTarget - extraAtMiddle;
  const advanced = n => n <= middle ? segment(n - start, a, extraAtMiddle)
    : n <= target ? extraAtMiddle + segment(n - middle, b, second, slope)
      : extraAtTarget + (n - target) * (second - segment(b - 1, b, second, slope));
  const total = n => {
    let extra = 0;
    for (let i = 0; i < anchors.length; i++) {
      const [from, xp] = anchors[i];
      if (n <= from) break;
      const [to, end] = anchors[i + 1] ?? anchors[i];
      const [previous, earlier] = anchors[i - 1] ?? anchors[i];
      const step = to > from ? (end - xp) / (to - from) : (xp - earlier) / (from - previous);
      const count = (to > from ? Math.min(n, to) : n) - from;
      extra += count * xp + step * count * (count - 1) / 2;
    }
    return base(n) + Math.round(extra) + advanced(n);
  };
  const xp = total(level);
  if (dex || level <= trainerSlowdown.from) return xp;
  const at = total(trainerSlowdown.from);
  return at + Math.round((xp - at) * trainerSlowdown.mult);
}

export function leagueLine(data, dex) {
  const line = [dex];
  for (let i = 0; i < line.length; i++) {
    for (const rule of data.pokemon[line[i]]?.evolutions ?? []) if (!line.includes(rule.into)) line.push(rule.into);
  }
  return line;
}

export function leagueMoves(data, pokemon, useMachines = {}, target = []) {
  const line = data.parents[pokemon.dex] ?? [pokemon.dex];
  const names = new Map();
  for (const dex of line) for (const [level, move] of data.hunt.species[dex]?.learn ?? []) {
    if (level <= pokemon.level && !names.has(move)) names.set(move, 0);
  }
  for (const [key, machine] of Object.entries(data.hunt.machines)) {
    const kind = machine.kind === 'HM' ? 'hm' : machine.mini ? 'mini' : 'tm';
    if (useMachines[kind] && !names.has(key) && machine.dex.some(dex => line.includes(dex))) {
      names.set(key, kind === 'mini' ? 0.01 : 0.03);
    }
  }
  const species = data.hunt.species[pokemon.dex];
  const rank = move => {
    const damage = move.power || move.fixed || (move.superFang ? 45 : 0);
    if (!damage) return move.kind === 'heal' ? 9 : LEAGUE_COMBAT.isBoost(move) ? 7 : 2;
    const attack = species.base[move.category === 'physical' ? 'atk' : 'spa'];
    const coverage = target.length ? target.reduce((sum, types) => sum + LEAGUE_COMBAT.effectiveness(move.type, types), 0) / target.length : 1;
    return damage * move.hits * (attack / 75) * move.stab * move.accuracy * (1 - move.dodge * 0.5)
      * (0.25 + coverage * 0.75) / Math.max(1.2, move.cooldown, move.cast);
  };
  const types = new Set(species.types);
  const options = [];
  for (const [key, cost] of names) {
    const move = LEAGUE_COMBAT.classify(data.moves[key], types, { focusPunchFails: true });
    if (move?.kind === 'damage' || move?.kind === 'heal' || (move && LEAGUE_COMBAT.isBoost(move))) {
      options.push({ key, score: rank(move), cost, type: move.type, kind: move.kind });
    }
  }
  const result = [];
  for (const { key } of options.sort((a, b) => b.score - a.score)) {
    if (!names.get(key)) result.push(key);
    if (result.length === 4) break;
  }
  for (const candidate of options.filter(option => option.cost && option.kind === 'damage')) {
    // Machines need to improve the usable damage set and never fill unused slots.
    if (result.length < 4) break;
    if (result.includes(candidate.key)) continue;
    const index = result.findLastIndex(key => key !== candidate.key && data.moves[key]?.type === candidate.type);
    const slot = index >= 0 ? index : 3;
    const replaced = options.find(item => item.key === result[slot]);
    const before = result.reduce((sum, key) => sum + options.find(item => item.key === key).score, 0);
    if (candidate.score - replaced.score > before * candidate.cost) result[slot] = candidate.key;
  }
  return [...new Set(result)];
}

function leagueMember(data, pokemon) {
  const species = data.hunt.species[pokemon.dex];
  const raw = pokemon.ivs ?? (pokemon.iv == null ? null : Array(6).fill(Math.floor(pokemon.iv * 31 / 255)));
  const ivs = raw ?? Array(6).fill(15);
  const stats = pokemon.stats?.length === 6 ? Object.fromEntries(LEAGUE_STATS.map((key, i) => [key, pokemon.stats[i]]))
    : statsOf(data.hunt, species, pokemon.level, ivs, pokemon.nature ?? 0, pokemon.shiny);
  if (!pokemon.stats && pokemon.lab) for (const key of LEAGUE_STATS) {
    stats[key] = Math.max(1, Math.floor(stats[key] * (1 + pokemon.lab / 100)));
  }
  const names = pokemon.moves?.length ? pokemon.moves : leagueMoves(data, pokemon);
  const moves = names.map(name => {
    const move = LEAGUE_COMBAT.classify(data.moves[name], new Set(species.types), { focusPunchFails: true });
    return move && { ...move, battleCooldown: data.arena.battleCd[name] ?? move.cooldown,
      sleep: move.effects.some(effect => effect.kind === 'slp' && effect.on === 'foe') };
  }).filter(Boolean);
  return { stats, level: pokemon.level, types: species.types, moves, item: pokemon.item, partial: !raw && !pokemon.stats
    || !pokemon.moves?.length || moves.length !== names.length };
}

export function leagueTeam(data, party, trainer) {
  const dexes = new Set();
  return party.filter(mon => {
    if (!data.hunt.species[mon.dex] || dexes.has(mon.dex) || mon.level > trainer) return false;
    dexes.add(mon.dex);
    return true;
  }).slice(0, 6);
}

export function leagueOpponents(data, region, profile) {
  const rematch = region.id === 'kanto' && Boolean(profile.progress.kanto?.rematch);
  return [...region.gyms, ...region.league].map((stage, index) => {
    const kind = index < 8 ? 'gym' : index === 12 ? 'champion' : 'elite';
    let variants = [stage.trainer];
    if (kind === 'champion' && region.id === 'kanto') {
      variants = data.blue.filter(id => id.includes(rematch ? '_REMATCH_' : '_FIRST_'));
      if (variants.includes(profile.blue)) variants = [profile.blue];
    } else if (rematch && data.teams[stage.trainer + '_2']) variants = [stage.trainer + '_2'];
    const dodge = kind === 'gym' ? data.arena.dodge.gyms[index]
      : data.arena.dodge[kind] ?? data.arena.dodge.gyms.at(-1);
    return { ...stage, index, kind, variants, dodge };
  });
}

const leagueSleeping = (fighter, at) => ['slp', 'frz'].includes(LEAGUE_COMBAT.majorActive(fighter, at)?.kind);

function leagueDodge(move, defender, at, rate) {
  if (defender.busy > at || leagueSleeping(defender, at) || move.kind === 'heal') return 0;
  const boosted = LEAGUE_COMBAT.stage(defender, 'spe', at) > 0;
  const speed = LEAGUE_COMBAT.majorActive(defender, at)?.kind === 'par' ? 0.6 : boosted ? 2 : 1;
  return leagueClamp((move.dodge / 0.7) * rate * speed, 0, 0.95);
}

function leagueMoveScore(move, user, foe, at, dodge) {
  const C = LEAGUE_COMBAT;
  if (move.kind === 'damage') {
    if ((move.needsSleep && !leagueSleeping(foe, at)) || C.effectiveness(move.type, foe.types) === 0) return 0;
    return 8 + C.hitDamage(move, user, foe, at) / foe.maxHp * move.accuracy * (1 - leagueDodge(move, foe, at, dodge));
  }
  if (move.kind === 'heal') return user.hp < user.maxHp * 0.5 && (!move.counted || user.heals < user.maxHeals) ? 30 : 0;
  if (move.hpCost && user.hp <= user.maxHp * (move.hpCost + 0.25)) return 0;
  if (C.isBoost(move) && !C.boostActive(user, move, at)) return 12;
  if (move.sleep && !C.majorActive(foe, at) && !foe.pendingSleep && foe.sleepImmune <= at) return 12;
  if (move.effects.some(effect => effect.kind === 'weather' && !(user.weather?.until > at)
    && C.helpsInWeather(user.moves, effect.variant))) return 11;
  if (move.effects.some(effect => effect.on === 'foe' && effect.kind === 'seed' && foe.seeded <= at
    || effect.on === 'foe' && effect.kind === 'conf' && foe.conf <= at
    || effect.on === 'foe' && ['stage', 'par', 'brn', 'psn', 'tox'].includes(effect.kind) && !C.majorActive(foe, at))) return 3;
  return move.effects.some(effect => effect.kind === 'shield') && foe.busy > at ? 16 : 0;
}

function leagueBestMove(user, foe, at, dodge) {
  let score = 0;
  let best = -1;
  for (let i = 0; i < user.moves.length; i++) {
    // Off-GCD moves (Quick Attack…) slot in between the others; the rest wait for the interval.
    if (user.ready[i] > at || (!user.moves[i].offGcd && (user.gcdUntil ?? 0) > at)) continue;
    const value = leagueMoveScore(LEAGUE_COMBAT.underWeather(user.moves[i], user, at), user, foe, at, dodge);
    if (value > score) { score = value; best = i; }
  }
  return best;
}

function leagueApply(move, user, foe, at, random, dodge) {
  const C = LEAGUE_COMBAT;
  if (move.kind === 'heal') {
    if (move.counted) user.heals++;
    user.hp = Math.min(user.maxHp, user.hp + user.maxHp * move.heal);
    if (move.restSleep) user.major = { kind: 'slp', until: at + move.restSleep, ticks: 0 };
    return;
  }
  if (move.hpCost) user.hp -= user.maxHp * move.hpCost;
  const targetsOpponent = move.kind === 'damage' || move.effects.some(effect => effect.on === 'foe');
  if (targetsOpponent) {
    if (foe.shield > at || foe.airborne > at || foe.guard > at) return;
    if (C.effectiveness(move.type, foe.types) === 0 || random() < leagueDodge(move, foe, at, dodge)) {
      if (move.crash) user.hp -= user.maxHp * move.crash;
      return;
    }
    const accuracy = move.sleep ? 1 : move.accuracy * C.accuracyMult(C.stage(user, 'acc', at) - C.stage(foe, 'eva', at));
    if (random() >= accuracy) {
      if (move.crash) user.hp -= user.maxHp * move.crash;
      return;
    }
  }
  if (move.kind === 'damage') {
    const damage = C.hitDamage(move, user, foe, at) * (0.85 + random() * 0.15) * (random() < 1 / 16 ? 1.5 : 1);
    const dealt = Math.min(foe.hp, damage);
    foe.hp -= damage;
    if (foe.cast?.move.focus && dealt > 0) foe.cast = null;
    if (move.recoil) user.hp -= dealt * move.recoil;
    if (move.drain) user.hp = Math.min(user.maxHp, user.hp + dealt * move.drain);
  }
  for (const effect of move.effects) {
    if (effect.kind === 'par' && move.key === 'THUNDER_WAVE' && foe.types.includes('ground')) continue;
    C.applyEffect(effect, user, foe, at, random, 'league');
  }
  C.markBoost(user, move, at);
}

function leagueTick(fighter, other, at) {
  if (fighter.hp <= 0) return;
  const status = LEAGUE_COMBAT.STATUS;
  const major = LEAGUE_COMBAT.majorActive(fighter, at);
  if (major?.kind === 'psn' || major?.kind === 'brn') fighter.hp -= fighter.maxHp * status[major.kind].tick;
  if (major?.kind === 'tox') {
    major.ticks = Math.min(status.tox.rampMax, major.ticks + 1);
    fighter.hp -= fighter.maxHp * status.tox.tick * major.ticks;
  }
  if (fighter.seeded > at) {
    const amount = Math.min(fighter.hp, fighter.maxHp / 16);
    fighter.hp -= amount;
    other.hp = Math.min(other.maxHp, other.hp + amount);
  }
}

function leagueWake(fighter, at) {
  const C = LEAGUE_COMBAT;
  if (fighter.major && fighter.major.until <= at) {
    if (fighter.major.kind === 'slp') fighter.sleepImmune = fighter.major.until + C.STATUS.immuneSeconds;
    if (fighter.major.kind === 'frz') fighter.freezeImmune = fighter.major.until + C.STATUS.immuneSeconds;
    fighter.major = null;
  }
  if (fighter.pendingSleep?.at <= at) {
    if (!C.majorActive(fighter, at) && fighter.sleepImmune <= at && fighter.pendingSleep.until > at) {
      fighter.major = { kind: 'slp', until: fighter.pendingSleep.until, ticks: 0 };
    }
    fighter.pendingSleep = null;
  }
}

function leagueAttack(user, foe, at, random, dodge) {
  const C = LEAGUE_COMBAT;
  leagueWake(user, at);
  const paralyzed = C.majorActive(user, at)?.kind === 'par';
  const gcd = C.gcdFor(user.stats.spe * C.stageMult(C.stage(user, 'spe', at)), paralyzed, user.level);
  user.next = at + gcd;
  if (leagueSleeping(user, at)) { user.next = Math.max(user.next, user.major.until); return; }
  if (user.flinch > at) { user.next = Math.max(user.next, user.flinch); return; }
  const index = leagueBestMove(user, foe, at, dodge);
  if (index < 0) {
    const free = Math.min(...user.moves.map((move, i) => Math.max(user.ready[i], move.offGcd ? 0 : user.gcdUntil ?? 0)));
    user.next = free > at ? Math.min(at + 0.35, Math.max(at + 0.05, free)) : at + 0.35;
    return;
  }
  const move = C.underWeather(user.moves[index], user, at);
  // A move that fails only costs the interval (off the GCD, just the action).
  const lost = () => {
    if (!move.offGcd) user.gcdUntil = at + gcd;
    user.next = at + OFF_GCD_SECONDS;
  };
  if ((paralyzed && random() < C.STATUS.par.fail) || (user.attract > at && random() < C.STATUS.attract.fail)) { lost(); return; }
  if (user.conf > at && random() < C.STATUS.conf.selfHit) {
    user.hp -= C.hitDamage({ category: 'physical', power: 40, stab: 1, hits: 1, type: '' }, user, user, at);
    lost();
    return;
  }
  user.ready[index] = at + Math.max(move.offGcd ? OFF_GCD_SECONDS : gcd, move.battleCooldown);
  const lock = move.lock ?? 0;
  // The next decision comes when this move ends; a normal move also starts the interval between moves.
  if (!move.offGcd) user.gcdUntil = at + Math.max(gcd, move.cast) + lock;
  user.next = at + Math.max(OFF_GCD_SECONDS, move.cast) + lock;
  user.busy = at + move.cast + lock;
  if (move.airborne) user.airborne = at + move.cast;
  if (move.selfConfusion) user.conf = at + move.cast + move.selfConfusion;
  if (move.cast > 0) user.cast = { at: at + move.cast, move, foe };
  else leagueApply(move, user, foe, at, random, dodge);
}

function leagueSwapValue(member, foe, at) {
  const damage = (user, target) => Math.max(0, ...user.moves.filter(move => move.kind === 'damage'
    && LEAGUE_COMBAT.effectiveness(move.type, target.types) > 0)
    .map(move => LEAGUE_COMBAT.hitDamage(move, user, target, at) * move.accuracy / Math.max(1, move.cooldown, move.cast)));
  const dealt = damage(member, foe) / foe.maxHp;
  const taken = damage(foe, member) / member.maxHp;
  return (0.02 + dealt) / (0.04 + taken) * Math.sqrt(Math.max(0, member.hp) / member.maxHp);
}

export function leagueFight(team, enemy, arena, dodge, seed) {
  const C = LEAGUE_COMBAT;
  const random = C.rng(seed);
  const limit = arena.limitMs / 1000;
  const guard = arena.guardMs / 1000;
  const swapEvery = (arena.swapEveryMs ?? 10000) / 1000;
  const pick = arena.pickMs / 1000;
  const sides = [team, enemy].map((party, side) => ({
    active: 0, swapAt: swapEvery, dodge: side === 0 ? 0 : dodge,
    team: party.map(mon => Object.assign(C.makeFighter(mon.stats, mon.moves, mon.types), {
      item: mon.item, level: mon.level, next: side * 0.4, busy: 0, guard: 0, maxHeals: arena.battleHeals.max,
    })),
  }));
  if (!sides[0].team.length || !sides[1].team.length) return { win: false, seconds: 0, left: enemy.length };
  const active = side => side.team[side.active];
  const replace = (side, next, at) => {
    active(side).cast = null;
    side.active = next;
    const mon = active(side);
    mon.next = at;
    mon.guard = at + guard;
    mon.busy = 0;
    mon.gcdUntil = at;
    side.swapAt = at + swapEvery;
  };
  let at = 0;
  let tick = 2;
  let check = swapEvery;
  while (at < limit) {
    const up = sides.map(side => side.team.filter(mon => mon.hp > 0).length);
    if (!up[0] || !up[1]) return { win: !up[1] && !!up[0], seconds: at, left: up[1] };
    for (let i = 0; i < 2; i++) {
      const side = sides[i];
      const mon = active(side);
      const foe = active(sides[1 - i]);
      if (mon.hp <= 0) {
        // The player uses the selection window and the NPC brings in the next listed Pokémon.
        const eligible = side.team.map((reserve, index) => ({ reserve, index })).filter(({ reserve }) => reserve.hp > 0);
        const next = i === 0 ? eligible.sort((a, b) => leagueSwapValue(b.reserve, foe, at) - leagueSwapValue(a.reserve, foe, at))[0] : eligible[0];
        at += i === 0 ? Math.min(1, pick) : guard;
        replace(side, next.index, at);
      }
      if (mon.item === 'ITEM_SITRUS_BERRY' && mon.hp > 0 && mon.hp <= mon.maxHp / 2) {
        mon.hp = Math.min(mon.maxHp, mon.hp + mon.maxHp * 0.25);
        mon.item = null;
      }
    }
    const [ours, theirs] = sides.map(active);
    if (at >= limit) break;
    if (check <= at) {
      const side = sides[0];
      if (side.swapAt <= at && !ours.cast && !leagueSleeping(ours, at)) {
        const base = leagueSwapValue(ours, theirs, at);
        const next = side.team.findIndex(mon => mon !== ours && mon.hp > 0 && leagueSwapValue(mon, theirs, at) > base * 1.8 + 0.15);
        if (next >= 0) replace(side, next, at + guard);
      }
      check = at + 1;
      continue;
    }
    const events = [Math.max(at, tick), check, ...sides.flatMap(side => {
      const mon = active(side);
      return [Math.max(at, mon.next), Math.max(at, mon.cast?.at ?? Infinity)];
    })];
    at = Math.min(limit, ...events);
    if (at >= limit) break;
    if (check === at) continue;
    if (tick <= at) {
      leagueTick(active(sides[0]), active(sides[1]), at);
      leagueTick(active(sides[1]), active(sides[0]), at);
      tick = at + 2;
      continue;
    }
    const index = events.indexOf(at, 2);
    if (index < 2) continue;
    const side = Math.floor((index - 2) / 2);
    const user = active(sides[side]);
    const foe = active(sides[1 - side]);
    if (user.cast?.at <= at) {
      const { move, foe: aimed } = user.cast;
      user.cast = null;
      if (aimed === foe || move.kind === 'heal' || move.effects.every(effect => effect.on === 'self') && move.kind === 'status') {
        leagueApply(move, user, foe, at, random, sides[1 - side].dodge);
      }
    } else leagueAttack(user, foe, at, random, sides[1 - side].dodge);
  }
  return { win: false, seconds: limit, left: sides[1].team.filter(mon => mon.hp > 0).length };
}

export function leagueEvaluate(data, party, trainer, stages, seeds = 48) {
  const team = leagueTeam(data, party, trainer).map(mon => leagueMember(data, mon));
  if (!team.length || !stages.length) return null;
  const variants = stages.map(stage => stage.variants.map(id => data.teams[id].map(mon => leagueMember(data, { ...mon, level: mon.lv, nature: mon.nature ?? 0 }))));
  let wins = 0;
  let seconds = 0;
  let remaining = 0;
  const stageWins = new Map();
  for (let seed = 0; seed < seeds; seed++) {
    let win = true;
    for (let i = 0; i < stages.length; i++) {
      const stage = stages[i];
      const variant = seed % variants[i].length;
      const result = leagueFight(team, variants[i][variant], data.arena, stage.dodge, 739 + seed * 151 + stage.index * 997);
      if (stages.length === 1 && result.win) stageWins.set(variant, (stageWins.get(variant) ?? 0) + 1);
      seconds += result.seconds;
      remaining += result.left;
      if (!result.win) { win = false; break; }
    }
    if (win) wins++;
  }
  const spread = stages.length === 1 && variants[0].length > 1 ? variants[0].map((_, index) =>
    (stageWins.get(index) ?? 0) / Math.max(1, Math.ceil((seeds - index) / variants[0].length))) : null;
  return { chance: wins / seeds, seconds: seconds / seeds, remaining: remaining / seeds,
    partial: team.some(mon => mon.partial) || variants.some(group => group.some(roster => roster.some(mon => mon.partial))),
    spread: spread && [Math.min(...spread), Math.max(...spread)] };
}

export function leagueOpenHunts(data, profile) {
  const { progress, trainer, diver, surf, rod } = profile;
  return data.hunt.hunts.filter(hunt => {
    if (!data.regions.some(region => region.id === hunt.region)) return false;
    const previous = hunt.region === 'hoenn' ? 'johto' : 'kanto';
    const entry = progress[hunt.region];
    if (hunt.region !== 'kanto' && !entry?.pass && !progress[previous]?.won) return false;
    if (trainer < (data.gates[hunt.region] ?? 1) || hunt.badge && !entry?.badges?.includes(hunt.badge)) return false;
    const access = data.huntAccess[hunt.id];
    const surfBadge = { kanto: 5, johto: 4, hoenn: 5 }[hunt.region];
    if (access?.diver && !diver || access?.surf && (!surf || !entry?.badges?.includes(surfBadge))
      || access?.rod && access.rod !== rod) return false;
    return true;
  });
}

export function leagueBestHunt(data, profile, pokemon, hunts) {
  const stats = pokemon.stats?.length === 6 ? Object.fromEntries(LEAGUE_STATS.map((name, index) => [name, pokemon.stats[index]])) : null;
  const mon = makeMon(data.hunt, { ...pokemon, nature: pokemon.nature ?? 0, ivs: pokemon.ivs ?? Array(6).fill(15),
    moves: pokemon.moves?.length ? pokemon.moves : leagueMoves(data, pokemon), trainerLevel: profile.trainer,
    xpBonus: 1 + (profile.bonus ?? 0) / 100, stats });
  let best = null;
  let fallback = null;
  for (const hunt of hunts) {
    if (displayLevel(hunt.region, hunt.recLv) > pokemon.level + 8) continue;
    const row = estimateHunt(data.hunt, mon, hunt);
    if (!row.dies && row.lossMinute <= 1 && row.xpHour > (fallback?.xpHour ?? 0)) fallback = row;
    if (viable(row) && row.xpHour > (best?.xpHour ?? 0)) best = row;
  }
  return best ?? (fallback ? { ...fallback, fallback: true } : null);
}

export function* leagueTraining(data, profile, pokemon, toLevel, hunts) {
  const cap = pokemon.candy ? data.candy.maxLevel : data.maxLevel;
  if (toLevel > cap || pokemon.level > profile.trainer) return null;
  let hours = 0;
  const legs = [];
  let trained = { ...pokemon };
  let trainer = profile.trainer;
  let trainerXp = profile.trainerXp ?? leagueXpAt(data, trainer);
  let levelXp = pokemon.xp ?? leagueXpAt(data, pokemon.level, pokemon.dex);
  while (trained.level < toLevel) {
    const next = trained.level + 1;
    const context = { ...profile, trainer };
    const row = leagueBestHunt(data, context, trained, hunts);
    const nextXp = leagueXpAt(data, next, trained.dex);
    let active = trained;
    if (!row?.xpHour) {
      // Train the capped/weak member through an available Exp. Share.
      const lead = profile.party.find(mon => mon.level <= trainer && mon.dex !== trained.dex);
      const share = trained.share && lead && leagueBestHunt(data, context, lead, hunts);
      if (!share?.xpHour) return null;
      active = lead;
      legs.push({ hunt: share.hunt, to: next, share: lead, pace: share.xpHour });
    } else legs.push({ hunt: row.hunt, to: next, pace: row.xpHour, fallback: row.fallback });
    const leg = legs.at(-1);
    const veteran = data.hunt.config.veteran;
    const veteranMultiplier = veteran ? 1 + Math.min(veteran.max,
      Math.floor(Math.max(0, trainer - active.level) / veteran.perLevels) * veteran.bonus) : 1;
    const trainerRate = leg.pace / veteranMultiplier * data.xp.trainerXp;
    const holderCount = Math.max(1, profile.party.filter(mon => mon.share).length);
    const pace = leg.share ? leg.pace / (2 * holderCount)
      : leg.pace * (profile.party.some(mon => mon.share && mon.dex !== trained.dex) ? 0.5 : 1);
    const trainTime = Math.max(0, nextXp - levelXp) / pace;
    const trainerTime = Math.max(0, leagueXpAt(data, next) - trainerXp) / trainerRate;
    const duration = Math.max(trainTime, trainerTime);
    hours += duration;
    trainerXp += duration * trainerRate;
    while (trainer < 99999 && leagueXpAt(data, trainer + 1) <= trainerXp) trainer++;
    const evolve = (data.pokemon[trained.dex]?.evolutions ?? []).find(rule => rule.method === 'level' && next >= rule.param);
    levelXp += duration * pace;
    trained = { ...trained, dex: evolve?.into ?? trained.dex, level: next, stats: null, xp: levelXp };
    yield;
  }
  return { hours, legs, trained, trainer, trainerXp };
}

export function leagueCatch(data, hunts, dex, hunter, profile, estimates = new Map()) {
  const choices = [];
  const balls = profile?.balls ?? {};
  const stock = Object.entries(balls).filter(([key, count]) => key !== 'afk-ball' && count > 0 && data.ballValues?.[key])
    .sort((a, b) => data.ballValues[b[0]] - data.ballValues[a[0]]);
  const ballValue = data.ballValues?.[stock[0]?.[0]] ?? data.ballValues?.['poke-ball'] ?? 5;
  for (const hunt of hunts) {
    const capture = data.captures[hunt.id]?.[dex];
    if (!capture) continue;
    const table = huntTable(hunt);
    const slots = hunt.slots.filter(slot => slot.on === table);
    const share = slots.filter(slot => slot.dex === dex).reduce((sum, slot) => sum + slot.w, 0) / slots.reduce((sum, slot) => sum + slot.w, 0);
    if (!(share > 0)) continue;
    if (hunter && !estimates.has(hunt.id)) estimates.set(hunt.id, estimateHunt(data.hunt, hunter, hunt));
    const row = hunter && estimates.get(hunt.id);
    if (row && (row.dies || row.lossMinute > 1 || !Number.isFinite(row.perKill))) continue;
    const price = Math.ceil(capture[1] * (profile?.vip ? 1 : 2));
    let remaining = price;
    let throws = 0;
    for (const [key, count] of stock) {
      const used = Math.min(count, Math.ceil(remaining / data.ballValues[key]));
      throws += used;
      remaining = Math.max(0, remaining - used * data.ballValues[key]);
    }
    throws += Math.ceil(remaining / ballValue);
    choices.push({ hunt, level: capture[0], price, spend: remaining, ballValue, throws, share, minutes: row
      ? 60 * Math.max(1, throws) / Math.max(1, row.killsHour * share) : null });
  }
  return choices.sort((a, b) => (a.minutes ?? 0) - (b.minutes ?? 0) || b.level - a.level || a.price - b.price)[0] ?? null;
}

function leagueAddToParty(data, profile, pokemon, index) {
  const party = [...profile.party];
  if (index !== undefined) {
    party[index] = pokemon;
    return party;
  }
  if (party.some(mon => mon.dex === pokemon.dex)) return null;
  if (party.length < 6) return [...party, pokemon];
  const starter = new Set(leagueLine(data, profile.starter));
  const eligible = party.map((mon, i) => ({ mon, i }))
    .filter(({ mon }) => !mon.pin && !(profile.keepStarter && starter.has(mon.dex)))
    .sort((a, b) => a.mon.level - b.mon.level);
  if (!eligible.length) return null;
  party[eligible[0].i] = pokemon;
  return party;
}

// Fast coverage screening for acquisitions. The shortlisted actions are measured using the arena.
function leagueTargets(data, stages) {
  return stages.flatMap(stage => data.teams[stage.variants[0]].map(mon => data.hunt.species[mon.dex].types));
}

function leagueCoverage(data, pokemon, targets) {
  const { base, types } = data.hunt.species[pokemon.dex];
  const moves = pokemon.moves?.map(key => data.moves[key]).filter(move => move?.power) ?? [];
  if (!moves.length) return 0;
  const score = targets.map(target => Math.max(...moves.map(move =>
    LEAGUE_COMBAT.effectiveness(move.type, target) * move.power / Math.max(1.2, move.cooldown)
    * (types.includes(move.type) ? 1.5 : 1))));
  return (Math.max(base.atk, base.spa) + base.hp / 3) * score.reduce((sum, value) => sum + value, 0) / Math.max(1, targets.length);
}

function leagueProjectMon(data, pokemon, level, types, machines) {
  let { dex } = pokemon;
  const goal = Math.max(pokemon.level, Math.min(level, pokemon.candy ? data.candy.maxLevel : data.maxLevel));
  while (true) {
    const evolution = data.pokemon[dex]?.evolutions.find(rule => rule.method === 'level' && rule.param <= goal);
    if (!evolution) break;
    dex = evolution.into;
  }
  const predicted = { ...pokemon, dex, level: goal, stats: dex === pokemon.dex && goal === pokemon.level ? pokemon.stats : null };
  predicted.moves = [...new Set([...(pokemon.moves ?? []), ...leagueMoves(data, predicted, machines, types)])].slice(0, 4);
  return predicted;
}

function leagueHuntsBeforeFinal(data, profile, region) {
  const progress = { ...profile.progress, [region.id]: { ...profile.progress[region.id], pass: true, badges: [1, 2, 3, 4, 5, 6, 7, 8] } };
  return leagueOpenHunts(data, { ...profile, progress });
}

// Compare each addition with the same projected roster and seeds, across all applicable Blue variants.
// With now, the team stays as it is, the trainer keeps its level, only open hunts count and each
// capture is trained up to the trainer's level: what the player can do before the next fight.
export function* leagueCaptureSuggestions(data, profile, region, stages, { series = false, nowOnly = false, now = false } = {}) {
  const final = stages.at(-1);
  const matches = series ? stages : [final];
  // The same seeds as the chances panel, so its numbers match the cards' starting point.
  const seeds = now ? 48 : 24;
  const level = now ? profile.trainer : Math.max(profile.trainer, ...final.variants.flatMap(id => data.teams[id].map(mon => mon.lv)));
  const rivals = final.variants.flatMap(id => data.teams[id].map(mon => data.hunt.species[mon.dex].types));
  const types = series ? [...rivals, ...leagueTargets(data, stages.slice(0, -1))] : rivals;
  const original = leagueTeam(data, profile.party, profile.trainer);
  const projected = now ? original : original.map(mon => leagueProjectMon(data, mon, level, types, {}));
  // Two distinct stages of an evolution line can be on the same team.
  for (const [index, mon] of projected.entries()) if (projected.some((other, i) => i !== index && other.dex === mon.dex)) {
    const member = original[index];
    projected[index] = { ...member, level: mon.level, stats: member.level === mon.level ? member.stats : null };
  }
  const trainer = Math.max(level, ...projected.map(mon => mon.level));
  const baseline = leagueEvaluate(data, projected, trainer, matches, seeds);
  const baselineChampion = series ? leagueEvaluate(data, projected, trainer, [final], seeds) : baseline;
  const open = leagueOpenHunts(data, profile);
  const accessible = new Set(open.map(hunt => hunt.id));
  const hunts = nowOnly || now ? open : leagueHuntsBeforeFinal(data, profile, region);
  const hunter = original[0] && makeMon(data.hunt, { ...original[0], ivs: original[0].ivs ?? Array(6).fill(15), nature: original[0].nature ?? 0,
    moves: original[0].moves?.length ? original[0].moves : leagueMoves(data, original[0]), trainerLevel: profile.trainer });
  const owned = new Set([...profile.party, ...profile.box].flatMap(mon => leagueLine(data, mon.dex)));
  const stocks = new Map();
  for (const hunt of hunts) for (const [id, [caughtLevel]] of Object.entries(data.captures[hunt.id] ?? {})) {
    const dex = Number(id);
    if (owned.has(dex) || !data.hunt.species[dex]) continue;
    const entry = stocks.get(dex) ?? { dex, level: caughtLevel, hunts: [] };
    entry.level = Math.max(caughtLevel, entry.level);
    entry.hunts.push(hunt);
    stocks.set(dex, entry);
  }
  const machines = profile.machines ?? {};
  const canUseCandy = level > data.maxLevel && profile.candies > 0;
  const initial = new Set(leagueLine(data, profile.starter));
  const slots = projected.length < 6 ? [projected.length] : projected.flatMap((mon, i) =>
    mon.pin || profile.keepStarter && initial.has(mon.dex) ? [] : [i]);
  const pool = [...stocks.values()].map(entry => {
    const mon = leagueProjectMon(data, { dex: entry.dex, level: entry.level, candy: canUseCandy }, level, types, machines);
    return { ...entry, score: leagueCoverage(data, mon, types) * (1 + entry.level / (mon.level * 3)) };
  }).sort((a, b) => b.score - a.score).slice(0, 42);
  const estimates = new Map();
  const used = new Set(projected.map(mon => mon.dex));
  const ideas = [];
  for (const entry of pool) {
    const openSites = entry.hunts.filter(hunt => accessible.has(hunt.id));
    const near = leagueCatch(data, openSites, entry.dex, hunter, profile, estimates)
      ?? leagueCatch(data, openSites, entry.dex, null, profile);
    const future = near ?? leagueCatch(data, entry.hunts, entry.dex, null, profile);
    if (!future || now && future.level > profile.trainer) continue;
    const caught = { dex: entry.dex, level: future.level };
    const trained = leagueProjectMon(data, { ...caught, candy: canUseCandy }, level, types, machines);
    if (!trained.moves.length || owned.has(trained.dex) || used.has(trained.dex)) continue;
    const solo = leagueEvaluate(data, [trained], trainer, [final], seeds);
    let best = null;
    for (const slot of slots) {
      const party = [...projected];
      party[slot] = trained;
      const result = leagueEvaluate(data, party, trainer, matches, seeds);
      if (!best || result.chance > best.result.chance || result.chance === best.result.chance && result.remaining < best.result.remaining) {
        best = { party, result, replaces: projected[slot] ? original[slot].dex : null };
      }
      yield;
    }
    const champion = best && (series ? leagueEvaluate(data, best.party, trainer, [final], seeds) : best.result);
    const score = (best?.result.chance ?? 0) * 8 + (champion?.chance ?? 0) * 3
      - (champion?.remaining ?? 0) * 0.4 + solo.chance * 2 - solo.remaining * 0.25;
    ideas.push({ caught, trained, capture: future, open: accessible.has(future.hunt.id), champion, solo,
      result: best?.result ?? null, replaces: best?.replaces ?? null, score });
    yield;
  }
  const ranked = [];
  for (const idea of ideas.sort((a, b) => b.score - a.score || a.capture.price - b.capture.price)) {
    if (!ranked.some(entry => entry.trained.dex === idea.trained.dex)) ranked.push(idea);
    if (ranked.length === 6) break;
  }
  return { trainer, baseline, baselineChampion, ideas: ranked };
}

// Project a League roster using Pokémon that can be acquired by the time its eight
// gyms are won. This preview never opens those hunts for the immediate recommendation.
export function* leagueFutureTeam(data, profile, region, party, stages) {
  const end = stages.at(-1);
  if (!end) return party;
  const types = leagueTargets(data, stages);
  const initial = leagueLine(data, profile.starter);
  const level = Math.max(end.ace.lv, profile.trainer);
  const project = pokemon => leagueProjectMon(data, pokemon, level, types, { hm: profile.machines.hm });
  const display = (mon, predicted) => ({ ...predicted, plannedDex: mon.dex, acquire: mon.acquire,
    fromParty: mon.fromParty, fromBox: mon.fromBox, pin: mon.pin });
  const roster = party.map(mon => display({ ...mon,
    fromParty: profile.party.some(member => leagueLine(data, member.dex).includes(mon.dex)),
    fromBox: profile.box.some(member => leagueLine(data, member.dex).includes(mon.dex)),
  }, project(mon)));
  const pool = new Map();
  const accessible = leagueHuntsBeforeFinal(data, profile, region);
  for (const hunt of accessible) {
    for (const [id, [caughtLevel, price]] of Object.entries(data.captures[hunt.id] ?? {})) {
      const dex = Number(id);
      if (!data.hunt.species[dex] || party.some(mon => mon.dex === dex)) continue;
      const previous = pool.get(dex);
      if (!previous || caughtLevel >= previous.level && previous.acquire.badge >= hunt.badge) {
        pool.set(dex, { dex, level: caughtLevel, acquire: { kind: 'catch', hunt: hunt.name, region: hunt.region, badge: hunt.badge, price } });
      }
    }
  }
  for (const mon of profile.wanted) {
    if (mon.kind === 'buy') pool.set(mon.dex, { ...mon, acquire: { kind: 'buy', price: mon.price } });
  }
  for (const mon of profile.box) pool.set(mon.dex, { ...mon, fromBox: true });
  const used = new Set(roster.map(mon => mon.dex));
  const ranked = [...pool.values()].map(mon => {
    const predicted = project(mon);
    const score = leagueCoverage(data, predicted, types) * (1 + mon.level / (1 + predicted.level) * 0.25)
      / (1 + (mon.acquire?.price ?? 0) / 150_000);
    return { mon, predicted, score };
  }).filter(candidate => !used.has(candidate.predicted.dex)).sort((a, b) => b.score - a.score).slice(0, 12);
  // Try the Elite and the Champion individually to distinguish weak rosters that
  // all fail at a different stage of the complete sequence.
  const measure = team => stages.reduce((score, stage) => {
    const result = leagueEvaluate(data, team, level, [stage], 6);
    return score + (result ? result.chance - result.remaining * 0.08 : -1);
  }, 0);
  let score = measure(roster);
  while (ranked.length) {
    let choice = null;
    const slots = roster.length < 6 ? [roster.length] : roster.flatMap((mon, index) =>
      mon.pin || profile.keepStarter && initial.includes(mon.dex) ? [] : [index]);
    if (!slots.length) break;
    for (const [index, { mon, predicted }] of ranked.entries()) {
      if (used.has(predicted.dex)) continue;
      for (const slot of slots) {
        const candidate = [...roster];
        candidate[slot] = display(mon, predicted);
        const value = measure(candidate);
        if (value > score + 0.03 && (!choice || value > choice.value)) choice = { index, slot, value, candidate };
        yield;
      }
    }
    if (!choice) break;
    if (roster[choice.slot]) used.delete(roster[choice.slot].dex);
    roster[choice.slot] = choice.candidate[choice.slot];
    used.add(roster[choice.slot].dex);
    ranked.splice(choice.index, 1);
    score = choice.value;
  }
  return roster;
}

export function* leaguePlan(data, profile, stages, longTerm, region) {
  if (!stages.length) return { current: null, best: null, alternatives: [], target: profile.party };
  const party = profile.party;
  const trainer = profile.trainer;
  const hunts = leagueOpenHunts(data, profile);
  const current = leagueEvaluate(data, party, trainer, stages, 48);
  const targetTypes = leagueTargets(data, [...stages, ...longTerm]);
  const immediateTypes = leagueTargets(data, stages);
  const celadon = !!(profile.progress.kanto?.badges?.includes(3) || profile.progress.kanto?.won || profile.progress.johto?.pass);
  const machines = { ...profile.machines, hm: celadon && !!profile.machines.hm };
  const rawMoves = pokemon => leagueMoves(data, pokemon, machines, targetTypes);
  const all = [];
  const consider = (kind, next, extra) => {
    if (!next) return;
    const result = leagueEvaluate(data, next, extra.trainer ?? trainer, stages, 16);
    if (!result) return;
    all.push({ kind, ...extra, party: next, result });
  };
  if (current?.chance >= profile.goal / 100) {
    all.push({ kind: 'fight', hours: 0, price: 0, party, result: current });
  }
  for (const [index, mon] of party.entries()) {
    if (mon.level > trainer) continue;
    const moves = rawMoves(mon);
    if (moves.length && moves.some(key => !mon.moves?.includes(key))) {
      const changed = { ...mon, moves };
      const cost = moves.filter(key => !mon.moves?.includes(key)).reduce((sum, key) => sum + (data.hunt.machines[key]?.price ?? 0), 0);
      if (cost <= profile.budget) consider('moves', leagueAddToParty(data, profile, changed, index), { pokemon: changed, hours: 0, price: cost });
      yield;
    }
    if (current?.chance >= profile.goal / 100) continue;
    if (index > 0) {
      const next = [mon, ...party.filter((_, i) => i !== index)];
      consider('lead', next, { pokemon: mon, hours: 0, price: 0 });
      yield;
    }
    const capped = !mon.candy && mon.level >= data.maxLevel;
    const canUseCandy = !mon.candy && profile.candies > 0 && (capped || stages[0].ace.lv > data.maxLevel && mon.level >= data.maxLevel - 12);
    if (capped && !canUseCandy) continue;
    const growthLimit = mon.candy || canUseCandy ? data.candy.maxLevel : data.maxLevel;
    const firstCheckpoint = Math.max(mon.level + 1, Math.min(growthLimit, stages[0].ace.lv - 3));
    const levels = new Set([mon.level + 1, mon.level + 3, mon.level + 6, firstCheckpoint, stages[0].ace.lv + 3]
      .map(level => Math.min(level, growthLimit, mon.level + 20))
      .filter(level => level > mon.level));
    let trained = { ...mon, candy: mon.candy || canUseCandy };
    let context = profile;
    let hours = 0;
    let legs = [];
    for (const level of [...levels].sort((a, b) => a - b)) {
      const step = yield* leagueTraining(data, context, trained, level, hunts);
      if (!step) break;
      trained = step.trained;
      context = { ...profile, trainer: step.trainer, trainerXp: step.trainerXp };
      hours += step.hours;
      legs = [...legs, ...step.legs];
      const next = leagueAddToParty(data, profile, trained, index);
      const kind = canUseCandy && level > data.maxLevel ? 'candy' : 'train';
      consider(kind, next, { pokemon: mon, to: level, legs, hours, price: 0, trainer: step.trainer });
      const proposedMoves = rawMoves(trained);
      if (proposedMoves.some(move => !trained.moves?.includes(move))) {
        const updated = { ...trained, moves: proposedMoves };
        const price = proposedMoves.filter(key => !trained.moves?.includes(key)).reduce((sum, key) => sum + (data.hunt.machines[key]?.price ?? 0), 0);
        if (price <= profile.budget) consider(kind, leagueAddToParty(data, profile, updated, index),
          { pokemon: mon, to: level, legs, hours, price, trainer: step.trainer, newMoves: proposedMoves });
      }
      yield;
    }
  }
  for (const mon of profile.box) {
    if (mon.level > trainer) continue;
    consider('box', leagueAddToParty(data, profile, mon), { pokemon: mon, hours: 0, price: 0 });
    yield;
  }
  for (const plan of [...profile.wanted, ...(profile.offers ?? [])].filter(mon => mon.kind === 'buy')) {
    if (plan.level > trainer || !Number.isFinite(plan.price) || plan.price < 0 || plan.price > profile.budget) continue;
    const mon = { ...plan, moves: plan.moves?.length ? plan.moves : rawMoves(plan) };
    consider('buy', leagueAddToParty(data, profile, mon), { pokemon: mon, hours: 0, price: plan.price });
    yield;
  }
  const lead = leagueTeam(data, party, trainer)[0];
  const hunter = lead && makeMon(data.hunt, { ...lead, ivs: lead.ivs ?? Array(6).fill(15), nature: lead.nature ?? 0,
    moves: lead.moves?.length ? lead.moves : leagueMoves(data, lead), trainerLevel: trainer });
  const shortlist = new Map();
  for (const hunt of hunts) for (const [dex, [level]] of Object.entries(data.captures[hunt.id] ?? {})) {
    if (level > trainer || party.some(mon => mon.dex === Number(dex)) || (shortlist.get(dex)?.level ?? 0) >= level) continue;
    const mon = { dex: Number(dex), level };
    mon.moves = leagueMoves(data, mon, machines, immediateTypes);
    shortlist.set(dex, mon);
  }
  const planned = new Set(profile.wanted.filter(mon => mon.kind === 'catch').map(mon => mon.dex));
  const candidates = [...shortlist.values()].map(mon => ({ mon,
    score: leagueCoverage(data, mon, immediateTypes) * 0.8 + leagueCoverage(data, mon, targetTypes) * 0.2 }))
    .sort((a, b) => Number(planned.has(b.mon.dex)) - Number(planned.has(a.mon.dex)) || b.score - a.score).slice(0, 14);
  for (const [index, { mon }] of candidates.entries()) {
    const capture = leagueCatch(data, hunts, mon.dex, hunter, profile);
    if (capture && capture.level <= trainer && capture.spend <= profile.budget) {
      const caught = { dex: mon.dex, level: capture.level };
      caught.moves = rawMoves(caught);
      const hours = capture.minutes === null ? null : (capture.minutes + 1) / 60;
      consider('catch', leagueAddToParty(data, profile, caught), { pokemon: caught, hours, price: capture.price, capture });
      if (hours !== null && index < 4 && current?.chance < profile.goal / 100) {
        const to = Math.min(data.maxLevel, capture.level + 12, stages[0].ace.lv);
        const training = yield* leagueTraining(data, profile, caught, to, hunts);
        if (training) {
          training.trained.moves = rawMoves(training.trained);
          consider('catch', leagueAddToParty(data, profile, training.trained),
            { pokemon: caught, hours: hours + training.hours, price: capture.price, capture,
              trainer: training.trainer, to, afterCapture: training.legs });
        }
      }
    }
    yield;
  }
  if (lead) {
    const row = leagueBestHunt(data, profile, lead, hunts);
    if (row && trainer < 300) {
      const needed = leagueXpAt(data, trainer + 1) - (profile.trainerXp ?? leagueXpAt(data, trainer));
      const veteran = data.hunt.config.veteran;
      const bonus = veteran ? 1 + Math.min(veteran.max, Math.floor((trainer - lead.level) / veteran.perLevels) * veteran.bonus) : 1;
      consider('trainer', party, { pokemon: lead, trainer: trainer + 1, to: trainer + 1, legs: [{ hunt: row.hunt, fallback: row.fallback }],
        hours: Math.max(0, needed) / (row.xpHour / bonus * data.xp.trainerXp), price: 0 });
    }
  }
  const goal = profile.goal / 100;
  const time = action => (action.hours ?? 1) * 3600 + action.result.seconds / Math.max(0.06, action.result.chance);
  const compare = (a, b) => {
    const ready = Number(b.result.chance >= goal) - Number(a.result.chance >= goal);
    if (ready) return ready;
    if (a.result.chance >= goal) return time(a) - time(b) || a.price - b.price;
    const potential = action => action.result.chance * 5 - action.result.remaining / 8 - (action.hours ?? 1) * 0.15;
    return potential(b) - potential(a) || time(a) - time(b) || a.price - b.price;
  };
  all.sort(compare);
  for (const action of all.slice(0, 8)) {
    action.result = leagueEvaluate(data, action.party, action.trainer ?? trainer, stages, 48);
    yield;
  }
  // The same action can be ranked twice (with and without new moves); keep the better copy.
  const seen = new Set();
  const ranked = all.slice(0, 8).sort(compare).filter(action => {
    const id = [action.kind, action.pokemon?.dex, action.to].join(':');
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  const improves = action => action.kind === 'fight' || !current || action.result.chance > current.chance
    || action.result.remaining < current.remaining;
  const best = ranked.find(improves);
  // Without an improving action the page explains it and lists the closest options instead of a 0% headline.
  const stuck = !best;
  const target = best?.party ?? party;
  return { current, best: best ?? null, stuck, alternatives: best?.kind === 'fight' ? []
    : ranked.filter(action => action !== best && action.kind !== 'fight').slice(0, 3), target,
    goalTeam: region ? leagueFutureTeam(data, profile, region, target, longTerm.filter(stage => stage.kind !== 'gym')) : null };
}
