// Assembles poke-tools.user.js from the files in src/. Every module of the "tiers" group shares
// one scope (they were one file and call each other's functions), so their order matters for the
// top-level constants. The monitor and the OBS widget run in their own scopes. Each group
// runs only if it is turned on in the userscript manager's menu (src/settings.js), and only outside the
// Liga guide page, where the bridge (src/league-bridge.js) runs instead.
import { readFile } from 'node:fs/promises';
import { PRICE_SERVER } from '../modelo/precos.mjs';
import { writeAtomic } from './io.mjs';

const OUTPUT = 'poke-tools.user.js';
const GROUPS = [
  { id: 'tiers', files: [
    'data/capture.js', 'tiers/common.js', 'tiers/badges.js', 'market/filters.js', 'tiers/dialog.js', 'market/panel.js',
    'tiers/styles.js', 'market/state.js',
    'tiers/pc-potential.js', 'market/offer-potential.js',
    'market/search.js', 'tiers/league-export.js', 'market/gem-value.js',
    '../modelo/precos.mjs', 'market/price-store.js', 'market/price-share.js', 'market/price-tools.js', 'tiers/observer.js',
  ] },
  { id: 'monitor', files: ['monitor.js'] },
  { id: 'obs', files: ['obs.js'] },
];

const read = file => readFile(new URL(`../src/${file}`, import.meta.url), 'utf8');
const indent = (text, by) => text.replace(/\s+$/, '').split('\n')
  .map(line => (line ? ' '.repeat(by) + line : line)).join('\n');
// Files from modelo/ are ES modules shared with the page: inside the userscript's scope they lose `export`.
const section = async file => `// ==== ${file.startsWith('../') ? file.slice(3) : `src/${file}`} ====\n${(await read(file))
  .replace(/^export (?=const|function)/gm, '').replace(/\s+$/, '')}`;

const serverLine = PRICE_SERVER ? `// @connect      ${new URL(PRICE_SERVER).hostname}\n` : '';
const meta = (await read('meta.js')).trim().replace(/^\/\/ @connect\s+\{PRICE_SERVER\}\r?\n/m, serverLine);
if (!meta.startsWith('// ==UserScript==') || !meta.endsWith('// ==/UserScript==')) {
  throw new Error('src/meta.js precisa ser só o cabeçalho do userscript.');
}
const version = meta.match(/@version\s+(\S+)/)?.[1] ?? '0.0.0';
const updateUrl = meta.match(/@updateURL\s+(\S+)/)?.[1] ?? '';
const downloadUrl = meta.match(/@downloadURL\s+(\S+)/)?.[1] || updateUrl;
const metaConsts = `// Metadados lidos de src/meta.js no build.\nconst SCRIPT_VERSION = ${JSON.stringify(version)};\nconst SCRIPT_UPDATE_URL = ${JSON.stringify(updateUrl)};\nconst SCRIPT_DOWNLOAD_URL = ${JSON.stringify(downloadUrl)};`;

const parts = [metaConsts, await section('shared.js'), await section('settings.js'), await section('settings-dialog.js'), await section('data/guide.js'), await section('data/dex.js')];
for (const { id, files } of GROUPS) {
  const body = (await Promise.all(files.map(section))).join('\n\n');
  parts.push(`if (ON_GAME && moduleEnabled('${id}')) (() => {\n${indent(body, 2)}\n})();`);
}
parts.push(`if (ON_GUIDE) (() => {\n${indent(await section('league-bridge.js'), 2)}\n})();`);

const output = `${meta}

// Gerado por build-userscript.mjs a partir de src/. Não edite este arquivo: edite src/ e rode
// node scripts/build-userscript.mjs.
(() => {
  'use strict';

${indent(parts.join('\n\n'), 2)}
})();
`;

const target = new URL(`../${OUTPUT}`, import.meta.url);
await writeAtomic(target, output);
console.log(`${OUTPUT} v${version}: ${output.split('\n').length} linhas, ${Math.round(output.length / 1024)} KB.`);
