// Keeps one GitHub issue about the last collection (dados/.coleta.json, written by collect-pokepedia.mjs):
// opens it when a part of the game catalog could not be read, updates it while the problem lasts (with a
// comment when the list of parts changes) and closes it when everything is read again. Runs in the
// workflow atualizar-tierlist.yml, with the gh command.
//
//   node scripts/avisar-coleta.mjs            abre, atualiza ou fecha a issue
//   node scripts/avisar-coleta.mjs --simular  só mostra o que faria

import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { WHOLE } from './collect-pokepedia.mjs';

const PREFIX = 'Coleta parcial da Poképédia';

// What to do, as lists of arguments for gh. issue: the open one ({ number, title, body }) or undefined.
export function planNotice(stale, issue, runUrl) {
  const problems = Object.entries(stale);
  if (!problems.length) {
    return issue ? [['issue', 'close', String(issue.number), '--comment', 'A última coleta leu todas as partes do catálogo.']] : [];
  }
  const names = problems.map(([part]) => part);
  const title = `${PREFIX}: ${names.length > 3 ? `${names.slice(0, 3).join(', ')} e mais ${names.length - 3}` : names.join(', ')}`;
  const list = problems.map(([part, reason]) => `- **${part}**: ${reason}`).join('\n');
  const body = [
    stale[WHOLE]
      ? 'A coleta não leu o catálogo: o site estava fora do ar ou as tabelas de espécies e golpes mudaram de formato. Nada foi atualizado, e a página e o userscript seguem com os dados anteriores.'
      : 'O jogo mudou o formato destas partes e o coletor não conseguiu ler. Elas ficaram com os dados da coleta anterior; o resto foi atualizado normalmente.',
    '', list, '',
    'Para corrigir: `node scripts/download-game.mjs`, ajuste a leitura em `scripts/collect-pokepedia.mjs` e confira com `node scripts/collect-pokepedia.mjs --local`.',
    'Esta issue fecha sozinha quando a coleta voltar a ler tudo.',
    ...(runUrl ? ['', `Última execução: ${runUrl}`] : []),
  ].join('\n');
  if (!issue) return [['issue', 'create', '--title', title, '--body', body]];
  const same = names.every(name => issue.body.includes(`- **${name}**:`)) && issue.body.split('\n- **').length - 1 === names.length;
  return [
    ['issue', 'edit', String(issue.number), '--title', title, '--body', body],
    ...(same ? [] : [['issue', 'comment', String(issue.number), '--body', `A lista mudou:\n\n${list}`]]),
  ];
}

if (/[\\/]avisar-coleta\.mjs$/.test(process.argv[1] ?? '')) {
  const { stale } = JSON.parse(await readFile(new URL('../dados/.coleta.json', import.meta.url), 'utf8'));
  const gh = args => execFileSync('gh', args, { encoding: 'utf8' });
  const open = JSON.parse(gh(['issue', 'list', '--state', 'open', '--limit', '200', '--json', 'number,title,body']))
    .find(entry => entry.title.startsWith(PREFIX));
  const { GITHUB_SERVER_URL: server, GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: id } = process.env;
  const plan = planNotice(stale, open, id ? `${server}/${repo}/actions/runs/${id}` : '');
  for (const args of plan) console.log(process.argv.includes('--simular') ? args.join(' ') : gh(args).trim());
  if (!plan.length) console.log('Coleta completa: nada para avisar.');
}
