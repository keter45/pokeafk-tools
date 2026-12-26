import { useEffect, useMemo, useState } from 'react';
import { PRICE_ENOUGH, PRICE_IV_MAX, PRICE_SERVER, priceAsked, priceCompare, priceIn, priceMerge, priceSold, priceSummary, priceUnpack } from '../../../../modelo/precos.mjs';
import { decimal, integer } from '@/lib/format';
import { HUNT } from '../hunt/data';
import { DEFAULT_SPECIES_FILTERS, matchesSpecies, type SpeciesFilters } from './species-filters';

// Market sales of the "Histórico do mercado" tab: the shared base (servidor/precos/) plus what the player's own
// userscript recorded, sent by its bridge (src/league-bridge.js). Everything is computed here, from the same list.
export interface Sale {
  id: string; dex: number; form: string; shiny: boolean; at: number; money: number; gems: number;
  iv: number; level: number; boost: number; star: number; ivs: number[] | null; votes: number;
}
export interface Summary { count: number; median: number; low: number; high: number }
export type Currency = 'money' | 'gems';
export type Variant = 'normal' | 'shiny' | 'refined';
export type SortKey = 'count' | 'recent' | 'name' | 'tier1' | 'shiny';
export interface PriceFilters extends SpeciesFilters { currency: Currency; days: number; sort: SortKey }
/**
 * One row per Pokémon. The list shows only Tier 1 and shiny (user's choice, 2026-12-26): `count` and `latest` are of those
 * sales. `sales` has them all, for the detail, and `total` is how many.
 */
export interface PriceRow {
  key: string; dex: number; id: string; name: string; types: string[]; count: number; total: number; latest: number;
  sales: Record<Variant, Sale[]>; tier1: Summary | null; shiny: Summary | null;
}

// IV classes of the game ("Classe de IV", by the average of the 6 IVs; function oN of selectStyle-*.js, 2026-12-26).
// Tiers 4 and 5 are together and the six IVs at 31 apart, because that is how prices split.
export const IV_CLASSES = [
  { name: 'Tier 4 e 5', min: 0, max: 96 },
  { name: 'Tier 3', min: 97, max: 132 },
  { name: 'Tier 2', min: 133, max: 162 },
  { name: 'Tier 1', min: 163, max: 185 },
  { name: 'IV 100%', min: 186, max: 186 },
];
export const TIER_1 = 3;
export const classOf = (iv: number) => IV_CLASSES.findIndex(item => iv <= item.max);
export const classRange = (index: number) => { const { min, max } = IV_CLASSES[index]; return min === max ? `IV ${max}` : `IV ${min} a ${max}`; };

export const IV_MAX: number = PRICE_IV_MAX;
export const ENOUGH: number = PRICE_ENOUGH;
export const HAS_SERVER = Boolean(PRICE_SERVER);
export const DEFAULT_FILTERS: PriceFilters = { ...DEFAULT_SPECIES_FILTERS, currency: 'money', days: 0, sort: 'count' };
export const summaryOf = priceSummary as (values: number[]) => Summary | null;
export const valueOf = priceIn as (sale: Sale, currency: Currency) => number;
export const askedOf = priceAsked as (ask: Sale, currency: Currency) => number;
/** At most three digits, so prices of very different sizes are easy to compare: 704 mil, 1,2 mi, 16,6 mi. */
function short(value: number) {
  for (const [size, unit] of [[1e9, ' bi'], [1e6, ' mi'], [1e3, ' mil']] as const) {
    // 999.950 becomes 1 mi, not 1.000 mil.
    if (value >= size * 0.9995) return (value / size >= 99.95 ? integer : decimal).format(value / size >= 99.95 ? Math.round(value / size) : value / size) + unit;
  }
  return integer.format(Math.round(value));
}
/** Gems are small numbers: written in full up to a million, as in the game (1.900). */
export const gemsText = (value: number) => (value < 1e6 ? integer.format(Math.round(value)) : short(value));
export const priceText = (value: number, currency: Currency) => (currency === 'money' ? '₽' + short(value) : gemsText(value) + (Math.round(value) === 1 ? ' gema' : ' gemas'));
export const priceShort = (value: number, currency: Currency) => (currency === 'money' ? '₽' + short(value) : short(value));

export const rangeText = (low: number, high: number, currency: Currency) => `${currency === 'gems' ? gemsText(low) : priceText(low, currency)} a ${priceText(high, currency)}`;

const formId = (sale: Sale) => (sale.form && HUNT.species[`${sale.dex}-${sale.form}`] ? `${sale.dex}-${sale.form}` : String(sale.dex));
function nameOf(sale: Sale) {
  const species = HUNT.species[formId(sale)];
  const base = species?.name ?? '#' + sale.dex;
  return sale.form && formId(sale) === String(sale.dex) ? `${base} (${sale.form})` : base;
}
export const speciesName = (dex: number) => HUNT.species[dex]?.name ?? '';
export const variantOf = (sale: Sale): Variant => (sale.boost > 0 || sale.star > 0 ? 'refined' : sale.shiny ? 'shiny' : 'normal');
export const keyOf = (sale: { dex: number; form: string }) => `${sale.dex}|${sale.form}`;
export const summarize = (sales: Sale[], currency: Currency) => summaryOf(sales.map(sale => valueOf(sale, currency)));

export function buildRows(sales: Sale[], filters: PriceFilters): PriceRow[] {
  const since = filters.days ? Date.now() / 1000 - filters.days * 86400 : 0;
  const query = filters.query.trim();
  const groups = new Map<string, Sale[]>();
  for (const sale of sales) {
    if (sale.at < since || !valueOf(sale, filters.currency)) continue;
    const key = keyOf(sale);
    const group = groups.get(key);
    if (group) group.push(sale); else groups.set(key, [sale]);
  }
  const rows: PriceRow[] = [];
  for (const [key, group] of groups) {
    const first = group[0];
    const name = nameOf(first);
    if (!matchesSpecies({ dex: first.dex, id: formId(first), name }, filters)) continue;
    group.sort((a, b) => b.at - a.at);
    const variants: Record<Variant, Sale[]> = { normal: [], shiny: [], refined: [] };
    for (const sale of group) variants[variantOf(sale)].push(sale);
    const tier1 = variants.normal.filter(sale => classOf(sale.iv) === TIER_1);
    const count = tier1.length + variants.shiny.length;
    // Who searches a name still finds a Pokémon that was only sold in other classes.
    if (!count && !query) continue;
    const latest = Math.max(tier1[0]?.at ?? 0, variants.shiny[0]?.at ?? 0) || group[0].at;
    rows.push({
      key, dex: first.dex, id: formId(first), name, types: HUNT.species[formId(first)]?.types ?? [], count, total: group.length, latest, sales: variants,
      tier1: summarize(tier1, filters.currency),
      shiny: summarize(variants.shiny, filters.currency),
    });
  }
  const price = (row: PriceRow) => (filters.sort === 'shiny' ? row.shiny : row.tier1)?.median ?? -1;
  const order = (a: PriceRow, b: PriceRow) => {
    if (filters.sort === 'count') return b.count - a.count;
    if (filters.sort === 'recent') return b.latest - a.latest;
    return filters.sort === 'name' ? 0 : price(b) - price(a);
  };
  return rows.sort((a, b) => order(a, b) || a.name.localeCompare(b.name));
}

export interface Deal extends Summary { ask: Sale; id: string; name: string; currency: Currency; asked: number; off: number; ivGap: number; latest: number }
export const DEAL_HOURS = 48;

/** Ads seen in the last two days and well below the sales of similar Pokémon. `compared` = ads with enough similar sales. */
export function findDeals(asks: Sale[], sales: Sale[]) {
  const since = Date.now() / 1000 - DEAL_HOURS * 3600;
  const byDex = new Map<number, Sale[]>();
  for (const sale of sales) { const list = byDex.get(sale.dex); if (list) list.push(sale); else byDex.set(sale.dex, [sale]); }
  const recent = asks.filter(ask => ask.at >= since && !priceSold(ask, byDex.get(ask.dex) ?? []));
  let compared = 0;
  const deals: Deal[] = [];
  for (const ask of recent) {
    const result = priceCompare(ask, byDex.get(ask.dex) ?? []) as (Omit<Deal, 'ask' | 'id' | 'name'> & { deal: boolean }) | null;
    if (!result) continue;
    compared++;
    if (result.deal) deals.push({ ...result, ask, id: formId(ask), name: nameOf(ask) });
  }
  return { deals: deals.sort((a, b) => b.off - a.off), seen: recent.length, compared };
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
