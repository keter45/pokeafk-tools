// Copies the built page (dist/index.html, everything inlined) to the repository root as tierlist.html,
// which GitHub Pages publishes at /pokeafk-tools/tierlist.html (index.html redirects there).
// beta.html was the address of this page while it replaced the old one (2026-12-08): it now sends the
// visitor to tierlist.html, keeping the #route of the link.
import { copyFile, stat, writeFile } from 'node:fs/promises';

const from = new URL('../dist/index.html', import.meta.url);
const to = new URL('../../tierlist.html', import.meta.url);
await copyFile(from, to);
console.log(`tierlist.html: ${((await stat(to)).size / 1024).toFixed(0)} KB`);

await writeFile(new URL('../../beta.html', import.meta.url), `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>pokeAFK Tools</title>
<link rel="canonical" href="tierlist.html">
<script>location.replace('tierlist.html' + location.hash);</script>
<noscript><meta http-equiv="refresh" content="0; url=tierlist.html"></noscript>
</head>
<body>
<p><a href="tierlist.html">Abrir a tier list</a></p>
</body>
</html>
`, 'utf8');
