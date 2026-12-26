import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const WIKI = 'https://pokeafk.io/pokepedia/';
const GAME = 'https://pokeafk.io/';
const ASSET_PREFIX = new URL('/assets/', WIKI);
const OUTPUT = new URL('../dados/pokepedia-data.json', import.meta.url);
// What the last collection could not read (not in git); atualizar-tierlist.mjs and avisar-coleta.mjs read it.
const STATUS = new URL('../dados/.coleta.json', import.meta.url);
export const WHOLE = 'Catálogo inteiro';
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

// The value a minified name holds: `name=[…]` or `name={…}`.
function readBinding(source, name, label, resolve) {
  return readTable(source, new RegExp('(?:^|[,; ])' + name.replaceAll('$', '\\$') + '\\s*=\\s*(?=[\\[{])'), label, resolve).root;
}

// The catalog is minified code and every patch may write one of its tables in another way. Each part of the
// snapshot is read on its own: a part that cannot be read, or that comes back clearly broken, keeps the value
// of the last collection and is listed in `stale` with the reason (pedido do usuário, 2026-12-24: the
// workflow stopped at the first unreadable table). Any error counts here, because a changed table also shows
// up as a TypeError; nothing is hidden, since every reason goes to the report and to the GitHub issue.
export function createReader() {
  const stale = {};
  const read = (label, collect, previous, { fixed = false } = {}) => {
    try {
      const value = collect();
      checkPart(value, previous, fixed);
      return value;
    } catch (error) {
      if (previous === undefined || previous === null) throw error;
      stale[label] = error.message;
      return previous;
    }
  };
  return { read, stale };
}

const sizeOf = value => (value && typeof value === 'object' ? Object.keys(value).length : 0);
function checkPart(value, previous, fixed) {
  if (value === null || value === undefined) throw new Error('Tabela não encontrada no catálogo.');
  const broken = (entry, path) => {
    if (typeof entry === 'number' && Number.isNaN(entry)) return path || 'valor';
    if (!entry || typeof entry !== 'object') return null;
    for (const key of Object.keys(entry)) {
      const found = broken(entry[key], path ? path + '.' + key : key);
      if (found) return found;
    }
    return null;
  };
  const invalid = broken(value, '');
  if (invalid) throw new Error('Número inválido em ' + invalid + '.');
  if (sizeOf(previous) >= 10 && sizeOf(value) < 0.7 * sizeOf(previous)) {
    throw new Error('Tabela encolheu de ' + sizeOf(previous) + ' para ' + sizeOf(value) + ' itens.');
  }
  // Parts this file assembles with fixed names: a missing one means that the game renamed it.
  const lost = fixed ? Object.keys(previous ?? {}).filter(key => value[key] === undefined) : [];
  if (lost.length) throw new Error('Campos que sumiram: ' + lost.join(', ') + '.');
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

function collectConfig(config, previous, read) {
  const number = name => readNumber(config.match(new RegExp('\\b' + name + '\\s*:\\s*([\\d.e+\\-/]+)'))?.[1]);
  const table = (name, label) => readTable(config, new RegExp('\\b' + name + '\\s*:\\s*(?=\\{)'), label).root;
  let outlandTable;
  const outland = () => (outlandTable ??= table('outland', 'regras de Outland'));

  const hunts = read('Hunts', () => {
    const source = config.match(/JSON\.parse\(`(\[\{"id":"[a-z]+-[^`]*)`\)/)?.[1];
    if (!source) throw new Error('Hunts não encontradas na configuração do jogo.');
    return JSON.parse(source).map(hunt => ({
      id: hunt.id, region: hunt.region, name: hunt.name, main: hunt.main, recLv: hunt.recLv,
      levels: hunt.levels, badge: hunt.badge ?? 0, ...(hunt.rod ? { rod: hunt.rod } : {}),
      ...(hunt.mode ? { mode: hunt.mode } : {}), ...(hunt.hand ? { hand: hunt.hand } : {}),
      // Outland and Nightmare hunts carry their own shiny chance (1 = every wild one is shiny).
      ...(hunt.shinyOdds !== undefined ? { shinyOdds: hunt.shinyOdds } : {}),
      ...(hunt.anyShiny !== undefined ? { anyShiny: hunt.anyShiny } : {}),
      slots: hunt.slots.map(slot => ({ dex: slot.dex, lv: slot.lv, w: slot.w, on: slot.on, ...(slot.fm ? { fm: slot.fm } : {}) })),
    }));
  }, previous.hunts);

  // Outland used to boost shinies of its own wild species. The new config gives those slots
  // shinyOdds: 0 and rolls an unrelated random or Soul Totem species instead (guide "Shiny").
  const shiny = read('Chance de shiny', () => {
    const odds = number('shinyOdds');
    const outlandHunts = hunts.filter(hunt => hunt.region === 'outland');
    const randomOutland = outland().anyShiny > 0 && outlandHunts.length > 0
      && outlandHunts.every(hunt => hunt.shinyOdds === 0);
    const outlandMult = outland().shinyMult ?? (randomOutland ? 0 : undefined);
    const killsPerHour = number('killsPerHour');
    if (!(odds > 0)) throw new Error('Chance de shiny padrão não encontrada na configuração do jogo.');
    if (!(killsPerHour > 0)) throw new Error('Ritmo da caça do MAPA não encontrado na configuração do jogo.');
    if (!Number.isFinite(outlandMult) || outlandMult < 0) throw new Error('Regra de shiny de Outland não reconhecida no catálogo.');
    return { odds, outlandMult, killsPerHour,
      ...(randomOutland ? { outlandAnyOdds: outland().anyShiny, outlandSoulOdds: outland().soulShiny } : {}) };
  }, previous.shiny);

  // Hunt suggestion (hunt-sim.mjs): shiny stat multiplier, XP per knockout and the hunt pace numbers.
  const hunting = read('Ritmo, XP e cura da caça', () => {
    const shinyStats = number('shinyStats');
    const koExpMult = number('koExpMult');
    const koExpCut = table('koExpCut', 'corte de XP');
    const koExpFloor = table('koExpFloor', 'piso de XP');
    const veteran = table('veteran', 'bônus de treinador');
    if (!shinyStats || !koExpMult) throw new Error('Atributos do shiny ou XP por abate não encontrados na configuração do jogo.');
    // Spawns ("Faixas das caças" guide): bands 1–6 by recommended level; each trainer keeps
    // max(wildsPerPlayer, band + quotaPlus) wild ones standing; from packSpawn.from on they come in groups of
    // packSpawn.size every packSpawn.everyMs, before that one every wildSpawnEveryMs; dodge[band] of the
    // moves they see coming.
    const { root: combat } = readTable(config, /\bcombat\s*:\s*(?=\{\s*dmgScale\s*:)/, 'regras de combate');
    const { packSpawn, dodge, quotaPlus } = combat;
    const everyMs = number('wildSpawnEveryMs');
    const wildsPerPlayer = number('instanceWildsPerPlayer');
    if (!everyMs || !wildsPerPlayer || !quotaPlus || !packSpawn?.everyMs || !dodge) throw new Error('Ritmo de aparição dos selvagens não encontrado na configuração do jogo.');
    const spawn = { packFrom: packSpawn.from, packSize: packSpawn.size, packEveryMs: packSpawn.everyMs, everyMs, wildsPerPlayer, quotaPlus, dodge };
    const { sacred } = outland();
    const regions = ['outland', 'frontier', 'boreal'];
    const heal = {
      regenPerSec: number('regenPerSec') ?? 0.01, cooldownMs: number('healCooldownMs') ?? 7000, potionHp: 200, potionPrice: 1200,
      ...(sacred?.potion ? {
        sacred: { hp: sacred.potion.hp ?? 600, price: sacred.potion.price ?? 720, monLv: sacred.monLv ?? 200, regions },
      } : {}),
      ...(sacred?.mist ? {
        mist: { hp: sacred.mist.hp ?? 1000, price: sacred.mist.price ?? 1500, monLv: sacred.mist.monLv ?? 300, regions },
      } : {}),
    };
    return { shinyStats, koExpMult, koExpCut, koExpFloor, veteran, spawn, heal, wildStarSign: { outland: 1 } };
  }, previous.hunting, { fixed: true });

  // The ball chance also needs the regional floors (regionFloor), fixed prices (speciesCatch), the
  // guaranteed multiple (certainAt) and the margin schedule (profitSchedule); see the "Captura" guide.
  const capture = read('Captura', () => {
    const { root: rules } = readTable(config, /\bcapture\s*:\s*(?=\{\s*curve\s*:)/, 'captura');
    const { root: caughtLevel } = readTable(config, /\bcaughtLevel\s*:\s*(?=\[)/, 'nível capturado');
    const caughtMaxLevel = number('caughtMaxLevel');
    // Johto/Hoenn: level by evolution stage ({3: [15, 30, 65], 2: [30, 65]}); other regions: one level.
    const caughtRegionLevel = table('caughtRegionLevel', 'nível capturado por região');
    const caughtStageLevel = table('caughtStageLevel', 'nível capturado por estágio');
    const maxLevel = number('maxLevel');
    if (!caughtMaxLevel || !maxLevel) throw new Error('Nível de captura não encontrado na configuração do jogo.');
    // What each ball adds to the capture spend ("Sorte acumulada"): {"poke-ball":5,…,"ultra-ball":130}.
    // The AFK Ball "Vale 2 Ultra Balls nas capturas não lendárias" (item text).
    const ballTable = config.match(/\{"poke-ball":(\d+),"great-ball":(\d+),"net-ball":(\d+),"ultra-ball":(\d+)/);
    if (!ballTable) throw new Error('Valores das bolas não encontrados na configuração do jogo.');
    const [poke, great, net, ultra] = ballTable.slice(1).map(Number);
    return {
      curve: rules.curve, first: rules.first, groups: rules.groups, caughtLevel, caughtMaxLevel,
      caughtRegionLevel, caughtStageLevel, maxLevel,
      regionFloor: rules.regionFloor, speciesCatch: rules.speciesCatch, certainAt: rules.certainAt,
      profitSchedule: rules.profitSchedule, shiny: rules.shiny, shinyCatch: rules.shinyCatch, ivCatch: rules.ivCatch,
      balls: { poke, great, net, ultra, afk: 2 * ultra },
    };
  }, previous.capture, { fixed: true });

  return { capture, shiny, hunting, hunts, outland };
}

function readTrainerXp(config) {
  const binding = config.match(/\b([\w$]+) as T(?=[,}])/)?.[1]?.replaceAll('$', '\\$');
  const trainerXp = Number(config.match(new RegExp('(?:^|[,; ])' + binding + '=(\\d+(?:\\.\\d+)?)(?=[,;])'))?.[1]);
  if (!(trainerXp > 0)) throw new Error('Multiplicador de XP do treinador não encontrado.');
  return trainerXp;
}

// The Outland hunts with their tier: a literal list plus groups ([map, tier, on, species]) spread at its end.
function readOutlandHunts(catalog) {
  const spread = /,\s*\.\.\.([\w$]+)\.flatMap\(\(\[\w+,\w+,\w+,\w+\]\)=>\w+\.map\(\w+=>\(\{id:"outland-"\+\w+,map:\w+,tier:\w+,on:\w+,main:\w+,species:\[\w+\]\}\)\)\)(?=\])/;
  const expanded = catalog.replace(spread, (_, binding) => {
    const groups = readBinding(catalog, binding, 'grupos de Outland');
    const items = groups.flatMap(([map, tier, on, list]) =>
      list.map(sp => ({ id: 'outland-' + sp, map, tier, on, main: sp, species: [sp] })));
    return ',' + items.map(item => JSON.stringify(item)).join(',');
  });
  return readTable(expanded, /=\s*(?=\[\s*\{\s*id\s*:\s*"outland-)/, 'hunts de Outland').root;
}

// The Frontier rules: the names of the tables behind {bulk, ko, gold}.
const FRONTIER_RULES = /Object\.fromEntries\([\w$]+\.map\(\w+=>\{const\s+(\w+)=\w+\.bandStart,\[(\w+),(\w+)\]=([\w$]+)\[\w+\.id\],(\w+)=([\w$]+)\[\1\];return\[\w+\.id,\{dex:\w+\.dex,levels:\w+\.levels,bulk:\2,ko:Math\.round\(\5\/([\w$]+)\[\1\]\),gold:\3,xpPerHour:\5\}\]\}\)\)/;
function matchFrontierRules(catalog) {
  const match = catalog.match(FRONTIER_RULES);
  if (!match) throw new Error('Regras das caças de Frontier não encontradas no catálogo.');
  return match;
}

// Gold cap per knockout and loot rate of the hunts that do not follow the caps by region of huntLoot (iu, E8
// and i8 in selectStyle-*.js, read on 2026-12-25): {huntId: {cap, rate}}. The same cap holds for each wild one
// and for the mean of the hunt. Sinnoh: millions of ₽ per hour ("ouro", by the mean level, a fixed value from
// badge 8 on) over the kills per hour. Frontier: a value per hunt. Outland: a line by the hunt's lowest level.
function collectHuntGold({ catalog }, { hunts, outland: readOutland }, previous, read) {
  const all = {};
  const region = (label, id, collect) => {
    const old = Object.fromEntries(Object.entries(previous.huntGold ?? {}).filter(([hunt]) => hunt.startsWith(id + '-')));
    const list = hunts.filter(hunt => hunt.region === id);
    Object.assign(all, read('Teto de ₽ das hunts de ' + label, () => {
      const rules = list.length ? collect(list) : {};
      for (const [hunt, rule] of Object.entries(rules)) {
        if (!(rule.cap > 0) || !((rule.rate ?? 1) > 0)) throw new Error('Teto de ₽ inválido em ' + hunt + '.');
      }
      return rules;
    }, Object.keys(old).length ? old : undefined));
  };
  const constant = (name, label) => {
    const value = Number(catalog.match(new RegExp('[,; ]' + name.replaceAll('$', '\\$') + '=([\\d.e]+)[,;]'))?.[1]);
    if (!(value > 0)) throw new Error(label + ' não encontrado no catálogo.');
    return value;
  };

  region('Sinnoh', 'boreal', list => {
    const capOf = catalog.match(/\bouro:([\w$]+)\(/)?.[1]?.replaceAll('$', '\\$');
    const rule = capOf && catalog.match(new RegExp('[,; ]' + capOf + '=\\((\\w+),(\\w+)=0\\)=>\\2>=(\\d+)\\?([\\w$]+):[\\w$]+\\(([\\w$]+),\\1\\)'));
    const rate = catalog.match(/\.ouro:void 0\)\?\?[\w$]+\[0\]\[1\]\)\*1e6\/([\w$]+)/)?.[1];
    if (!rule || !rate) throw new Error('Teto de ₽ das caças de Sinnoh não encontrado no catálogo.');
    const fromBadge = Number(rule[3]);
    const top = constant(rule[4], 'Teto de ₽ de Sinnoh da oitava insígnia');
    const steps = readBinding(catalog, rule[5], 'teto de ₽ de Sinnoh por nível');
    const perHour = constant(rate, 'Abates por hora de Sinnoh');
    return Object.fromEntries(list.map(hunt => {
      let millions = steps[0][1];
      for (const [from, value] of steps) if ((hunt.levels[0] + hunt.levels[1]) / 2 >= from) millions = value;
      if (hunt.badge >= fromBadge) millions = top;
      return [hunt.id, { cap: Number((millions * 1e6 / perHour).toFixed(3)) }];
    }));
  });

  region('Frontier', 'frontier', list => {
    const pairs = readBinding(catalog, matchFrontierRules(catalog)[4], 'bulk e ouro de Frontier');
    const rateName = catalog.match(/\.id&&[\w$]+\[\w+\.id\]\)return ([\w$]+);const \w+=[\w$]+\(\w+==null\?void 0:\w+\.region\)==="outland"/)?.[1];
    if (!rateName) throw new Error('Taxa de loot de Frontier não encontrada no catálogo.');
    const rate = constant(rateName, 'Taxa de loot de Frontier');
    return Object.fromEntries(list.filter(hunt => pairs[hunt.id]).map(hunt => [hunt.id, { cap: pairs[hunt.id][1], rate }]));
  });

  region('Outland', 'outland', list => {
    const { levelCap, lootRate, lootRateHunt } = readOutland();
    if (!(levelCap?.base > 0) || !(levelCap.perLevel >= 0) || !(levelCap.from > 0) || !lootRate) throw new Error('Teto de ₽ da Outland não encontrado no catálogo.');
    const tiers = new Map(readOutlandHunts(catalog).map(entry => [entry.id, entry.tier]));
    return Object.fromEntries(list.filter(hunt => tiers.has(hunt.id)).map(hunt => [hunt.id, {
      cap: Math.round(levelCap.base + levelCap.perLevel * Math.max(0, hunt.levels[0] - levelCap.from)),
      rate: lootRateHunt?.[hunt.id] ?? lootRate[tiers.get(hunt.id)] ?? 1,
    }]));
  });

  return all;
}

// Per-hunt XP and bulk overrides (shared/huntCombatRules.ts): Hoenn (g/f in socialLinks),
// Frontier (Go/ev in selectStyle) and Outland (eo + outland.xpRate/xpLadder/bulk/tune).
// Sinnoh (boreal): the XP ceiling of the band ÷ kills per hour, bulk and the wild ones' own moves.
function collectHuntOverrides({ catalog, config, main }, { hunts, species, hunting, outland: readOutland, moves }, previous, read) {
  const trainerXp = read('Multiplicador de XP do treinador', () => readTrainerXp(config), previous.league?.xp?.trainerXp);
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
  const all = {};
  // One part per region, so a region that changed does not hold back the others.
  const region = (label, id, collect) => {
    const old = Object.fromEntries(Object.entries(previous.huntOverrides ?? {}).filter(([hunt]) => hunt.startsWith(id + '-')));
    Object.assign(all, read('XP e vida das hunts de ' + label, () => {
      const overrides = {};
      if (hunts.some(hunt => hunt.region === id)) collect(overrides);
      return overrides;
    }, old));
  };

  // Hoenn: target trainer XP per KO (ko) and bulk, solving for the main species' XP multiplier.
  region('Hoenn', 'hoenn', overrides => {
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
  });

  // Frontier: target XP/h ÷ target kills/h per level band, plus per-hunt bulk.
  region('Frontier', 'frontier', overrides => {
  const goMatch = matchFrontierRules(catalog);
    const readByName = (binding, label) => readBinding(catalog, binding, label);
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
  });

  // Outland: normalized XP by tier + level ladder, and bulk = tier bulk × per-hunt tune.
  region('Outland', 'outland', overrides => {
    const outland = readOutland();
    if (!outland.xpLadder || !outland.xpRate) throw new Error('XP das caças de Outland não encontrado no catálogo.');
    const outlandList = readOutlandHunts(catalog);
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
  });

  // Sinnoh (eO, _M and vie in selectStyle-*.js, read on 2026-12-24): a ceiling of trainer XP per hour (in
  // millions, "teto") over the kills per hour gives the XP per KO. The ceiling comes from the badge the hunt
  // asks for ([6.5, 6.6, …] for badges 0 to 7) or, past that list, from the mean level ([[0,10],[485,10.5],…]).
  region('Sinnoh', 'boreal', overrides => {
    const sinnohHunts = hunts.filter(hunt => hunt.region === 'boreal');
    const ceilingOf = catalog.match(/\bteto:([\w$]+)\(/)?.[1]?.replaceAll('$', '\\$');
    const rule = ceilingOf && catalog.match(new RegExp('[,; ]' + ceilingOf + '=\\((\\w+),(\\w+)=0\\)=>([\\w$]+)\\[\\2\\]\\?\\?[\\w$]+\\(([\\w$]+),\\1\\)'));
    const rate = catalog.match(/\.teto\*1e6\/([\w$]+)/)?.[1]?.replaceAll('$', '\\$');
    const perHour = rate && readNumber(catalog.match(new RegExp('[,; ]' + rate + '=([\\d.e]+)[,;]'))?.[1]);
    if (!rule || !perHour) throw new Error('XP das caças de Sinnoh não encontrado no catálogo.');
    const byBadge = readBinding(catalog, rule[3], 'teto de XP de Sinnoh por insígnia');
    const steps = readBinding(catalog, rule[4], 'teto de XP de Sinnoh por nível');
    const { root: bulks } = readTable(catalog, /=\s*(?=\{"boreal-[a-z0-9-]+":[\d.]+[,}])/, 'bulk de Sinnoh');
    const { root: wildMoves } = readTable(main, /=\s*(?=\{"boreal-[a-z0-9-]+":\[\d)/, 'golpes dos selvagens de Sinnoh');
    for (const hunt of sinnohHunts) {
      const [low, high] = hunt.slots[0].lv;
      let ceiling = byBadge[hunt.badge];
      if (ceiling === undefined) {
        ceiling = steps[0][1];
        for (const [from, value] of steps) if ((hunt.levels[0] + hunt.levels[1]) / 2 >= from) ceiling = value;
      }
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
  });

  return all;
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
  const exports = [...config.matchAll(/\bexport\s*\{([^}]+)\}/g)].at(-1)?.[1];
  const sourceOf = (list, alias) => list?.split(',').map(entry => entry.trim().split(/\s+as\s+/))
    .find(([name, target = name]) => target === alias)?.[0];
  const imported = [...catalog.matchAll(/\bimport\s*\{([^}]+)\}\s*from\s*"\.\/[\w-]+\.js"/g)]
    .map(match => sourceOf(match[1], table)).find(Boolean);
  const binding = sourceOf(exports, imported);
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
function collectLoot(catalog, config, previous, read) {
  const drops = read('Drops por espécie', () => readTable(catalog, /\b[\w$]+\s*=\s*(?=\{\s*1:\s*\[\["leaf-bundle")/, 'drops por espécie').root, previous.drops);
  const itemSales = read('Venda de itens', () => {
    const itemReference = name => readBinding(catalog, name, 'item ' + name);
    const { root: items } = readTable(catalog, /\b[\w$]+\s*=\s*(?=\{"poke-ball":\{name:"Poké Ball",price:)/, 'itens e preços', itemReference);
    const { root: unsellable } = readTable(catalog, /\b[\w$]+\s*=\s*new Set\((?=\["heart-scale"\]\),[\w$]+=)/, 'itens sem venda');
    const shop = readShopPrices(catalog, config);
    return Object.fromEntries(Object.entries(items).map(([id, item]) => [id, {
      category: item.cat,
      sell: unsellable.includes(id) ? 0 : Math.min(item.sell, Math.floor((shop[id] ?? Infinity) / 2)),
    }]));
  }, previous.itemSales);
  const huntEconomy = read('Economia da hunt', () => readTable(config, /\bhuntEconomy\s*:\s*(?=\{)/, 'escala do loot').root, previous.huntEconomy, { fixed: true });
  const huntLoot = read('Regras de loot', () => {
    const parsedCut = readHuntCut(config);
    // Both loot caps share the published Outland values through a spread of a literal table.
    const caps = /((?:baseGoldPerKoCap|huntGoldPerKoCap)\s*:\s*\{[^{}]*),\s*\.\.\.([\w$]+)\s*\}/g;
    const withoutCut = parsedCut ? config.slice(0, parsedCut.start) + 'huntCut:{}' + config.slice(parsedCut.end) : config;
    const lootSource = withoutCut.replace(caps, (_, field, name) => field + ','
      + JSON.stringify(readBinding(config, name, 'tetos de loot de Outland')).slice(1));
    const { root } = readTable(lootSource, /\bhuntLoot\s*:\s*(?=\{)/, 'regras de loot');
    if (parsedCut) root.huntCut = parsedCut.cut;
    return root;
  }, previous.huntLoot, { fixed: true });
  return { drops, itemSales, huntLoot, huntEconomy };
}

// The rules of moves with special power, when the table cannot be read: what the last collection recorded.
function previousPowerRules(previous) {
  const label = { variable: 'VARIA', fixed: 'FIXO' };
  const moves = [...(previous.species ?? []).flatMap(entry => entry.moves), ...[...(previous.hms ?? []), ...(previous.tms ?? [])].map(entry => entry.move)];
  const rules = Object.fromEntries(moves.filter(move => label[move.powerMode]).map(move => [move.key, { power: label[move.powerMode] }]));
  return Object.keys(rules).length ? rules : null;
}

// Species, moves and the combat table are the base of everything: without them this throws and the last
// snapshot stays whole. Every other part falls back on its own to `previous` (see createReader).
export function collectCatalog({ catalog, assetUrl, config = '', trainers = '', main = '' }, previous = {}) {
  const { read, stale } = createReader();
  const catchTierOf = new Map(read('Tiers de captura', () => {
    const { root } = readTable(catalog, /\b[\w$]+\s*=\s*(?=\{\s*0\s*:\s*\[\s*144\s*,\s*145\s*,)/, 'tiers de captura');
    return Object.entries(root).flatMap(([tier, dexes]) => dexes.map(dex => [dex, Number(tier)]));
  }, previous.species?.filter(entry => entry.catchTier !== undefined).map(entry => [entry.id, entry.catchTier])));
  const { root: speciesTable } = readTable(catalog, /\b[\w$]+\s*=\s*(?=\{\s*1\s*:\s*\{\s*id\s*:\s*1\s*,\s*key\s*:\s*"bulbasaur")/, 'espécies');
  const { root: moves } = readTable(catalog, /\b[\w$]+\s*=\s*(?=\{\s*1\s*:\s*\{\s*id\s*:\s*1\s*,\s*key\s*:\s*"POUND")/, 'golpes');
  const { root: runtime } = readTable(catalog, /\b[\w$]+\s*=\s*(?=\{\s*1\s*:\s*\{\s*key\s*:\s*"POUND"\s*,\s*shape\s*:)/, 'combate');
  const powerRules = read('Golpes de poder especial', () => readPowerRules(catalog), previousPowerRules(previous));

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
  if (species.length < Math.max(493, previous.species?.length ?? 0) || ids.size !== species.length || species.some(entry => (
    !Number.isInteger(entry.id) || !entry.moves.length || entry.evolutions.some(id => !ids.has(id))
  ))) {
    throw new Error('Catálogo incompleto ou com IDs e evoluções inválidos.');
  }

  const megaForms = read('Formas Mega', () => {
    const { root: megaTable } = readTable(catalog, /\b[\w$]+\s*=\s*(?=\{\s*"3-mega"\s*:\s*\{\s*dex\s*:\s*3)/, 'formas Mega');
    const forms = Object.entries(megaTable).map(([id, form]) => ({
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
    if (forms.some(form => !ids.has(form.baseId))) throw new Error('Forma Mega sem espécie base.');
    return forms;
  }, previous.megaForms);

  // HMs are sold at the Celadon Store; TMs only come from the random TM Box (and quest 34).
  const prices = Object.fromEntries([...catalog.matchAll(/"(hm-[a-z-]+)":(\d+(?:\.\d+)?(?:e\d+)?)(?=[,}])/g)]
    .map(([, item, price]) => [item, Number(price)]));
  const machineMove = (moveId, item) => {
    const move = moves[moveId];
    if (!move) throw new Error('Golpe #' + moveId + ' ausente em ' + item + '.');
    return normalizeMove(move, runtime[moveId], powerRules[move.key]);
  };
  const machines = kind => {
    const found = [...catalog.matchAll(new RegExp(`"(${kind}-[a-z0-9-]+)":\\{move:(\\d+),dex:\\[([\\d,]*)\\]\\}`, 'g'))]
      .map(([, item, moveId, dex]) => ({
        item, ...(prices[item] ? { price: prices[item] } : {}),
        move: machineMove(moveId, item),
        dex: dex.split(',').filter(Boolean).map(Number),
      }));
    if (!found.length) throw new Error('Tabela de ' + kind.toUpperCase() + ' não encontrada no catálogo.');
    return found;
  };
  // Machines kept from the last collection still follow today's moves.
  const keptMachines = entries => entries?.map(entry => ({ ...entry, move: moves[entry.move.id] ? machineMove(entry.move.id, entry.item) : entry.move }));
  const hms = read('HMs', () => {
    const list = machines('hm');
    if (list.some(entry => !entry.price)) throw new Error('Preço das HMs não encontrado no catálogo.');
    return list;
  }, keptMachines(previous.hms));
  const { tms, tmsUnavailable } = read('TMs', () => {
    const all = machines('tm');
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
    const available = all.filter(tm => sinnohTms.get(tm.item) !== false);
    for (const tm of available) {
      if (miniTms.has(tm.item)) tm.mini = true;
      if (sinnohTms.get(tm.item)) tm.box = 'sinnoh';
    }
    if (available.length < 0.7 * (previous.tms?.length ?? 0)) throw new Error('Tabela de TMs encolheu de ' + previous.tms.length + ' para ' + available.length + ' itens.');
    return { tms: available, tmsUnavailable: all.filter(tm => sinnohTms.get(tm.item) === false).map(tm => tm.move.name) };
  }, previous.tms && { tms: keptMachines(previous.tms), tmsUnavailable: previous.tmsUnavailable });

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

  const { capture, hunts, shiny, hunting, outland } = collectConfig(config, previous, read);
  const loot = collectLoot(catalog, config, previous, read);
  const huntGold = collectHuntGold({ catalog }, { hunts, outland }, previous, read);
  const huntOverrides = collectHuntOverrides({ catalog, config, main }, { hunts, species, hunting, outland, moves }, previous, read);
  for (const key of ['huntLoot', 'huntEconomy']) schema[key + 'Fields'] = Object.keys(loot[key]).sort();
  const bosses = read('Chefes (BOSS)', () => collectBosses(catalog, ids), previous.bosses);
  const invasion = read('Invasão Lendária', () => collectInvasion(catalog, ids), previous.invasion, { fixed: true });
  const gigantamax = read('Raid Gigantamax', () => collectGigantamax(catalog, ids), previous.gigantamax);
  const league = read('Guia da Liga', () => collectLeague(catalog, config, trainers, speciesTable, moves, runtime, powerRules), previous.league, { fixed: true });
  const snapshot = {
    sourceUrl: WIKI,
    assets: [assetUrl],
    sha256: createHash('sha256').update(catalog).digest('hex'),
    schema,
    ...loot, capture, shiny, hunting, huntOverrides, huntGold, bosses, invasion, gigantamax, league,
    species,
    megaForms,
    hms,
    tms,
    tmsUnavailable,
    hunts,
  };
  return { snapshot, stale };
}

async function fetchText(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000), redirect: 'error' });
  if (!response.ok) throw new Error('Falha HTTP ' + response.status + ' em ' + url + '.');
  return response.text();
}

// The modules of the Poképédia and of the game, found by following their imports from the two pages. The
// bundler renames and splits modules between patches (moveshapes-*.js became roster-*.js), so each role is
// recognized by what the module holds, and the usual name only decides between candidates.
export async function loadCatalog(readText) {
  const locale = /^[a-z]{2}(?:-[A-Z]{2})?-[\w-]{8}\.js$/;   // translations, ~4 MB each
  const importsOf = source => [...new Set([...source.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["'`]\.\/([\w-]+\.js)["'`]/g)]
    .map(match => match[1]))].filter(name => !locale.test(name));
  const crawl = async (page, known = new Map()) => {
    const found = new Map();
    let names = [...(await readText(page)).matchAll(/(?:src|href)="\/assets\/([\w-]+\.js)"/g)].map(match => match[1]);
    if (!names.length) throw new Error('Nenhum módulo do jogo encontrado em ' + page + '.');
    while (names.length) {
      const pending = [...new Set(names)].filter(name => !found.has(name) && !known.has(name) && !locale.test(name));
      const sources = await Promise.all(pending.map(name => readText(new URL(name, ASSET_PREFIX).href)));
      pending.forEach((name, index) => found.set(name, sources[index]));
      names = sources.flatMap(importsOf);
    }
    return found;
  };
  const wiki = await crawl(WIKI);
  const game = await crawl(GAME, wiki);
  const pick = (modules, prefix, holds) => {
    const named = name => name.startsWith(prefix + '-');
    const candidates = [...modules].filter(([, source]) => holds.test(source)).map(([name]) => name);
    return candidates.find(named) ?? candidates[0] ?? [...modules.keys()].find(named);
  };
  const catalogName = pick(wiki, 'selectStyle', /=\s*\{\s*1:\s*\[\["leaf-bundle"/);
  if (!catalogName) throw new Error('Módulo do catálogo da Poképédia não encontrado.');
  const configName = pick(wiki, 'socialLinks', /\bcapture\s*:\s*\{\s*curve\s*:/);
  const trainersName = pick(wiki, 'trainers', /\{name:[^{}]*\bparty:/);
  const mainName = pick(game, 'main', /\{"boreal-[a-z0-9-]+":\[\d/);
  // The catalog comes first, then the modules it imports, then the rest of the Poképédia: a table that moves
  // to another module is still found, and a repeated one is read from the catalog.
  const apart = new Set([configName, trainersName]);
  const order = [...new Set([catalogName, ...importsOf(wiki.get(catalogName)), ...wiki.keys()])]
    .filter(name => wiki.has(name) && !apart.has(name));
  return {
    catalog: order.map(name => wiki.get(name)).join('\n;\n'),
    assetUrl: new URL(catalogName, ASSET_PREFIX).href,
    config: wiki.get(configName), trainers: wiki.get(trainersName), main: game.get(mainName),
  };
}

// A deploy in progress mixes old pages with new modules (404) and the site has short outages: start over.
async function fetchCatalog(waits = [10, 60]) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await loadCatalog(fetchText);
    } catch (error) {
      if (attempt === waits.length) throw error;
      console.warn(error.message + ' Nova tentativa em ' + waits[attempt] + ' s.');
      await new Promise(resolve => setTimeout(resolve, waits[attempt] * 1000));
    }
  }
}

// game-copy/ mirrors the paths of the site (download-game.mjs).
export const readGameCopy = url => {
  const path = new URL(url).pathname;
  return readFile(new URL('../game-copy' + (path.endsWith('/') ? path + 'index.html' : path), import.meta.url), 'utf8');
};

export function serializeDataset({ species, megaForms, hms, tms, hunts, league, drops, itemSales, huntOverrides, huntGold, ...metadata }) {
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
    + compactTable('huntGold', huntGold)
    + (leagueRows ? ',\n  "league": {\n' + leagueRows.join(',\n') + '\n  }' : '')
    + ',\n  "species": [\n' + rows(species)
    + '\n  ],\n  "megaForms": [\n' + rows(megaForms)
    + '\n  ],\n  "hms": [\n' + rows(hms)
    + '\n  ],\n  "tms": [\n' + rows(tms)
    + (hunts ? '\n  ],\n  "hunts": [\n' + rows(hunts) : '') + '\n  ]\n}\n';
}

if (/[\\/]collect-pokepedia\.mjs$/.test(process.argv[1] ?? '')) {
  // Partial modes update only these fields of the last snapshot, from the local copy.
  const PARTS = {
    '--local': null,
    '--liga-local': ['league'],
    '--loot-local': ['drops', 'itemSales', 'huntLoot', 'huntEconomy', 'huntGold', 'hunts'],
  };
  const mode = process.argv[2];
  if (mode && !(mode in PARTS)) {
    console.error('Uso: node scripts/collect-pokepedia.mjs [' + Object.keys(PARTS).join(' | ') + ']');
    process.exit(1);
  }
  const previous = JSON.parse(await readFile(OUTPUT, 'utf8'));
  let stale;
  try {
    const inputs = await (mode ? loadCatalog(readGameCopy) : fetchCatalog());
    const collected = collectCatalog(inputs, previous);
    stale = collected.stale;
    const result = mode && PARTS[mode]
      ? { ...previous, ...Object.fromEntries(PARTS[mode].map(key => [key, collected.snapshot[key]])) }
      : collected.snapshot;
    await writeFile(OUTPUT, serializeDataset(result));
    console.log(result.species.length + ' espécies, ' + result.megaForms.length + ' formas Mega e '
      + result.hunts.length + ' hunts.');
  } catch (error) {
    // Site down, or the base tables changed: the last snapshot stays as it is.
    stale = { [WHOLE]: error.message };
  }
  await writeFile(STATUS, JSON.stringify({ stale }, null, 2) + '\n');
  const problems = Object.entries(stale);
  if (problems.length) {
    console.warn('\nColeta parcial. Estas partes ficaram com os dados da coleta anterior:');
    for (const [part, reason] of problems) console.warn('- ' + part + ': ' + reason);
  }
}
