// Updates the tier list after a balance patch: downloads the game catalog, compares it with the last
// commit, rebuilds everything, compares tiers and movesets, and writes referencia/patches/<date>.md.
//
//   node scripts/atualizar-tierlist.mjs              coleta, compara e recalcula se o catálogo mudou
//   node scripts/atualizar-tierlist.mjs --forcar     recalcula mesmo com o catálogo igual (mudança no modelo)
//   node scripts/atualizar-tierlist.mjs --sem-coleta usa o pokepedia-data.json atual (não baixa)
//
// The baseline is the last commit (git HEAD): the report shows what changed since then. In GitHub
// Actions it also writes the outputs changed/review/report and the job summary. A part of the catalog that
// the collector could not read keeps the previous data (dados/.coleta.json) and does not stop the update.

import { execFileSync } from 'node:child_process';
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { diffCatalog, diffTiers, patternWarnings, schemaWarnings } from './patch-diff.mjs';

const args = new Set(process.argv.slice(2));
const force = args.has('--forcar');
const collect = !args.has('--sem-coleta');
const here = new URL('../', import.meta.url);
const file = name => new URL(name, here);

const run = (script, ...rest) => {
  console.log(`> node ${script} ${rest.join(' ')}`.trim());
  const started = performance.now();
  execFileSync(process.execPath, [script, ...rest], { cwd: here, stdio: 'inherit' });
  console.log(`${script}: ${((performance.now() - started) / 1000).toFixed(1)} s`);
};
const git = (...rest) => execFileSync('git', rest, {
  cwd: here, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
});
const atHead = path => { try { return git('show', `HEAD:${path}`); } catch { return null; } };
// Tiers of the last commit: referencia/tiers.json or, before it existed, the profiles embedded in
// src/data/guide.js (same fields).
function tiersAtHead() {
  const saved = atHead('referencia/tiers.json');
  if (saved) return JSON.parse(saved);
  const guide = atHead('src/data/guide.js')?.match(/GUIDE_DATA_START \*\/([\s\S]*)\/\* GUIDE_DATA_END/)?.[1];
  if (!guide) return null;
  const pick = build => ({ tier: build.tier, score: build.score, moves: build.moves, natures: build.natures, priority: build.priority });
  return Object.fromEntries(Object.values(JSON.parse(guide).profiles)
    .map(profile => [profile.id, { name: profile.name, pve: pick(profile.pve), pvp: pick(profile.pvp), ...(profile.boss ? { boss: pick(profile.boss) } : {}) }]));
}
const readJson = async path => JSON.parse(await readFile(file(path), 'utf8'));
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const assetName = snapshot => snapshot?.assets?.[0]?.split('/').pop() ?? '?';
const versionOf = text => text?.match(/@version\s+(\S+)/)?.[1];

// Before 2026-12-03 the catalog sat at the root.
const headData = atHead('dados/pokepedia-data.json') ?? atHead('pokepedia-data.json');
const before = headData ? JSON.parse(headData) : await readJson('dados/pokepedia-data.json');
const tiersBefore = tiersAtHead();
// The TM list of the page (referencia/tiers-tm.json, since 2026-12-02).
const headTm = atHead('referencia/tiers-tm.json');
const tmBefore = headTm ? JSON.parse(headTm) : null;
const versionBefore = versionOf(atHead('src/meta.js'));

if (collect) run('scripts/collect-pokepedia.mjs');
const after = await readJson('dados/pokepedia-data.json');
const stale = collect ? Object.entries((await readJson('dados/.coleta.json')).stale) : [];
const staleLines = stale.length ? ['## Coleta parcial', '',
  'O coletor não conseguiu ler estas partes do catálogo. Elas ficaram com os dados da coleta anterior.', '',
  ...stale.map(([part, reason]) => `- ${part}: ${reason}`), ''] : [];
// The game publishes new files almost every day; only what was read from them counts as a change.
const content = ({ assets, sha256, ...data }) => JSON.stringify(data);
const catalogChanged = content(before) !== content(after);

async function output(values) {
  if (!process.env.GITHUB_OUTPUT) return;
  await appendFile(process.env.GITHUB_OUTPUT, Object.entries(values).map(([key, value]) => `${key}=${value}\n`).join(''));
}

if (!catalogChanged && !force) {
  const text = `Dados iguais aos do último commit (${assetName(after)}). Nada a fazer; use --forcar para recalcular.`;
  console.log(text);
  await output({ changed: 'false', review: 'false', report: '' });
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, [text, '', ...staleLines].join('\n'));
  process.exit(0);
}

const { lines: catalogLines, notes: collectorNotes } = diffCatalog(before, after);
const warnings = [...schemaWarnings(after.schema), ...patternWarnings(after)];

// Rebuild. The userscript version goes up when its data changed (once per commit).
run('scripts/build-data.mjs');
let versionAfter = versionOf(await readFile(file('src/meta.js'), 'utf8'));
const dataChanged = git('status', '--porcelain', '--', 'src/data').trim() !== '';
if (dataChanged && versionAfter === versionBefore) {
  const meta = await readFile(file('src/meta.js'), 'utf8');
  const [major, minor, patch] = versionAfter.split('.').map(Number);
  versionAfter = `${major}.${minor}.${patch + 1}`;
  await writeFile(file('src/meta.js'), meta.replace(/(@version\s+)\S+/, `$1${versionAfter}`));
}
run('scripts/build-userscript.mjs');
run('--check', 'poke-tools.user.js');
run('scripts/build-reference.mjs');
run('scripts/movesets-novos.mjs');

const tiersAfter = await readJson('referencia/tiers.json');
const tiers = tiersBefore ? diffTiers(tiersBefore, tiersAfter) : { lines: ['Sem tiers no último commit: nada para comparar.', ''], count: 0 };
const tmAfter = await readJson('referencia/tiers-tm.json');
const tmTiers = tmBefore ? diffTiers(tmBefore, tmAfter) : { lines: ['Sem a lista com TMs no último commit: nada para comparar.', ''], count: 0 };
const relevant = catalogLines.length > 0 || tiers.count > 0 || tmTiers.count > 0
  || tiers.huntDetails > 0 || tmTiers.huntDetails > 0 || warnings.length > 0;

const summary = [
  warnings.length ? `${warnings.length} itens para revisar` : null,
  stale.length ? `${stale.length} partes do catálogo sem leitura` : null,
  `${tiers.count} mudanças de tier ou moveset (sem TMs), ${tmTiers.count} (com TMs)`,
  catalogLines.length ? 'diferenças nos dados coletados da Poképédia' : 'nenhuma diferença nos dados coletados da Poképédia',
].filter(Boolean).join('; ');

let report = '';
if (relevant) {
  await mkdir(file('referencia/patches/'), { recursive: true });
  let name = `referencia/patches/${today}.md`;
  for (let n = 2; existsSync(file(name)); n++) name = `referencia/patches/${today}-${n}.md`;
  report = name;
  const lines = [
    `# Atualização de ${today}`,
    '',
    `Gerado por \`atualizar-tierlist.mjs\`. Comparado com o último commit.`,
    '',
    `- Catálogo do jogo: \`${assetName(after)}\`${catalogChanged ? ` (antes \`${assetName(before)}\`)` : ' (dados iguais; recálculo pelo modelo)'}`,
    `- Userscript: ${versionBefore ?? '?'}${versionAfter !== versionBefore ? ` → ${versionAfter}` : ' (sem mudança nos dados)'}`,
    `- Resumo: ${summary}.`,
    '',
  ];
  if (warnings.length) {
    lines.push('## Precisa de revisão', '',
      'O jogo trouxe algo que o modelo ainda não conhece. A tier list foi recalculada com o que o modelo já sabe; confira `rank-pokemon.mjs` e atualize `KNOWN_SCHEMA` em `patch-diff.mjs` depois de revisar.', '',
      ...warnings.map(text => '- ' + text), '');
  }
  lines.push(...staleLines, '## Dados da Poképédia', '', ...(catalogLines.length ? catalogLines : ['Nada que a tier list usa mudou.', '']), ...collectorNotes);
  lines.push('## Tiers e movesets (lista sem TMs)', '', ...tiers.lines);
  lines.push('## Tiers e movesets (lista com TMs, só na página)', '', ...tmTiers.lines);
  await writeFile(file(report), lines.join('\n'));
  await writeFile(file('referencia/patches/ultima.json'), JSON.stringify({
    date: today, catalog: assetName(after), version: versionAfter, report, review: warnings.length, tierChanges: tiers.count + tmTiers.count,
  }, null, 2) + '\n');
  console.log('\n' + lines.join('\n'));
} else {
  console.log(catalogChanged
    ? `\nO catálogo mudou de arquivo (${assetName(before)} → ${assetName(after)}), mas nada que a tier list usa mudou.`
    : '\nRecalculado com o catálogo igual: nenhuma tier ou moveset mudou nas duas listas.');
}

// The page shows the last report, so it is built after the report is written: the generator writes the data
// (web/src/data/*.json) and the app in web/ turns it into tierlist.html.
run('scripts/build-tierlist-page.mjs');
if (existsSync(new URL('web/node_modules/', here))) {
  execFileSync('npm', ['run', 'build', '--prefix', 'web'], { cwd: here, stdio: 'inherit', shell: process.platform === 'win32' });
} else {
  console.warn('\nweb/node_modules não existe: rode npm ci --prefix web e npm run build --prefix web para montar tierlist.html.');
}

await output({ changed: String(relevant || catalogChanged), review: String(warnings.length > 0), report, version: versionAfter });
if (process.env.GITHUB_STEP_SUMMARY) {
  await appendFile(process.env.GITHUB_STEP_SUMMARY, report ? await readFile(file(report), 'utf8') : `Nada que a tier list usa mudou (${assetName(after)}).\n`);
}
console.log(`\nResumo: ${summary}.${report ? ` Relatório: ${report}` : ''}`);
