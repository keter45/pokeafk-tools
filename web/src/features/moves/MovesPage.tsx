import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search, X } from 'lucide-react';
import { HelpBlock } from '@/components/help-block';
import { MoveChip } from '@/components/move-chip';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { decimal, integer, searchKey } from '@/lib/format';
import { CATEGORIES, KINDS, TYPE_COLORS, TYPE_NAMES } from '@/lib/pokemon';
import { cn } from '@/lib/utils';
import { TypeMenu } from '../tierlist/Toolbar';
import { LIST, type MoveRow, type MoveSet } from '../tierlist/data';
import { MoveDialog, MoveScore } from './MoveDialog';
import { damageText, originText, percent, seconds } from './text';

// The "Golpes" tab: every move of the game in a sortable table (PatternFly: filter toolbar, clickable
// headers, tabular numbers), cards on a phone. A move opens its details (MoveDialog).
type SortKey = 'name' | 'hunt' | 'pvp' | 'damage' | 'dps' | 'tiles' | 'reach' | 'cooldown' | 'cast' | 'dodge';
type Kind = 'all' | 'damage' | 'physical' | 'special' | 'status';
type Origin = 'all' | 'level' | 'HM' | 'TM';
interface Filters { query: string; types: string[]; kind: Kind; origin: Origin; sort: SortKey; dir: 'asc' | 'desc'; moveSet: MoveSet }
const DEFAULT: Filters = { query: '', types: [], kind: 'all', origin: 'all', sort: 'hunt', dir: 'desc', moveSet: 'base' };
const STORE = 'pafk-beta-moves';

const COLUMNS: { key: SortKey | 'origin'; label: string; dir: 'asc' | 'desc' | null; numeric?: boolean }[] = [
  { key: 'name', label: 'Golpe', dir: 'asc' },
  { key: 'hunt', label: 'Caça', dir: 'desc' },
  { key: 'pvp', label: 'PvP', dir: 'desc' },
  { key: 'damage', label: 'Dano', dir: 'desc', numeric: true },
  { key: 'dps', label: 'Poder/s', dir: 'desc', numeric: true },
  { key: 'tiles', label: 'Área', dir: 'desc', numeric: true },
  { key: 'reach', label: 'Alcance', dir: 'desc', numeric: true },
  { key: 'cooldown', label: 'Recarga', dir: 'asc', numeric: true },
  { key: 'cast', label: 'Preparo', dir: 'asc', numeric: true },
  { key: 'dodge', label: 'Desvio PvP', dir: 'asc', numeric: true },
  { key: 'origin', label: 'Origem', dir: null },
];
const KIND_OPTIONS: [Kind, string][] = [['all', 'Todos os golpes'], ['damage', 'Golpes de dano'], ['physical', 'Físicos'], ['special', 'Especiais'], ['status', 'Status']];
const ORIGIN_OPTIONS: [Origin, string][] = [['all', 'Qualquer origem'], ['level', 'Por nível'], ['HM', 'HM'], ['TM', 'TM']];
const TOP_DPS = Math.max(...LIST.moves.map(move => move.dps ?? 0));

function loadFilters(): Filters {
  try { return { ...DEFAULT, ...JSON.parse(localStorage.getItem(STORE) || '{}'), query: '' }; } catch { return DEFAULT; }
}
const categoryText = (move: MoveRow) => (move.kind === 'damage' ? CATEGORIES[move.category] : KINDS[move.kind] ?? CATEGORIES[move.category]);
const areaText = (move: MoveRow) => (move.category === 'status' ? '—' : move.tiles + (move.targets > 1 ? ' (' + decimal.format(move.targets) + ' na caça)' : ''));
const dodgeText = (move: MoveRow) => (move.category === 'status' ? '—' : move.dodge ? percent(move.dodge) : '0%');

/** Power per second with a bar relative to the strongest move. */
function DpsValue({ move }: { move: MoveRow }) {
  if (!move.dps) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-grid min-w-14 justify-items-end gap-1">
      <span className="tabular-nums">{decimal.format(move.dps)}</span>
      <span className="h-1 w-14 overflow-hidden rounded-full bg-muted" aria-hidden>
        <span className="block h-full rounded-full" style={{ width: Math.max(4, 100 * move.dps / TOP_DPS) + '%', background: TYPE_COLORS[move.type] }} />
      </span>
    </span>
  );
}

function SortSelect({ filters, set }: { filters: Filters; set: (patch: Partial<Filters>) => void }) {
  const sortable = COLUMNS.filter(column => column.dir);
  return (
    <div className="flex w-full gap-2 md:hidden">
      <Select value={filters.sort} onValueChange={value => set({ sort: value as SortKey, dir: sortable.find(column => column.key === value)!.dir! })}>
        <SelectTrigger aria-label="Ordenar" className="min-w-0 flex-1"><SelectValue /></SelectTrigger>
        <SelectContent>{sortable.map(column => <SelectItem key={column.key} value={column.key}>Ordenar: {column.label}</SelectItem>)}</SelectContent>
      </Select>
      <Button type="button" variant="outline" size="icon" aria-label={filters.dir === 'asc' ? 'Crescente' : 'Decrescente'} onClick={() => set({ dir: filters.dir === 'asc' ? 'desc' : 'asc' })}>
        {filters.dir === 'asc' ? <ArrowUp aria-hidden /> : <ArrowDown aria-hidden />}
      </Button>
    </div>
  );
}

export function MovesPage() {
  const [filters, setFilters] = useState(loadFilters);
  const [open, setOpen] = useState<string | null>(null);
  const set = (patch: Partial<Filters>) => setFilters(current => ({ ...current, ...patch }));
  useEffect(() => {
    const { query: _query, ...kept } = filters;
    try { localStorage.setItem(STORE, JSON.stringify(kept)); } catch { /* private mode */ }
  }, [filters]);
  const deferred = useDeferredValue(filters);

  const list = useMemo(() => {
    const query = searchKey(deferred.query.trim());
    const rows = LIST.moves.filter(move => {
      if (deferred.types.length && !deferred.types.includes(move.type)) return false;
      if (deferred.kind === 'damage' && move.category === 'status') return false;
      if (['physical', 'special', 'status'].includes(deferred.kind) && move.category !== deferred.kind) return false;
      if (deferred.origin === 'level' && !move.learn) return false;
      if ((deferred.origin === 'HM' || deferred.origin === 'TM') && move.machine !== deferred.origin) return false;
      return !query || searchKey(move.name).includes(query) || searchKey(move.desc).includes(query);
    });
    const sign = deferred.dir === 'asc' ? 1 : -1;
    const key = deferred.sort;
    // Empty values (status moves have no damage) always go last.
    return rows.sort((a, b) => {
      if (key === 'name') return sign * a.name.localeCompare(b.name, 'en');
      const x = a[key], y = b[key];
      const missingX = x === null || x === undefined, missingY = y === null || y === undefined;
      if (missingX !== missingY) return missingX ? 1 : -1;
      return (missingX ? 0 : sign * ((x as number) - (y as number))) || a.name.localeCompare(b.name, 'en');
    });
  }, [deferred]);

  const chips: { key: string; label: string; remove: () => void }[] = [];
  if (filters.query.trim()) chips.push({ key: 'q', label: 'Busca: ' + filters.query.trim(), remove: () => set({ query: '' }) });
  for (const type of filters.types) chips.push({ key: type, label: TYPE_NAMES[type], remove: () => set({ types: filters.types.filter(other => other !== type) }) });
  if (filters.kind !== 'all') chips.push({ key: 'kind', label: KIND_OPTIONS.find(([key]) => key === filters.kind)![1], remove: () => set({ kind: 'all' }) });
  if (filters.origin !== 'all') chips.push({ key: 'origin', label: 'Origem: ' + filters.origin.replace('level', 'nível'), remove: () => set({ origin: 'all' }) });

  return (
    <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-4 px-4 py-5">
      <h1 className="text-xl font-bold">Golpes</h1>
      <HelpBlock help={LIST.help.moves} />
      <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2">
        <label className="relative w-full sm:w-auto sm:max-w-72 sm:min-w-56 sm:flex-1">
          <span className="sr-only">Buscar golpe ou efeito</span>
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" value={filters.query} onChange={event => set({ query: event.target.value })} placeholder="Buscar golpe ou efeito" className="pl-8" />
        </label>
        <TypeMenu label="Tipo do golpe" title="Tipo do golpe" hint="Mostra os golpes dos tipos marcados." value={filters.types} onChange={types => set({ types })} />
        {([['kind', 'Categoria do golpe', KIND_OPTIONS], ['origin', 'Origem do golpe', ORIGIN_OPTIONS]] as const).map(([key, label, options]) => (
          <Select key={key} value={filters[key]} onValueChange={value => set({ [key]: value } as Partial<Filters>)}>
            <SelectTrigger aria-label={label} className="min-w-0 flex-1 basis-32 sm:w-auto sm:flex-none"><SelectValue /></SelectTrigger>
            <SelectContent>{(options as readonly [string, string][]).map(([value, text]) => <SelectItem key={value} value={value}>{text}</SelectItem>)}</SelectContent>
          </Select>
        ))}
        <div className="flex items-center gap-2 sm:ml-auto">
          <span className="text-xs text-muted-foreground">Movesets</span>
          <ToggleGroup type="single" variant="outline" size="sm" value={filters.moveSet} onValueChange={value => value && set({ moveSet: value as MoveSet })}>
            <ToggleGroupItem value="base">Sem TMs</ToggleGroupItem>
            <ToggleGroupItem value="tm">Com TMs</ToggleGroupItem>
          </ToggleGroup>
        </div>
        <SortSelect filters={filters} set={set} />
      </div>
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map(chip => (
            <Button key={chip.key} type="button" variant="secondary" size="sm" className="h-7 gap-1 rounded-full pr-2" onClick={chip.remove} aria-label={'Remover ' + chip.label}>
              {chip.label}<X className="size-3.5" aria-hidden />
            </Button>
          ))}
          <Button type="button" variant="link" size="sm" className="h-7" onClick={() => setFilters(current => ({ ...DEFAULT, sort: current.sort, dir: current.dir, moveSet: current.moveSet }))}>Limpar filtros</Button>
        </div>
      )}
      <p className="text-sm text-muted-foreground tabular-nums">{integer.format(list.length)} golpes · toque num golpe para ver os detalhes</p>

      {list.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-xl border border-dashed p-10 text-center">
          <p className="font-medium">Nenhum golpe com esses filtros.</p>
          <Button variant="outline" onClick={() => setFilters(current => ({ ...DEFAULT, moveSet: current.moveSet }))}>Limpar filtros</Button>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
            <Table>
              <caption className="sr-only">Golpes do jogo</caption>
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  {COLUMNS.map(column => {
                    const active = filters.sort === column.key;
                    const Icon = !active ? ArrowUpDown : filters.dir === 'asc' ? ArrowUp : ArrowDown;
                    return (
                      <TableHead key={column.key} scope="col" aria-sort={active ? (filters.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                        className={cn(column.numeric && 'text-right')}>
                        {column.dir ? (
                          <button type="button" onClick={() => set({ sort: column.key as SortKey, dir: active ? (filters.dir === 'asc' ? 'desc' : 'asc') : column.dir! })}
                            className={cn('inline-flex items-center gap-1 rounded font-semibold outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring', active ? 'text-foreground' : 'text-muted-foreground')}>
                            {column.label}<Icon className={cn('size-3.5', !active && 'opacity-50')} aria-hidden />
                          </button>
                        ) : column.label}
                      </TableHead>
                    );
                  })}
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map(move => (
                  <TableRow key={move.name} className="even:bg-muted/20">
                    <TableCell>
                      <button type="button" onClick={() => setOpen(move.name)} className="grid w-44 gap-0.5 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        <MoveChip name={move.name} type={move.type} machine={move.machine ?? undefined} className="hover:brightness-110" />
                        <span className="pl-1 text-xs text-muted-foreground">{categoryText(move)}</span>
                      </button>
                    </TableCell>
                    <TableCell><MoveScore tier={move.huntTier} value={move.hunt} /></TableCell>
                    <TableCell><MoveScore tier={move.pvpTier} value={move.pvp} /></TableCell>
                    <TableCell className="text-right tabular-nums">{damageText(move)}</TableCell>
                    <TableCell className="text-right"><DpsValue move={move} /></TableCell>
                    <TableCell className="text-right tabular-nums">{areaText(move)}</TableCell>
                    <TableCell className="text-right tabular-nums">{move.reach}</TableCell>
                    <TableCell className="text-right tabular-nums">{move.cooldown ? seconds(move.cooldown) : '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">{move.cast ? seconds(move.cast) : '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">{dodgeText(move)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{originText(move)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="grid gap-2 md:hidden">
            {list.map(move => (
              <li key={move.name}>
                <button type="button" onClick={() => setOpen(move.name)} className="grid w-full gap-3 rounded-xl border bg-card p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="flex items-center justify-between gap-3">
                    <MoveChip name={move.name} type={move.type} machine={move.machine ?? undefined} className="min-w-0 flex-1" />
                    <span className="shrink-0 text-xs text-muted-foreground">{categoryText(move)}</span>
                  </span>
                  <dl className="grid grid-cols-3 gap-2 text-sm">
                    <div><dt className="text-xs text-muted-foreground">Caça</dt><dd><MoveScore tier={move.huntTier} value={move.hunt} /></dd></div>
                    <div><dt className="text-xs text-muted-foreground">PvP</dt><dd><MoveScore tier={move.pvpTier} value={move.pvp} /></dd></div>
                    <div><dt className="text-xs text-muted-foreground">Dano</dt><dd className="tabular-nums">{damageText(move)}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Poder/s</dt><dd className="tabular-nums">{move.dps ? decimal.format(move.dps) : '—'}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Recarga · Preparo</dt><dd className="tabular-nums">{move.cooldown ? seconds(move.cooldown) : '—'} · {move.cast ? seconds(move.cast) : '—'}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Desvio PvP</dt><dd className="tabular-nums">{dodgeText(move)}</dd></div>
                  </dl>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <MoveDialog name={open} moveSet={filters.moveSet} onClose={() => setOpen(null)} />
    </div>
  );
}
