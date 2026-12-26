// Compares two snapshots of the game catalog (pokepedia-data.json) and two tier tables
// (referencia/tiers.json) and describes the balance patch in Markdown, in pt-BR.
// Used by atualizar-tierlist.mjs; also runnable by hand:
//   node scripts/patch-diff.mjs antes.json depois.json [tiers-antes.json tiers-depois.json]

import { readFile } from 'node:fs/promises';
import { KNOWN_PATTERNS } from '../modelo/patterns.mjs';

// What the ranking already reads or deliberately ignores, reviewed by hand on 2026-12-01. A patch that
// brings anything outside these lists may change the fights in a way the model does not see yet: the
// report flags it and the automatic update does not publish until someone reviews the model.
export const KNOWN_SCHEMA = {
  // length (= range of dashes and beams), multi (homing hits), impactWall, charge (drawing only), back,
  // follow and push (where someone ends up): read by the game, ignored by the model on purpose (see
  // referencia/regras.md). pattern, volley, spin, rain, ripple and stick came with Sinnoh (patterns.mjs).
  combatFields: ['back', 'cast', 'cd', 'charge', 'dodge', 'effect', 'follow', 'hits', 'impactDelayMs', 'impactWall', 'key',
    'length', 'multi', 'offGcd', 'pattern', 'pierce', 'power', 'push', 'radius', 'rain', 'range', 'ripple', 'shape',
    'span', 'speed', 'spin', 'stick', 'volley', 'width'],
  shapes: ['area', 'beam', 'borrow', 'circle', 'cone', 'dash', 'field', 'homing', 'leap', 'melee', 'projectile',
    'rampage', 'self', 'trap'],
  // Kinds the model simulates or knowingly skips (disable, encore, endure, imprison, root, sub, taunt,
  // torment, trap: no effect on the simulated fights).
  effectKinds: ['attract', 'aura', 'brn', 'conf', 'disable', 'encore', 'endure', 'flinch', 'frz', 'imprison', 'par',
    'psn', 'root', 'seed', 'shield', 'slp', 'stage', 'sub', 'taunt', 'torment', 'tox', 'trap', 'weather'],
  effectFields: ['chance', 'delayMs', 'kind', 'ms', 'on', 'oneOf', 'stages', 'variant'],
  huntLootFields: ['baseGoldPerKoCap', 'beginnerEndTrainerLv', 'beginnerSpecies', 'huntCut', 'huntGoldPerKoCap',
    'rate', 'regionSellBoost', 'strongStandaloneSpecies'],
  huntEconomyFields: ['commonByWildLevel'],
};

const SCHEMA_LABEL = {
  combatFields: 'campo novo na tabela de combate dos golpes',
  shapes: 'forma de golpe nova',
  effectKinds: 'tipo de efeito novo',
  effectFields: 'campo novo nos efeitos',
  huntLootFields: 'regra nova nos drops das hunts',
  huntEconomyFields: 'regra nova na economia das hunts',
};

// Move fields worth reporting, with labels.
const MOVE_FIELDS = {
  type: 'tipo', category: 'categoria', power: 'poder', powerMode: 'regra de poder', accuracy: 'precisão',
  cooldown: 'recarga', cast: 'preparo', target: 'forma', range: 'alcance', radius: 'raio', width: 'largura',
  speed: 'velocidade', pierce: 'atravessa', impactDelay: 'atraso do impacto', dodge: 'dá para desviar',
  hits: 'acertos', hitSpan: 'duração dos acertos', offGcd: 'fora do intervalo', effect: 'efeito (Gen 3)',
  effectChance: 'chance do efeito', effects: 'efeitos', implemented: 'implementado',
  pattern: 'desenho', volley: 'pedras por uso', spin: 'giros', rain: 'ondas', ripple: 'anéis', stick: 'gruda no alvo',
  follow: 'segue o alvo', back: 'volta ao lugar', push: 'empurra',
};
const STAT_LABEL = { hp: 'PS', atk: 'Atq', def: 'Def', spa: 'Atq. Esp.', spd: 'Def. Esp.', spe: 'Vel' };

const show = value => (value === undefined || value === null ? '—'
  : typeof value === 'object' ? '`' + JSON.stringify(value) + '`' : String(value));
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function allMoves(snapshot) {
  // Species copies first (the learnsets), then HM/TM copies of moves no species learns by level.
  const moves = new Map();
  const add = ({ level, ...move }) => { if (!moves.has(move.key)) moves.set(move.key, move); };
  for (const species of snapshot.species ?? []) for (const move of species.moves ?? []) add(move);
  for (const machine of [...(snapshot.hms ?? []), ...(snapshot.tms ?? [])]) add(machine.move);
  return moves;
}

// Fields the older collector did not record at all are new in the collector, not in the game.
function collectedFields(moves) {
  const fields = new Set();
  for (const move of moves.values()) for (const key of Object.keys(move)) fields.add(key);
  return fields;
}

// A drawing the model has no tiles for would count as a plain cone or disc.
export function patternWarnings(snapshot) {
  const unknown = [...new Set([...allMoves(snapshot).values()].map(move => move.pattern).filter(name => name && !KNOWN_PATTERNS.includes(name)))];
  return unknown.map(name => `desenho de golpe novo (tabela de modelo/patterns.mjs): \`${name}\``);
}

export function schemaWarnings(schema) {
  if (!schema) return ['O catálogo não trouxe o inventário de campos (`schema`); rode `collect-pokepedia.mjs` atualizado.'];
  const warnings = [];
  for (const [group, known] of Object.entries(KNOWN_SCHEMA)) {
    for (const value of schema[group] ?? []) {
      if (!known.includes(value)) warnings.push(`${SCHEMA_LABEL[group]}: \`${value}\``);
    }
  }
  return warnings;
}

export function diffCatalog(before, after) {
  const lines = [];
  const section = (title, rows) => { if (rows.length) lines.push(`### ${title}`, '', ...rows, ''); };

  // Species.
  const speciesBefore = new Map((before.species ?? []).map(entry => [entry.id, entry]));
  const speciesAfter = new Map((after.species ?? []).map(entry => [entry.id, entry]));
  section('Espécies novas', [...speciesAfter.values()].filter(entry => !speciesBefore.has(entry.id))
    .map(entry => `- #${entry.id} ${entry.name} (${entry.types.join('/')}), ${entry.moves.length} golpes por nível`));
  section('Espécies removidas', [...speciesBefore.values()].filter(entry => !speciesAfter.has(entry.id))
    .map(entry => `- #${entry.id} ${entry.name}`));
  const speciesRows = [];
  for (const [id, now] of speciesAfter) {
    const old = speciesBefore.get(id);
    if (!old) continue;
    const changes = [];
    if (!same(old.types, now.types)) changes.push(`tipos ${old.types.join('/')} → ${now.types.join('/')}`);
    const stats = Object.keys(STAT_LABEL).filter(stat => old.stats?.[stat] !== now.stats?.[stat])
      .map(stat => `${STAT_LABEL[stat]} ${old.stats?.[stat]} → ${now.stats?.[stat]}`);
    if (stats.length) changes.push(stats.join(', '));
    if (!same(old.evolutions, now.evolutions)) changes.push(`evoluções ${show(old.evolutions)} → ${show(now.evolutions)}`);
    if (old.catchTier !== now.catchTier) changes.push(`Tier de captura ${show(old.catchTier)} → ${show(now.catchTier)}`);
    const levelOf = entry => new Map(entry.moves.map(move => [move.name, move.level]));
    const oldLevels = levelOf(old);
    const newLevels = levelOf(now);
    const learned = [...newLevels].filter(([name]) => !oldLevels.has(name)).map(([name, level]) => `${name} (Nv. ${level})`);
    const forgotten = [...oldLevels.keys()].filter(name => !newLevels.has(name));
    const moved = [...newLevels].filter(([name, level]) => oldLevels.has(name) && oldLevels.get(name) !== level)
      .map(([name, level]) => `${name} Nv. ${oldLevels.get(name)} → ${level}`);
    if (learned.length) changes.push('aprende ' + learned.join(', '));
    if (forgotten.length) changes.push('não aprende mais ' + forgotten.join(', '));
    if (moved.length) changes.push(moved.join(', '));
    if (changes.length) speciesRows.push(`- #${id} ${now.name}: ${changes.join('; ')}`);
  }
  section('Espécies alteradas', speciesRows);

  // Mega forms.
  const megaBefore = new Map((before.megaForms ?? []).map(entry => [entry.id, entry]));
  const megaRows = [];
  for (const form of after.megaForms ?? []) {
    const old = megaBefore.get(form.id);
    if (!old) { megaRows.push(`- nova: ${form.name} (${form.types.join('/')})`); continue; }
    const stats = Object.keys(STAT_LABEL).filter(stat => old.stats?.[stat] !== form.stats?.[stat])
      .map(stat => `${STAT_LABEL[stat]} ${old.stats?.[stat]} → ${form.stats?.[stat]}`);
    if (!same(old.types, form.types)) stats.unshift(`tipos ${old.types.join('/')} → ${form.types.join('/')}`);
    if (stats.length) megaRows.push(`- ${form.name}: ${stats.join(', ')}`);
  }
  for (const id of megaBefore.keys()) if (!(after.megaForms ?? []).some(form => form.id === id)) megaRows.push(`- removida: ${megaBefore.get(id).name}`);
  section('Megas', megaRows);

  // Moves.
  const movesBefore = allMoves(before);
  const movesAfter = allMoves(after);
  const known = collectedFields(movesBefore);
  section('Golpes novos', [...movesAfter.values()].filter(move => !movesBefore.has(move.key)).map(move =>
    `- ${move.name} (${move.type}, ${move.category}, poder ${show(move.power)}, forma ${show(move.target)}, `
    + `recarga ${show(move.cooldown)} s, preparo ${show(move.cast ?? 0)} s, alcance ${show(move.range)}${move.radius ? `, raio ${move.radius}` : ''})`));
  section('Golpes removidos', [...movesBefore.values()].filter(move => !movesAfter.has(move.key)).map(move => `- ${move.name}`));
  const moveRows = [];
  for (const [key, now] of movesAfter) {
    const old = movesBefore.get(key);
    if (!old) continue;
    const changes = Object.entries(MOVE_FIELDS)
      .filter(([field]) => known.has(field) || !(field in now))
      .filter(([field]) => !same(old[field], now[field]))
      .map(([field, label]) => `${label} ${show(old[field])} → ${show(now[field])}`);
    if (changes.length) moveRows.push(`- ${now.name}: ${changes.join('; ')}`);
  }
  section('Golpes alterados', moveRows.sort());
  const notes = [];
  const newFields = [...collectedFields(movesAfter)].filter(field => !known.has(field));
  if (newFields.length) notes.push(`Campos que o coletor passou a gravar agora (sem comparação): ${newFields.map(field => '`' + field + '`').join(', ')}.`, '');

  // HMs and TMs.
  const machineRows = [];
  for (const kind of ['hms', 'tms']) {
    const label = kind === 'hms' ? 'HM' : 'TM';
    const old = new Map((before[kind] ?? []).map(entry => [entry.item, entry]));
    for (const entry of after[kind] ?? []) {
      const previous = old.get(entry.item);
      if (!previous) machineRows.push(`- ${label} nova: ${entry.move.name} (${entry.dex.length} espécies)`);
      else if (previous.move.key !== entry.move.key) machineRows.push(`- ${entry.item}: ${previous.move.name} → ${entry.move.name}`);
      else if (!same(previous.dex, entry.dex)) {
        const added = entry.dex.filter(dex => !previous.dex.includes(dex)).length;
        const removed = previous.dex.filter(dex => !entry.dex.includes(dex)).length;
        machineRows.push(`- ${label} ${entry.move.name}: ${added ? `+${added}` : ''}${added && removed ? ' / ' : ''}${removed ? `−${removed}` : ''} espécies compatíveis`);
      }
      if (previous && previous.price !== entry.price) machineRows.push(`- ${label} ${entry.move.name}: preço ${show(previous.price)} → ${show(entry.price)}`);
    }
    for (const [item, entry] of old) if (!(after[kind] ?? []).some(next => next.item === item)) machineRows.push(`- ${label} removida: ${entry.move.name}`);
  }
  section('HMs e TMs', machineRows);

  // Hunts, capture and shiny.
  const huntsBefore = new Map((before.hunts ?? []).map(hunt => [hunt.id, hunt]));
  const huntsAfter = new Map((after.hunts ?? []).map(hunt => [hunt.id, hunt]));
  const addedHunts = [...huntsAfter.keys()].filter(id => !huntsBefore.has(id));
  const removedHunts = [...huntsBefore.keys()].filter(id => !huntsAfter.has(id));
  const changedHunts = [...huntsAfter.keys()].filter(id => huntsBefore.has(id) && !same(huntsBefore.get(id), huntsAfter.get(id)));
  const huntRows = [];
  if (addedHunts.length) huntRows.push(`- ${addedHunts.length} novas: ${addedHunts.slice(0, 12).map(id => huntsAfter.get(id).name ?? id).join(', ')}${addedHunts.length > 12 ? '…' : ''}`);
  if (removedHunts.length) huntRows.push(`- ${removedHunts.length} removidas`);
  const huntData = ({ mode, hand, ...hunt }) => hunt;
  const changedContent = changedHunts.filter(id => !same(huntData(huntsBefore.get(id)), huntData(huntsAfter.get(id))));
  if (changedContent.length) huntRows.push(`- ${changedContent.length} alteradas (selvagens, níveis ou insígnias)`);
  const changedFlags = changedHunts.length - changedContent.length;
  if (changedFlags) huntRows.push(`- ${changedFlags} com alteração no registro de \`mode\` ou \`hand\`.`);
  for (const key of ['capture', 'shiny']) {
    const fields = [...new Set([...Object.keys(before[key] ?? {}), ...Object.keys(after[key] ?? {})])]
      .filter(field => !same(before[key]?.[field], after[key]?.[field]));
    if (fields.length) huntRows.push(`- regras de ${key === 'capture' ? 'captura' : 'shiny'} mudaram: ${fields.map(field => '`' + field + '`').join(', ')}`);
  }
  const oldOverrides = before.huntOverrides ?? {};
  const newOverrides = after.huntOverrides ?? {};
  const overrideIds = new Set([...Object.keys(oldOverrides), ...Object.keys(newOverrides)]);
  const changedOverrides = [...overrideIds].filter(id => !same(oldOverrides[id], newOverrides[id]));
  if (changedOverrides.length) {
    huntRows.push(`- ${changedOverrides.length} ajustes de XP/bulk por hunt (Hoenn, Frontier, Outland, Sinnoh)${Object.keys(oldOverrides).length ? ' alterados' : ' coletados'}`);
  }
  const goldIds = new Set([...Object.keys(before.huntGold ?? {}), ...Object.keys(after.huntGold ?? {})]);
  const changedGold = [...goldIds].filter(id => !same(before.huntGold?.[id], after.huntGold?.[id]));
  if (changedGold.length) {
    huntRows.push(`- ${changedGold.length} tetos de ₽ por abate (Outland, Frontier, Sinnoh)${before.huntGold ? ' alterados' : ' coletados'}`);
  }
  section('Hunts e captura', huntRows);

  const lootRows = [];
  if (!before.drops && after.drops) {
    lootRows.push(`- Primeira coleta das tabelas de drop de ${Object.keys(after.drops).length} espécies e dos preços de venda de ${Object.keys(after.itemSales).length} itens.`);
  } else {
    for (const [key, label] of Object.entries({ drops: 'Drops por espécie', itemSales: 'Venda de itens',
      huntLoot: 'Regras de loot', huntEconomy: 'Economia da hunt' })) {
      const fields = new Set([...Object.keys(before[key] ?? {}), ...Object.keys(after[key] ?? {})]);
      for (const field of fields) {
        const old = before[key]?.[field], now = after[key]?.[field];
        if (!same(old, now)) lootRows.push(`- ${label}, ${field}: ${show(old)} → ${show(now)}`);
      }
    }
  }
  section('Loot', lootRows);

  const leagueRows = [];
  const oldLeague = before.league ?? {};
  const nextLeague = after.league ?? {};
  const trainerIds = new Set([...Object.keys(oldLeague.teams ?? {}), ...Object.keys(nextLeague.teams ?? {})]);
  for (const id of trainerIds) {
    const old = oldLeague.teams?.[id];
    const next = nextLeague.teams?.[id];
    if (same(old, next)) continue;
    const describe = team => team?.map(mon => '#' + mon.dex + ' Nv. ' + mon.lv).join(', ') ?? 'ausente';
    const change = describe(old) === describe(next) ? 'golpes, IVs, itens ou atributos' : describe(old) + ' → ' + describe(next);
    leagueRows.push('- ' + id + ': ' + change);
  }
  for (const [field, label] of Object.entries({ regions: 'trilha e insígnias', passes: 'passes',
    prizes: 'prêmios', gates: 'acesso regional', huntAccess: 'acesso às hunts', blue: 'variantes de Blue',
    arena: 'regras da arena', xp: 'curvas de XP', pokemon: 'crescimento e evolução', moves: 'golpes dos NPCs',
    candy: 'Doce Dourado', starters: 'iniciais', starterLevel: 'nível do inicial',
    starterIv: 'IV do inicial', maxLevel: 'teto de nível', startingBag: 'itens iniciais' })) {
    if (!same(oldLeague[field], nextLeague[field])) leagueRows.push('- Mudança em ' + label + '.');
  }
  section('Guia da Liga', leagueRows);

  // Legendary bosses of BOSSES → BOSS (each has its own list on the page's Boss tab).
  const bossText = boss => `${boss.id} (Nv. ${boss.level}${boss.hp ? `, ${boss.hp} de vida` : ''})`;
  const bossesBefore = new Map((before.bosses ?? []).map(boss => [boss.id, boss]));
  const bossRows = [];
  for (const boss of after.bosses ?? []) {
    const old = bossesBefore.get(boss.id);
    if (!old) bossRows.push(`- novo: ${bossText(boss)}`);
    else if (!same(old, boss)) bossRows.push(`- ${bossText(old)} → ${bossText(boss)}`);
  }
  for (const [id, boss] of bossesBefore) if (!(after.bosses ?? []).some(entry => entry.id === id)) bossRows.push(`- removido: ${bossText(boss)}`);
  if (!same(before.invasion, after.invasion)) bossRows.push(`- Invasão Lendária: ${JSON.stringify(before.invasion ?? null)} → ${JSON.stringify(after.invasion ?? null)}`);
  if (!same(before.gigantamax, after.gigantamax)) bossRows.push(`- Raid Gigantamax: ${(before.gigantamax ?? []).map(entry => entry.dex).join(', ') || 'nenhum'} → ${(after.gigantamax ?? []).map(entry => entry.dex).join(', ') || 'nenhum'}`);
  section('Chefes (BOSSES, Invasão, Gigantamax)', bossRows);

  return { lines, notes };
}

const TIER_ORDER = ['S', 'A', 'B', 'C', 'D'];
export function diffTiers(before, after) {
  const MODES = ['pve', 'pvp', 'boss'];
  const rows = { pve: [], pvp: [], boss: [] };
  const moveRows = { pve: [], pvp: [], boss: [] };
  let huntDetails = 0;
  // A list the previous version did not have (boss, 2026-12-02) is reported once, not species by species.
  const fresh = new Set(MODES.filter(mode => before && Object.values(before).length && !Object.values(before).some(entry => entry[mode])));
  for (const [id, now] of Object.entries(after)) {
    const old = before?.[id];
    if (old?.pve && (!same(old.pve.levels, now.pve?.levels) || !same(old.pve.why, now.pve?.why))) huntDetails++;
    for (const mode of MODES) {
      if (!now[mode] || fresh.has(mode)) continue;
      if (!old) { rows[mode].push({ name: now.name, text: `nova: ${now[mode].tier} (${now[mode].score})`, rank: -1 }); continue; }
      const a = old[mode];
      const b = now[mode];
      if (a.tier !== b.tier) {
        const up = TIER_ORDER.indexOf(b.tier) < TIER_ORDER.indexOf(a.tier);
        rows[mode].push({ name: now.name, text: `${a.tier} → ${b.tier} ${up ? '▲' : '▼'} (${a.score} → ${b.score})`, rank: TIER_ORDER.indexOf(b.tier) });
      }
      if (!same(a.moves, b.moves)) {
        const gone = a.moves.filter(move => !b.moves.includes(move));
        const added = b.moves.filter(move => !a.moves.includes(move));
        if (gone.length || added.length) moveRows[mode].push(`- ${now.name}: ${gone.map(move => '−' + move).concat(added.map(move => '+' + move)).join(', ')}`);
      }
    }
  }
  for (const id of Object.keys(before ?? {})) if (!after[id]) for (const mode of MODES) if (before[id][mode]) rows[mode].push({ name: before[id].name, text: 'saiu da lista', rank: 9 });
  const lines = [];
  const label = { pve: 'Hunt (XP e ₽/h)', pvp: 'Competitivo (PvP)', boss: 'Boss (alvo único)' };
  for (const mode of MODES) {
    if (fresh.has(mode)) { lines.push(`### ${label[mode]}: lista nova, sem comparação`, ''); continue; }
    const sorted = rows[mode].sort((x, y) => x.rank - y.rank || x.name.localeCompare(y.name, 'en'));
    lines.push(`### ${label[mode]}: ${sorted.length} mudanças de tier`, '');
    lines.push(...(sorted.length ? sorted.map(row => `- ${row.name}: ${row.text}`) : ['- nenhuma']), '');
    if (moveRows[mode].length) lines.push(`<details><summary>Moveset mudou em ${moveRows[mode].length} perfis</summary>`, '', ...moveRows[mode].sort(), '', '</details>', '');
    if (mode === 'pve' && huntDetails) lines.push(`Caçar contra ou explicação da nota mudou em ${huntDetails} perfis.`, '');
  }
  return { lines, huntDetails, count: MODES.reduce((sum, mode) => sum + rows[mode].length + moveRows[mode].length, 0) + fresh.size };
}

if (/[\\/]patch-diff\.mjs$/.test(process.argv[1] ?? '')) {
  const [before, after, tiersBefore, tiersAfter] = process.argv.slice(2);
  if (!before || !after) {
    console.error('Uso: node scripts/patch-diff.mjs antes.json depois.json [tiers-antes.json tiers-depois.json]');
    process.exit(1);
  }
  const read = async file => JSON.parse(await readFile(file, 'utf8'));
  const a = await read(before);
  const b = await read(after);
  const { lines, notes } = diffCatalog(a, b);
  const out = [...lines, ...notes];
  const warnings = schemaWarnings(b.schema);
  if (warnings.length) out.push('### Precisa de revisão', '', ...warnings.map(text => '- ' + text), '');
  if (tiersBefore && tiersAfter) out.push(...diffTiers(await read(tiersBefore), await read(tiersAfter)).lines);
  console.log(out.join('\n') || 'Nada mudou.');
}
