import { useSyncExternalStore } from 'react';

// Hash routes, so the page stays one HTML file on GitHub Pages: #tier/pve, #farms, #hunt?dex=… (the
// userscript's "Simular hunts" link uses #hunt?…, like tierlist.html; #liga?conta= opens the Guia da Liga on an account).
export type ListMode = 'general' | 'pve' | 'boss' | 'pvp';
export type Route =
  | { page: 'tier'; mode: ListMode }
  | { page: 'farms' }
  | { page: 'moves' }
  | { page: 'hunt'; query: string }
  | { page: 'liga'; query: string }
  | { page: 'cotacao' }
  | { page: 'status'; query: string };
const MODES: ListMode[] = ['general', 'pve', 'boss', 'pvp'];

export function parseRoute(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#/, '').split('?');
  const [page, mode] = path.split('/');
  if (page === 'farms') return { page: 'farms' };
  if (page === 'moves') return { page: 'moves' };
  if (page === 'hunt') return { page: 'hunt', query };
  if (page === 'liga') return { page: 'liga', query };
  if (page === 'cotacao') return { page: 'cotacao' };
  if (page === 'status' || page === 'calc') return { page: 'status', query };
  return { page: 'tier', mode: MODES.includes(mode as ListMode) ? (mode as ListMode) : 'general' };
}

export const routeHash = (route: Route) => (route.page === 'tier' ? '#tier/' + route.mode
  : route.page === 'hunt' || route.page === 'liga' || route.page === 'status'
    ? '#' + route.page + (route.query ? '?' + route.query : '')
    : '#' + route.page);

export function useRoute() {
  const hash = useSyncExternalStore(
    notify => { window.addEventListener('hashchange', notify); return () => window.removeEventListener('hashchange', notify); },
    () => location.hash,
    () => '',
  );
  return parseRoute(hash);
}

export function go(route: Route) {
  if (location.hash !== routeHash(route)) location.hash = routeHash(route);
  window.scrollTo(0, 0);
}
