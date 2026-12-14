import { Fragment, useEffect, useMemo, useState } from 'react';
import { ChevronDown, Sparkles } from 'lucide-react';
import { ActiveFilterChips, EmptyState, LabeledSelect, SearchInput, type FilterChip } from '@/components/form-controls';
import { HelpButton, PageTitle } from '@/components/help-block';
import { Sprite } from '@/components/sprite';
import { TierBadge, type Tier } from '@/components/tier-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { hoursText, integer, plural } from '@/lib/format';
import { artUrl, iconUrl } from '@/lib/sprites';
import { readStorage, writeStorage } from '@/lib/storage';
import { cn } from '@/lib/utils';
import { LIST } from '../tierlist/data';
import {
  DEFAULT_FILTERS, FARM_REGIONS, REGIONS, filterFarms, meta,
  type FarmFilters, type FarmHunt, type FarmRow, type MethodFilter, type SortKey,
} from './data';
import { Finals, HuntMeta, TargetFacts, TimeBar, TimeHeader, mainTarget } from './parts';

const STORE = 'pafk-beta-farms';
const LEVELS = [50, 100, 150, 200, 300];
const SORTS: Record<SortKey, string> = { tier: 'Tier e tempo', time: 'Menor tempo', afk: 'Menos AFK Balls', level: 'Menor nível rec.', name: 'Nome' };
const METHOD_FILTERS: Record<MethodFilter, string> = { all: 'Qualquer método', land: 'Terra', surf: 'Surf', rod: 'Vara (qualquer)' };

function loadFilters(): FarmFilters {
  return { ...DEFAULT_FILTERS, ...readStorage<Partial<FarmFilters>>(STORE, {}), query: '' };
}

export function FarmsPage() {
  const [filters, setFilters] = useState(loadFilters);
  const [open, setOpen] = useState<Set<number>>(() => new Set());
  useEffect(() => writeStorage(STORE, { ...filters, query: '' }), [filters]);
  const set = <K extends keyof FarmFilters>(key: K, value: FarmFilters[K]) => setFilters(current => ({ ...current, [key]: value }));
  const rows = useMemo(() => filterFarms(filters), [filters]);
  const options = rows.reduce((sum, row) => sum + row.hunts.length, 0);
  const maxHours = Math.max(0, ...rows.map(row => row.best.catchHours ?? 0));
  const fastest = rows.reduce<number | null>((min, row) => (row.best.catchHours && (min === null || row.best.catchHours < min) ? row.best.catchHours : min), null);
  const toggle = (dex: number) => setOpen(current => {
    const next = new Set(current);
    if (next.has(dex)) next.delete(dex); else next.add(dex);
    return next;
  });

  return (
    <div className="mx-auto grid max-w-[1400px] gap-4 px-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle help={<HelpButton help={LIST.help.farm} />}><Sparkles className="size-5 text-shiny" aria-hidden />Farms de shiny</PageTitle>
        <dl className="flex gap-2">
          <Stat label="Linhas" value={integer.format(rows.length)} />
          <Stat label="Opções" value={integer.format(options)} />
          <Stat label="Mais rápida" value={hoursText(fastest)} />
        </dl>
      </div>

      <Toolbar filters={filters} set={set} />
      <Applied filters={filters} set={set} reset={() => setFilters({ ...DEFAULT_FILTERS })} />

      {rows.length === 0 ? (
        <EmptyState message="Nenhuma hunt com esses filtros." onAction={() => setFilters({ ...DEFAULT_FILTERS })} />
      ) : (
        <>
          <FarmTable rows={rows} grouped={filters.sort === 'tier'} maxHours={maxHours} open={open} toggle={toggle} />
          <div className="grid gap-3 md:hidden">
            {rows.map((row, index) => (
              <Fragment key={row.line.dex}>
                {filters.sort === 'tier' && row.line.best !== rows[index - 1]?.line.best && <TierHeading tier={row.line.best} count={rows.filter(other => other.line.best === row.line.best).length} />}
                <FarmCard row={row} maxHours={maxHours} open={open.has(row.line.dex)} toggle={() => toggle(row.line.dex)} />
              </Fragment>
            ))}
          </div>
        </>
      )}
      <p className="text-xs text-muted-foreground">
        Dados recalculados em {meta.generated}. Estimativa com AFK Ball e VIP; sem boosts de shiny e sem Nightmare.
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid min-w-20 gap-0.5 rounded-lg border bg-card px-3 py-1.5">
      <dt className="text-[11px] font-medium text-muted-foreground uppercase">{label}</dt>
      <dd className="text-base font-bold tabular-nums">{value}</dd>
    </div>
  );
}

function Toolbar({ filters, set }: { filters: FarmFilters; set: <K extends keyof FarmFilters>(key: K, value: FarmFilters[K]) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2">
      <SearchInput label="Buscar Pokémon ou lugar" value={filters.query} onChange={value => set('query', value)} className="sm:min-w-56" />
      <ToggleGroup type="multiple" variant="outline" value={filters.tiers}
        onValueChange={value => value.length && set('tiers', value as Tier[])} aria-label="Tier da evolução">
        {(['S', 'A'] as const).map(tier => (
          <ToggleGroupItem key={tier} value={tier} className="gap-1.5 px-3 font-semibold" aria-label={'Evolui para ' + tier}>
            <span className={cn('size-2.5 rounded-full', tier === 'S' ? 'bg-tier-s' : 'bg-tier-a')} aria-hidden />{tier}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <LabeledSelect label="Região" value={filters.region} onChange={value => set('region', value)} triggerClassName="basis-36 sm:w-40"
        options={[['all', 'Todas as regiões'], ...FARM_REGIONS.map((region): [string, string] => [region, REGIONS[region]])]} />
      <LabeledSelect label="Método de encontro" value={filters.method} onChange={value => set('method', value as MethodFilter)} triggerClassName="basis-36 sm:w-40"
        options={Object.entries(METHOD_FILTERS)} />
      <LabeledSelect label="Nível recomendado máximo" value={String(filters.maxLevel)} onChange={value => set('maxLevel', Number(value))} triggerClassName="basis-36 sm:w-40"
        options={[['0', 'Qualquer nível'], ...LEVELS.map((level): [string, string] => [String(level), 'Nv. rec. até ' + level])]} />
      <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
        <span className="text-xs font-medium text-muted-foreground" id="farm-sort">Ordenar</span>
        <Select value={filters.sort} onValueChange={value => set('sort', value as SortKey)}>
          <SelectTrigger aria-labelledby="farm-sort" className="flex-1 sm:w-44 sm:flex-none"><SelectValue /></SelectTrigger>
          <SelectContent>
            {Object.entries(SORTS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

/** Active filters as removable chips, and one button that resets all (PatternFly filter toolbar). */
function Applied({ filters, set, reset }: { filters: FarmFilters; set: <K extends keyof FarmFilters>(key: K, value: FarmFilters[K]) => void; reset: () => void }) {
  const chips: FilterChip[] = [];
  if (filters.query.trim()) chips.push({ key: 'q', label: 'Busca: ' + filters.query.trim(), remove: () => set('query', '') });
  if (filters.tiers.length === 1) chips.push({ key: 't', label: 'Só tier ' + filters.tiers[0], remove: () => set('tiers', ['S', 'A']) });
  if (filters.region !== 'all') chips.push({ key: 'r', label: REGIONS[filters.region], remove: () => set('region', 'all') });
  if (filters.method !== 'all') chips.push({ key: 'm', label: METHOD_FILTERS[filters.method], remove: () => set('method', 'all') });
  if (filters.maxLevel) chips.push({ key: 'lv', label: 'Nv. rec. até ' + filters.maxLevel, remove: () => set('maxLevel', 0) });
  return <ActiveFilterChips chips={chips} onClear={reset} />;
}

function TierHeading({ tier, count }: { tier: Tier; count: number }) {
  return (
    <div className="flex items-center gap-2 pt-2">
      <TierBadge tier={tier} className="h-7 px-2.5 text-base" />
      <span className="font-semibold">Evolui para tier {tier}</span>
      <span className="text-sm text-muted-foreground tabular-nums">{plural(count, 'linha', 'linhas')}</span>
    </div>
  );
}

function LineCell({ row }: { row: FarmRow }) {
  const { line } = row;
  return (
    <div className="flex items-center gap-3">
      <a href={line.wiki} target="_blank" rel="noopener noreferrer" aria-label={line.name + ' na Poképédia'}
        className="rounded-lg bg-muted/60 outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Sprite src={artUrl(line.dex, true)} size={52} />
      </a>
      <div className="grid min-w-0 gap-1">
        <a href={line.wiki} target="_blank" rel="noopener noreferrer" className="w-fit text-[15px] font-bold hover:underline">{line.name}</a>
        <Finals finals={line.finals} dex={line.dex} />
      </div>
    </div>
  );
}

function OptionsButton({ count, open, toggle, className }: { count: number; open: boolean; toggle: () => void; className?: string }) {
  return (
    <Button variant="ghost" size="sm" onClick={toggle} aria-expanded={open} className={cn('text-primary', className)}>
      {open ? 'Fechar' : count > 1 ? plural(count, 'opção', 'opções') : 'Detalhes'}
      <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden />
    </Button>
  );
}

function FarmTable({ rows, grouped, maxHours, open, toggle }: {
  rows: FarmRow[]; grouped: boolean; maxHours: number; open: Set<number>; toggle: (dex: number) => void;
}) {
  return (
    <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead className="pl-4">Linha shiny</TableHead>
            <TableHead>Melhor hunt</TableHead>
            <TableHead>Forma</TableHead>
            <TableHead className="w-40"><TimeHeader /></TableHead>
            <TableHead className="text-right">AFK Balls</TableHead>
            <TableHead className="w-32 pr-4 text-right"><span className="sr-only">Opções</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => {
            const target = mainTarget(row.best);
            const isOpen = open.has(row.line.dex);
            return (
              <Fragment key={row.line.dex}>
                {grouped && row.line.best !== rows[index - 1]?.line.best && (
                  <TableRow className="bg-muted/30 hover:bg-muted/30">
                    <TableCell colSpan={6} className="pl-4"><TierHeading tier={row.line.best} count={rows.filter(other => other.line.best === row.line.best).length} /></TableCell>
                  </TableRow>
                )}
                <TableRow className={cn(isOpen && 'border-b-0 bg-muted/20')}>
                  <TableCell className="py-3 pl-4"><LineCell row={row} /></TableCell>
                  <TableCell className="whitespace-normal">
                    <div className="grid gap-1">
                      <span className="font-semibold">{row.best.place}</span>
                      <HuntMeta hunt={row.best} />
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">
                    <span className="font-medium">{target.name}</span>
                    {row.best.targets.length > 1 && <span className="text-muted-foreground"> +{row.best.targets.length - 1}</span>}
                    <div className="text-xs text-muted-foreground tabular-nums">{integer.format(target.share)}% dos encontros</div>
                  </TableCell>
                  <TableCell><TimeBar hours={row.best.catchHours} max={maxHours} /></TableCell>
                  <TableCell className="text-right text-base font-semibold tabular-nums">{target.afk ? '~' + integer.format(target.afk) : '—'}</TableCell>
                  <TableCell className="pr-4 text-right"><OptionsButton count={row.hunts.length} open={isOpen} toggle={() => toggle(row.line.dex)} /></TableCell>
                </TableRow>
                {isOpen && (
                  <TableRow className="bg-muted/20 hover:bg-muted/20">
                    <TableCell colSpan={6} className="px-4 pt-0 pb-4 whitespace-normal"><Options hunts={row.hunts} /></TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

/** Every option of a line, fastest first, with the facts each form adds (visible, not in a tooltip). */
function Options({ hunts }: { hunts: FarmHunt[] }) {
  return (
    <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {hunts.map((hunt, index) => {
        const target = mainTarget(hunt);
        return (
          <li key={hunt.hunt + hunt.on} className={cn('grid gap-2 rounded-lg border bg-card p-3', index === 0 && 'border-primary/40 bg-best')}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <img src={iconUrl(target.dex)} alt="" width={40} height={30} className="pixel shrink-0" loading="lazy" />
                <div className="grid min-w-0 gap-0.5">
                  <span className="flex items-center gap-2 font-semibold">
                    {hunt.place}
                    {index === 0 && <Badge className="h-5 px-1.5 text-[10px] uppercase">Mais rápida</Badge>}
                  </span>
                  <HuntMeta hunt={hunt} />
                </div>
              </div>
              <div className="grid justify-items-end gap-0.5 text-right">
                <span className="font-bold tabular-nums">{hoursText(hunt.catchHours)}</span>
                {target.afk && <span className="text-xs text-muted-foreground tabular-nums">~{integer.format(target.afk)} AFK Balls</span>}
              </div>
            </div>
            <div className="grid gap-2 border-t pt-2">
              {hunt.targets.map(item => <TargetFacts key={item.dex} target={item} many={hunt.targets.length > 1} />)}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Phones: one card per line, the best option inside and the others behind a button. */
function FarmCard({ row, maxHours, open, toggle }: { row: FarmRow; maxHours: number; open: boolean; toggle: () => void }) {
  const target = mainTarget(row.best);
  return (
    <article className="grid gap-3 rounded-xl border bg-card p-3">
      <LineCell row={row} />
      <div className="grid grid-cols-[1fr_auto] items-start gap-3 rounded-lg bg-best p-3">
        <div className="grid min-w-0 gap-1">
          <span className="font-semibold">{row.best.place}</span>
          <HuntMeta hunt={row.best} />
          <span className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{target.name}</span> · {integer.format(target.share)}% dos encontros
            {target.afk ? ' · ~' + integer.format(target.afk) + ' AFK Balls' : ''}
          </span>
        </div>
        <TimeBar hours={row.best.catchHours} max={maxHours} className="w-24 text-right" />
      </div>
      <OptionsButton count={row.hunts.length} open={open} toggle={toggle} className="justify-self-start" />
      {open && <Options hunts={row.hunts} />}
    </article>
  );
}
