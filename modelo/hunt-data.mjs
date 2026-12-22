// Data for the hunt suggestion (hunt-sim.mjs), from pokepedia-data.json. Used by
// build-tierlist-page.mjs (written to web/src/data/hunt.json for the page) and by tests in Node.
import { lootRules } from './loot.mjs';
import { modeledPower } from './patterns.mjs';

const lower = value => String(value ?? '').toLowerCase();
const selfConfusion = move => {
  const effect = (move.effects ?? []).find(item => item.kind === 'conf' && item.on === 'self');
  return effect ? (effect.ms ?? 4000) / 1000 : 0;
};
const selfDebuff = move => {
  const effect = (move.effects ?? []).find(item => item.kind === 'stage' && item.on === 'self'
    && Object.values(item.stages ?? {}).some(amount => amount < 0));
  return effect ? { stages: effect.stages, s: (effect.ms ?? 10000) / 1000 } : null;
};

// Kanto and Johto per-hunt overrides from shared/huntCombatRules.ts (not published in Poképédia).
// Hoenn, Frontier and Outland overrides are collected dynamically into snapshot.huntOverrides.
const STATIC_HUNT_OVERRIDES = {
  'kanto-gengar': { xp: { 94: 0.85 }, moves: { 94: ['HYPNOSIS', 'SHADOW_PUNCH', 'CONFUSE_RAY', 'DREAM_EATER'] } },
  'johto-delibird': { xp: { 225: 0.85 } },
  'kanto-kingler': { xp: { 99: 0.8 } },
  'kanto-tangela': { xp: { 114: 0.8 } },
  'kanto-weepinbell': { xp: { 70: 0.8 } },
  'kanto-graveler': { xp: { 75: 0.8 } },
  'kanto-pinsir': { xp: { 127: 0.8 } },
  'kanto-beedrill': { xp: { 15: 0.8 } },
  'johto-heracross': { xp: { 214: 0.85 } },
  'kanto-kadabra': { xp: { 64: 0.9 } },
  'kanto-magneton': { xp: { 82: 0.9 } },
  'kanto-rhydon': { xp: { 112: 0.9 } },
  'kanto-primeape': { xp: { 57: 0.9 } },
  'kanto-krabby': { xp: { 98: 0.9 } },
  'kanto-pikachu': { xp: { 25: 0.9 } },
  'kanto-haunter': { xp: { 93: 0.9 } },
  'kanto-dugtrio': { xp: { 51: 0.9 } },
  'johto-typhlosion': { bulk: 0.63 },
  'johto-politoed': { bulk: 0.51 },
  'johto-blissey': { bulk: 0.53 },
  'johto-magcargo': { bulk: 0.72, xp: { 219: 1.49 } },
  'johto-kingdra': { bulk: 0.58 },
  'johto-tyranitar': { bulk: 0.68 },
  'johto-scizor': { bulk: 0.9 },
  'johto-qwilfish': { xp: { 211: 1.8 } },
};

// Status effects of a move, for the continuous hunt (streamFight): k kind, c chance, s seconds, self, st stages.
const FX_KINDS = new Set(['brn', 'psn', 'tox', 'par', 'slp', 'frz', 'conf', 'flinch', 'trap', 'seed', 'root', 'stage']);
const effectsOf = move => (move.effects ?? []).filter(item => FX_KINDS.has(item.kind)
  && !(item.kind === 'conf' && item.on === 'self') && !(item.kind === 'slp' && item.on === 'self')
  && !(item.kind === 'stage' && item.on === 'self' && move.power > 0)) // own drops of damaging moves are in selfDebuff
  .map(item => ({ k: item.kind, c: (item.chance ?? 100) / 100, s: (item.ms ?? 0) / 1000,
    ...(item.on === 'self' ? { self: true } : {}), ...(item.stages ? { st: item.stages } : {}), ...(item.oneOf ? { one: true } : {}) }));

export function buildHuntData(snapshot, chart) {
  const moves = {};
  const addMove = move => {
    if (!move?.key || moves[move.key]) return;
    const power = modeledPower(move);
    const debuff = selfDebuff(move);
    const recoil = move.effect === 'EFFECT_DOUBLE_EDGE' ? 1 / 3 : move.effect === 'EFFECT_RECOIL' ? 1 / 4 : 0;
    const crash = move.effect === 'EFFECT_RECOIL_IF_MISS' ? 1 / 8 : 0;
    const drain = move.effect === 'EFFECT_ABSORB' || move.effect === 'EFFECT_DREAM_EATER' ? 0.5 : 0;
    moves[move.key] = {
      name: move.name, type: lower(move.type), category: move.category,
      ...(power > 0 ? { power } : {}),
      ...(move.accuracy ? { accuracy: move.accuracy } : {}),
      ...(move.alwaysHits ? { alwaysHits: true } : {}),
      cd: move.cooldown ?? 0, ...(move.cast ? { cast: move.cast } : {}), shape: move.target ?? '',
      // Geometry for the pack fight (groupFight in hunt-sim.mjs).
      ...(move.range ? { range: move.range } : {}), ...(move.radius !== undefined && move.radius !== null ? { radius: move.radius } : {}),
      ...(move.pattern ? { pattern: move.pattern } : {}), ...(move.volley ? { volley: move.volley } : {}),
      ...(move.width ? { width: move.width } : {}), ...(move.pierce ? { pierce: true } : {}),
      ...(move.hits > 1 ? { hits: move.hits } : {}), ...(move.hitSpan ? { hitSpan: move.hitSpan } : {}),
      ...(move.speed ? { speed: move.speed } : {}), ...(move.impactDelay ? { impactDelay: move.impactDelay } : {}),
      ...(move.dodge ? { dodge: true } : {}), ...(move.offGcd ? { offGcd: true } : {}),
      ...(move.effect ? { effect: move.effect } : {}),
      ...(effectsOf(move).length ? { fx: effectsOf(move) } : {}), ...(move.effect === 'EFFECT_BELLY_DRUM' ? { hpCost: 0.5 } : {}),
      // Move drawbacks & sustain simulated in fightPack (self-confusion, self-debuff, recoil, crash, drain, focus).
      ...(selfConfusion(move) ? { selfConf: selfConfusion(move) } : {}),
      ...(debuff ? { selfDebuff: debuff } : {}),
      ...(recoil ? { recoil } : {}),
      ...(crash ? { crash } : {}),
      ...(drain ? { drain } : {}),
      ...(move.effect === 'EFFECT_FOCUS_PUNCH' ? { focus: true } : {}),
    };
  };
  const species = {};
  for (const row of snapshot.species) {
    const learn = [...(row.moves ?? [])].filter(move => move.key)
      .sort((a, b) => (a.level ?? 0) - (b.level ?? 0)).map(move => { addMove(move); return [move.level ?? 1, move.key]; });
    species[row.id] = {
      id: row.id, name: row.name, key: row.key, types: row.types.map(lower), base: row.stats,
      expYield: row.expYield ?? 0, learn, evolutions: row.evolutions ?? [],
    };
  }
  for (const mega of snapshot.megaForms ?? []) {
    const base = species[mega.baseId];
    if (!base) continue;
    species[mega.id] = {
      id: mega.id, baseId: mega.baseId, name: mega.name, key: mega.id,
      types: mega.types.map(lower), base: mega.stats, expYield: base.expYield,
      learn: base.learn, evolutions: [], mega: true,
    };
  }
  const machines = {};
  for (const [kind, list] of [['HM', snapshot.hms ?? []], ['TM', snapshot.tms ?? []]]) {
    for (const machine of list) {
      addMove(machine.move);
      // mini: from the Mini TM Box (cheap); price: HMs at the Celadon Store.
      machines[machine.move.key] = {
        kind, dex: machine.dex, ...(machine.mini ? { mini: true } : {}), ...(machine.box ? { box: machine.box } : {}), ...(machine.price ? { price: machine.price } : {}),
      };
    }
  }
  const loot = snapshot.hunts?.length ? lootRules(snapshot) : null;
  const hunts = (snapshot.hunts ?? []).map(hunt => ({
    id: hunt.id, region: hunt.region, name: hunt.name, recLv: hunt.recLv, main: hunt.main, badge: hunt.badge ?? 0,
    mode: hunt.mode, hand: hunt.hand,
    goldPerKill: loot.lootPerKill(hunt, loot.beginnerEnd) + loot.captureProfit,
    beginnerGoldPerKill: loot.lootPerKill(hunt, 1) + loot.captureProfit,
    slots: hunt.slots.filter(slot => !slot.fm).map(slot => ({ dex: slot.dex, lv: slot.lv, w: slot.w, on: slot.on })),
  }));
  const hunting = snapshot.hunting ?? {};
  return {
    species, moves, machines, hunts, chart,
    config: {
      gcd: { base: 1200, min: 700, max: 2000 }, dmgScale: 0.6, areaFactor: 0.75, dodgeSoften: 0.5, packFrom: 4,
      shinyStats: hunting.shinyStats ?? 1.5, koExpMult: hunting.koExpMult ?? 0.25,
      koExpCut: hunting.koExpCut ?? {}, koExpFloor: hunting.koExpFloor ?? {}, veteran: hunting.veteran ?? null,
      spawn: hunting.spawn ?? null,
      ...(loot ? { loot: { beginnerEnd: loot.beginnerEnd, ballValue: loot.ballValue, margin: loot.margin } } : {}),
      // Healing during the hunt (configuration module socialLinks-*.js and the Poképédia guide "Itens e
      // bolsa"): out of a fight the Pokémon regains regenPerSec of its HP per second; potions share a wait
      // of healCooldownMs; Hiperpoção heals 200 HP (₽1.200), Poção Sagrada heals 600 HP (₽720, Outland/Frontier/
      // Sinnoh Nv. 200+), Poção da Névoa heals 1.000 HP (₽1.500, same regions, Nv. 300+).
      heal: hunting.heal ?? {
        regenPerSec: 0.01, cooldownMs: 7000, potionHp: 200, potionPrice: 1200,
        sacred: { hp: 600, price: 720, monLv: 200, regions: ['outland', 'frontier', 'boreal'] },
        mist: { hp: 1000, price: 1500, monLv: 300, regions: ['outland', 'frontier', 'boreal'] },
      },
      wildStarSign: hunting.wildStarSign ?? { outland: 1 },
    },
    overrides: { ...STATIC_HUNT_OVERRIDES, ...(snapshot.huntOverrides ?? {}) },
  };
}
