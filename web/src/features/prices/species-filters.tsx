import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { LabeledSelect, type FilterChip } from '@/components/form-controls';
import { TIER_BG, type Tier } from '@/components/tier-badge';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { searchKey } from '@/lib/format';
import { ROLES, TYPE_NAMES, typeNames } from '@/lib/pokemon';
import { cn } from '@/lib/utils';
import { HUNT } from '../hunt/data';
import { LIST, TIERS, bestAgainst, type Entry } from '../tierlist/data';
import { REGION_OPTIONS, TypeMenu } from '../tierlist/Toolbar';

// The tier list's filters over what is sold in the market. The market also has the forms that still evolve, which the
// tier list does not rate: tier, profile, "Forte contra" and region come from the final forms they reach.
export interface SpeciesFilters {
  query: string; types: string[]; vs: string[]; tiers: Tier[]; clan: string; region: string; role: string; category: 'all' | 'normal' | 'special';
}
export const DEFAULT_SPECIES_FILTERS: SpeciesFilters = { query: '', types: [], vs: [], tiers: [], clan: 'all', region: 'all', role: 'all', category: 'all' };
const CATEGORIES: [string, string][] = [['all', 'Todas as categorias'], ['normal', 'Espécies normais'], ['special', 'Lendários e Megas']];

const ENTRIES = new Map(LIST.entries.map(entry => [entry.id, entry]));
const finals = new Map<string, Entry[]>();
function finalsOf(id: string): Entry[] {
  const known = finals.get(id);
  if (known) return known;
  finals.set(id, []); // a loop in the data ends here
  const own = ENTRIES.get(id);
  const list = own ? [own] : (HUNT.species[id]?.evolutions ?? []).flatMap(next => finalsOf(String(next)));
  finals.set(id, list);
  return list;
}

export function matchesSpecies({ dex, id, name }: { dex: number; id: string; name: string }, filters: SpeciesFilters) {
  const query = searchKey(filters.query.trim());
  if (query && !searchKey(name).includes(query) && String(dex) !== query.replace(/^#?0*/, '')) return false;
  const types = HUNT.species[id]?.types ?? [];
  if (filters.types.length && !types.some(type => filters.types.includes(type))) return false;
  if (filters.clan !== 'all' && !types.some(type => LIST.clans[filters.clan]?.types.includes(type))) return false;
  const some = (test: (entry: Entry) => boolean) => finalsOf(id).some(test);
  if (filters.region !== 'all' && !some(entry => entry.regions.includes(filters.region))) return false;
  if (filters.tiers.length && !some(entry => filters.tiers.includes(entry.general.tier))) return false;
  if (filters.role !== 'all' && !some(entry => entry.general.role === filters.role)) return false;
  if (filters.vs.length && !some(entry => bestAgainst(entry, filters.vs, 'general', 'base', '') >= 2)) return false;
  return filters.category === 'all' || some(entry => entry.mega || entry.legendary) === (filters.category === 'special');
}

type Set = (patch: Partial<SpeciesFilters>) => void;

export function speciesChips(filters: SpeciesFilters, set: Set): FilterChip[] {
  const chips: FilterChip[] = [];
  if (filters.query.trim()) chips.push({ key: 'q', label: 'Busca: ' + filters.query.trim(), remove: () => set({ query: '' }) });
  for (const type of filters.types) chips.push({ key: 't' + type, label: TYPE_NAMES[type], type, remove: () => set({ types: filters.types.filter(other => other !== type) }) });
  if (filters.vs.length) chips.push({ key: 'vs', label: 'Forte contra ' + typeNames(filters.vs), remove: () => set({ vs: [] }) });
  if (filters.tiers.length) chips.push({ key: 'tier', label: 'Geral ' + TIERS.filter(tier => filters.tiers.includes(tier)).join(', '), remove: () => set({ tiers: [] }) });
  if (filters.region !== 'all') chips.push({ key: 'region', label: LIST.regions[filters.region], remove: () => set({ region: 'all' }) });
  if (filters.clan !== 'all') chips.push({ key: 'clan', label: LIST.clans[filters.clan].name, remove: () => set({ clan: 'all' }) });
  if (filters.role !== 'all') chips.push({ key: 'role', label: ROLES[filters.role], remove: () => set({ role: 'all' }) });
  if (filters.category !== 'all') chips.push({ key: 'cat', label: CATEGORIES.find(([key]) => key === filters.category)![1], remove: () => set({ category: 'all' }) });
  return chips;
}

/** One row of filters; on phones it stays behind a button, because it takes half of the screen. */
export function SpeciesFilterRow({ filters, set }: { filters: SpeciesFilters; set: Set }) {
  const [open, setOpen] = useState(false);
  const count = speciesChips({ ...filters, query: '' }, set).length;
  return (
    <>
      <Button type="button" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)} className={cn('flex-1 md:hidden', count > 0 && 'border-primary')}>
        <SlidersHorizontal className="size-4" aria-hidden />Filtros
        {count > 0 && <span className="rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground tabular-nums">{count}</span>}
      </Button>
      <div className={cn('w-full flex-wrap items-center gap-2 md:flex md:border-t md:pt-2', open ? 'flex' : 'hidden')}>
        <TypeMenu label="Tipo" title="Tipo do Pokémon" hint="Mostra quem tem algum dos tipos marcados." value={filters.types} onChange={types => set({ types })} />
        <LabeledSelect label="Região" value={filters.region} onChange={region => set({ region })} options={REGION_OPTIONS()} />
        <ToggleGroup type="multiple" variant="outline" value={filters.tiers} aria-label="Tier Geral da evolução" onValueChange={tiers => set({ tiers: tiers as Tier[] })}>
          {TIERS.map(tier => (
            <ToggleGroupItem key={tier} value={tier} className="gap-1.5 px-2 font-semibold" aria-label={'Geral ' + tier}>
              <span className={cn('size-2.5 rounded-full', TIER_BG[tier])} aria-hidden />{tier}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <TypeMenu label="Forte contra" title="Forte contra" max={2} value={filters.vs} onChange={vs => set({ vs })}
          hint="Quem tem golpe de dano que bate 2× ou mais, no moveset sugerido da evolução final. Até 2 tipos." />
        <LabeledSelect label="Clã" value={filters.clan} onChange={clan => set({ clan })}
          options={[['all', 'Todos os clãs'], ...Object.entries(LIST.clans).map(([id, clan]): [string, string] => [id, clan.name])]} />
        <LabeledSelect label="Perfil" value={filters.role} onChange={role => set({ role })} options={[['all', 'Todos os perfis'], ...Object.entries(ROLES)]} />
        <LabeledSelect label="Categoria" value={filters.category} onChange={category => set({ category: category as SpeciesFilters['category'] })} options={CATEGORIES} />
      </div>
    </>
  );
}
