import { ChevronDown, Search, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { typeFill } from '@/components/type-badge';
import { ROLES, TYPES, TYPE_COLORS, TYPE_NAMES, typeNames } from '@/lib/pokemon';
import { cn } from '@/lib/utils';
import { LIST, type MoveSet } from './data';

export type Category = 'normal' | 'special' | 'all';
export interface ListFilters {
  query: string; types: string[]; vs: string[]; clan: string; region: string; role: string; category: Category;
  moveSet: MoveSet; bossGroup: string; boss: string;
}
export const DEFAULT_LIST_FILTERS: ListFilters = {
  query: '', types: [], vs: [], clan: 'all', region: 'all', role: 'all', category: 'normal', moveSet: 'base', bossGroup: 'boss', boss: '',
};
const CATEGORY_NAMES: Record<Category, string> = { normal: 'Espécies normais', special: 'Lendários e Megas', all: 'Todas' };
type Set = <K extends keyof ListFilters>(key: K, value: ListFilters[K]) => void;

/** A menu of the 18 types (PatternFly filter: stays open while several are marked; Esc or a click outside closes). */
export function TypeMenu({ label, title, hint, value, onChange, max }: {
  label: string; title: string; hint: string; value: string[]; onChange: (value: string[]) => void; max?: number;
}) {
  const toggle = (type: string) => onChange(value.includes(type) ? value.filter(other => other !== type) : max ? [...value, type].slice(-max) : [...value, type]);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className={cn('min-w-0 flex-1 basis-32 justify-between sm:flex-none', value.length && 'border-primary')}>
          {label}
          {value.length > 0 && <span className="rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground tabular-nums">{value.length}</span>}
          <ChevronDown className="size-4 opacity-60" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-3">
        <div className="mb-1 flex items-center justify-between">
          <b className="text-sm">{title}</b>
          <Button variant="link" size="sm" className="h-auto p-0" onClick={() => onChange([])} disabled={!value.length}>Limpar</Button>
        </div>
        <p className="mb-2 text-xs text-muted-foreground">{hint}</p>
        <div className="grid grid-cols-3 gap-1" role="group" aria-label={title}>
          {TYPES.map(type => {
            const on = value.includes(type);
            return (
              <button key={type} type="button" aria-pressed={on} onClick={() => toggle(type)}
                className="h-8 rounded-md border px-1 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
                style={on ? { background: typeFill(type), color: 'var(--fill-ink)', borderColor: 'transparent' }
                  : { background: `color-mix(in srgb, ${TYPE_COLORS[type]} 20%, transparent)`, borderColor: `color-mix(in srgb, ${TYPE_COLORS[type]} 60%, transparent)` }}>
                {TYPE_NAMES[type]}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function FilterSelect({ value, onChange, label, options }: { value: string; onChange: (value: string) => void; label: string; options: [string, string][] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="min-w-0 flex-1 basis-32 sm:w-auto sm:flex-none"><SelectValue /></SelectTrigger>
      <SelectContent>{options.map(([key, name]) => <SelectItem key={key} value={key}>{name}</SelectItem>)}</SelectContent>
    </Select>
  );
}

const REGION_OPTIONS = (): [string, string][] => [['all', 'Todas as regiões'], ...Object.entries(LIST.regions).filter(([id]) => LIST.entries.some(entry => entry.regions.includes(id)))];

export function ListToolbar({ filters, set }: { filters: ListFilters; set: Set }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2">
      <label className="relative w-full sm:w-auto sm:min-w-52 sm:flex-1 sm:max-w-64">
        <span className="sr-only">Buscar Pokémon</span>
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input type="search" value={filters.query} onChange={event => set('query', event.target.value)} placeholder="Buscar Pokémon" className="pl-8" />
      </label>
      <TypeMenu label="Tipo" title="Tipo do Pokémon" hint="Mostra quem tem algum dos tipos marcados." value={filters.types} onChange={value => set('types', value)} />
      <TypeMenu label="Forte contra" title="Forte contra" max={2} value={filters.vs} onChange={value => set('vs', value)}
        hint="Quem tem golpe de dano que bate 2× ou mais. Até 2 tipos: com 2, conta o par (Dragão/Voador, por exemplo)." />
      <FilterSelect label="Clã" value={filters.clan} onChange={value => set('clan', value)}
        options={[['all', 'Todos os clãs'], ...Object.entries(LIST.clans).map(([id, clan]): [string, string] => [id, clan.name])]} />
      <FilterSelect label="Região" value={filters.region} onChange={value => set('region', value)} options={REGION_OPTIONS()} />
      <FilterSelect label="Perfil" value={filters.role} onChange={value => set('role', value)} options={[['all', 'Todos os perfis'], ...Object.entries(ROLES)]} />
      <FilterSelect label="Categoria" value={filters.category} onChange={value => set('category', value as Category)} options={Object.entries(CATEGORY_NAMES)} />
      <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
        <span className="text-xs font-medium text-muted-foreground" id="moveset-label">Golpes</span>
        <ToggleGroup type="single" variant="outline" value={filters.moveSet} onValueChange={value => value && set('moveSet', value as MoveSet)} aria-labelledby="moveset-label">
          <ToggleGroupItem value="base" className="px-3 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">Sem TMs</ToggleGroupItem>
          <ToggleGroupItem value="tm" className="px-3 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">Com TMs</ToggleGroupItem>
        </ToggleGroup>
      </div>
    </div>
  );
}

/** Filters that are on, each a chip with ✕ (types in their colors), and "Limpar filtros". */
export function AppliedFilters({ filters, set, reset }: { filters: ListFilters; set: Set; reset: () => void }) {
  const chips: { key: string; label: string; remove: () => void; type?: string }[] = [];
  if (filters.query.trim()) chips.push({ key: 'q', label: 'Busca: ' + filters.query.trim(), remove: () => set('query', '') });
  for (const type of filters.types) chips.push({ key: 't' + type, label: TYPE_NAMES[type], type, remove: () => set('types', filters.types.filter(other => other !== type)) });
  if (filters.vs.length) chips.push({ key: 'vs', label: 'Forte contra ' + typeNames(filters.vs), remove: () => set('vs', []) });
  if (filters.clan !== 'all') {
    const clan = LIST.clans[filters.clan];
    chips.push({ key: 'clan', label: clan.name + ' (' + clan.types.map(type => TYPE_NAMES[type] ?? type).join(', ') + ')', remove: () => set('clan', 'all') });
  }
  if (filters.region !== 'all') chips.push({ key: 'region', label: LIST.regions[filters.region], remove: () => set('region', 'all') });
  if (filters.role !== 'all') chips.push({ key: 'role', label: ROLES[filters.role], remove: () => set('role', 'all') });
  if (filters.category !== 'normal') chips.push({ key: 'cat', label: CATEGORY_NAMES[filters.category], remove: () => set('category', 'normal') });
  if (!chips.length) return null;
  return (
    <div className="-mt-2 flex flex-wrap items-center gap-2" role="region" aria-label="Filtros ligados">
      {chips.map(chip => (
        <Badge key={chip.key} variant="secondary" className="gap-1 py-1 pr-1 pl-2.5 text-xs"
          style={chip.type ? { background: typeFill(chip.type), color: 'var(--fill-ink)' } : undefined}>
          {chip.label}
          <button type="button" onClick={chip.remove} className="rounded-full p-0.5 hover:bg-foreground/10" aria-label={'Remover ' + chip.label}><X className="size-3" /></button>
        </Badge>
      ))}
      <Button variant="link" size="sm" className="h-auto px-1" onClick={reset}>Limpar filtros</Button>
    </div>
  );
}
