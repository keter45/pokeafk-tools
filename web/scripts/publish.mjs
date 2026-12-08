// Copies the built page (dist/index.html, everything inlined) to the repository root as beta.html,
// next to tierlist.html, so GitHub Pages publishes it at /pokeafk-tools/beta.html.
import { copyFile, stat } from 'node:fs/promises';

const from = new URL('../dist/index.html', import.meta.url);
const to = new URL('../../beta.html', import.meta.url);
await copyFile(from, to);
console.log(`beta.html: ${((await stat(to)).size / 1024).toFixed(0)} KB`);
