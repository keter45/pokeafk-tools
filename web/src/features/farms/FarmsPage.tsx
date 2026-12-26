import { Fragment, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ExternalLink, Sparkles } from 'lucide-react';
import { ActiveFilterChips, EmptyState, LabeledSelect, SearchInput, type FilterChip } from '@/components/form-controls';
import { HelpButton, PageTitle } from '@/components/help-block';
import { Sprite } from '@/components/sprite';
import { TIER_BG, TierBadge, type Tier } from '@/components/tier-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useFinePointer } from '@/hooks/use-media-query';
import { hoursText, integer, plural } from '@/lib/format';
import { artUrl, iconUrl } from '@/lib/sprites';
import { readStorage, writeStorage } from '@/lib/storage';
import { cn } from '@/lib/utils';
import { LIST } from '../tierlist/data';
import {
  DEFAULT_FILTERS, FARM_REGIONS, FARM_TIERS, REGIONS, filterFarms, meta,
  type FarmFilters, type FarmHunt, type FarmRow, type FarmWorth, type MethodFilter, type SortKey,
} from './data';
import { goldHourText, shinyGold, useShinyPrices, type ShinyPrices } from '../prices/shiny';
import { Finals, GOLD_TEXT, HuntMeta, LevelTag, ShinyWorth, TargetFacts, TimeBar, TimeTip, mainTarget } from './parts';

const STORE = 'pafk-beta-farms';
const LEVELS = [50, 100, 150, 200, 300];
const SORTS: Record<SortKey, string> = { tier: 'Tier e tempo', level: 'Menor nível', levelDesc: 'Maior nível', time: 'Menor tempo', afk: 'Menos AFK Balls', name: 'Nome', gold: 'Mais ₽ por hora', value: 'Shiny mais caro' };
const METHOD_FILTERS: Record<MethodFilter, string> = { all: 'Qualquer método', land: 'Terra', surf: 'Surf', rod: 'Vara (qualquer)' };

function loadFilters(): FarmFilters {
  const saved = readStorage<Partial<FarmFilters> & { general?: boolean }>(STORE, {});
  // Before 2026-12-23 the tiers saved were the best of Hunt and Comp (only S and A); now they are the Geral ones.
  if (!saved.general) delete saved.tiers;
  const tiers = saved.tiers?.filter(tier => FARM_TIERS.includes(tier));
  return { ...DEFAULT_FILTERS, ...saved, tiers: tiers?.length ? tiers : DEFAULT_FILTERS.tiers, query: '' };
}

/** A click anywhere on the row opens or closes it, except on its own controls, on a tip or while selecting text. */
function useRowClick() {
  const fine = useFinePointer();
  return (toggle: () => void) => (event: MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (!event.currentTarget.contains(target)) return;
    const control = target.closest<HTMLElement>('a, button');
    if (control && !(fine && control.dataset.tip !== undefined)) return;
    if (window.getSelection()?.toString()) return;
    toggle();
  };
}

export function FarmsPage() {
  const [filters, setFilters] = useState(loadFilters);
  const [open, setOpen] = useState<Set<number>>(() => new Set());
  useEffect(() => writeStorage(STORE, { ...filters, query: '', general: true }), [filters]);
  const set = <K extends keyof FarmFilters>(key: K, value: FarmFilters[K]) => setFilters(current => ({ ...current, [key]: value }));
  const prices = useShinyPrices();
  const worth = useMemo((): FarmWorth => ({
    price: hunt => prices.priceOf(mainTarget(hunt).dex)?.median ?? 0,
    gold: hunt => hunt.targets.reduce((sum, target) => sum + shinyGold(prices, target.dex, target.catchHours), 0),
  }), [prices]);
  const market = prices.ready ? { prices, gold: worth.gold } : null;
  const rows = useMemo(() => filterFarms(filters, worth), [filters, worth]);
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

      <Toolbar filters={filters} set={set} priced={prices.ready} />
      <Applied filters={filters} set={set} reset={() => setFilters({ ...DEFAULT_FILTERS })} />

      {rows.length === 0 ? (
        <EmptyState message="Nenhuma hunt com esses filtros." onAction={() => setFilters({ ...DEFAULT_FILTERS })} />
      ) : (
        <>
          <FarmTable rows={rows} sort={filters.sort} setSort={sort => set('sort', sort)} maxHours={maxHours} open={open} toggle={toggle} market={market} />
          <div className="grid gap-3 md:hidden">
            {rows.map((row, index) => (
              <Fragment key={row.line.dex}>
                {filters.sort === 'tier' && row.tier !== rows[index - 1]?.tier && <TierHeading tier={row.tier} count={rows.filter(other => other.tier === row.tier).length} />}
                <FarmCard row={row} maxHours={maxHours} open={open.has(row.line.dex)} toggle={() => toggle(row.line.dex)} market={market} />
              </Fragment>
            ))}
          </div>
        </>
      )}
      <p className="text-xs text-muted-foreground">
        Dados recalculados em {meta.generated}. Estimativa com AFK Ball e VIP; sem boosts de shiny e sem Nightmare.{' '}
        {market ? 'Valor: vendas gravadas do mercado, já sem os 5% de taxa no ₽ por hora.'
          : <>Grave vendas no <a href="#precos" className="font-medium text-primary hover:underline">Histórico do mercado</a> para ver quanto cada shiny vale.</>}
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

/** Market side of the page; null when no sale was recorded in this browser. */
type Market = { prices: ShinyPrices; gold: (hunt: FarmHunt) => number } | null;

function Toolbar({ filters, set, priced }: { filters: FarmFilters; set: <K extends keyof FarmFilters>(key: K, value: FarmFilters[K]) => void; priced: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2">
      <SearchInput label="Buscar Pokémon ou lugar" value={filters.query} onChange={value => set('query', value)} className="sm:min-w-56" />
      <ToggleGroup type="multiple" variant="outline" value={filters.tiers}
        onValueChange={value => value.length && set('tiers', value as Tier[])} aria-label="Tier Geral da evolução">
        {FARM_TIERS.map(tier => (
          <ToggleGroupItem key={tier} value={tier} className="gap-1.5 px-3 font-semibold" aria-label={'Geral ' + tier}>
            <span className={cn('size-2.5 rounded-full', TIER_BG[tier])} aria-hidden />{tier}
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
            {Object.entries(SORTS).filter(([value]) => priced || value === filters.sort || (value !== 'gold' && value !== 'value')).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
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
  if (filters.tiers.length < FARM_TIERS.length) chips.push({ key: 't', label: 'Geral ' + FARM_TIERS.filter(tier => filters.tiers.includes(tier)).join(', '), remove: () => set('tiers', FARM_TIERS) });
  if (filters.region !== 'all') chips.push({ key: 'r', label: REGIONS[filters.region], remove: () => set('region', 'all') });
  if (filters.method !== 'all') chips.push({ key: 'm', label: METHOD_FILTERS[filters.method], remove: () => set('method', 'all') });
  if (filters.maxLevel) chips.push({ key: 'lv', label: 'Nv. rec. até ' + filters.maxLevel, remove: () => set('maxLevel', 0) });
  return <ActiveFilterChips chips={chips} onClear={reset} />;
}

function TierHeading({ tier, count }: { tier: Tier; count: number }) {
  return (
    <div className="flex items-center gap-2 pt-2">
      <TierBadge tier={tier} className="h-7 px-2.5 text-base" />
      <span className="font-semibold">Geral {tier}</span>
      <span className="text-sm text-muted-foreground tabular-nums">{plural(count, 'linha', 'linhas')}</span>
    </div>
  );
}

function LineCell({ row }: { row: FarmRow }) {
  const { line } = row;
  return (
    <div className="flex items-center gap-3">
      <Sprite src={artUrl(line.dex, true)} size={52} className="shrink-0 rounded-lg bg-muted/60" />
      <div className="grid min-w-0 gap-1">
        <span className="text-[15px] font-bold">{line.name}</span>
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

/** Column header that sorts by it; a click on the active one goes to the next order, then back to the tier order. */
function SortHead({ label, orders, sort, setSort, className, wrap = node => node }: {
  label: string; orders: SortKey[]; sort: SortKey; setSort: (sort: SortKey) => void; className?: string; wrap?: (node: ReactNode) => ReactNode;
}) {
  const at = orders.indexOf(sort);
  const descending = sort === 'levelDesc' || sort === 'gold' || sort === 'value';
  const Icon = at < 0 ? ArrowUpDown : descending ? ArrowDown : ArrowUp;
  return (
    <TableHead aria-sort={at < 0 ? 'none' : descending ? 'descending' : 'ascending'} className={className}>
      {wrap(
        <button type="button" onClick={() => setSort(orders[at + 1] ?? 'tier')}
          className={cn('inline-flex h-8 cursor-pointer items-center gap-1 rounded-md outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring', at >= 0 && 'text-primary')}>
          {label}<Icon className={cn('size-3.5', at < 0 && 'opacity-50')} aria-hidden />
        </button>,
      )}
    </TableHead>
  );
}

function FarmTable({ rows, sort, setSort, maxHours, open, toggle, market }: {
  rows: FarmRow[]; sort: SortKey; setSort: (sort: SortKey) => void; maxHours: number; open: Set<number>; toggle: (dex: number) => void; market: Market;
}) {
  const columns = market ? 8 : 7;
  const rowClick = useRowClick();
  const grouped = sort === 'tier';
  return (
    <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead className="pl-4">Linha shiny</TableHead>
            <SortHead label="Nível" orders={['level', 'levelDesc']} sort={sort} setSort={setSort} />
            <TableHead>Melhor hunt</TableHead>
            <TableHead className="hidden lg:table-cell">Forma</TableHead>
            {market && <SortHead label="Valor" orders={['gold', 'value']} sort={sort} setSort={setSort} />}
            <SortHead label="Tempo" orders={['time']} sort={sort} setSort={setSort} className="w-40" wrap={node => <TimeTip>{node}</TimeTip>} />
            <SortHead label="AFK Balls" orders={['afk']} sort={sort} setSort={setSort} className="text-right" />
            <TableHead className="w-32 pr-4 text-right"><span className="sr-only">Opções</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => {
            const target = mainTarget(row.best);
            const isOpen = open.has(row.line.dex);
            return (
              <Fragment key={row.line.dex}>
                {grouped && row.tier !== rows[index - 1]?.tier && (
                  <TableRow className="bg-muted/30 hover:bg-muted/30">
                    <TableCell colSpan={columns} className="pl-4"><TierHeading tier={row.tier} count={rows.filter(other => other.tier === row.tier).length} /></TableCell>
                  </TableRow>
                )}
                <TableRow onClick={rowClick(() => toggle(row.line.dex))} className={cn('cursor-pointer', isOpen && 'border-b-0 bg-muted/20')}>
                  <TableCell className="py-3 pl-4"><LineCell row={row} /></TableCell>
                  <TableCell><LevelTag level={row.best.recLv} /></TableCell>
                  <TableCell className="whitespace-normal">
                    <div className="grid gap-1">
                      <span className="font-semibold">{row.best.place}</span>
                      <HuntMeta hunt={row.best} />
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-sm lg:table-cell">
                    <span className="font-medium">{target.name}</span>
                    {row.best.targets.length > 1 && <span className="text-muted-foreground"> +{row.best.targets.length - 1}</span>}
                    <div className="text-xs text-muted-foreground tabular-nums">{integer.format(target.share)}% dos encontros</div>
                  </TableCell>
                  {market && <TableCell><ShinyWorth hunt={row.best} prices={market.prices} gold={market.gold(row.best)} /></TableCell>}
                  <TableCell><TimeBar hours={row.best.catchHours} max={maxHours} /></TableCell>
                  <TableCell className="text-right text-base font-semibold tabular-nums">{target.afk ? '~' + integer.format(target.afk) : '—'}</TableCell>
                  <TableCell className="pr-4 text-right"><OptionsButton count={row.hunts.length} open={isOpen} toggle={() => toggle(row.line.dex)} /></TableCell>
                </TableRow>
                {isOpen && (
                  <TableRow className="bg-muted/20 hover:bg-muted/20">
                    <TableCell colSpan={columns} className="px-4 pt-0 pb-4 whitespace-normal"><Options row={row} market={market} /></TableCell>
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
function Options({ row, market }: { row: FarmRow; market: Market }) {
  return (
    <div className="grid gap-3">
      <HuntOptions hunts={row.hunts} market={market} />
      <a href={row.line.wiki} target="_blank" rel="noopener noreferrer" className="inline-flex w-fit items-center gap-1 text-sm font-medium text-primary hover:underline">
        {row.line.name} na Poképédia<ExternalLink className="size-3.5" aria-hidden />
      </a>
    </div>
  );
}

const NO_PRICES: ShinyPrices = { ready: false, priceOf: () => null, typical: Infinity };
function HuntOptions({ hunts, market }: { hunts: FarmHunt[]; market: Market }) {
  const golds = hunts.map(hunt => market?.gold(hunt) ?? 0);
  const richest = golds.indexOf(Math.max(...golds));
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
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
                    <LevelTag level={hunt.recLv} />
                    {hunt.place}
                    {index === 0 && <Badge className="h-5 px-1.5 text-[10px] uppercase">Mais rápida</Badge>}
                    {index === richest && golds[index] > 0 && hunts.length > 1 && <Badge className="h-5 bg-amber-500 px-1.5 text-[10px] text-black uppercase">Mais ₽/h</Badge>}
                  </span>
                  <HuntMeta hunt={hunt} />
                </div>
              </div>
              <div className="grid shrink-0 justify-items-end gap-0.5 text-right">
                <span className="font-bold tabular-nums">{hoursText(hunt.catchHours)}</span>
                {target.afk && <span className="text-xs text-muted-foreground tabular-nums">~{integer.format(target.afk)} AFK Balls</span>}
                {golds[index] > 0 && <span className={cn('text-xs font-semibold tabular-nums', GOLD_TEXT)}>{goldHourText(golds[index])}</span>}
              </div>
            </div>
            <div className="grid gap-2 border-t pt-2">
              {hunt.targets.map(item => <TargetFacts key={item.dex} target={item} many={hunt.targets.length > 1} prices={market?.prices ?? NO_PRICES} />)}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Phones: one card per line, the best option inside and the others behind a button. */
function FarmCard({ row, maxHours, open, toggle, market }: { row: FarmRow; maxHours: number; open: boolean; toggle: () => void; market: Market }) {
  const target = mainTarget(row.best);
  const rowClick = useRowClick();
  return (
    <article className="grid gap-3 rounded-xl border bg-card p-3">
      <div className="grid cursor-pointer gap-3" onClick={rowClick(toggle)}>
      <LineCell row={row} />
      <div className="grid grid-cols-[1fr_auto] items-start gap-3 rounded-lg bg-best p-3">
        <div className="grid min-w-0 gap-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold"><LevelTag level={row.best.recLv} />{row.best.place}</span>
          <HuntMeta hunt={row.best} />
          <span className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{target.name}</span> · {integer.format(target.share)}% dos encontros
            {target.afk ? ' · ~' + integer.format(target.afk) + ' AFK Balls' : ''}
          </span>
        </div>
        <div className="grid justify-items-end gap-2">
          <TimeBar hours={row.best.catchHours} max={maxHours} className="w-24 text-right" />
          {market && market.prices.priceOf(target.dex) && <ShinyWorth hunt={row.best} prices={market.prices} gold={market.gold(row.best)} className="justify-items-end text-right" />}
        </div>
      </div>
      <OptionsButton count={row.hunts.length} open={open} toggle={toggle} className="justify-self-start" />
      </div>
      {open && <Options row={row} market={market} />}
    </article>
  );
}
