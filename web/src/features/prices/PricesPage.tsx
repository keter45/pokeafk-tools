import { useEffect, useMemo, useRef, useState } from 'react';
import { History, LoaderCircle } from 'lucide-react';
import { ActiveFilterChips, EmptyState, LabeledSelect, SearchInput, type FilterChip } from '@/components/form-controls';
import { HelpButton, PageTitle } from '@/components/help-block';
import { Sprite } from '@/components/sprite';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { clampInt, integer, plural, timeAgo } from '@/lib/format';
import { artUrl } from '@/lib/sprites';
import { readStorage, writeStorage } from '@/lib/storage';
import {
  DEFAULT_FILTERS, ENOUGH, HAS_SERVER, IV_MAX, buildRows, priceText, speciesName, usePrices,
  type Currency, type PriceFilters, type PriceRow, type ShinyFilter, type SortKey,
} from './data';
import { Marks, PriceDetail } from './PriceDetail';

const STORE = 'pafk-precos';
const PAGE = 50;
const PERIODS: [string, string][] = [['0', 'Todo o período'], ['7', 'Últimos 7 dias'], ['30', 'Últimos 30 dias'], ['90', 'Últimos 90 dias']];
const SORTS: [SortKey, string][] = [['count', 'Mais vendidos'], ['recent', 'Venda mais recente'], ['high', 'Maior preço'], ['low', 'Menor preço'], ['name', 'Nome']];

// Only the choices that are a preference are kept; a search or an IV range from another day would hide results.
function loadFilters(): PriceFilters {
  const { currency, sort } = readStorage<Partial<PriceFilters>>(STORE, {});
  return { ...DEFAULT_FILTERS, ...(currency === 'gems' ? { currency } : {}), ...(SORTS.some(([key]) => key === sort) ? { sort } : {}) };
}

/** Link of the userscript: #precos?dex=94&shiny=1 */
function readLink(query: string) {
  const params = new URLSearchParams(query);
  const dex = Number(params.get('dex'));
  const name = speciesName(dex);
  return name ? { dex, name, shiny: params.get('shiny') === '1' } : null;
}

export function PricesPage({ query }: { query: string }) {
  const { sales, asks, server, connected, loading, reload } = usePrices();
  const [filters, setFilters] = useState(loadFilters);
  const [open, setOpen] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const set = (patch: Partial<PriceFilters>) => { setShown(PAGE); setFilters(current => ({ ...current, ...patch })); };
  const reset = () => set({ ...DEFAULT_FILTERS, currency: filters.currency, sort: filters.sort });
  useEffect(() => writeStorage(STORE, { currency: filters.currency, sort: filters.sort }), [filters.currency, filters.sort]);

  const lastQuery = useRef<string | null>(null);
  useEffect(() => {
    if (query === lastQuery.current) return;
    lastQuery.current = query;
    const link = readLink(query);
    if (link) {
      setFilters(current => ({ ...current, query: link.name, shiny: link.shiny ? 'shiny' : 'normal', ivMin: 0, ivMax: IV_MAX, days: 0 }));
      setOpen([link.dex, '', Number(link.shiny), 0].join('|'));
    }
    if (query) history.replaceState(null, '', location.pathname + location.search + '#precos');
  }, [query]);

  const rows = useMemo(() => buildRows(sales, filters), [sales, filters]);
  const total = rows.reduce((sum, row) => sum + row.count, 0);

  const chips: FilterChip[] = [];
  if (filters.query.trim()) chips.push({ key: 'q', label: 'Busca: ' + filters.query.trim(), remove: () => set({ query: '' }) });
  if (filters.shiny !== 'all') chips.push({ key: 's', label: filters.shiny === 'shiny' ? 'Shiny' : 'Normal', remove: () => set({ shiny: 'all' }) });
  const ivLabel = filters.ivMin > 0 || filters.ivMax < IV_MAX ? `IV ${filters.ivMin} a ${filters.ivMax}` : '';
  if (ivLabel) chips.push({ key: 'iv', label: ivLabel, remove: () => set({ ivMin: 0, ivMax: IV_MAX }) });
  const dayLabel = filters.days ? PERIODS.find(([key]) => key === String(filters.days))![1] : '';
  if (dayLabel) chips.push({ key: 'd', label: dayLabel, remove: () => set({ days: 0 }) });

  return (
    <div className="mx-auto grid max-w-[1400px] gap-4 px-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle help={<Help />}><History className="size-5 text-primary" aria-hidden />Histórico do mercado</PageTitle>
        {sales.length > 0 && (
          <p className="text-sm text-muted-foreground tabular-nums">
            <b className="text-foreground">{integer.format(sales.length)}</b> vendas gravadas · última {timeAgo(sales[0].at * 1000)}
          </p>
        )}
      </div>

      {server === 'error' && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-low/40 bg-card px-4 py-2.5 text-sm">
          <span>A base compartilhada não respondeu.{connected ? ' Mostrando só as suas vendas.' : ''}</span>
          <Button size="sm" variant="outline" onClick={reload}>Tentar de novo</Button>
        </div>
      )}

      {sales.length > 0 && <><Toolbar filters={filters} set={set} /><ActiveFilterChips chips={chips} onClear={reset} /></>}

      {loading ? (
        <div role="status" className="flex items-center justify-center gap-2 rounded-xl border border-dashed p-10 text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />Carregando vendas…
        </div>
      ) : !sales.length ? <FirstUse connected={connected} /> : !rows.length ? (
        <EmptyState message="Nenhuma venda gravada com esses filtros." onAction={reset} />
      ) : (
        <>
          <p className="-mb-1 text-sm text-muted-foreground tabular-nums" role="status">{plural(rows.length, 'Pokémon', 'Pokémon')} · {plural(total, 'venda', 'vendas')} em {filters.currency === 'money' ? '₽' : 'gemas'}</p>
          <PriceTable rows={rows.slice(0, shown)} currency={filters.currency} onOpen={setOpen} />
          <ul className="grid gap-2 md:hidden">{rows.slice(0, shown).map(row => <li key={row.key}><PriceCard row={row} currency={filters.currency} onOpen={setOpen} /></li>)}</ul>
          {rows.length > shown && <Button variant="outline" className="justify-self-center" onClick={() => setShown(shown + PAGE)}>Mostrar mais {Math.min(PAGE, rows.length - shown)}</Button>}
        </>
      )}
      <PriceDetail row={rows.find(row => row.key === open) ?? null} sales={sales} asks={asks} currency={filters.currency}
        filterNote={[ivLabel, dayLabel].filter(Boolean).join(' · ')} onClose={() => setOpen(null)} />
    </div>
  );
}

function Toolbar({ filters, set }: { filters: PriceFilters; set: (patch: Partial<PriceFilters>) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2">
      <SearchInput label="Buscar Pokémon" value={filters.query} onChange={value => set({ query: value })} />
      <ToggleGroup type="single" variant="outline" value={filters.shiny} aria-label="Shiny" onValueChange={value => value && set({ shiny: value as ShinyFilter })}>
        <ToggleGroupItem value="all" className="px-3">Todos</ToggleGroupItem>
        <ToggleGroupItem value="normal" className="px-3">Normal</ToggleGroupItem>
        <ToggleGroupItem value="shiny" className="px-3">Shiny</ToggleGroupItem>
      </ToggleGroup>
      <IvRange min={filters.ivMin} max={filters.ivMax} onChange={(ivMin, ivMax) => set({ ivMin, ivMax })} />
      <ToggleGroup type="single" variant="outline" value={filters.currency} aria-label="Moeda" onValueChange={value => value && set({ currency: value as Currency })}>
        <ToggleGroupItem value="money" className="px-3" aria-label="Vendas em ₽">₽</ToggleGroupItem>
        <ToggleGroupItem value="gems" className="px-3">Gemas</ToggleGroupItem>
      </ToggleGroup>
      <LabeledSelect label="Período" value={String(filters.days)} onChange={value => set({ days: Number(value) })} options={PERIODS} triggerClassName="sm:w-40" />
      <LabeledSelect label="Ordenar" value={filters.sort} onChange={value => set({ sort: value as SortKey })} options={SORTS} triggerClassName="sm:ml-auto sm:w-48" />
    </div>
  );
}

/** Typed limits, applied on Enter or on leaving the field, so a half-typed number does not empty the list. */
function IvRange({ min, max, onChange }: { min: number; max: number; onChange: (min: number, max: number) => void }) {
  const [draft, setDraft] = useState<[string, string]>(['', '']);
  useEffect(() => setDraft([min > 0 ? String(min) : '', max < IV_MAX ? String(max) : '']), [min, max]);
  const apply = () => {
    const from = draft[0] === '' ? 0 : clampInt(Number(draft[0]), 0, IV_MAX);
    const to = draft[1] === '' ? IV_MAX : clampInt(Number(draft[1]), 0, IV_MAX);
    onChange(Math.min(from, to), Math.max(from, to));
  };
  const field = (index: 0 | 1, label: string, placeholder: string) => (
    <Input type="number" inputMode="numeric" min={0} max={IV_MAX} aria-label={label} placeholder={placeholder} value={draft[index]} className="w-18 tabular-nums"
      onChange={event => setDraft(index ? [draft[0], event.target.value] : [event.target.value, draft[1]])}
      onBlur={apply} onKeyDown={event => { if (event.key === 'Enter') apply(); }} />
  );
  return (
    <div role="group" aria-label="IV total" className="flex items-center gap-1.5 text-sm">
      <span className="text-muted-foreground">IV</span>{field(0, 'IV total mínimo', '0')}<span className="text-muted-foreground">a</span>{field(1, 'IV total máximo', String(IV_MAX))}
    </div>
  );
}

const range = (row: PriceRow, currency: Currency) => (row.count > 1 ? `${priceText(row.low, currency)} a ${priceText(row.high, currency)}` : '—');
function ivRange(row: PriceRow) {
  const ivs = row.sales.map(sale => sale.iv);
  const [low, high] = [Math.min(...ivs), Math.max(...ivs)];
  return low === high ? String(low) : `${low} a ${high}`;
}
const Few = () => <Badge variant="outline" className="text-muted-foreground">Poucas vendas</Badge>;

function PriceTable({ rows, currency, onOpen }: { rows: PriceRow[]; currency: Currency; onOpen: (key: string) => void }) {
  return (
    <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead className="pl-4">Pokémon</TableHead><TableHead className="text-right">Preço típico</TableHead><TableHead className="text-right">Faixa comum</TableHead>
            <TableHead className="text-right">IV vendido</TableHead><TableHead className="text-right">Vendas</TableHead><TableHead className="pr-4 text-right">Última</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(row => (
            <TableRow key={row.key} className="cursor-pointer" onClick={() => onOpen(row.key)}>
              <TableCell className="pl-4">
                <div className="flex items-center gap-3">
                  <Sprite src={artUrl(row.id, row.shiny)} size={44} className="rounded-lg bg-muted/60" />
                  <button type="button" className="cursor-pointer rounded text-[15px] font-bold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">{row.name}</button>
                  <Marks row={row} />
                </div>
              </TableCell>
              <TableCell className="text-right text-base font-bold tabular-nums">{priceText(row.median, currency)}</TableCell>
              <TableCell className="text-right text-muted-foreground tabular-nums">{range(row, currency)}</TableCell>
              <TableCell className="text-right tabular-nums">{ivRange(row)}</TableCell>
              <TableCell className="text-right tabular-nums">{row.count < ENOUGH && <Few />} <span className="ml-1">{integer.format(row.count)}</span></TableCell>
              <TableCell className="pr-4 text-right text-muted-foreground tabular-nums">{timeAgo(row.latest * 1000)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function PriceCard({ row, currency, onOpen }: { row: PriceRow; currency: Currency; onOpen: (key: string) => void }) {
  return (
    <button type="button" onClick={() => onOpen(row.key)} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border bg-card p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Sprite src={artUrl(row.id, row.shiny)} size={48} className="rounded-lg bg-muted/60" />
      <span className="grid gap-1">
        <span className="flex flex-wrap items-center gap-1.5 font-bold">{row.name} <Marks row={row} /></span>
        <span className="text-xs text-muted-foreground tabular-nums">IV {ivRange(row)}<br />{plural(row.count, 'venda', 'vendas')} · {timeAgo(row.latest * 1000)}</span>
      </span>
      <span className="grid justify-items-end">
        <span className="text-base font-bold tabular-nums">{priceText(row.median, currency)}</span>
        {row.count > 1 && <span className="text-xs text-muted-foreground tabular-nums">{range(row, currency)}</span>}
      </span>
    </button>
  );
}

const STEPS = [
  'No jogo, abra o Mercado e entre em Histórico → Histórico geral.',
  'Em Tipo, escolha Pokémon. Se quiser um só, digite o nome.',
  'Aperte “Buscar em vendas mais antigas” para gravar mais. Nas próximas visitas, pare na marca “Daqui para baixo já está gravado”.',
];

function FirstUse({ connected }: { connected: boolean }) {
  return (
    <div className="grid justify-items-center gap-4 rounded-xl border border-dashed p-8 text-center">
      <p className="text-lg font-semibold">Nenhuma venda gravada ainda</p>
      <ol className="grid max-w-xl gap-2 text-left text-sm">
        {STEPS.map((step, index) => (
          <li key={step} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground" aria-hidden>{index + 1}</span><span className="pt-0.5">{step}</span></li>
        ))}
      </ol>
      {!connected && <p className="max-w-xl text-sm text-muted-foreground">O PokeAFK Tools 2.15.0 ou mais novo precisa estar instalado neste navegador.</p>}
    </div>
  );
}

function Help() {
  return (
    <HelpButton title="Como o histórico é feito" lead="Preços de vendas concluídas, gravadas enquanto os jogadores usam o mercado.">
      <div className="help-body grid gap-4 text-sm">
        <section><h3 className="mb-1 font-semibold">Como gravar vendas</h3><ol className="grid list-decimal gap-1 pl-5">{STEPS.map(step => <li key={step}>{step}</li>)}</ol></section>
        <section>
          <h3 className="mb-1 font-semibold">Como ler os preços</h3>
          <ul className="grid list-disc gap-1 pl-5">
            <li><b>Preço típico</b> é o do meio: metade das vendas foi mais cara e metade mais barata.</li>
            <li><b>Faixa comum</b> vai do primeiro ao terceiro quarto das vendas, sem os extremos.</li>
            <li>Com menos de {ENOUGH} vendas, o valor pode enganar.</li>
            <li>Pokémon com Boost ou Star Sign ficam numa linha separada.</li>
            <li>Vendas pagas com ₽ e gemas ao mesmo tempo ficam de fora.</li>
          </ul>
        </section>
        {HAS_SERVER && (
          <section>
            <h3 className="mb-1 font-semibold">Base compartilhada</h3>
            <p>Junta as vendas de quem ligou “Base de preços compartilhada” em ⚙ Configurações do PokeAFK Tools. Não guarda nomes de jogadores.</p>
          </section>
        )}
      </div>
    </HelpButton>
  );
}
