import farmsData from '@/data/farms.json';
import type { Tier } from '@/components/tier-badge';
import { searchKey } from '@/lib/format';

// Farms de shiny (modelo/farms.mjs, written by build-tierlist-page.mjs): one entry per evolution line whose
// final form is S or A (Hunt or Comp); each hunt and encounter method is one option with its catch time.
export type Method = 'land' | 'surf' | 'old' | 'good' | 'super';
export interface FarmFinal { id: number | string; name: string; pve: Tier; pvp: Tier; tier: Tier }
export interface FarmTarget {
  dex: number; name: string; stage: number; final: FarmFinal; levels: number[]; share: number; hours: number;
  shinyPrice: number | null; afk: number | null; catchHours: number | null;
}
export interface FarmHunt {
  hunt: string; place: string; region: string; badge: number; recLv: number; on: Method; shinyMult: number;
  targets: FarmTarget[]; catchHours: number | null;
}
export interface FarmLine { dex: number; name: string; types: string[]; best: Tier; finals: FarmFinal[]; hunts: FarmHunt[]; wiki: string }

export const meta = farmsData.meta;
export const FARMS = farmsData.farms as unknown as FarmLine[];
export const REGIONS = meta.regions as Record<string, string>;
export const METHODS: Record<Method, string> = { land: 'Terra', surf: 'Surf', old: 'Vara velha', good: 'Vara boa', super: 'Super vara' };
export const stageText = (stage: number) => (stage === 1 ? 'forma base' : stage + 'º estágio');

/** Regions with at least one option, in the order of REGIONS. */
export const FARM_REGIONS = Object.keys(REGIONS).filter(region => FARMS.some(line => line.hunts.some(hunt => hunt.region === region)));

export type SortKey = 'tier' | 'time' | 'afk' | 'level' | 'name';
export type MethodFilter = 'all' | 'land' | 'surf' | 'rod';
export interface FarmFilters { query: string; region: string; tiers: Tier[]; method: MethodFilter; maxLevel: number; sort: SortKey }
export const DEFAULT_FILTERS: FarmFilters = { query: '', region: 'all', tiers: ['S', 'A'], method: 'all', maxLevel: 0, sort: 'tier' };

export interface FarmRow { line: FarmLine; hunts: FarmHunt[]; best: FarmHunt }

const time = (hunt: FarmHunt) => hunt.catchHours ?? Infinity;
const bestAfk = (hunt: FarmHunt) => Math.min(...hunt.targets.map(target => target.afk ?? Infinity));
const TIER_ORDER = 'SABCD';

/** The lines and options that pass the filters; each line's best option is its fastest one. */
export function filterFarms(filters: FarmFilters): FarmRow[] {
  const query = searchKey(filters.query.trim());
  const rows: FarmRow[] = [];
  for (const line of FARMS) {
    if (!filters.tiers.includes(line.best)) continue;
    const named = !query || searchKey(line.name).includes(query) || line.finals.some(final => searchKey(final.name).includes(query));
    const hunts = line.hunts.filter(hunt => (filters.region === 'all' || hunt.region === filters.region)
      && (filters.method === 'all' || (filters.method === 'rod' ? ['old', 'good', 'super'].includes(hunt.on) : hunt.on === filters.method))
      && (!filters.maxLevel || hunt.recLv <= filters.maxLevel)
      && (named || searchKey(hunt.place).includes(query) || hunt.targets.some(target => searchKey(target.name).includes(query))));
    if (!hunts.length) continue;
    // buildFarms already sorts by time, then the less evolved form, then the lower recommended level.
    rows.push({ line, hunts, best: hunts[0] });
  }
  const byTime = (a: FarmRow, b: FarmRow) => time(a.best) - time(b.best) || a.best.recLv - b.best.recLv || a.line.name.localeCompare(b.line.name, 'pt-BR');
  const compare: Record<SortKey, (a: FarmRow, b: FarmRow) => number> = {
    tier: (a, b) => TIER_ORDER.indexOf(a.line.best) - TIER_ORDER.indexOf(b.line.best) || byTime(a, b),
    time: byTime,
    afk: (a, b) => bestAfk(a.best) - bestAfk(b.best) || byTime(a, b),
    level: (a, b) => a.best.recLv - b.best.recLv || byTime(a, b),
    name: (a, b) => a.line.name.localeCompare(b.line.name, 'pt-BR'),
  };
  return rows.sort(compare[filters.sort]);
}
