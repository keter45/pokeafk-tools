import { useMemo, useState } from 'react';
import { NumberInput } from '@/components/form-controls';
import { Sprite } from '@/components/sprite';
import { TypeBadge } from '@/components/type-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { integer, plural, timeAgo } from '@/lib/format';
import { artUrl } from '@/lib/sprites';
import { cn } from '@/lib/utils';
import { priceEstimate } from '../../../../modelo/precos.mjs';
import {
  ENOUGH, IV_CLASSES, IV_MAX, TIER_1, askedOf, classOf, classRange, keyOf, priceText, rangeText, summarize, summaryOf, valueOf, variantOf,
  type Currency, type PriceRow, type Sale, type Summary, type Variant,
} from './data';
import { PriceValue } from './GemPrice';
import { PriceChart, type Axis } from './PriceChart';

const FIRST = 8;
const PAGE = 30;
const date = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const VARIANTS: [Variant, string][] = [['normal', 'Normal'], ['shiny', '✨ Shiny'], ['refined', 'Com Boost']];

/** What to open: the Pokémon, the variant clicked in the list, the IV that came in the userscript's link and the currency of a deal. */
export interface OpenPrice { key: string; variant?: Variant; iv?: number; currency?: Currency }

export function PriceDetail({ open, row, sales, asks, currency, period, onClose }: {
  open: OpenPrice | null; row: PriceRow | null; sales: Sale[]; asks: Sale[]; currency: Currency; period: string; onClose: () => void;
}) {
  return (
    <Sheet open={!!row} onOpenChange={next => { if (!next) onClose(); }}>
      {/* Focus on the panel, not on the IV field: on phones the keyboard would cover the prices. */}
      <SheetContent className="w-full gap-0 overflow-y-auto outline-none sm:max-w-2xl"
        onOpenAutoFocus={event => { event.preventDefault(); (event.currentTarget as HTMLElement).focus(); }}>
        {row && open && <Detail key={`${row.key}|${open.variant}|${open.iv}`} open={open} row={row} sales={sales} asks={asks} currency={currency} period={period} />}
      </SheetContent>
    </Sheet>
  );
}

function Detail({ open, row, sales, asks, currency, period }: { open: OpenPrice; row: PriceRow; sales: Sale[]; asks: Sale[]; currency: Currency; period: string }) {
  const available = VARIANTS.filter(([key]) => row.sales[key].length);
  const [variant, setVariant] = useState<Variant>(open.variant && row.sales[open.variant].length ? open.variant : available[0][0]);
  const list = row.sales[variant];
  return (
    <>
      <SheetHeader className="gap-3 border-b pr-12">
        <div className="flex items-center gap-3">
          <Sprite src={artUrl(row.id, variant === 'shiny')} size={80} className="rounded-xl bg-muted/60" />
          <div className="grid gap-1.5">
            <SheetTitle className="text-xl">{row.name}</SheetTitle>
            <div className="flex flex-wrap gap-1">{row.types.map(type => <TypeBadge key={type} type={type} />)}</div>
            <SheetDescription>{plural(list.length, 'venda', 'vendas')} · última {timeAgo(list[0].at * 1000)}{period && ` · ${period.toLowerCase()}`}</SheetDescription>
          </div>
        </div>
        {available.length > 1 && (
          <ToggleGroup type="single" variant="outline" value={variant} aria-label="Versão" onValueChange={value => value && setVariant(value as Variant)}>
            {available.map(([key, label]) => (
              <ToggleGroupItem key={key} value={key} className="gap-1.5 px-3">{label}<span className="text-xs font-normal text-muted-foreground tabular-nums">{integer.format(row.sales[key].length)}</span></ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}
      </SheetHeader>
      <VariantPrices key={variant} row={row} variant={variant} list={list} sales={sales} asks={asks} currency={currency} startIv={open.iv} />
    </>
  );
}

function VariantPrices({ row, variant, list, sales, asks, currency, startIv }: {
  row: PriceRow; variant: Variant; list: Sale[]; sales: Sale[]; asks: Sale[]; currency: Currency; startIv?: number;
}) {
  const refined = variant === 'refined';
  const [iv, setIv] = useState(() => {
    if (startIv !== undefined) return startIv;
    const tier1 = list.filter(sale => classOf(sale.iv) === TIER_1); // the same price the list shows
    const from = [...(tier1.length ? tier1 : list)].sort((a, b) => a.iv - b.iv);
    return from[Math.floor(from.length / 2)].iv;
  });
  const [group, setGroup] = useState<number | null>(null);
  const [axis, setAxis] = useState<Axis>('iv');
  const [shown, setShown] = useState(FIRST);
  const classes = useMemo(() => IV_CLASSES.map((_, index) => summarize(list.filter(sale => classOf(sale.iv) === index), currency)), [list, currency]);
  const filtered = useMemo(() => (group === null ? list : list.filter(sale => classOf(sale.iv) === group)), [list, group]);
  const seen = asks.filter(ask => keyOf(ask) === row.key && variantOf(ask) === variant && askedOf(ask, currency));
  const asked = summaryOf(seen.map(ask => askedOf(ask, currency)));
  return (
    <div className="grid grid-cols-1 gap-7 p-4">
      {!refined && <Estimator row={row} shiny={variant === 'shiny'} form={list[0].form} sales={sales} currency={currency} iv={iv} setIv={setIv} />}

      <section className="grid grid-cols-1 gap-2">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h3 className="font-semibold">Preço por classe de IV</h3>
          <p className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-primary" aria-hidden />Preço típico</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-5 rounded-full bg-primary/30" aria-hidden />Faixa comum</span>
          </p>
        </div>
        <Classes classes={classes} currency={currency} selected={group} mine={refined ? null : classOf(iv)} onSelect={index => { setShown(FIRST); setGroup(group === index ? null : index); }} />
      </section>

      <section className="grid grid-cols-1 gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Vendas{group !== null && ` · ${IV_CLASSES[group].name}`}</h3>
          <div className="flex items-center gap-2">
            {group !== null && <Button variant="link" size="sm" className="h-auto px-1" onClick={() => setGroup(null)}>Ver todas as classes</Button>}
            <ToggleGroup type="single" variant="outline" size="sm" value={axis} aria-label="Ver o gráfico por" onValueChange={value => value && setAxis(value as Axis)}>
              <ToggleGroupItem value="iv" className="px-3">Por IV</ToggleGroupItem>
              <ToggleGroupItem value="date" className="px-3">Por data</ToggleGroupItem>
            </ToggleGroup>
          </div>
        </div>
        <PriceChart sales={filtered} currency={currency} axis={axis} iv={refined || (group !== null && classOf(iv) !== group) ? null : iv} />
        <div className="mt-2 overflow-hidden rounded-lg border">
          <Table>
            <TableHeader className="bg-muted/50"><TableRow><TableHead>Preço</TableHead><TableHead>IV</TableHead><TableHead>Nível</TableHead><TableHead className="text-right">Data</TableHead></TableRow></TableHeader>
            <TableBody>
              {filtered.slice(0, shown).map(sale => (
                <TableRow key={sale.id}>
                  <TableCell><PriceValue value={valueOf(sale, currency)} currency={currency} /></TableCell>
                  <TableCell className="tabular-nums" title={sale.ivs ? `HP, Atq, Def, Atq. Esp., Def. Esp., Vel: ${sale.ivs.join(', ')}` : undefined}>
                    {sale.iv}
                    {refined && sale.shiny && <Badge variant="outline" className="ml-1.5 border-shiny/50 text-shiny">✨ Shiny</Badge>}
                    {sale.boost > 0 && <Badge variant="secondary" className="ml-1.5">+{sale.boost}</Badge>}
                    {sale.star > 0 && <Badge variant="secondary" className="ml-1.5">★{sale.star}</Badge>}
                  </TableCell>
                  <TableCell className="tabular-nums">{sale.level || '—'}</TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums">{date.format(sale.at * 1000)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {filtered.length > shown && <Button variant="outline" size="sm" className="justify-self-center" onClick={() => setShown(shown + PAGE)}>Mostrar mais vendas</Button>}
      </section>

      {asked && (
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Anúncios que você viu:</span> a partir de <b className="text-foreground tabular-nums">{priceText(Math.min(...seen.map(ask => askedOf(ask, currency))), currency)}</b>
          {' '}({plural(asked.count, 'anúncio', 'anúncios')}, {timeAgo(Math.max(...seen.map(ask => ask.at)) * 1000)}). É preço pedido, não vendido.
        </p>
      )}
    </div>
  );
}

/**
 * One strip per IV class, all on the same scale: the common range and the typical price in it. Position and not bar length,
 * because the prices go from thousands to hundreds of millions and need a logarithmic scale. A click filters the chart and the sales.
 */
function Classes({ classes, currency, selected, mine, onSelect }: {
  classes: (Summary | null)[]; currency: Currency; selected: number | null; mine: number | null; onSelect: (index: number) => void;
}) {
  const present = classes.filter(item => item !== null);
  const lowest = Math.min(...present.map(item => item.low));
  const highest = Math.max(...present.map(item => item.high));
  const log = highest / lowest > 30;
  const at = (value: number) => (highest === lowest ? 50 : 2 + 96 * (log ? Math.log(value / lowest) / Math.log(highest / lowest) : (value - lowest) / (highest - lowest)));
  return (
    <ul className="grid gap-1">
      {classes.map((item, index) => item && (
        <li key={index}>
          <button type="button" aria-pressed={selected === index} onClick={() => onSelect(index)}
            className={cn('grid w-full cursor-pointer grid-cols-[7.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-transparent px-2.5 py-2 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring',
              selected === index && 'border-primary bg-best')}>
            <span className="grid">
              <span className="flex items-center gap-1.5 text-sm font-semibold">{IV_CLASSES[index].name}{mine === index && <Badge className="h-4.5 px-1.5 text-[10px]">Seu</Badge>}</span>
              <span className="text-xs text-muted-foreground tabular-nums">{classRange(index)}</span>
            </span>
            <span className="relative h-5" aria-hidden title={`Faixa comum: ${rangeText(item.low, item.high, currency)}`}>
              <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
              <span className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-primary/30" style={{ left: `${at(item.low)}%`, width: `${at(item.high) - at(item.low)}%` }} />
              <span className="absolute top-1/2 size-3 -translate-1/2 rounded-full border-2 border-card bg-primary" style={{ left: `${at(item.median)}%` }} />
            </span>
            <span className="grid min-w-24 justify-items-end">
              <PriceValue value={item.median} currency={currency} end />
              <span className={cn('text-xs tabular-nums', item.count < ENOUGH ? 'font-medium text-mid' : 'text-muted-foreground')}>{item.count < ENOUGH && 'só '}{plural(item.count, 'venda', 'vendas')}</span>
            </span>
          </button>
        </li>
      )).reverse()}
    </ul>
  );
}

/** The same suggestion the userscript shows in the sell screen, for the IV chosen here. */
function Estimator({ row, shiny, form, sales, currency, iv, setIv }: {
  row: PriceRow; shiny: boolean; form: string; sales: Sale[]; currency: Currency; iv: number; setIv: (iv: number) => void;
}) {
  const result = priceEstimate({ dex: row.dex, form, shiny, boost: 0, star: 0, iv }, sales, currency) as (Summary & { ivGap: number; latest: number }) | null;
  return (
    <section className="grid gap-4 rounded-xl bg-best p-4" aria-label="Quanto vale o seu">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="grid gap-2">
          <h3 className="font-semibold">Quanto vale o seu?</h3>
          <div className="flex items-center gap-3">
            <NumberInput id="price-iv" label="IV total" value={iv} min={0} max={IV_MAX} onChange={setIv} inputClassName="w-20 bg-card text-base font-semibold" selectOnFocus />
            <input type="range" min={0} max={IV_MAX} value={iv} aria-label="IV total" onChange={event => setIv(Number(event.target.value))} className="mt-5 h-9 min-w-0 flex-1 cursor-pointer accent-primary" />
          </div>
        </div>
        <p className="grid sm:min-w-44 sm:justify-items-end" aria-live="polite">
          <span className="text-xs font-medium text-muted-foreground">Vendido por cerca de</span>
          {result ? <PriceValue value={result.median} currency={currency} big className="text-3xl sm:justify-items-end" /> : <span className="text-3xl font-extrabold">Sem vendas</span>}
          {result && result.count > 1 && <span className="text-sm text-muted-foreground tabular-nums">{rangeText(result.low, result.high, currency)}</span>}
        </p>
      </div>
      <p className="text-xs text-muted-foreground tabular-nums">
        {result ? (
          <>
            {result.count < ENOUGH && <b className="text-mid">Poucas vendas, use só como referência. </b>}
            Baseado em {plural(result.count, 'venda', 'vendas')} com IV {Math.max(0, iv - result.ivGap)} a {Math.min(IV_MAX, iv + result.ivGap)}, a última {timeAgo(result.latest * 1000)}.
          </>
        ) : 'Nenhuma venda com IV próximo deste.'}
      </p>
    </section>
  );
}
