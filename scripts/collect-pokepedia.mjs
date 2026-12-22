import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const WIKI = 'https://pokeafk.io/pokepedia/';
const GAME = 'https://pokeafk.io/';
const ASSET_PREFIX = new URL('/assets/', WIKI);
const OUTPUT = new URL('../dados/pokepedia-data.json', import.meta.url);
const STAT_KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
const CATEGORIES = ['physical', 'special', 'status'];
const SELF_EFFECTS = new Set([
  'EFFECT_RESTORE_HP', 'EFFECT_SOFTBOILED', 'EFFECT_MORNING_SUN', 'EFFECT_SYNTHESIS',
  'EFFECT_MOONLIGHT', 'EFFECT_HEAL_BELL', 'EFFECT_REFRESH', 'EFFECT_REST',
  'EFFECT_WISH', 'EFFECT_BELLY_DRUM', 'EFFECT_DESTINY_BOND',
]);
const EXACT_HITS = new Map([
  ['EFFECT_DOUBLE_HIT', 2],
  ['EFFECT_TWINEEDLE', 2],
  ['EFFECT_TRIPLE_KICK', 3],
]);

// Os módulos publicados contêm objetos JS com chaves sem aspas e booleanos
// minificados. Leia somente literais para extrair os dados sem executar o módulo.
function readLiteral(source, start, resolve) {
  const tokens = /\s*(?:"(?:[^"\\]|\\.)*"|-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?(?:[*/]-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)*|[A-Za-z_$][\w$]*|![01]|[{}\[\]:,])/yi;
  tokens.lastIndex = start;
  let token;

  function next() {
    const match = tokens.exec(source);
    if (!match) throw new Error('Valor inesperado no catálogo da Poképédia.');
    token = match[0].trimStart();
    return token;
  }

  function expect(expected) {
    if (token !== expected) throw new Error('Esperava ' + expected + ', encontrei ' + token + '.');
  }

  function value(isRoot = false) {
    const current = token;
    if (current === '{' || current === '[') {
      const object = current === '{';
      const end = object ? '}' : ']';
      const result = object ? Object.create(null) : [];
      next();
      while (token !== end) {
        if (object) {
          const key = token.startsWith('"') ? JSON.parse(token) : token;
          if (!/^(?:[A-Za-z_$][\w$]*|\d+)$/.test(token) && !token.startsWith('"')) {
            throw new Error('Chave inesperada no catálogo da Poképédia.');
          }
          next();
          expect(':');
          next();
          result[key] = value();
        } else {
          result.push(value());
        }
        if (token === end) break;
        expect(',');
        next();
      }
      // A raiz termina aqui. Não tokenize o código que vem depois do literal.
      if (!isRoot) next();
      return result;
    }
    let result;
    if (current.startsWith('"')) result = JSON.parse(current);
    else if (current === '!0' || current === 'true') result = true;
    else if (current === '!1' || current === 'false') result = false;
    else if (current === 'null') result = null;
    else if (readNumber(current) !== undefined) result = readNumber(current);
    else if (resolve && /^[A-Za-z_$][\w$]*$/.test(current)) result = resolve(current);
    else throw new Error('Valor não literal no catálogo da Poképédia: ' + current);
    next();
    return result;
  }

  next();
  const root = value(true);
  return { root, end: tokens.lastIndex };
}

function readTable(source, pattern, label, resolve) {
  const match = pattern.exec(source);
  if (!match) throw new Error('Tabela da Poképédia não encontrada: ' + label + '.');
  try {
    return readLiteral(source, match.index + match[0].length, resolve);
  } catch (error) {
    throw new Error('Tabela da Poképédia inválida (' + label + '): ' + error.message, { cause: error });
  }
}

// The rule lines carry code since Sinnoh (`${ge.gripMax}`), so read only each rule's power label.
function readPowerRules(source) {
  const start = /\b(?<name>[\w$]+)\s*=\s*(?=\{\s*RETURN\s*:\s*\{\s*line\s*:)/.exec(source);
  if (!start) throw new Error('Tabela da Poképédia não encontrada: poder especial.');
  const open = start.index + start[0].length;
  const close = readBalancedCall(source, open, '{', '}');
  if (close < 0) throw new Error('Tabela da Poképédia inválida (poder especial).');
  const rules = {};
  for (const entry of splitTopLevel(source.slice(open + 1, close))) {
    const key = entry.match(/^\s*([A-Z_0-9]+)\s*:\s*\{/)?.[1];
    if (!key) throw new Error('Tabela da Poképédia inválida (poder especial): ' + entry.slice(0, 40));
    const power = entry.match(/,\s*power\s*:\s*"([^"]+)"\s*\}\s*$/)?.[1];
    rules[key] = power ? { power } : {};
  }
  const prefix = start.groups.name + '.';
  const assignments = source.slice(close + 1).match(/^(?:\s*;\s*[\w$.]+(?:\s*=\s*[\w$.]+)+)+/)?.[0] ?? '';
  for (const line of assignments.split(';').filter(part => part.trim())) {
    const names = line.split('=').map(part => part.trim());
    if (names.some(part => !part.startsWith(prefix))) break;
    const last = names.pop().slice(prefix.length);
    if (!rules[last]) throw new Error('Regra de poder desconhecida: ' + last + '.');
    for (const alias of names) rules[alias.slice(prefix.length)] = rules[last];
  }
  return rules;
}

function normalizeStats(base, name) {
  if (!base || STAT_KEYS.some(stat => !Number.isInteger(base[stat]) || base[stat] < 1)) {
    throw new Error('Stats base incompletos para ' + name + '.');
  }
  return Object.fromEntries(STAT_KEYS.map(stat => [stat, base[stat]]));
}

function normalizeMove(move, runtime, powerRule) {
  if (!move || !CATEGORIES.includes(move.category)) {
    throw new Error('Golpe de nível sem definição válida: ' + String(move?.id));
  }

  const target = runtime?.shape ?? null;
  const effects = runtime?.effect ?? [];
  // Segue a indicação da Poképédia de golpes que ainda não fazem nada.
  const hasRequiredEffect = target === 'self' || target === 'field'
    ? SELF_EFFECTS.has(move.effect) || effects.some(effect => effect.on === 'self')
    : move.category !== 'status' || effects.length > 0;
  const implemented = Boolean(runtime && target !== 'borrow' && target !== 'trap' && hasRequiredEffect);
  let powerMode = 'standard';
  if (!implemented) powerMode = 'unimplemented';
  else if (move.category === 'status') powerMode = 'status';
  else if (powerRule?.power === 'VARIA') powerMode = 'variable';
  else if (powerRule?.power === 'FIXO') powerMode = 'fixed';

  const effectivePower = move.power > 1 ? move.power : runtime?.power;
  const hits = runtime?.hits ?? EXACT_HITS.get(move.effect);
  return {
    id: move.id,
    key: move.key,
    name: move.name,
    type: move.type,
    category: move.category,
    power: powerMode === 'standard' && effectivePower > 1 ? effectivePower : null,
    powerMode,
    accuracy: move.accuracy === 0 ? 100 : move.accuracy ?? null,
    ...(move.accuracy === 0 ? { alwaysHits: true } : {}),
    cooldown: runtime?.cd ?? null,
    target,
    range: runtime?.range ?? null,
    ...(runtime?.radius !== undefined ? { radius: runtime.radius } : {}),
    ...(runtime?.width > 1 ? { width: runtime.width } : {}),
    ...(runtime?.cast ? { cast: runtime.cast } : {}),
    // Travel speed in tiles per second. For an area move (Fire Blast, Sludge) and a piercing one
    // (Wing Attack, Megahorn) the game shows the warning for cast + distance ÷ speed (oT and rT in
    // main-*.js); other dashes and projectiles do not add it.
    ...(runtime?.speed ? { speed: runtime.speed } : {}),
    ...(runtime?.pierce ? { pierce: true } : {}),
    // Future Sight: the hit lands this long after the cast.
    ...(runtime?.impactDelayMs ? { impactDelay: runtime.impactDelayMs / 1000 } : {}),
    // The game's own flag: can the target step out of this move? (melee, homing, field: no)
    ...(typeof runtime?.dodge === 'boolean' ? { dodge: runtime.dodge } : {}),
    ...(runtime?.offGcd ? { offGcd: true } : {}),
    // Exact tiles of the area (table ld in selectStyle-*.js, copied to modelo/patterns.mjs) and the moves
    // that land in several waves (Sinnoh, 2026-12): volley n shots, one per second, the last with double
    // power (Ice Shard); spin n hits of 1/n of the power (Gyro Ball); rain n waves on different tiles
    // (Attack Order); ripple n rings or rows, each foe hit once (Giga Impact, Avalanche); stick explodes
    // where the target is (Magnet Bomb); follow, back and push: the leap follows, returns, throws the foe.
    ...Object.fromEntries(['pattern', 'volley', 'spin', 'rain', 'ripple', 'stick', 'follow', 'back', 'push']
      .filter(field => runtime?.[field]).map(field => [field, runtime[field]])),
    ...(hits ? { hits } : {}),
    ...(runtime?.span && hits ? { hitSpan: runtime.span } : {}),
    // A Poképédia documenta 2 a 5, e a própria estimativa do jogo usa 3.
    ...(move.effect === 'EFFECT_MULTI_HIT' ? { minHits: 2, maxHits: 5, estimatedHits: 3 } : {}),
    ...(move.key === 'DESTINY_BOND' || move.key === 'PERISH_SONG' ? { manualOnly: true } : {}),
    effect: move.effect ?? null,
    ...(move.effectChance ? { effectChance: move.effectChance } : {}),
    ...(effects.length ? { effects } : {}),
    implemented,
  };
}

// Capture rules and hunts live in the game config module (imported by the catalog).
// Capture price = level price (curve, at the level the Pokémon arrives) × capture tier factor.
// The config writes numbers such as "1/2e3" and "60*6e4". Read only numeric operands.
const readNumber = text => {
  if (!text) return undefined;
  const [first, ...tail] = text.split(/([*/])/);
  let value = Number(first);
  for (let index = 0; index < tail.length; index += 2) {
    const operand = Number(tail[index + 1]);
    value = tail[index] === '*' ? value * operand : value / operand;
  }
  return Number.isFinite(value) ? value : undefined;
};

function collectConfig(config) {
  if (!config) return {};
  const { root: capture } = readTable(config, /\bcapture\s*:\s*(?=\{\s*curve\s*:)/, 'captura');
  const { root: caughtLevel } = readTable(config, /\bcaughtLevel\s*:\s*(?=\[)/, 'nível capturado');
  const caughtMaxLevel = Number(config.match(/\bcaughtMaxLevel\s*:\s*(\d+)/)?.[1]);
  // Johto/Hoenn: level by evolution stage ({3: [15, 30, 65], 2: [30, 65]}); other regions: one level.
  const { root: caughtRegionLevel } = readTable(config, /\bcaughtRegionLevel\s*:\s*(?=\{)/, 'nível capturado por região');
  const { root: caughtStageLevel } = readTable(config, /\bcaughtStageLevel\s*:\s*(?=\{)/, 'nível capturado por estágio');
  const maxLevel = Number(config.match(/\bmaxLevel\s*:\s*(\d+)/)?.[1]);
  const huntsSource = config.match(/JSON\.parse\(`(\[\{"id":"[a-z]+-[^`]*)`\)/)?.[1];
  if (!huntsSource || !caughtMaxLevel) throw new Error('Hunts ou nível de captura não encontrados na configuração do jogo.');
  const hunts = JSON.parse(huntsSource).map(hunt => ({
    id: hunt.id, region: hunt.region, name: hunt.name, main: hunt.main, recLv: hunt.recLv,
    levels: hunt.levels, badge: hunt.badge ?? 0, ...(hunt.rod ? { rod: hunt.rod } : {}),
    ...(hunt.mode ? { mode: hunt.mode } : {}), ...(hunt.hand ? { hand: hunt.hand } : {}),
    // Outland and Nightmare hunts carry their own shiny chance (1 = every wild one is shiny).
    ...(hunt.shinyOdds !== undefined ? { shinyOdds: hunt.shinyOdds } : {}),
    ...(hunt.anyShiny !== undefined ? { anyShiny: hunt.anyShiny } : {}),
    slots: hunt.slots.map(slot => ({ dex: slot.dex, lv: slot.lv, w: slot.w, on: slot.on, ...(slot.fm ? { fm: slot.fm } : {}) })),
  }));
  // Outland used to boost shinies of its own wild species. The new config gives those slots
  // shinyOdds: 0 and rolls an unrelated random or Soul Totem species instead (guide "Shiny").
  const shinyOdds = readNumber(config.match(/\bshinyOdds\s*:\s*([\d.e+\-/]+)/)?.[1]);
  const { root: outland } = readTable(config, /\boutland\s*:\s*(?=\{)/, 'shiny de Outland');
  const outlandHunts = hunts.filter(hunt => hunt.region === 'outland');
  const randomOutland = outland.anyShiny > 0 && outlandHunts.length > 0
    && outlandHunts.every(hunt => hunt.shinyOdds === 0);
  const outlandMult = outland.shinyMult ?? (randomOutland ? 0 : undefined);
  const killsPerHour = readNumber(config.match(/\bkillsPerHour\s*:\s*([\d.e+\-/]+)/)?.[1]);
  if (!(shinyOdds > 0)) throw new Error('Chance de shiny padrão não encontrada na configuração do jogo.');
  if (!(killsPerHour > 0)) throw new Error('Ritmo da caça do MAPA não encontrado na configuração do jogo.');
  if (!Number.isFinite(outlandMult) || outlandMult < 0) throw new Error('Regra de shiny de Outland não reconhecida no catálogo.');
  // What each ball adds to the capture spend ("Sorte acumulada"): {"poke-ball":5,…,"ultra-ball":130}.
  // The AFK Ball "Vale 2 Ultra Balls nas capturas não lendárias" (item text).
  const ballTable = config.match(/\{"poke-ball":(\d+),"great-ball":(\d+),"net-ball":(\d+),"ultra-ball":(\d+)/);
  if (!ballTable) throw new Error('Valores das bolas não encontrados na configuração do jogo.');
  // Hunt suggestion (hunt-sim.mjs): shiny stat multiplier, XP per knockout and the hunt pace numbers.
  const shinyStats = readNumber(config.match(/\bshinyStats\s*:\s*([\d.e+\-/]+)/)?.[1]);
  const koExpMult = readNumber(config.match(/\bkoExpMult\s*:\s*([\d.e+\-/]+)/)?.[1]);
  const { root: koExpCut } = readTable(config, /\bkoExpCut\s*:\s*(?=\{)/, 'corte de XP');
  const { root: koExpFloor } = readTable(config, /\bkoExpFloor\s*:\s*(?=\{)/, 'piso de XP');
  const { root: veteran } = readTable(config, /\bveteran\s*:\s*(?=\{)/, 'bônus de treinador');
  if (!shinyStats || !koExpMult) throw new Error('Atributos do shiny ou XP por abate não encontrados na configuração do jogo.');
  // Spawns ("Faixas das caças" guide): bands 1–6 by recommended level; each trainer keeps
  // max(wildsPerPlayer, band + quotaPlus) wild ones standing; from packSpawn.from on they come in groups of
  // packSpawn.size every packSpawn.everyMs, before that one every wildSpawnEveryMs; dodge[band] of the
  // moves they see coming.
  const { root: combat } = readTable(config, /\bcombat\s*:\s*(?=\{\s*dmgScale\s*:)/, 'regras de combate');
  const packSpawn = combat.packSpawn;
  const wildDodge = combat.dodge;
  const wildSpawnEveryMs = readNumber(config.match(/\bwildSpawnEveryMs\s*:\s*([\d.e+\-/]+)/)?.[1]);
  const wildsPerPlayer = readNumber(config.match(/\binstanceWildsPerPlayer\s*:\s*([\d.e+\-/]+)/)?.[1]);
  const quotaPlus = combat.quotaPlus;
  if (!wildSpawnEveryMs || !wildsPerPlayer || !quotaPlus || !packSpawn?.everyMs || !wildDodge) throw new Error('Ritmo de aparição dos selvagens não encontrado na configuração do jogo.');
  const spawn = { packFrom: packSpawn.from, packSize: packSpawn.size, packEveryMs: packSpawn.everyMs, everyMs: wildSpawnEveryMs, wildsPerPlayer, quotaPlus, dodge: wildDodge };
  const regenPerSec = readNumber(config.match(/\bregenPerSec\s*:\s*([\d.e+\-/]+)/)?.[1]) ?? 0.01;
  const cooldownMs = readNumber(config.match(/\bhealCooldownMs\s*:\s*([\d.e+\-/]+)/)?.[1]) ?? 7000;
  const sacred = outland?.sacred;
  const heal = {
    regenPerSec, cooldownMs, potionHp: 200, potionPrice: 1200,
    ...(sacred?.potion ? {
      sacred: { hp: sacred.potion.hp ?? 600, price: sacred.potion.price ?? 720, monLv: sacred.monLv ?? 200, regions: ['outland', 'frontier', 'boreal'] },
    } : {}),
    ...(sacred?.mist ? {
      mist: { hp: sacred.mist.hp ?? 1000, price: sacred.mist.price ?? 1500, monLv: sacred.mist.monLv ?? 300, regions: ['outland', 'frontier', 'boreal'] },
    } : {}),
  };
  const [poke, great, net, ultra] = ballTable.slice(1).map(Number);
  const balls = { poke, great, net, ultra, afk: 2 * ultra };
  return {
    outland,
    shiny: { odds: shinyOdds, outlandMult, killsPerHour,
      ...(randomOutland ? { outlandAnyOdds: outland.anyShiny, outlandSoulOdds: outland.soulShiny } : {}) },
    hunting: { shinyStats, koExpMult, koExpCut, koExpFloor, veteran, spawn, heal, wildStarSign: { outland: 1 } },
    // The ball chance also needs the regional floors (regionFloor), fixed prices (speciesCatch), the
    // guaranteed multiple (certainAt) and the margin schedule (profitSchedule); see the "Captura" guide.
    capture: {
      curve: capture.curve, first: capture.first, groups: capture.groups, caughtLevel, caughtMaxLevel,
      caughtRegionLevel, caughtStageLevel, maxLevel,
      regionFloor: capture.regionFloor, speciesCatch: capture.speciesCatch, certainAt: capture.certainAt,
      profitSchedule: capture.profitSchedule, shiny: capture.shiny, shinyCatch: capture.shinyCatch, ivCatch: capture.ivCatch,
      balls,
    },
    hunts,
  };
}

function readTrainerXp(config) {
  const binding = config.match(/\b([\w$]+) as T(?=[,}])/)?.[1]?.replaceAll('$', '\\$');
  const trainerXp = Number(config.match(new RegExp('(?:^|[,; ])' + binding + '=(\\d+(?:\\.\\d+)?)(?=[,;])'))?.[1]);
  if (!(trainerXp > 0)) throw new Error('Multiplicador de XP do treinador não encontrado.');
  return trainerXp;
}

// Per-hunt XP and bulk overrides (shared/huntCombatRules.ts): Hoenn (g/f in socialLinks),
// Frontier (Go/ev in selectStyle) and Outland (eo + outland.xpRate/xpLadder/bulk/tune).
// Sinnoh (boreal): the XP ceiling of the band ÷ kills per hour, bulk and the wild ones' own moves.
function collectHuntOverrides(catalog, config, hunts, species, hunting, outland, main, moves) {
  const trainerXp = readTrainerXp(config);
  const speciesById = new Map(species.map(sp => [sp.id, sp]));
  const speciesByKey = new Map(species.map(sp => [sp.key.toLowerCase(), sp]));
  const huntById = new Map(hunts.map(hunt => [hunt.id, hunt]));
  const wildXp = (dex, lv, region) => {
    const sp = speciesById.get(dex);
    const cut = hunting.koExpCut?.[dex] ?? 1;
    const raw = Math.floor((sp?.expYield ?? 0) * cut * lv / 7);
    return Math.max(1, Math.round(raw * hunting.koExpMult), hunting.koExpFloor?.[region] ?? 0);
  };
  const trainerFromWild = xp => (xp > 0 ? Math.max(xp + 1, Math.round(xp * trainerXp)) : 0);
  const overrides = {};

  // Hoenn: target trainer XP per KO (ko) and bulk, solving for the main species' XP multiplier.
  const { root: hoennTable } = readTable(config, /=\s*(?=\{\s*"hoenn-[a-z0-9-]+"\s*:\s*\{\s*dex\s*:)/, 'regras de XP e bulk de Hoenn');
  for (const [id, entry] of Object.entries(hoennTable)) {
    const hunt = huntById.get(id);
    if (!hunt || !(entry.ko > 0)) continue;
    const avg = mult => {
      let sum = 0, weight = 0;
      for (const slot of hunt.slots) {
        let lvSum = 0;
        for (let lv = slot.lv[0]; lv <= slot.lv[1]; lv++) {
          const base = wildXp(slot.dex, lv, hunt.region);
          lvSum += trainerFromWild(slot.dex === entry.dex && base > 0 ? Math.max(1, Math.round(base * mult)) : base);
        }
        sum += slot.w * lvSum / (slot.lv[1] - slot.lv[0] + 1);
        weight += slot.w;
      }
      return weight ? sum / weight : 0;
    };
    const base = avg(1);
    let mult = base > 0 ? Math.floor(entry.ko / base * 1000) / 1000 : 1;
    while (mult > 0.001 && avg(mult) > entry.ko) mult = Math.round((mult - 0.001) * 1000) / 1000;
    const rule = {
      ...(entry.bulk !== undefined && entry.bulk !== 1 ? { bulk: entry.bulk } : {}),
      ...(mult !== 1 ? { xp: { [entry.dex]: mult } } : {}),
    };
    if (Object.keys(rule).length) overrides[id] = rule;
  }

  // Frontier: target XP/h ÷ target kills/h per level band, plus per-hunt bulk.
  const goMatch = catalog.match(/Object\.fromEntries\([\w$]+\.map\(\w+=>\{const\s+(\w+)=\w+\.bandStart,\[(\w+),(\w+)\]=([\w$]+)\[\w+\.id\],(\w+)=([\w$]+)\[\1\];return\[\w+\.id,\{dex:\w+\.dex,levels:\w+\.levels,bulk:\2,ko:Math\.round\(\5\/([\w$]+)\[\1\]\),gold:\3,xpPerHour:\5\}\]\}\)\)/);
  if (goMatch) {
    const readByName = (binding, label) => readTable(catalog,
      new RegExp('(?:^|[,; ])' + binding.replaceAll('$', '\\$') + '\\s*=\\s*(?=\\{)'), label).root;
    const pairs = readByName(goMatch[4], 'bulk e ouro de Frontier');
    const xpTargets = readByName(goMatch[6], 'XP/h de Frontier');
    const koTargets = readByName(goMatch[7], 'abates/h de Frontier');
    for (const hunt of hunts) {
      if (hunt.region !== 'frontier') continue;
      const pair = pairs[hunt.id];
      const bandStart = Number(hunt.id.split('-')[1]);
      if (!pair || !xpTargets[bandStart] || !koTargets[bandStart]) continue;
      const ko = Math.round(xpTargets[bandStart] / koTargets[bandStart]);
      const [low, high] = hunt.levels;
      const avg = mult => {
        let sum = 0;
        for (let lv = low; lv <= high; lv++) sum += trainerFromWild(Math.max(1, Math.round(wildXp(hunt.main, lv, 'frontier') * mult)));
        return sum / (high - low + 1);
      };
      const base = avg(1);
      let steps = base > 0 ? Math.floor(ko / base * 1e5) : 1e5;
      while (steps > 1 && avg(steps / 1e5) > ko) steps--;
      const mult = steps / 1e5;
      overrides[hunt.id] = {
        ...(pair[0] !== 1 ? { bulk: pair[0] } : {}),
        ...(mult !== 1 ? { xp: { [hunt.main]: mult } } : {}),
      };
    }
  }

  // Outland: normalized XP by tier + level ladder, and bulk = tier bulk × per-hunt tune.
  const outlandListMatch = catalog.match(/=\s*(?=\[\s*\{\s*id\s*:\s*"outland-)/);
  if (outlandListMatch && outland?.xpLadder && outland?.xpRate) {
    const spread = /,\s*\.\.\.([\w$]+)\.flatMap\(\(\[\w+,\w+,\w+,\w+\]\)=>\w+\.map\(\w+=>\(\{id:"outland-"\+\w+,map:\w+,tier:\w+,on:\w+,main:\w+,species:\[\w+\]\}\)\)\)(?=\])/;
    const expanded = catalog.replace(spread, (_, binding) => {
      const { root: groups } = readTable(catalog,
        new RegExp('(?:^|[,; ])' + binding.replaceAll('$', '\\$') + '\\s*=\\s*(?=\\[)'), 'grupos de Outland');
      const items = groups.flatMap(([map, tier, on, list]) =>
        list.map(sp => ({ id: 'outland-' + sp, map, tier, on, main: sp, species: [sp] })));
      return ',' + items.map(item => JSON.stringify(item)).join(',');
    });
    const { root: outlandList } = readTable(expanded, /=\s*(?=\[\s*\{\s*id\s*:\s*"outland-)/, 'hunts de Outland');
    for (const entry of outlandList) {
      const hunt = huntById.get(entry.id);
      const levels = hunt?.levels ?? outland.levels?.[entry.tier];
      if (!levels) continue;
      const tierBulk = typeof outland.bulk === 'number' ? outland.bulk : (outland.bulk?.[entry.tier] ?? 1);
      const bulk = Number((tierBulk * (outland.tune?.[entry.id]?.bulk ?? 1)).toFixed(6));
      const dmg = outland.tune?.[entry.id]?.dmg;
      let ladder = 1;
      for (const [lv, mult] of outland.xpLadder.steps ?? []) if (levels[0] >= lv) ladder = mult;
      const rate = (outland.xpRate[entry.tier] ?? 1) * ladder * outland.xpLadder.ref / ((levels[0] + levels[1]) / 2);
      const xp = {};
      for (const key of entry.species ?? []) {
        const sp = speciesByKey.get(key.toLowerCase());
        if (!sp) continue;
        const yieldVal = sp.expYield * (hunting.koExpCut?.[sp.id] ?? 1);
        xp[sp.id] = Number((rate * 100 / Math.max(1, yieldVal)).toFixed(6));
      }
      overrides[entry.id] = {
        ...(bulk !== 1 ? { bulk } : {}),
        ...(dmg !== undefined && dmg !== 1 ? { dmg } : {}),
        xp,
      };
    }
  }

  // Sinnoh (r2, Ey, Oy, Rce and hce in selectStyle-*.js): a ceiling of trainer XP per hour (in millions) by
  // the mean level, or the last one from the eighth badge on, over the kills per hour gives the XP per KO.
  const sinnohHunts = hunts.filter(hunt => hunt.region === 'boreal');
  if (sinnohHunts.length) {
    const rule = catalog.match(/=(\[\[0,[\d.]+\](?:,\[\d+,[\d.]+\])+\]),[\w$]+=([\d.]+),[\w$]+=(\d+),[\w$]+=[\w$]+\.hunts\.filter\((\w+)=>\4\.region==="boreal"\)/);
    if (!rule) throw new Error('XP das caças de Sinnoh não encontrado no catálogo.');
    const steps = JSON.parse(rule[1]);
    const [top, perHour] = [Number(rule[2]), Number(rule[3])];
    const { root: bulks } = readTable(catalog, /=\s*(?=\{"boreal-[a-z0-9-]+":[\d.]+[,}])/, 'bulk de Sinnoh');
    const { root: wildMoves } = main ? readTable(main, /=\s*(?=\{"boreal-[a-z0-9-]+":\[\d)/, 'golpes dos selvagens de Sinnoh') : { root: {} };
    for (const hunt of sinnohHunts) {
      const [low, high] = hunt.slots[0].lv;
      let ceiling = steps[0][1];
      for (const [from, value] of steps) if ((hunt.levels[0] + hunt.levels[1]) / 2 >= from) ceiling = value;
      if (hunt.badge >= 8) ceiling = top;
      const ko = ceiling * 1e6 / perHour;
      const avg = mult => {
        let sum = 0;
        for (let lv = low; lv <= high; lv++) sum += trainerFromWild(Math.max(1, Math.round(wildXp(hunt.main, lv, 'boreal') * mult)));
        return sum / (high - low + 1);
      };
      let xpSteps = Math.floor(ko / avg(1) * 1e5) + 100;
      while (xpSteps > 1 && avg(xpSteps / 1e5) > ko) xpSteps--;
      const own = wildMoves[hunt.id]?.map(id => moves[id]?.key);
      if (own?.some(key => !key)) throw new Error('Golpe desconhecido nos selvagens de ' + hunt.id + '.');
      overrides[hunt.id] = {
        ...(bulks[hunt.id] && bulks[hunt.id] !== 1 ? { bulk: bulks[hunt.id] } : {}),
        xp: { [hunt.main]: xpSteps / 1e5 },
        ...(own ? { moves: { [hunt.main]: own } } : {}),
      };
    }
  }

  return overrides;
}

// The legendary bosses of BOSSES → BOSS (guia "Arena, duelos e chefes", pedido do usuário, 2026-12-05):
// the catalog lists them as calls like w("regirock",377,250,"hoenn") (id, dex, level, region), and the HP
// grows in a straight line between two points ([[250,1e4],[1e3,25e3]]: 10 mil no Nv. 250, 25 mil no 1000).
function collectBosses(catalog, ids) {
  const call = /[\w$]+\("([a-z-]+)",(\d+),([\d.e]+),"([a-z]+)"\)/g;
  const start = catalog.search(/=\[[\w$]+\("[a-z-]+",\d+,[\d.e]+,"[a-z]+"\)/);
  if (start < 0) return null;
  const list = catalog.slice(start, catalog.indexOf(']', start));
  const bosses = [...list.matchAll(call)].map(([, id, dex, level, region]) => ({ id, dex: Number(dex), level: Number(level), region }));
  if (bosses.length < 10 || bosses.some(boss => !ids.has(boss.dex) || !Number.isFinite(boss.level))) {
    throw new Error('Lista de chefes (BOSSES) inválida no catálogo.');
  }
  const hp = catalog.match(/\[\[([\d.e]+),([\d.e]+)\],\[([\d.e]+),([\d.e]+)\]\],[\w$]+=[\w$]+=>Math\.round\(/);
  if (hp) {
    const [from, fromHp, to, toHp] = hp.slice(1).map(Number);
    for (const boss of bosses) {
      const share = Math.min(1, Math.max(0, (boss.level - from) / (to - from)));
      boss.hp = Math.round(fromHp + (toHp - fromHp) * share);
    }
  }
  return bosses;
}
// Invasão Lendária (guia "Eventos"): the legendaries that can invade ({dex:145,terrain:"mountain",
// element:"electric"}, …; only revealed when it opens) and the fight (displayLevel 1e3, maxHp 1e7).
function collectInvasion(catalog, ids) {
  const start = catalog.search(/=\[\{dex:\d+,terrain:"[a-z]+",element:"[a-z]+"/);
  if (start < 0) return null;
  const list = catalog.slice(start, catalog.indexOf(']', start));
  const dex = [...list.matchAll(/\{dex:(\d+),terrain:/g)].map(match => Number(match[1]));
  const fight = catalog.match(/\{dex:\d+,displayLevel:([\d.e]+),[^}]*?maxHp:([\d.e]+)/);
  if (dex.length < 5 || dex.some(id => !ids.has(id))) throw new Error('Lista da Invasão Lendária inválida no catálogo.');
  return { ...(fight ? { level: Number(fight[1]), hp: Number(fight[2]) } : {}), dex };
}
// Raid Gigantamax da guilda (guia "Guildas"): one of these shiny Gigantamax a day ("3-gmax":G(3,"3-mega"):
// the boss has the species' types; kit = whose moves it uses, the Mega's when the species has one).
function collectGigantamax(catalog, ids) {
  const found = [...catalog.matchAll(/"(\d+)-gmax":[\w$]+\((\d+),"([\w-]+)"\)/g)]
    .map(([, key, dex, kit]) => ({ dex: Number(dex), kit }));
  if (!found.length) return null;
  if (found.some(entry => !ids.has(entry.dex))) throw new Error('Lista de Gigantamax inválida no catálogo.');
  return found;
}

function collectLeague(catalog, config, trainers, species, moves, runtime, powerRules) {
  const { root: regions } = readTable(catalog, /=\s*(?=\[\s*\{id:"(?:hoenn|kanto|johto)",name:"[^"]+",ready:![01],badges:"[^"]+",gyms:)/, 'ginásios e Liga');
  const { root: arena } = readTable(config, /\barena:\s*(?=\{pickMs:)/, 'arena');
  const passReference = name => {
    const pattern = new RegExp('(?:^|[,; ]|\\bconst\\s+)' + name.replaceAll('$', '\\$') + '\\s*=\\s*"([\\w-]+-pass)"');
    const pass = config.match(pattern)?.[1];
    if (!pass) throw new Error('Passe regional não encontrado: ' + name + '.');
    return pass;
  };
  const { root: passes } = readTable(config, /\bregionPass:\s*(?=\{)/, 'passes regionais', passReference);
  const { root: prizes } = readTable(config, /\bchampionPrize:\s*(?=\{)/, 'prêmios dos campeões', passReference);
  const { root: gates } = readTable(config, /\bregionGates:\s*(?=\{)/, 'níveis de acesso');
  const { root: candy } = readTable(config, /\bgoldenCandy:\s*(?=\{)/, 'Doce Dourado');
  const { root: startingBag } = readTable(config, /\bstartingBag:\s*(?=\{)/, 'bolsa inicial');
  const { root: xpBonus } = readTable(catalog, /=\s*(?=\{start:100,middle:200,target:300,extraAtMiddle:)/, 'curva de XP avançada');
  const { root: xpAnchors } = readTable(catalog, /=\s*(?=\[\[1,0\],\[5,500\],\[7,850\])/,
    'curva de XP adicional');
  const { root: trainerSlowdown } = readTable(catalog, /=\s*(?=\{from:225,mult:)/, 'XP do treinador');
  const curveMap = catalog.match(/\{medium_fast:([\w$]+),erratic:([\w$]+),fluctuating:([\w$]+),medium_slow:([\w$]+),fast:([\w$]+),slow:([\w$]+)\}/);
  if (!curveMap) throw new Error('Curvas de XP por espécie não encontradas.');
  const curves = Object.fromEntries(['medium_fast', 'erratic', 'fluctuating', 'medium_slow', 'fast', 'slow']
    .map((key, index) => {
      const name = curveMap[index + 1].replaceAll('$', '\\$');
      return [key, readTable(catalog, new RegExp('(?:^|[,; ])' + name + '=\\s*(?=\\[)'), key).root];
    }));
  const { root: huntConfig } = readTable(config, /JSON\.parse\(\x60(?=\[\{"id":"[a-z]+-)/, 'acesso às caças');
  // The Frontier arena generator marks water arenas as "surf". The same arenas
  // are in the hunt catalog, so expand the diver set using their water environment.
  const frontierArenas = /(new Set\(\["kanto-poliwhirl","kanto-wartortle",[^\]]*),\.\.\.[\w$]+\.filter\((\w+)=>\2\.arena\.on==="surf"\)\.map\((\w+)=>\3\.id\)(?=\]\))/;
  const diverSource = catalog.replace(frontierArenas, (_, list) => [list, ...huntConfig
    .filter(hunt => hunt.region === 'frontier' && hunt.env === 'water').map(hunt => JSON.stringify(hunt.id))].join(','));
  const { root: diverHunts } = readTable(diverSource, /new Set\(\s*(?=\["kanto-poliwhirl","kanto-wartortle",)/, 'caças de Mergulhador');
  const diverIds = new Set(diverHunts);
  const huntAccess = Object.fromEntries(huntConfig.filter(hunt => hunt.env === 'water' || hunt.rod || diverIds.has(hunt.id))
    .map(hunt => [hunt.id, { ...(hunt.rod ? { rod: hunt.rod } : {}), ...(diverIds.has(hunt.id) ? { diver: true } : {}),
      ...(hunt.env === 'water' && !diverIds.has(hunt.id) && !hunt.rod ? { surf: true } : {}) }]));
  const bindings = new Map([...trainers.matchAll(/\b(TRAINER_[A-Z_0-9]+):([\w$]+)(?=[,}])/g)]
    .map(match => [match[1], match[2]]));
  for (const [, binding, id] of trainers.matchAll(/\b([\w$]+) as (TRAINER_[A-Z_0-9]+)(?=[,}])/g)) {
    if (!bindings.has(id)) bindings.set(id, binding);
  }
  const teams = {};
  const combatMoves = {};
  const addTrainer = id => {
    const binding = bindings.get(id)?.replaceAll('$', '\\$');
    if (!binding) throw new Error('Treinador sem time na Poképédia: ' + id);
    const { root } = readTable(trainers, new RegExp('(?:^|[,; ])' + binding + '=\\s*(?=\\{name:)'), id);
    if (!root.party?.length || root.party.length > 6) throw new Error('Time inválido: ' + id);
    teams[id] = root.party.map(mon => {
      if (!species[mon.dex]) throw new Error('Espécie desconhecida no time de ' + id);
      return { ...mon, moves: (mon.moves ?? species[mon.dex].learnset.filter(([lv]) => lv <= mon.lv).slice(-4).map(([, move]) => move))
        .map(moveId => {
          const move = moves[moveId];
          if (!move) throw new Error('Golpe desconhecido no time de ' + id + ': ' + moveId);
          combatMoves[move.key] ??= normalizeMove(move, runtime[moveId], powerRules[move.key]);
          return move.key;
        }) };
    });
  };
  const order = ['kanto', 'johto', 'hoenn'];
  const leagueRegions = order.map(id => {
    const region = regions.find(entry => entry.id === id);
    if (region?.gyms.length !== 8 || region.league?.length !== 5) throw new Error('Liga incompleta: ' + id);
    for (const { trainer } of [...region.gyms, ...region.league]) addTrainer(trainer);
    for (const { trainer } of region.league.slice(0, -1)) if (bindings.has(trainer + '_2')) addTrainer(trainer + '_2');
    return region;
  });
  const blue = [...bindings.keys()].filter(id => /^TRAINER_KANTO_CHAMPION_(FIRST|REMATCH)_/.test(id));
  for (const id of blue) if (!teams[id]) addTrainer(id);
  // Kanto's starter dex numbers. The published alias changed from "w" to "x".
  const { root: starters } = readTable(config, /=\s*(?=\[\s*1\s*,\s*4\s*,\s*7\s*\])/, 'iniciais de Kanto');
  const pokemon = Object.fromEntries(Object.values(species)
    .map(mon => [mon.id, { growthRate: mon.growthRate, evolutions: mon.evolutions }]));
  const trainerXp = readTrainerXp(config);
  return { regions: leagueRegions, teams, blue, moves: combatMoves, pokemon, huntAccess,
    xp: { curves, anchors: xpAnchors, bonus: xpBonus, trainerSlowdown, trainerXp }, arena, passes, prizes, gates, candy, starters, startingBag,
    starterLevel: Number(config.match(/\bstarterLevel:(\d+)/)?.[1] ?? 5),
    starterIv: Number(config.match(/\bstarterIv:(\d+)/)?.[1] ?? 22),
    maxLevel: Number(config.match(/\bmaxLevel:(\d+)/)?.[1] ?? 100),
  };
}

// The public export aliases change when the game is bundled. Follow the table used by the
// resale-price loop from its local import back to the declaration in the configuration module.
function readShopPrices(catalog, config) {
  const table = catalog.match(/Object\.entries\(([\w$]+)\)\)\{[^{}]*\{\.\.\.[\w$]+,price:[\w$]+,sell:Math\.min\(/)?.[1];
  const imports = catalog.match(/\bimport\s*\{([^}]+)\}\s*from\s*"\.\/socialLinks-[\w-]+\.js"/)?.[1];
  const exports = [...config.matchAll(/\bexport\s*\{([^}]+)\}/g)].at(-1)?.[1];
  const sourceOf = (list, alias) => list?.split(',').map(entry => entry.trim().split(/\s+as\s+/))
    .find(([name, target = name]) => target === alias)?.[0];
  const binding = sourceOf(exports, sourceOf(imports, table));
  if (!binding) throw new Error('Importação da tabela de preços da loja não encontrada na Poképédia.');
  const pattern = new RegExp('(?:^|[,; ]|\\b(?:const|let|var)\\s+)' + binding.replaceAll('$', '\\$') + '\\s*=\\s*(?=\\{)');
  const declaration = pattern.exec(config);
  if (!declaration) throw new Error('Tabela da Poképédia não encontrada: preços da loja.');
  const start = declaration.index + declaration[0].length;
  const closeBrace = readBalancedCall(config, start, '{', '}');
  if (closeBrace < 0) throw new Error('Tabela da Poképédia inválida (preços da loja).');
  const source = config.slice(start, closeBrace + 1);
  // The sacred items use computed keys and prices from the literal Outland config, optionally gated
  // by `outland.sacred.shop === "mart"`. Expand those references without evaluating published JS.
  let sacred;
  const readSacred = name => {
    if (sacred) return sacred;
    const configBinding = name.replaceAll('$', '\\$');
    const configPattern = new RegExp('(?:^|[,; ]|\\b(?:const|let|var)\\s+)' + configBinding + '\\s*=\\s*(?=\\{)');
    const gameConfig = configPattern.exec(config);
    if (!gameConfig) throw new Error('Configuração dos itens sagrados não encontrada.');
    sacred = readTable(config.slice(gameConfig.index), /\bsacred\s*:\s*(?=\{)/, 'itens sagrados').root;
    return sacred;
  };
  const conditionalSpread = /(?:,\s*)?\.\.\.([\w$]+)\.outland\.sacred\.shop\s*===\s*"([^"]+)"\s*\?\s*\{([^{}]*)\}\s*:\s*\{\s*\}/g;
  const unwrapped = source.replace(conditionalSpread, (match, name, expected, inner) => {
    const enabled = readSacred(name).shop === expected;
    if (!enabled || !inner.trim()) return '';
    return (match.startsWith(',') ? ',' : '') + inner;
  }).replace(/\{\s*,/, '{');
  const reference = /\[([\w$]+)\.outland\.sacred\.(\w+)\.key\]:\1\.outland\.sacred\.\2\.price/g;
  const prices = unwrapped.replace(reference, (_, name, item) => {
    const { key, price } = readSacred(name)[item] ?? {};
    if (typeof key !== 'string' || !Number.isFinite(price)) throw new Error('Preço do item sagrado não encontrado: ' + item + '.');
    return JSON.stringify(key) + ':' + price;
  });
  return readTable(prices, /^(?=\{)/, 'preços da loja').root;
}

// Parses huntCut:Object.fromEntries(<term>[.concat(<term>, ...)]) without evaluating JS.
function readBalancedCall(source, openParen, open = '(', close = ')') {
  let depth = 0;
  for (let i = openParen; i < source.length; i++) {
    const ch = source[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      for (i++; i < source.length; i++) {
        if (source[i] === '\\') i++;
        else if (source[i] === quote) break;
      }
      continue;
    }
    if (ch === open) depth++;
    else if (ch === close && --depth === 0) return i;
  }
  return -1;
}

function splitTopLevel(source, separator = ',') {
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      for (i++; i < source.length; i++) {
        if (source[i] === '\\') i++;
        else if (source[i] === quote) break;
      }
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') depth++;
    else if (ch === ')' || ch === ']' || ch === '}') depth--;
    else if (ch === separator && depth === 0) {
      parts.push(source.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(source.slice(start));
  return parts;
}

function readHuntCut(config) {
  const header = /\bhuntCut\s*:\s*Object\.fromEntries\s*\(/.exec(config);
  if (!header) {
    if (/\bhuntCut\s*:\s*Object\./.test(config)) throw new Error('Expressão de huntCut mudou no catálogo.');
    return null;
  }
  const openParen = header.index + header[0].length - 1;
  const closeParen = readBalancedCall(config, openParen);
  if (closeParen < 0) throw new Error('Expressão de huntCut mudou no catálogo.');
  const body = config.slice(openParen + 1, closeParen).trim();
  const terms = [];
  let concatIndex = -1, depth = 0;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      for (i++; i < body.length; i++) {
        if (body[i] === '\\') i++;
        else if (body[i] === quote) break;
      }
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') depth++;
    else if (ch === ')' || ch === ']' || ch === '}') depth--;
    else if (depth === 0 && body.startsWith('.concat(', i)) {
      concatIndex = i;
      break;
    }
  }
  if (concatIndex >= 0) {
    const concatOpen = concatIndex + '.concat'.length;
    const concatClose = readBalancedCall(body, concatOpen);
    if (concatClose !== body.length - 1) throw new Error('Expressão de huntCut mudou no catálogo.');
    terms.push(body.slice(0, concatIndex), ...splitTopLevel(body.slice(concatOpen + 1, concatClose)));
  } else {
    terms.push(body);
  }
  const entries = [];
  for (const raw of terms) {
    const term = raw.trim();
    const mapped = term.match(/^(\[[\s\S]*\])\.map\(\s*\(?([\w$]+)\)?\s*=>\s*\[\s*`([^`$]*)\$\{\2\}([^`$]*)`\s*,\s*([\d.e+\-*/]+)\s*\]\s*\)$/);
    if (mapped) {
      const [, list, , prefix, suffix, cutText] = mapped;
      const names = readLiteral(list, 0).root;
      const cut = readNumber(cutText);
      if (!Array.isArray(names) || cut === undefined) throw new Error('Expressão de huntCut mudou no catálogo.');
      for (const name of names) entries.push([prefix + name + suffix, cut]);
      continue;
    }
    const filtered = term.match(/^Object\.entries\(\s*([\w$]+)\s*\)\.filter\(\s*\(\s*\[\s*,\s*([\w$]+)\s*\]\s*\)\s*=>\s*\2\.cut\s*<\s*1\s*\)\.map\(\s*\(\s*\[\s*([\w$]+)\s*,\s*([\w$]+)\s*\]\s*\)\s*=>\s*\[\s*\3\s*,\s*\4\.cut\s*\]\s*\)$/);
    if (filtered) {
      const [, binding] = filtered;
      const { root: table } = readTable(config,
        new RegExp('(?:^|[,; ])' + binding.replaceAll('$', '\\$') + '\\s*=\\s*(?=\\{)'), 'cortes de ' + binding);
      for (const [id, hunt] of Object.entries(table)) if (hunt.cut < 1) entries.push([id, hunt.cut]);
      continue;
    }
    const literal = term.match(/^Object\.entries\(\s*(\{[\s\S]*\})\s*\)$/);
    if (literal) {
      const parsed = readLiteral(literal[1], 0);
      if (parsed.end !== literal[1].length) throw new Error('Expressão de huntCut mudou no catálogo.');
      entries.push(...Object.entries(parsed.root));
      continue;
    }
    throw new Error('Expressão de huntCut mudou no catálogo.');
  }
  return { start: header.index, end: closeParen + 1, cut: Object.fromEntries(entries) };
}

// selectStyle holds the drops, the items and the set of items the vendor won't buy.
// socialLinks: huntCut is built from literal tables plus map/filter/concat. Rebuild it here from
// those literals, without evaluating the shipped expression.
function collectLoot(catalog, config) {
  const { root: drops } = readTable(catalog, /\b[\w$]+\s*=\s*(?=\{\s*1:\s*\[\["leaf-bundle")/, 'drops por espécie');
  const itemReference = name => readTable(catalog,
    new RegExp('(?:^|[,; ])' + name.replaceAll('$', '\\$') + '=\\s*(?=\\{)'), 'item ' + name).root;
  const { root: items } = readTable(catalog, /\b[\w$]+\s*=\s*(?=\{"poke-ball":\{name:"Poké Ball",price:)/, 'itens e preços', itemReference);
  const { root: unsellable } = readTable(catalog, /\b[\w$]+\s*=\s*new Set\((?=\["heart-scale"\]\),[\w$]+=)/, 'itens sem venda');
  const shop = readShopPrices(catalog, config);
  const { root: huntEconomy } = readTable(config, /\bhuntEconomy\s*:\s*(?=\{)/, 'escala do loot');
  const parsedCut = readHuntCut(config);
  // Both loot caps share the published Outland values through a spread of a literal table.
  const caps = /((?:baseGoldPerKoCap|huntGoldPerKoCap)\s*:\s*\{[^{}]*),\s*\.\.\.([\w$]+)\s*\}/g;
  const withoutCut = parsedCut ? config.slice(0, parsedCut.start) + 'huntCut:{}' + config.slice(parsedCut.end) : config;
  const lootSource = withoutCut.replace(caps, (_, field, name) => {
    const { root: outlandCaps } = readTable(config,
      new RegExp('(?:^|[,; ])' + name.replaceAll('$', '\\$') + '\\s*=\\s*(?=\\{)'), 'tetos de loot de Outland');
    return field + ',' + JSON.stringify(outlandCaps).slice(1);
  });
  const { root: huntLoot } = readTable(lootSource, /\bhuntLoot\s*:\s*(?=\{)/, 'regras de loot');
  if (parsedCut) huntLoot.huntCut = parsedCut.cut;
  const itemSales = Object.fromEntries(Object.entries(items).map(([id, item]) => [id, {
    category: item.cat,
    sell: unsellable.includes(id) ? 0 : Math.min(item.sell, Math.floor((shop[id] ?? Infinity) / 2)),
  }]));
  return { drops, itemSales, huntLoot, huntEconomy };
}

export function collectCatalog(catalog, assetUrl, config, trainers, main) {
  const { root: catchTiers } = readTable(catalog, /\b[\w$]+\s*=\s*(?=\{\s*0\s*:\s*\[\s*144\s*,\s*145\s*,)/, 'tiers de captura');
  const catchTierOf = new Map(Object.entries(catchTiers).flatMap(([tier, dexes]) => dexes.map(dex => [dex, Number(tier)])));
  const { root: speciesTable } = readTable(catalog, /\b[\w$]+\s*=\s*(?=\{\s*1\s*:\s*\{\s*id\s*:\s*1\s*,\s*key\s*:\s*"bulbasaur")/, 'espécies');
  const { root: moves } = readTable(catalog, /\b[\w$]+\s*=\s*(?=\{\s*1\s*:\s*\{\s*id\s*:\s*1\s*,\s*key\s*:\s*"POUND")/, 'golpes');
  const { root: runtime } = readTable(catalog, /\b[\w$]+\s*=\s*(?=\{\s*1\s*:\s*\{\s*key\s*:\s*"POUND"\s*,\s*shape\s*:)/, 'combate');
  const { root: megaTable } = readTable(catalog, /\b[\w$]+\s*=\s*(?=\{\s*"3-mega"\s*:\s*\{\s*dex\s*:\s*3)/, 'formas Mega');
  const powerRules = readPowerRules(catalog);

  const species = Object.values(speciesTable).map(entry => {
    const levels = new Map();
    for (const [level, moveId] of entry.learnset) {
      const previous = levels.get(moveId);
      if (previous === undefined || level < previous) levels.set(moveId, level);
    }
    return {
      id: entry.id,
      key: entry.key,
      name: entry.name,
      types: entry.types,
      stats: normalizeStats(entry.base, entry.name),
      // XP a wild one gives when knocked out (Gen 3 yield; hunt suggestion, hunt-sim.mjs).
      ...(Number.isFinite(entry.expYield) ? { expYield: entry.expYield } : {}),
      evolutions: [...new Set(entry.evolutions.map(evolution => evolution.into))],
      ...(catchTierOf.has(entry.id) ? { catchTier: catchTierOf.get(entry.id) } : {}),
      moves: [...levels].map(([moveId, level]) => {
        const move = moves[moveId];
        if (!move) throw new Error('Golpe #' + moveId + ' ausente em ' + entry.name + '.');
        return { ...normalizeMove(move, runtime[moveId], powerRules[move.key]), level };
      }).sort((left, right) => left.level - right.level || left.id - right.id),
    };
  });

  const ids = new Set(species.map(entry => entry.id));
  if (species.length < 493 || ids.size !== species.length || species.some(entry => (
    !Number.isInteger(entry.id) || !entry.moves.length || entry.evolutions.some(id => !ids.has(id))
  ))) {
    throw new Error('Catálogo incompleto ou com IDs e evoluções inválidos.');
  }

  const megaForms = Object.entries(megaTable).map(([id, form]) => ({
    id,
    baseId: form.dex,
    form: form.form,
    name: form.name,
    types: form.types,
    stats: normalizeStats(form.base, form.name),
    stone: form.stone,
    stoneName: form.stoneName,
    movesFromBase: true,
  }));

  if (megaForms.some(form => !ids.has(form.baseId))) {
    throw new Error('Forma Mega sem espécie base.');
  }

  // HMs are sold at the Celadon Store; TMs only come from the random TM Box (and quest 34).
  const prices = Object.fromEntries([...catalog.matchAll(/"(hm-[a-z-]+)":(\d+(?:\.\d+)?(?:e\d+)?)(?=[,}])/g)]
    .map(([, item, price]) => [item, Number(price)]));
  const machines = kind => [...catalog.matchAll(new RegExp(`"(${kind}-[a-z0-9-]+)":\\{move:(\\d+),dex:\\[([\\d,]*)\\]\\}`, 'g'))]
    .map(([, item, moveId, dex]) => {
      const move = moves[moveId];
      if (!move) throw new Error('Golpe #' + moveId + ' ausente em ' + item + '.');
      return {
        item, ...(prices[item] ? { price: prices[item] } : {}),
        move: normalizeMove(move, runtime[moveId], powerRules[move.key]),
        dex: dex.split(',').filter(Boolean).map(Number),
      };
    });
  const hms = machines('hm');
  const allTms = machines('tm');
  if (!hms.length || !allTms.length) throw new Error('Tabelas de TM e HM não encontradas no catálogo.');
  // Mini TM Box (the list right before "mini-tm-box" in selectStyle-*.js): 20 basic-attack TMs, 5% each. The
  // box drops often (hunts, boxes, quests), so these TMs are cheap, unlike the TM Box ones (mini: true).
  const miniList = catalog.match(/=(\[(?:\{item:"tm-[^{}]*\},?)+\]),[\w$]+="mini-tm-box"/)?.[1];
  const miniTms = new Set([...(miniList ?? '').matchAll(/item:"(tm-[a-z0-9-]+)"/g)].map(match => match[1]));
  if (!miniTms.size) throw new Error('Lista da Mini TM Box não encontrada no catálogo.');
  // Gen 4 TMs (the list that starts at TM52, 2026-12): only the ones marked box come from the Sinnoh TM Box.
  // The page of each of the others says "Hoje nenhuma loja, caça, chefe, missão ou prêmio do jogo dá este
  // item", so they stay out of the ranking and are kept only by name (tmsUnavailable).
  const sinnohList = catalog.match(/=(\[\{item:"tm-[^{}]*\btm:"TM52"[^{}]*\}(?:,\{item:"tm-[^{}]*\})*\])/)?.[1] ?? '';
  const sinnohTms = new Map([...sinnohList.matchAll(/\{item:"(tm-[a-z0-9-]+)"([^{}]*)\}/g)]
    .map(match => [match[1], /\bbox:!0/.test(match[2])]));
  if (![...sinnohTms.values()].includes(true)) throw new Error('Lista da Sinnoh TM Box não encontrada no catálogo.');
  const tms = allTms.filter(tm => sinnohTms.get(tm.item) !== false);
  const tmsUnavailable = allTms.filter(tm => sinnohTms.get(tm.item) === false).map(tm => tm.move.name);
  for (const tm of tms) {
    if (miniTms.has(tm.item)) tm.mini = true;
    if (sinnohTms.get(tm.item)) tm.box = 'sinnoh';
  }

  // Inventory of what the game's combat table uses. atualizar-tierlist.mjs compares it with what the
  // ranking knows, so a patch that adds a field, a shape or an effect kind is flagged for review.
  const sorted = values => [...new Set(values)].filter(value => value !== undefined && value !== null).sort();
  const combat = Object.values(runtime);
  const schema = {
    combatFields: sorted(combat.flatMap(Object.keys)),
    shapes: sorted(combat.map(move => move.shape)),
    effectKinds: sorted(combat.flatMap(move => (move.effect ?? []).map(effect => effect.kind))),
    effectFields: sorted(combat.flatMap(move => (move.effect ?? []).flatMap(Object.keys))),
    moveEffects: sorted(Object.values(moves).map(move => move.effect)),
  };

  const { capture, hunts, shiny, hunting, outland } = collectConfig(config);
  const loot = config ? collectLoot(catalog, config) : {};
  const huntOverrides = config && hunts ? collectHuntOverrides(catalog, config, hunts, species, hunting, outland, main, moves) : null;
  for (const key of ['huntLoot', 'huntEconomy']) if (loot[key]) schema[key + 'Fields'] = Object.keys(loot[key]).sort();
  const bosses = collectBosses(catalog, ids);
  const invasion = collectInvasion(catalog, ids);
  const gigantamax = collectGigantamax(catalog, ids);
  const league = trainers ? collectLeague(catalog, config, trainers, speciesTable, moves, runtime, powerRules) : null;
  return {
    sourceUrl: WIKI,
    assets: [assetUrl],
    sha256: createHash('sha256').update(catalog).digest('hex'),
    schema,
    ...loot,
    ...(capture ? { capture } : {}),
    ...(shiny ? { shiny } : {}),
    ...(hunting ? { hunting } : {}),
    ...(huntOverrides ? { huntOverrides } : {}),
    ...(bosses ? { bosses } : {}),
    ...(invasion ? { invasion } : {}),
    ...(gigantamax ? { gigantamax } : {}),
    ...(league ? { league } : {}),
    species,
    megaForms,
    hms,
    tms,
    tmsUnavailable,
    ...(hunts ? { hunts } : {}),
  };
}

async function fetchText(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000), redirect: 'error' });
  if (!response.ok) throw new Error('Falha HTTP ' + response.status + ' em ' + url + '.');
  return response.text();
}

async function fetchCatalog() {
  const html = await fetchText(WIKI);
  const entry = html.match(/src="\/assets\/(pokepedia-[\w-]+\.js)"/)?.[1];
  if (!entry) throw new Error('Script de entrada da Poképédia não encontrado.');
  const scripts = await fetchText(new URL(entry, ASSET_PREFIX));
  const shell = scripts.match(/from"\.\/(shell-[\w-]+\.js)"/)?.[1];
  if (!shell) throw new Error('Módulo de páginas da Poképédia não encontrado.');
  const pages = await fetchText(new URL(shell, ASSET_PREFIX));
  const catalog = pages.match(/from"\.\/(selectStyle-[\w-]+\.js)"/)?.[1];
  if (!catalog) throw new Error('Módulo do catálogo da Poképédia não encontrado.');
  const assetUrl = new URL(catalog, ASSET_PREFIX).href;
  const source = await fetchText(assetUrl);
  const configModule = source.match(/from"\.\/(socialLinks-[\w-]+\.js)"/)?.[1];
  if (!configModule) throw new Error('Módulo de configuração do jogo não encontrado.');
  // Since 2026-12-02 the game splits the catalog: species, moves and the combat table live in a module
  // the catalog imports (moveshapes-*.js). The tables are searched in the catalog plus every module it
  // imports (the config apart), so a table that moves between modules is still found.
  const imported = [...new Set([...source.matchAll(/from"\.\/([\w-]+\.js)"/g)].map(match => match[1]))]
    .filter(name => name !== configModule);
  const parts = [source];
  for (const name of imported) parts.push(await fetchText(new URL(name, ASSET_PREFIX)));
  const trainersModule = pages.match(/import\("\.\/(trainers-[\w-]+\.js)"\)/)?.[1];
  if (!trainersModule) throw new Error('Módulo de treinadores da Poképédia não encontrado.');
  // The moves of Sinnoh's wild Pokémon are only in the game's own module: a small main-*.js that the page
  // loads imports the big one.
  const mainEntry = (await fetchText(GAME)).match(/src="\/assets\/(main-[\w-]+\.js)"/)?.[1];
  if (!mainEntry) throw new Error('Módulo de entrada do jogo não encontrado.');
  const mainModule = [...(await fetchText(new URL(mainEntry, ASSET_PREFIX))).matchAll(/\.\/(main-[\w-]+\.js)/g)]
    .map(match => match[1]).find(name => name !== mainEntry) ?? mainEntry;
  const [config, trainers, main] = await Promise.all([configModule, trainersModule, mainModule]
    .map(name => fetchText(new URL(name, ASSET_PREFIX))));
  return { catalog: parts.join('\n;\n'), assetUrl, config, trainers, main };
}

async function collectFromGameCopy(mode) {
  const snapshot = JSON.parse(await readFile(OUTPUT, 'utf8'));
  const manifest = JSON.parse(await readFile(new URL('../game-copy/download.json', import.meta.url), 'utf8'));
  const asset = prefix => manifest.files.find(file => new URL(file.url).pathname.startsWith('/assets/' + prefix + '-'))?.url;
  const readAsset = url => readFile(new URL('../game-copy/' + new URL(url).pathname.slice(1), import.meta.url), 'utf8');
  const [catalog, config] = await Promise.all(['selectStyle', 'socialLinks'].map(prefix => readAsset(asset(prefix))));
  if (mode === '--liga-local') {
    const [shapes, trainers] = await Promise.all(['roster', 'trainers'].map(prefix => readAsset(asset(prefix))));
    const { league } = collectCatalog(catalog + '\n;\n' + shapes, asset('selectStyle'), config, trainers);
    return { ...snapshot, league };
  }
  const loot = collectLoot(catalog, config);
  const { hunts } = collectConfig(config);
  const flags = new Map(hunts.map(({ id, mode, hand }) => [id, { ...(mode ? { mode } : {}), ...(hand ? { hand } : {}) }]));
  const schema = { ...snapshot.schema, huntLootFields: Object.keys(loot.huntLoot).sort(),
    huntEconomyFields: Object.keys(loot.huntEconomy).sort() };
  return { ...snapshot, ...loot, schema, hunts: snapshot.hunts.map(hunt => ({ ...hunt, ...flags.get(hunt.id) })) };
}

function serializeDataset({ species, megaForms, hms, tms, hunts, league, drops, itemSales, huntOverrides, ...metadata }) {
  const rows = entries => entries.map(entry => '    ' + JSON.stringify(entry)).join(',\n');
  const compactTable = (name, table) => table ? ',\n  "' + name + '": {\n'
    + Object.entries(table).map(([key, entry]) => '    ' + JSON.stringify(key) + ': ' + JSON.stringify(entry)).join(',\n')
    + '\n  }' : '';
  const leagueRows = league && Object.entries(league).map(([key, value]) => {
    if (['teams', 'moves', 'pokemon', 'huntAccess'].includes(key)) {
      const entries = Object.entries(value).map(([id, item]) => '      ' + JSON.stringify(id) + ': ' + JSON.stringify(item));
      return '    ' + JSON.stringify(key) + ': {\n' + entries.join(',\n') + '\n    }';
    }
    return '    ' + JSON.stringify(key) + ': ' + JSON.stringify(value);
  });
  return JSON.stringify(metadata, null, 2).slice(0, -2)
    + compactTable('drops', drops) + compactTable('itemSales', itemSales) + compactTable('huntOverrides', huntOverrides)
    + (leagueRows ? ',\n  "league": {\n' + leagueRows.join(',\n') + '\n  }' : '')
    + ',\n  "species": [\n' + rows(species)
    + '\n  ],\n  "megaForms": [\n' + rows(megaForms)
    + '\n  ],\n  "hms": [\n' + rows(hms)
    + '\n  ],\n  "tms": [\n' + rows(tms)
    + (hunts ? '\n  ],\n  "hunts": [\n' + rows(hunts) : '') + '\n  ]\n}\n';
}

if (/[\\/]collect-pokepedia\.mjs$/.test(process.argv[1] ?? '')) {
  const [, , mode, localFile, localUrl] = process.argv;
  try {
    const local = ['--liga-local', '--loot-local'].includes(mode);
    if (mode && !local && (mode !== '--asset' || !localFile || !localUrl?.startsWith(ASSET_PREFIX.href))) {
      throw new Error('Uso: node scripts/collect-pokepedia.mjs [--liga-local | --loot-local | --asset arquivo URL-do-catálogo]');
    }
    const inputs = mode === '--asset' ? { catalog: await readFile(localFile, 'utf8'), assetUrl: localUrl }
      : local ? null : await fetchCatalog();
    const result = inputs ? collectCatalog(inputs.catalog, inputs.assetUrl, inputs.config, inputs.trainers, inputs.main) : await collectFromGameCopy(mode);
    await writeFile(OUTPUT, serializeDataset(result));
    console.log(result.species.length + ' espécies, ' + result.megaForms.length + ' formas Mega e '
      + (result.hunts?.length ?? 0) + ' hunts.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
