// Generates referencia/: the game data the ranking uses, categorised, so updating the tier list does
// not need a new search. Moves by shape (area, range, cooldown, cast), species by main attack stat
// and speed, and the model constants. referencia/mecanicas.md is written by hand (sources and rules).
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { cheapMachinesOf } from '../modelo/core.mjs';
import {
  MODEL, areaMultiplier, battleStats, dodgeChance, escapeTiles, gcdFor, huntTargets, mainStat, moveReach,
  warningSeconds,
} from '../modelo/rank-pokemon.mjs';
import { describeMove, moveMetrics, moveTiers } from '../modelo/moves-info.mjs';
import { buildGuides } from './guide-parallel.mjs';

const root = new URL('../referencia/', import.meta.url);
const snapshot = JSON.parse(await readFile(new URL('../dados/pokepedia-data.json', import.meta.url), 'utf8'));

const SHAPES = {
  cone: 'Cone (à frente do usuário)', circle: 'Círculo em volta do usuário', field: 'Campo em volta do usuário',
  area: 'Área no ponto mirado', leap: 'Salto (área onde cai)', beam: 'Feixe (linha reta)', projectile: 'Projétil',
  dash: 'Investida', melee: 'Corpo a corpo', homing: 'Segue o alvo', rampage: 'Fúria (vários golpes seguidos)',
  self: 'No próprio Pokémon', borrow: 'Usa outro golpe', trap: 'Armadilha',
};
const CATEGORY = { physical: 'Físico', special: 'Especial', status: 'Status' };
const MAIN = { physical: 'Físico (Atq)', special: 'Especial (Atq. Esp.)', mixed: 'Misto' };
const fmt = (value, digits = 1) => (value === null || value === undefined || Number.isNaN(value) ? '—'
  : Number(value).toLocaleString('pt-BR', { maximumFractionDigits: digits }));
const pct = value => (value ? `${Math.round(value * 100)}%` : '—');

// Every move once, with where it comes from.
const moves = new Map();
const add = (move, origin) => {
  const entry = moves.get(move.key) ?? { move, levelUp: new Set(), machines: new Set() };
  if (origin.species) entry.levelUp.add(origin.species);
  if (origin.machine) entry.machines.add(origin.machine);
  moves.set(move.key, entry);
};
for (const species of snapshot.species) {
  for (const move of species.moves ?? []) {
    if (move.natural === false || (move.method && !['level', 'level-up'].includes(move.method))) continue;
    add(move, { species: species.name });
  }
}
for (const machine of snapshot.hms ?? []) add(machine.move, { machine: 'HM' });
for (const machine of snapshot.tms ?? []) add(machine.move, { machine: 'TM' });

const moveRows = [...moves.values()].map(({ move, levelUp, machines }) => {
  const metrics = moveMetrics(move);
  const cast = metrics.cast;
  const damaging = move.category !== 'status' && move.power > 1;
  const hits = metrics.hits;
  const targets = damaging ? huntTargets(move) : null;
  return {
    key: move.key, name: move.name, type: move.type, category: move.category, shape: move.target,
    power: move.power ?? null, hits, accuracy: move.accuracy ?? null, cooldown: move.cooldown ?? null, cast,
    range: move.range ?? null, radius: move.radius ?? null, reach: moveReach(move),
    huntTargets: targets && Math.round(targets * 100) / 100,
    huntDamage: targets && Math.round(areaMultiplier(targets) * 100) / 100,
    escapeTiles: escapeTiles(move), pvpDodge: Math.round(dodgeChance(move) * 100) / 100,
    // Power per second (moves-info.mjs): no stats, STAB or area, only for comparing moves.
    powerPerSecond: metrics.dps === undefined ? null : Math.round(metrics.dps * 10) / 10,
    hunt: metrics.hunt ?? null, pvp: metrics.pvp ?? null, kind: metrics.kind,
    effect: move.effect, levelUp: levelUp.size, machine: [...machines].join('/') || null,
    description: describeMove(move),
  };
}).sort((a, b) => a.name.localeCompare(b.name, 'en'));
for (const field of ['hunt', 'pvp']) {
  const tierOf = moveTiers(moveRows, field);
  for (const row of moveRows) row[field + 'Tier'] = tierOf(row[field]);
}

const speciesRows = [...snapshot.species, ...(snapshot.megaForms ?? [])].map(species => {
  const stats = battleStats(species.stats);
  return {
    id: species.id, name: species.name, types: species.types, base: species.stats,
    main: mainStat(species.stats), mega: Boolean(species.baseId), evolves: Boolean(species.evolutions?.length),
    total: Object.values(species.stats).reduce((sum, value) => sum + value, 0),
    interval: Math.round(gcdFor(stats.spe) * 100) / 100,
  };
});

// Markdown: moves grouped by shape.
const moveTable = rows => [
  '| Golpe | Tipo | Cat. | Poder | Prec. | Recarga | Preparo | Alcance | Raio | Alvos na caça | Dano na caça | Desvio PvP | Poder/s | Caça | PvP | Origem | Descrição do jogo |',
  '|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:-:|:-:|---|---|',
  ...rows.map(row => `| ${row.name} | ${row.type} | ${CATEGORY[row.category] ?? row.category} | ${fmt(row.power, 0)}${row.hits > 1 ? `×${fmt(row.hits)}` : ''} `
    + `| ${row.accuracy ? row.accuracy + '%' : 'sempre'} | ${fmt(row.cooldown)} s | ${row.cast ? fmt(row.cast, 2) + ' s' : '—'} `
    + `| ${fmt(row.range, 0)} | ${fmt(row.radius, 0)} | ${fmt(row.huntTargets, 2)} | ${row.huntDamage ? fmt(row.huntDamage * 100, 0) + '%' : '—'} `
    + `| ${pct(row.pvpDodge)} | ${fmt(row.powerPerSecond)} | ${row.huntTier ?? '—'} | ${row.pvpTier ?? '—'} `
    + `| ${[row.levelUp ? `nível (${row.levelUp})` : '', row.machine ?? ''].filter(Boolean).join(' + ')} | ${row.description.replace(/\|/g, '/')} |`),
];
const golpes = [
  '# Golpes por forma',
  '',
  `Gerado por \`build-reference.mjs\` a partir de \`pokepedia-data.json\` (${moveRows.length} golpes de nível, HM e TM). Não edite à mão.`,
  '',
  '- **Recarga**: espera do próprio golpe. A espera real é o maior entre ela, o intervalo do Pokémon (pela Velocidade) e o preparo.',
  '- **Preparo**: tempo até o golpe sair (cast + duração dos acertos). Na caça só atrasa; no PvP dá tempo de desviar.',
  '- **Alcance / Raio**: em quadrados (1 passo = 1 quadrado).',
  '- **Alvos na caça**: quantos do bando de 3 a forma alcança, em média; **Dano na caça**: dano total em relação a um alvo (75% em cada com 2 ou mais).',
  '- **Desvio PvP**: chance estimada de o alvo sair da marca a tempo (só formas que marcam o chão; corpo a corpo e "segue o alvo" nunca).',
  '- **Poder/s**: poder × acertos × precisão ÷ max(1,2 s, recarga, preparo + travamento). Só para comparar golpes; não conta atributos, mesmo tipo nem área. Thrash e parecidos perdem ~18–20% pela confusão; Focus Punch conta só as vezes que acerta.',
  '- **Caça / PvP**: letra por percentil entre os golpes com nota (mesmos cortes das espécies: S = 8% melhores). Caça = poder/s × dano na caça; PvP = poder/s × (1 − desvio) × bônus de alcance. Dano fixo, poder variável e Dream Eater ficam sem nota. Mesmas regras da aba Golpes da página (`moves-info.mjs`).',
  '- **Descrição do jogo**: o texto do cartão do golpe, gerado como o jogo gera (`describeMove`).',
  '- **Origem**: nível (quantas espécies aprendem), HM (Loja de Celadon) ou TM (TM Box; entra só na lista com TMs).',
  '',
];
const byShape = new Map();
for (const row of moveRows) {
  const list = byShape.get(row.shape) ?? [];
  list.push(row);
  byShape.set(row.shape, list);
}
const shapeOrder = Object.keys(SHAPES);
for (const shape of [...byShape.keys()].sort((a, b) => shapeOrder.indexOf(a) - shapeOrder.indexOf(b))) {
  const rows = byShape.get(shape).sort((a, b) => (b.hunt ?? -1) - (a.hunt ?? -1) || a.name.localeCompare(b.name, 'en'));
  golpes.push(`## ${SHAPES[shape] ?? shape} (${rows.length})`, '', ...moveTable(rows), '');
}

// Markdown: species grouped by main attack stat.
const especies = [
  '# Espécies por ataque principal',
  '',
  `Gerado por \`build-reference.mjs\`. Ataque principal pelos atributos base: Atq ou Atq. Esp. pelo menos ${Math.round((MODEL.MAIN_STAT_RATIO - 1) * 100)}% maior; abaixo disso, misto.`,
  'Os golpes de dano recomendados seguem o principal (o misto usa os dois). Intervalo = espera mínima entre golpes no nível 100, IV 31, natureza neutra.',
  'A Velocidade só muda o intervalo; o passo (267 ms) muda com estágio de Velocidade e paralisia (veja `mecanicas.md`).',
  '',
];
for (const main of ['physical', 'special', 'mixed']) {
  const rows = speciesRows.filter(row => row.main === main).sort((a, b) => parseInt(a.id, 10) - parseInt(b.id, 10) || a.mega - b.mega);
  especies.push(`## ${MAIN[main]} (${rows.length})`, '',
    '| # | Espécie | Tipos | PS | Atq | Def | Atq. Esp. | Def. Esp. | Vel | Total | Intervalo | Evolui |',
    '|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|',
    ...rows.map(row => `| ${row.id} | ${row.name} | ${row.types.join('/')} | ${row.base.hp} | ${row.base.atk} | ${row.base.def} `
      + `| ${row.base.spa} | ${row.base.spd} | ${row.base.spe} | ${row.total} | ${fmt(row.interval, 2)} s | ${row.evolves ? 'sim' : '—'} |`),
    '');
}

// Constants of the model, so a change in rank-pokemon.mjs shows up here.
const constantes = [
  '# Constantes do ranking',
  '',
  'Gerado por `build-reference.mjs` a partir de `MODEL` em `rank-pokemon.mjs`. O que cada uma faz está em `mecanicas.md`.',
  '',
  '```json',
  JSON.stringify(MODEL, null, 2),
  '```',
  '',
];

// Tiers and movesets of the original list (the one the userscript uses), so a patch or a model change
// shows up as a diff of referencia/tiers.json (atualizar-tierlist.mjs compares before and after).
const competitive = JSON.parse(await readFile(new URL('../dados/competitive-data.json', import.meta.url), 'utf8'));
const cheapMachines = cheapMachinesOf(snapshot);
const guideOptions = { megaForms: snapshot.megaForms ?? [], competitive, machines: cheapMachines, snapshot };
// Both lists at once, in parallel worker threads (guide-parallel.mjs).
const [guide, tmGuide] = await buildGuides([
  { rows: snapshot.species, options: { ...guideOptions, keepPools: true } },
  { rows: snapshot.species, options: { ...guideOptions, machines: [...(snapshot.hms ?? []), ...(snapshot.tms ?? [])], focusPunchFails: true } },
]);
const pickBuild = build => ({ tier: build.tier, score: build.score, moves: build.moves, natures: build.natures, priority: build.priority });
const tierTable = profiles => Object.fromEntries(Object.values(profiles).map(profile => [profile.id, {
  name: profile.name,
  pve: { ...pickBuild(profile.pve), levels: profile.pve.levels, why: profile.pve.why },
  pvp: pickBuild(profile.pvp), boss: pickBuild(profile.boss),
}]));
const tiers = tierTable(guide.profiles);
// The TM list of the page too (tiers-tm.json), so a change that only shows there is reported.
const tmTiers = tierTable(tmGuide.profiles);
const tierJson = table => '{\n' + Object.entries(table)
  .map(([id, entry]) => `  ${JSON.stringify(id)}: ${JSON.stringify(entry)}`).join(',\n') + '\n}\n';

// Review of the PvP dodge: every damage move the target can step out of, by how long the warning
// stays on the ground, and how many recommended PvP movesets use it.
const usedInPvp = new Map();
for (const entry of Object.values(tiers)) for (const name of entry.pvp.moves) usedInPvp.set(name, (usedInPvp.get(name) ?? 0) + 1);
const rawMove = new Map([...moves.values()].map(({ move }) => [move.key, move]));
const dodgeRows = moveRows.filter(row => row.kind === 'damage' && rawMove.get(row.key)?.dodge !== false
  && !['melee', 'homing', 'rampage', 'self', 'field', 'borrow', 'trap'].includes(row.shape))
  .map(row => {
    const move = rawMove.get(row.key);
    const warning = warningSeconds(move);
    return { ...row, warning, travel: warning - (move.cast ?? 0) - (move.hitSpan ?? 0) - (move.impactDelay ?? 0), used: usedInPvp.get(row.name) ?? 0 };
  })
  .sort((a, b) => b.pvpDodge - a.pvpDodge || b.warning - a.warning || a.name.localeCompare(b.name, 'en'));
const desvio = [
  '# Desvio no PvP: golpes que marcam o chão',
  '',
  'Gerado por `build-reference.mjs`. Não edite à mão. A regra está em `regras.md` ("Desvio").',
  '',
  `- **Aviso** = preparo + viagem + atraso do impacto: quanto tempo a marca fica no chão antes do golpe cair. A viagem só conta nos golpes em área com velocidade (Fire Blast, Sludge) e nos que atravessam (Wing Attack, Megahorn, Night Shade), até ${MODEL.PVP_DISTANCE} quadrados.`,
  `- **Passos** para sair da marca; cada passo extra custa ${fmt(MODEL.STEP_SECONDS.normal, 3)} s.`,
  `- **Desvio** = clamp(0; ${fmt(MODEL.DODGE_MAX)}; (aviso − ${fmt(MODEL.DODGE_MIN_CAST)} s − (passos − 1) × ${fmt(MODEL.STEP_SECONDS.normal, 3)} s) × ${fmt(MODEL.DODGE_PER_SECOND)}). Com aviso de até ${fmt(MODEL.DODGE_MIN_CAST)} s ninguém desvia reagindo.`,
  '- **Movesets PvP**: em quantos movesets recomendados do Competitivo (lista sem TMs) o golpe aparece.',
  '- Corpo a corpo, "segue o alvo", fúria e campo nunca são desviados e não aparecem aqui.',
  '',
  '| Golpe | Forma | Poder | Preparo | Viagem | Aviso | Passos | Desvio | PvP | Movesets PvP |',
  '|---|---|---:|---:|---:|---:|---:|---:|:-:|---:|',
  ...dodgeRows.map(row => `| ${row.name} | ${SHAPES[row.shape]?.split(' (')[0] ?? row.shape} | ${fmt(row.power, 0)}${row.hits > 1 ? `×${fmt(row.hits)}` : ''} `
    + `| ${fmt(row.cast, 2)} s | ${row.travel > 0.001 ? fmt(row.travel, 2) + ' s' : '—'} | ${fmt(row.warning, 2)} s | ${row.escapeTiles} `
    + `| ${pct(row.pvpDodge)} | ${row.pvpTier ?? '—'} | ${row.used || '—'} |`),
  '',
];

// Moves with a drawback (pedido do usuário, 2026-12-02): what each one costs and how much it is worth.
// Price = the same Pokémon rebuilt without the move (the model picks the best replacement): the loss
// in damage per second (PvE) and in the reference duel (PvP).
// without(key, users): the list without that move, for the species that use it. The report runs twice:
// once to collect what it needs (then computed in parallel), once to write.
function drawbackReport(without) {
  const confuses = move => (move.effects ?? []).some(effect => effect.kind === 'conf' && effect.on === 'self');
  const statDrop = move => (move.effects ?? []).some(effect => effect.kind === 'stage' && effect.on === 'self'
    && Object.values(effect.stages ?? {}).some(amount => amount < 0));
  const GROUPS = [
    { title: 'Fúria: confusão depois', test: confuses,
      cost: `Dá 3 golpes em 2,4 s (cada um num inimigo colado, ao acaso, na caça) e fica preso nesse tempo. No fim, fica confuso por ${MODEL.CONFUSION_SECONDS} s: cada golpe tem ${pct(MODEL.CONFUSION_FAIL)} de chance de falhar e acertar o próprio Pokémon. Repetindo a fúria, quase toda vez seguinte é feita confuso: cada falha custa um intervalo, ~18–20% do dano por segundo. No PvP, também fica 2,4 s parado, sem desviar.` },
    { title: 'Recarga: 1,5 s sem agir', test: move => move.effect === 'EFFECT_RECHARGE',
      cost: `Depois de acertar, fica ${fmt(MODEL.RECHARGE_SECONDS)} s sem agir (no PvP, parado e sem desviar). Se errar ou for desviado, não trava.` },
    { title: 'Recuo: perde vida ao acertar', test: move => ['EFFECT_RECOIL', 'EFFECT_DOUBLE_EDGE'].includes(move.effect),
      cost: 'Perde 1/4 (Take Down, Submission) ou 1/3 (Double-Edge) do dano causado. Não muda o dano: na caça custa poções; no duelo, vida.' },
    { title: 'Erro custa vida', test: move => move.effect === 'EFFECT_RECOIL_IF_MISS',
      cost: `Se errar (precisão ou desvio no PvP), perde ${fmt(MODEL.CRASH_HP * 100)}% da vida máxima.` },
    { title: 'Queda de atributo depois', test: statDrop,
      cost: 'Overheat, Leaf Storm e Psycho Boost baixam o Atq. Esp. do próprio Pokémon em 2 estágios por 10 s (os outros golpes especiais ficam mais fracos nesse tempo); Superpower baixa Atq e Def em 1.' },
    { title: 'Preparo longo (1 s ou mais)', test: move => (move.cast ?? 0) >= 1 && move.target !== 'leap' && move.effect !== 'EFFECT_EXPLOSION',
      cost: 'Demora para sair. Na caça só ocupa tempo; no PvP o Pokémon fica parado (o oponente acerta mais) e o alvo tem tempo de sair da marca. Focus Punch falha se levar um golpe na concentração (só na lista com TMs).' },
    { title: 'Salto: preparo de 1 s, mas intocável', test: move => move.target === 'leap',
      cost: 'Demora 1 s, mas "no meio do salto, quase nenhum golpe acerta o seu Pokémon". No duelo, o oponente erra tudo nesse segundo. Vantagem, não contrapartida.' },
  ];
  const byName = new Map(moveRows.map(row => [row.key, row]));
  const profiles = Object.values(guide.profiles);
  const lines = [
    '# Golpes com contrapartida: quanto valem',
    '',
    'Gerado por `build-reference.mjs`. Não edite à mão. Regras em `regras.md`.',
    '',
    'Golpes fortes com um custo: confusão, recarga, recuo, queda de atributo, preparo longo. O preço de cada um é medido no próprio Pokémon: a simulação é refeita **sem o golpe**, e o modelo escolhe o melhor substituto.',
    '',
    '- **Com / Sem**: dano por segundo na caça (PvE) ou nota do duelo de referência (PvP, 0–100), com o golpe e sem ele.',
    '- **Vale**: quanto se perde tirando o golpe. Positivo = o golpe compensa a contrapartida; perto de zero = tanto faz.',
    '- **Substituto**: golpes que entram no lugar.',
    '- Valores negativos pequenos (até ~3) não vêm do golpe: ele só ocupa uma vaga de reserva, e sem ele a busca do moveset segue outro caminho.',
    '- **Aprendem e não usam**: espécies que poderiam usar o golpe, mas o modelo preferiu golpes sem contrapartida (já pesando o custo).',
    '- Lista sem TMs (golpes por nível e HMs), como no userscript.',
    '',
  ];
  for (const group of GROUPS) {
    const keys = [...rawMove.values()].filter(move => group.test(move) && move.category !== 'status'
      && byName.get(move.key)?.kind === 'damage').map(move => move.key).sort();
    if (!keys.length) continue;
    lines.push(`## ${group.title}`, '', group.cost, '');
    lines.push('| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |', '|---|---:|---:|---:|---:|:-:|:-:|');
    for (const key of keys) {
      const row = byName.get(key);
      lines.push(`| ${row.name} | ${fmt(row.power, 0)}${row.hits > 1 ? `×${fmt(row.hits)}` : ''} | ${fmt(row.cooldown)} s | ${row.cast ? fmt(row.cast, 2) + ' s' : '—'} | ${fmt(row.powerPerSecond)} | ${row.huntTier ?? '—'} | ${row.pvpTier ?? '—'} |`);
    }
    lines.push('');
    for (const key of keys) {
      const row = byName.get(key);
      const users = profiles.filter(profile => ['pve', 'pvp', 'boss'].some(mode => profile[mode].moves.includes(row.name)));
      const learners = profiles.filter(profile => profile.pool?.includes(key) && !users.includes(profile));
      if (!users.length && !learners.length) continue;
      lines.push(`### ${row.name}`, '');
      if (users.length) {
        const withoutGuide = without(key, users);
        lines.push('| Pokémon | Lista | Com | Sem | Vale | Substituto |', '|---|---|---:|---:|---:|---|');
        for (const profile of users) {
          const other = withoutGuide.profiles[profile.id];
          for (const mode of ['pve', 'pvp', 'boss']) {
            if (!profile[mode].moves.includes(row.name) || !other) continue;
            const field = { pve: 'score', pvp: 'duel', boss: 'dps' }[mode];
            const a = profile[mode][field];
            const b = other[mode][field];
            const worth = mode !== 'pvp' ? (a ? `${fmt((a - b) / a * 100, 0)}%` : '—') : `${fmt(a - b)} pts`;
            const added = other[mode].moves.filter(name => !profile[mode].moves.includes(name));
            lines.push(`| ${profile.name} | ${{ pve: 'Hunt', pvp: 'PvP', boss: 'Boss' }[mode]} | ${fmt(a)} | ${fmt(b)} | ${worth} | ${added.join(', ') || '—'} |`);
          }
        }
        lines.push('');
      }
      if (learners.length) lines.push(`Aprendem e não usam (${learners.length}): ${learners.map(profile => profile.name).sort().join(', ')}.`, '');
    }
  }
  return lines;
}

await mkdir(root, { recursive: true });
await writeFile(new URL('desvio.md', root), desvio.join('\n'), 'utf8');
const drawbackJobs = [];
drawbackReport((key, users) => {
  drawbackJobs.push({ key, rows: snapshot.species,
    options: { ...guideOptions, exclude: new Set([key]), only: new Set(users.map(profile => String(profile.id))) } });
  return { profiles: {} };
});
const drawbackGuides = await buildGuides(drawbackJobs, { label: 'Contrapartidas' });
const withoutByKey = new Map(drawbackJobs.map((job, index) => [job.key, drawbackGuides[index]]));
await writeFile(new URL('contrapartidas.md', root), drawbackReport(key => withoutByKey.get(key)).join('\n'), 'utf8');
await writeFile(new URL('tiers.json', root), tierJson(tiers), 'utf8');
await writeFile(new URL('tiers-tm.json', root), tierJson(tmTiers), 'utf8');
await writeFile(new URL('golpes.md', root), golpes.join('\n'), 'utf8');
await writeFile(new URL('especies.md', root), especies.join('\n'), 'utf8');
await writeFile(new URL('constantes.md', root), constantes.join('\n'), 'utf8');
await writeFile(new URL('dados.json', root), JSON.stringify({
  source: snapshot.sourceUrl, catalogSha256: snapshot.sha256, model: MODEL, moves: moveRows, species: speciesRows,
}, null, 1) + '\n', 'utf8');
console.log(`referencia/: ${moveRows.length} golpes, ${speciesRows.length} espécies.`);
