import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained HTML file (data, JS and CSS inlined): GitHub Pages serves it from the repository root.
// scripts/publish.mjs copies dist/index.html to ../tierlist.html and writes a redirect in ../beta.html.
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: { alias: [
    { find: '@', replacement: path.resolve(import.meta.dirname, 'src') },
  ] },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 4000 },
});
