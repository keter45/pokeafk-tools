// Which moves entered each suggested moveset lately (pedido do usuário, 2026-12-22: mark them as new on
// the page). Compares the tiers just built (referencia/tiers.json and tiers-tm.json) with the last commit and
// writes web/src/data/new-moves.json: { base|tm: { id: { pve|boss|pvp: { move: "AAAA-MM-DD" } } } }.
// The page shows the mark for DAYS days, in tiers S and A. A species with no earlier moveset gets none.
//
//   node scripts/movesets-novos.mjs                  compara com o último commit e mantém as marcas recentes
//   node scripts/movesets-novos.mjs --base <commit>  recomeça as marcas comparando com esse commit
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';

export const DAYS = 14;
const OUT = 'web/src/data/new-moves.json';
const LISTS = { base: 'referencia/tiers.json', tm: 'referencia/tiers-tm.json' };
const MODES = ['pve', 'boss', 'pvp'];

const here = new URL('../', import.meta.url);
const git = (...rest) => execFileSync('git', rest, { cwd: here, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
const readAt = (commit, path) => { try { return JSON.parse(git('show', `${commit}:${path}`)); } catch { return null; } };
const daysBetween = (from, to) => (Date.parse(to) - Date.parse(from)) / 86400000;

// Marks of one list: a move absent from the earlier moveset gets today's date; the others keep a recent one.
export function markNew(before, after, marks, today) {
  const out = {};
  for (const [id, now] of Object.entries(after)) {
    for (const mode of MODES) {
      const old = before?.[id]?.[mode]?.moves;
      if (!old || !now[mode]) continue;
      for (const move of now[mode].moves) {
        const date = old.includes(move) ? marks?.[id]?.[mode]?.[move] : today;
        if (date && daysBetween(date, today) < DAYS) ((out[id] ??= {})[mode] ??= {})[move] = date;
      }
    }
  }
  return out;
}

const at = process.argv.indexOf('--base');
const base = at > 0 ? process.argv[at + 1] : null;
if (at > 0) git('rev-parse', '--verify', `${base}^{commit}`);   // a wrong commit must fail, not clear the marks
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const marks = base ? null : readAt('HEAD', OUT);
const result = { days: DAYS };
for (const [list, path] of Object.entries(LISTS)) {
  const after = JSON.parse(await readFile(new URL(path, here), 'utf8'));
  result[list] = markNew(readAt(base ?? 'HEAD', path), after, marks?.[list], today);
  for (const mode of MODES) {
    const top = Object.entries(after).filter(([, row]) => 'SA'.includes(row[mode].tier));
    const marked = top.filter(([id]) => result[list][id]?.[mode]);
    console.log(`${list} ${mode}: ${marked.length} de ${top.length} em S/A com golpe novo`);
  }
}
await writeFile(new URL(OUT, here), JSON.stringify(result) + '\n');
