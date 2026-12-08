import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained HTML file (data, JS and CSS inlined), like tierlist.html: GitHub Pages serves it
// from the repository root. scripts/publish.mjs copies dist/index.html to ../beta.html.
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  // rank-pokemon.mjs (imported by league-sim.mjs) imports the Smogon collector, a Node script: the page gets a stub.
  resolve: { alias: [
    { find: /^.*\/scripts\/collect-competitive\.mjs$/, replacement: path.resolve(import.meta.dirname, 'src/lib/competitive-stub.js') },
    { find: '@', replacement: path.resolve(import.meta.dirname, 'src') },
  ] },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 4000 },
});
