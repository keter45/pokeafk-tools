// Stand-in for scripts/collect-competitive.mjs in the page (vite.config.ts): rank-pokemon.mjs imports it for
// buildGuide, which the page never runs. The real module reads files and process.argv at load.
export function normalizeName(name) {
  return String(name ?? '');
}
