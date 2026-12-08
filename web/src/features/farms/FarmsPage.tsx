import { Fragment, useEffect, useMemo, useState } from 'react';
import { ChevronDown, Search, Sparkles, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Sprite } from '@/components/sprite';
import { TierBadge, type Tier } from '@/components/tier-badge';
import { hoursText, integer, plural } from '@/lib/format';
import { artUrl, iconUrl } from '@/lib/sprites';
import { cn } from '@/lib/utils';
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
  try { return { ...DEFAULT_FILTERS, ...JSON.parse(localStorage.getItem(STORE) || '{}'), query: '' }; } catch { return DEFAULT_FILTERS; }
}

export function FarmsPage() {
  const [filters, setFilters] = useState(loadFilters);
  const [open, setOpen] = useState<Set<number>>(() => new Set());
  useEffect(() => {
    try { localStorage.setItem(STORE, JSON.stringify({ ...filters, query: '' })); } catch { /* private mode */ }
  }, [filters]);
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h1 className="flex items-center gap-2 text-xl font-bold"><Sparkles className="size-5 text-shiny" aria-hidden />Farms de shiny</h1>
          <p className="text-muted-foreground">Onde capturar mais rápido um shiny que evolui para tier S ou A.</p>
        </div>
        <dl className="flex gap-2">
          <Stat label="Linhas" value={integer.format(rows.length)} />
          <Stat label="Opções" value={integer.format(options)} />
          <Stat label="Mais rápida" value={hoursText(fastest)} />
        </dl>
      </div>

      <Toolbar filters={filters} set={set} />
      <Applied filters={filters} set={set} reset={() => setFilters({ ...DEFAULT_FILTERS })} />
      <Help />

      {rows.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-xl border border-dashed p-10 text-center">
          <p className="font-medium">Nenhuma hunt com esses filtros.</p>
          <Button variant="outline" onClick={() => setFilters({ ...DEFAULT_FILTERS })}>Limpar filtros</Button>
        </div>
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
      <label className="relative w-full sm:w-auto sm:min-w-56 sm:flex-1 sm:max-w-72">
        <span className="sr-only">Buscar Pokémon ou lugar</span>
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input type="search" value={filters.query} onChange={event => set('query', event.target.value)} placeholder="Buscar Pokémon ou lugar" className="pl-8" />
      </label>
      <ToggleGroup type="multiple" variant="outline" value={filters.tiers}
        onValueChange={value => value.length && set('tiers', value as Tier[])} aria-label="Tier da evolução">
        {(['S', 'A'] as const).map(tier => (
          <ToggleGroupItem key={tier} value={tier} className="gap-1.5 px-3 font-semibold" aria-label={'Evolui para ' + tier}>
            <span className={cn('size-2.5 rounded-full', tier === 'S' ? 'bg-tier-s' : 'bg-tier-a')} aria-hidden />{tier}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Select value={filters.region} onValueChange={value => set('region', value)}>
        <SelectTrigger aria-label="Região" className="min-w-0 flex-1 basis-36 sm:w-40 sm:flex-none"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todas as regiões</SelectItem>
          {FARM_REGIONS.map(region => <SelectItem key={region} value={region}>{REGIONS[region]}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select value={filters.method} onValueChange={value => set('method', value as MethodFilter)}>
        <SelectTrigger aria-label="Método de encontro" className="min-w-0 flex-1 basis-36 sm:w-40 sm:flex-none"><SelectValue /></SelectTrigger>
        <SelectContent>
          {Object.entries(METHOD_FILTERS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select value={String(filters.maxLevel)} onValueChange={value => set('maxLevel', Number(value))}>
        <SelectTrigger aria-label="Nível recomendado máximo" className="min-w-0 flex-1 basis-36 sm:w-40 sm:flex-none"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="0">Qualquer nível</SelectItem>
          {LEVELS.map(level => <SelectItem key={level} value={String(level)}>Nv. rec. até {level}</SelectItem>)}
        </SelectContent>
      </Select>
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
  const chips: [string, () => void][] = [];
  if (filters.query.trim()) chips.push(['Busca: ' + filters.query.trim(), () => set('query', '')]);
  if (filters.tiers.length === 1) chips.push(['Só tier ' + filters.tiers[0], () => set('tiers', ['S', 'A'])]);
  if (filters.region !== 'all') chips.push([REGIONS[filters.region], () => set('region', 'all')]);
  if (filters.method !== 'all') chips.push([METHOD_FILTERS[filters.method], () => set('method', 'all')]);
  if (filters.maxLevel) chips.push(['Nv. rec. até ' + filters.maxLevel, () => set('maxLevel', 0)]);
  if (!chips.length) return null;
  return (
    <div className="-mt-2 flex flex-wrap items-center gap-2" role="region" aria-label="Filtros ligados">
      {chips.map(([label, remove]) => (
        <Badge key={label} variant="secondary" className="gap-1 py-1 pr-1 pl-2.5 text-xs">
          {label}
          <button type="button" onClick={remove} className="rounded-full p-0.5 hover:bg-foreground/10" aria-label={'Remover ' + label}><X className="size-3" /></button>
        </Badge>
      ))}
      <Button variant="link" size="sm" className="h-auto px-1" onClick={reset}>Limpar filtros</Button>
    </div>
  );
}

function Help() {
  return (
    <Collapsible className="-mt-1">
      <CollapsibleTrigger className="group inline-flex items-center gap-1 text-sm font-medium text-primary">
        <ChevronDown className="size-4 transition-transform group-data-[state=open]:rotate-180" aria-hidden />
        Como estimamos o tempo de captura
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2 grid gap-2 rounded-xl border bg-card p-4 text-sm md:grid-cols-3">
        <Formula label="Shinies da forma por hora" value={`${String(meta.shinyPerHour).replace('.', ',')} × fração dos encontros`} />
        <Formula label="AFK Balls em média" value="preço de captura ÷ (1 + margem VIP) ÷ valor da AFK Ball" />
        <Formula label="Horas por captura" value="AFK Balls em média ÷ shinies da forma por hora" />
        <p className="text-muted-foreground md:col-span-3">
          Cada AFK Ball soma {integer.format(meta.afkValue)} à Sorte acumulada do VIP. Quando várias formas valem na mesma hunt e método, os ritmos se somam.
          No empate, a forma menos evoluída vem primeiro. Outland fica de fora: lá os shinies não vêm da tabela da hunt.
        </p>
      </CollapsibleContent>
    </Collapsible>
  );
}

function Formula({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-0.5 rounded-lg bg-muted px-3 py-2">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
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
