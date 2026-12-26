import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, History, LoaderCircle, TrendingDown } from 'lucide-react';
import { ActiveFilterChips, EmptyState, LabeledSelect, SearchInput } from '@/components/form-controls';
import { HelpButton, PageTitle } from '@/components/help-block';
import { Sprite } from '@/components/sprite';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { integer, plural, timeAgo } from '@/lib/format';
import { artUrl } from '@/lib/sprites';
import { readStorage, writeStorage } from '@/lib/storage';
import { cn } from '@/lib/utils';
import {
  DEFAULT_FILTERS, ENOUGH, HAS_SERVER, IV_MAX, TIER_1, buildRows, classRange, findDeals, rangeText, speciesName, usePrices,
  type Currency, type PriceFilters, type PriceRow, type SortKey, type Summary, type Variant,
} from './data';
import { GemQuoteProvider, PriceValue } from './GemPrice';
import { DealsView } from './Deals';
import { DEFAULT_SPECIES_FILTERS, SpeciesFilterRow, matchesSpecies, speciesChips } from './species-filters';
import { PriceDetail, type OpenPrice } from './PriceDetail';

const STORE = 'pafk-precos';
const PAGE = 50;
const PERIODS: [string, string][] = [['0', 'Todo o período'], ['7', 'Últimos 7 dias'], ['30', 'Últimos 30 dias'], ['90', 'Últimos 90 dias']];
const SORTS: [SortKey, string][] = [
  ['count', 'Mais vendidos'], ['recent', 'Venda mais recente'], ['tier1', 'Tier 1 mais caro'], ['shiny', 'Shiny mais caro'], ['name', 'Nome'],
];

// Only the choices that are a preference are kept; a search from another day would hide results.
function loadFilters(): PriceFilters {
  const { currency, sort } = readStorage<Partial<PriceFilters>>(STORE, {});
  return { ...DEFAULT_FILTERS, ...(currency === 'gems' ? { currency } : {}), ...(SORTS.some(([key]) => key === sort) ? { sort } : {}) };
}

/** Link of the userscript: #precos?dex=94&shiny=1&iv=150 */
function readLink(query: string) {
  const params = new URLSearchParams(query);
  const dex = Number(params.get('dex'));
  const name = speciesName(dex);
  const iv = Number(params.get('iv') ?? NaN);
  return name ? { dex, name, shiny: params.get('shiny') === '1', iv: Number.isInteger(iv) && iv >= 0 && iv <= IV_MAX ? iv : undefined } : null;
}

export function PricesPage({ query }: { query: string }) {
  return <GemQuoteProvider><Prices query={query} /></GemQuoteProvider>;
}

function Prices({ query }: { query: string }) {
  const [view, setView] = useState<'prices' | 'deals'>('prices');
  const { sales, asks, server, connected, loading, reload } = usePrices();
  const [filters, setFilters] = useState(loadFilters);
  const [open, setOpen] = useState<OpenPrice | null>(null);
  const [shown, setShown] = useState(PAGE);
  const set = (patch: Partial<PriceFilters>) => { setShown(PAGE); setFilters(current => ({ ...current, ...patch })); };
  const reset = () => set({ ...DEFAULT_SPECIES_FILTERS, days: 0 });
  useEffect(() => writeStorage(STORE, { currency: filters.currency, sort: filters.sort }), [filters.currency, filters.sort]);

  const lastQuery = useRef<string | null>(null);
  useEffect(() => {
    if (query === lastQuery.current) return;
    lastQuery.current = query;
    const link = readLink(query);
    if (link) {
      setFilters(current => ({ ...current, ...DEFAULT_SPECIES_FILTERS, query: link.name, days: 0 }));
      setView('prices');
      setOpen({ key: `${link.dex}|`, variant: link.shiny ? 'shiny' : 'normal', iv: link.iv });
    }
    if (query) history.replaceState(null, '', location.pathname + location.search + '#precos');
  }, [query]);

  const rows = useMemo(() => buildRows(sales, filters), [sales, filters]);
  const found = useMemo(() => findDeals(asks, sales), [asks, sales]);
  const deals = useMemo(() => found.deals.filter(deal => matchesSpecies({ dex: deal.ask.dex, id: deal.id, name: deal.name }, filters)), [found, filters]);
  // The detail does not depend on the list: a deal may be in the other currency or out of the search.
  const detail = useMemo(() => {
    if (!open) return null;
    const wanted = { ...filters, ...DEFAULT_SPECIES_FILTERS, query: open.key.split('|')[0], ...(open.currency ? { currency: open.currency, days: 0 } : {}) };
    return buildRows(sales, wanted).find(row => row.key === open.key) ?? null;
  }, [open, sales, filters]);
  const visible = rows.slice(0, shown);
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const period = filters.days ? PERIODS.find(([key]) => key === String(filters.days))![1] : '';
  const chips = speciesChips(filters, set);
  if (period && view === 'prices') chips.push({ key: 'd', label: period, remove: () => set({ days: 0 }) });

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-4 py-5">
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

      {sales.length > 0 && (
        <ToggleGroup type="single" variant="outline" value={view} aria-label="O que mostrar" onValueChange={value => value && setView(value as typeof view)}>
          <ToggleGroupItem value="prices" className="px-4">Preços</ToggleGroupItem>
          <ToggleGroupItem value="deals" className="gap-1.5 px-4"><TrendingDown className="size-4" aria-hidden />Ofertas baratas</ToggleGroupItem>
        </ToggleGroup>
      )}
      {sales.length > 0 && <><Toolbar filters={filters} set={set} prices={view === 'prices'} /><ActiveFilterChips chips={chips} onClear={reset} /></>}

      {loading ? (
        <div role="status" className="flex items-center justify-center gap-2 rounded-xl border border-dashed p-10 text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />Carregando vendas…
        </div>
      ) : !sales.length ? <FirstUse connected={connected} /> : view === 'deals' ? <DealsView {...found} deals={deals} hidden={found.deals.length - deals.length} onReset={reset} onOpen={setOpen} /> : !rows.length ? (
        <EmptyState message="Nenhuma venda de Tier 1 ou Shiny com esses filtros." onAction={reset} />
      ) : (
        <>
          <div className="-mb-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <p className="tabular-nums" role="status">{plural(rows.length, 'Pokémon', 'Pokémon')} · {plural(total, 'venda', 'vendas')} em {filters.currency === 'money' ? '₽' : 'gemas'}</p>
            <p className="text-xs"><b className="text-foreground">Negrito</b>: preço típico · <i>Itálico</i>: menos de {ENOUGH} vendas</p>
          </div>
          <PriceTable rows={visible} currency={filters.currency} sort={filters.sort} setSort={sort => set({ sort })} onOpen={setOpen} />
          <ul className="grid gap-2 md:hidden">{visible.map(row => <li key={row.key}><PriceCard row={row} currency={filters.currency} onOpen={setOpen} /></li>)}</ul>
          {rows.length > shown && <Button variant="outline" className="justify-self-center" onClick={() => setShown(shown + PAGE)}>Mostrar mais {Math.min(PAGE, rows.length - shown)}</Button>}
        </>
      )}
      <PriceDetail open={open} row={detail} sales={sales} asks={asks} currency={open?.currency ?? filters.currency} period={open?.currency ? '' : period} onClose={() => setOpen(null)} />
    </div>
  );
}

/** The filters of the Pokémon are the same in both views; currency, period and order only matter in the price list. */
function Toolbar({ filters, set, prices }: { filters: PriceFilters; set: (patch: Partial<PriceFilters>) => void; prices: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2">
      <SearchInput label="Buscar Pokémon" value={filters.query} onChange={value => set({ query: value })} className="sm:max-w-96" />
      {prices && <>
      <ToggleGroup type="single" variant="outline" value={filters.currency} aria-label="Moeda" onValueChange={value => value && set({ currency: value as Currency })}>
        <ToggleGroupItem value="money" className="px-3" aria-label="Vendas em ₽">₽</ToggleGroupItem>
        <ToggleGroupItem value="gems" className="px-3">Gemas</ToggleGroupItem>
      </ToggleGroup>
      <LabeledSelect label="Período" value={String(filters.days)} onChange={value => set({ days: Number(value) })} options={PERIODS} triggerClassName="sm:w-40" />
      <LabeledSelect label="Ordenar" value={filters.sort} onChange={value => set({ sort: value as SortKey })} options={SORTS} triggerClassName="sm:ml-auto sm:w-48" />
      </>}
      <SpeciesFilterRow filters={filters} set={set} />
    </div>
  );
}

const range = (item: Summary, currency: Currency) => `${plural(item.count, 'venda', 'vendas')}${item.count > 1 ? `, de ${rangeText(item.low, item.high, currency)} na faixa comum` : ''}`;

/** Typical price of one column. Few sales make it light and italic, so weight says how much to trust it. */
function Price({ item, currency, end }: { item: Summary | null; currency: Currency; end?: boolean }) {
  if (!item) return <span className="text-muted-foreground/50" aria-label="Sem vendas">—</span>;
  const few = item.count < ENOUGH;
  return (
    <>
      <PriceValue value={item.median} currency={currency} few={few} end={end} title={range(item, currency)} className="text-[15px]" />
      {few && <span className="sr-only"> (poucas vendas)</span>}
    </>
  );
}

/** A click sorts by the highest price of the column; another one goes back to the best sellers. */
function SortHead({ label, note, by, sort, setSort, className }: { label: string; note?: string; by: SortKey; sort: SortKey; setSort: (sort: SortKey) => void; className?: string }) {
  const on = sort === by;
  return (
    <TableHead aria-sort={on ? 'descending' : 'none'} className={cn('h-auto py-2 text-right', className)}>
      <button type="button" onClick={() => setSort(on ? 'count' : by)} className={cn('inline-grid cursor-pointer justify-items-end rounded-md outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring', on && 'text-primary')}>
        <span className="inline-flex items-center gap-1">{on && <ArrowDown className="size-3.5" aria-hidden />}{label}</span>
        {note && <span className="text-[11px] font-normal text-muted-foreground tabular-nums">{note}</span>}
      </button>
    </TableHead>
  );
}

function PriceTable({ rows, currency, sort, setSort, onOpen }: {
  rows: PriceRow[]; currency: Currency; sort: SortKey; setSort: (sort: SortKey) => void; onOpen: (open: OpenPrice) => void;
}) {
  return (
    <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead className="pl-4">Pokémon</TableHead>
            <SortHead label="Tier 1" note={classRange(TIER_1)} by="tier1" sort={sort} setSort={setSort} />
            <SortHead label="✨ Shiny" note="qualquer IV" by="shiny" sort={sort} setSort={setSort} />
            <SortHead label="Vendas" note="última" by="count" sort={sort} setSort={setSort} className="pr-4" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(row => {
            const show = (variant?: Variant) => onOpen({ key: row.key, variant });
            return (
              <TableRow key={row.key} className="cursor-pointer" onClick={() => show()}>
                <TableCell className="pl-4">
                  <div className="flex items-center gap-3">
                    <Sprite src={artUrl(row.id)} size={44} className="rounded-lg bg-muted/60" />
                    <button type="button" className="cursor-pointer rounded text-left text-[15px] font-bold whitespace-normal outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">{row.name}</button>
                  </div>
                </TableCell>
                <TableCell className="text-right"><Price item={row.tier1} currency={currency} end /></TableCell>
                <TableCell className="text-right" onClick={event => { event.stopPropagation(); show(row.shiny ? 'shiny' : undefined); }}><Price item={row.shiny} currency={currency} end /></TableCell>
                <TableCell className="pr-4 text-right tabular-nums">
                  <div>{row.count ? integer.format(row.count) : `Outras: ${integer.format(row.total)}`}</div>
                  <div className="text-xs text-muted-foreground">{timeAgo(row.latest * 1000)}</div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

/** Phones: the same prices, each one under its class; classes without sales are left out. */
function PriceCard({ row, currency, onOpen }: { row: PriceRow; currency: Currency; onOpen: (open: OpenPrice) => void }) {
  const prices = [{ label: 'Tier 1', item: row.tier1 }, { label: '✨ Shiny', item: row.shiny }];
  return (
    <button type="button" onClick={() => onOpen({ key: row.key })} className="grid w-full grid-cols-1 gap-2.5 rounded-xl border bg-card p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="flex items-center gap-3">
        <Sprite src={artUrl(row.id)} size={44} className="rounded-lg bg-muted/60" />
        <span className="min-w-0 flex-1 font-bold">{row.name}</span>
        <span className="text-right text-xs text-muted-foreground tabular-nums">{plural(row.count || row.total, 'venda', 'vendas')}<br />{timeAgo(row.latest * 1000)}</span>
      </span>
      {row.count > 0 ? (
        <span className="grid grid-cols-2 gap-x-3 border-t pt-2.5">
          {prices.map(price => (
            <span key={price.label} className="grid"><span className="text-xs text-muted-foreground">{price.label}</span><Price item={price.item} currency={currency} /></span>
          ))}
        </span>
      ) : <span className="border-t pt-2.5 text-xs text-muted-foreground">Nenhuma venda de Tier 1 ou Shiny. Toque para ver as outras.</span>}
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
            <li>A lista mostra só <b>Tier 1</b> (IV total de 163 a 185) e <b>Shiny</b>. Abra um Pokémon para ver as outras Classes de IV e o IV 100%.</li>
            <li>Com menos de {ENOUGH} vendas, o preço aparece claro, em itálico: pode enganar.</li>
            <li>Ao abrir um Pokémon, informe o IV total para ver por quanto os parecidos foram vendidos.</li>
            <li>Pokémon com Boost ou Star Sign não entram na lista. Eles ficam em “Com Boost”, dentro do Pokémon.</li>
            <li>Vendas pagas com ₽ e gemas ao mesmo tempo ficam de fora.</li>
          </ul>
        </section>
        <section>
          <h3 className="mb-1 font-semibold">Ofertas baratas</h3>
          <p>Compara os anúncios que você abriu no mercado nos últimos 2 dias com as vendas parecidas: mesma versão, IV próximo e pelo menos {ENOUGH} vendas. Entra quem está 30% ou mais abaixo do preço típico. A conta não vê natureza nem nível, e o anúncio pode já ter sido vendido.</p>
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
