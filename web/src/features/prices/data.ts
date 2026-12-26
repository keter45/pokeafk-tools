import { useEffect, useMemo, useState } from 'react';
import { PRICE_ENOUGH, PRICE_IV_MAX, PRICE_SERVER, priceAsked, priceIn, priceMerge, priceSummary, priceUnpack } from '../../../../modelo/precos.mjs';
import { searchKey } from '@/lib/format';
import { shortNumber } from '@/lib/pokemon';
import { HUNT } from '../hunt/data';

// Market sales of the "Histórico do mercado" tab: the shared base (servidor/precos/) plus what the player's own
// userscript recorded, sent by its bridge (src/league-bridge.js). Everything is computed here, from the same list.
export interface Sale {
  id: string; dex: number; form: string; shiny: boolean; at: number; money: number; gems: number;
  iv: number; level: number; boost: number; star: number; ivs: number[] | null; votes: number;
}
export interface Summary { count: number; median: number; low: number; high: number }
export type Currency = 'money' | 'gems';
export type ShinyFilter = 'all' | 'normal' | 'shiny';
export type SortKey = 'count' | 'recent' | 'high' | 'low' | 'name';
export interface PriceFilters { query: string; shiny: ShinyFilter; ivMin: number; ivMax: number; currency: Currency; days: number; sort: SortKey }
export interface PriceRow extends Summary { key: string; dex: number; id: string; name: string; types: string[]; shiny: boolean; refined: boolean; latest: number; sales: Sale[] }

export const IV_MAX: number = PRICE_IV_MAX;
export const ENOUGH: number = PRICE_ENOUGH;
export const HAS_SERVER = Boolean(PRICE_SERVER);
export const DEFAULT_FILTERS: PriceFilters = { query: '', shiny: 'all', ivMin: 0, ivMax: IV_MAX, currency: 'money', days: 0, sort: 'count' };
export const summaryOf = priceSummary as (values: number[]) => Summary | null;
export const valueOf = priceIn as (sale: Sale, currency: Currency) => number;
export const askedOf = priceAsked as (ask: Sale, currency: Currency) => number;
export const priceText = (value: number, currency: Currency) => (currency === 'money' ? '₽' + shortNumber(value) : shortNumber(value) + (value === 1 ? ' gema' : ' gemas'));

const formId = (sale: Sale) => (sale.form && HUNT.species[`${sale.dex}-${sale.form}`] ? `${sale.dex}-${sale.form}` : String(sale.dex));
function nameOf(sale: Sale) {
  const species = HUNT.species[formId(sale)];
  const base = species?.name ?? '#' + sale.dex;
  return sale.form && formId(sale) === String(sale.dex) ? `${base} (${sale.form})` : base;
}
export const speciesName = (dex: number) => HUNT.species[dex]?.name ?? '';
/** Pokémon with Boost or Star Sign are another product: they get their own row. */
export const isRefined = (sale: Sale) => sale.boost > 0 || sale.star > 0;
export const keyOf = (sale: Sale) => [sale.dex, sale.form, Number(sale.shiny), Number(isRefined(sale))].join('|');

export function buildRows(sales: Sale[], filters: PriceFilters): PriceRow[] {
  const since = filters.days ? Date.now() / 1000 - filters.days * 86400 : 0;
  const query = searchKey(filters.query.trim());
  const groups = new Map<string, Sale[]>();
  for (const sale of sales) {
    if (sale.at < since || sale.iv < filters.ivMin || sale.iv > filters.ivMax || !valueOf(sale, filters.currency)) continue;
    if (filters.shiny !== 'all' && sale.shiny !== (filters.shiny === 'shiny')) continue;
    const key = keyOf(sale);
    const group = groups.get(key);
    if (group) group.push(sale); else groups.set(key, [sale]);
  }
  const rows: PriceRow[] = [];
  for (const [key, group] of groups) {
    const first = group[0];
    const name = nameOf(first);
    if (query && !searchKey(name).includes(query) && String(first.dex) !== query.replace(/^#?0*/, '')) continue;
    rows.push({
      ...summaryOf(group.map(sale => valueOf(sale, filters.currency)))!, key, dex: first.dex, id: formId(first), name,
      types: HUNT.species[formId(first)]?.types ?? [], shiny: first.shiny, refined: isRefined(first),
      latest: Math.max(...group.map(sale => sale.at)), sales: group.sort((a, b) => b.at - a.at),
    });
  }
  const byName = (a: PriceRow, b: PriceRow) => a.name.localeCompare(b.name) || Number(a.shiny) - Number(b.shiny) || Number(a.refined) - Number(b.refined);
  const orders: Record<SortKey, (a: PriceRow, b: PriceRow) => number> = {
    count: (a, b) => b.count - a.count, recent: (a, b) => b.latest - a.latest,
    high: (a, b) => b.median - a.median, low: (a, b) => a.median - b.median, name: () => 0,
  };
  return rows.sort((a, b) => orders[filters.sort](a, b) || byName(a, b));
}

export type ServerState = 'off' | 'loading' | 'ready' | 'error';
const parse = (rows: unknown): Sale[] => (Array.isArray(rows) ? rows.map(row => priceUnpack(row)).filter(Boolean) as Sale[] : []);

/** Shared base and local base together; `reload` asks the server again. */
export function usePrices() {
  const [remote, setRemote] = useState<Sale[]>([]);
  const [local, setLocal] = useState<{ sales: Sale[]; asks: Sale[] } | null>(null);
  const [server, setServer] = useState<ServerState>(HAS_SERVER ? 'loading' : 'off');
  const [waited, setWaited] = useState(false); // the bridge had time to answer
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!HAS_SERVER) return;
    const abort = new AbortController();
    setServer('loading');
    fetch(PRICE_SERVER + '/v1/vendas', { signal: AbortSignal.any([abort.signal, AbortSignal.timeout(20000)]) })
      .then(response => { if (!response.ok) throw new Error(String(response.status)); return response.json(); })
      .then(data => { setRemote(parse(data?.vendas)); setServer('ready'); })
      .catch(() => { if (!abort.signal.aborted) setServer('error'); });
    return () => abort.abort();
  }, [attempt]);

  useEffect(() => {
    const target = location.origin && location.origin !== 'null' ? location.origin : '*';
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || (target !== '*' && event.origin !== target) || event.data?.source !== 'pokeafk-tools' || event.data?.type !== 'precos-sync') return;
      try {
        const base = JSON.parse(event.data.base);
        setLocal({ sales: parse(base?.sales), asks: parse(base?.asks) });
      } catch { /* not a base */ }
    };
    const ask = () => window.postMessage({ source: 'pokeafk-guide', type: 'precos-request' }, target);
    window.addEventListener('message', onMessage);
    ask();
    // The userscript may start after the page.
    const timers = [window.setTimeout(ask, 1000), window.setTimeout(() => setWaited(true), 2500)];
    return () => { window.removeEventListener('message', onMessage); timers.forEach(clearTimeout); };
  }, []);

  const sales = useMemo(() => priceMerge(remote, local?.sales ?? []) as Sale[], [remote, local]);
  return {
    sales, asks: local?.asks ?? [], server, connected: local !== null,
    loading: !sales.length && (server === 'loading' || (!local && !waited)),
    reload: () => setAttempt(current => current + 1),
  };
}
