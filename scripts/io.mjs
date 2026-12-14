// Shared file I/O helpers for build and collection scripts under scripts/.
import { readFile, rename, rm, writeFile } from 'node:fs/promises';

export async function writeAtomic(file, text) {
  const original = await readFile(file, 'utf8').catch(() => null);
  if (original === text) return false;
  const name = typeof file === 'string' ? file.split(/[\\/]/).pop() : file.pathname.split('/').pop();
  const temporary = typeof file === 'string' ? `${file}.${process.pid}.tmp` : new URL(`.${name}.${process.pid}.tmp`, file);
  try {
    await writeFile(temporary, text, { encoding: 'utf8', flag: 'wx' });
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
  return true;
}

export function formatTable(table, indent = '      ') {
  const closing = indent.slice(2);
  return '{\n' + Object.entries(table)
    .map(([id, entry]) => `${indent}${JSON.stringify(id)}: ${JSON.stringify(entry)}`)
    .join(',\n') + `\n${closing}}`;
}
