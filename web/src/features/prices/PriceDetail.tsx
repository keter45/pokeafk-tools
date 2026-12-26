import { useState } from 'react';
import { NumberInput } from '@/components/form-controls';
import { Sprite } from '@/components/sprite';
import { TypeBadge } from '@/components/type-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { plural, timeAgo } from '@/lib/format';
import { artUrl } from '@/lib/sprites';
import { priceEstimate } from '../../../../modelo/precos.mjs';
import { ENOUGH, IV_MAX, askedOf, keyOf, priceText, summaryOf, valueOf, type Currency, type PriceRow, type Sale, type Summary } from './data';
import { PriceChart } from './PriceChart';

const PAGE = 30;
const date = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });

export function PriceDetail({ row, sales, asks, currency, filterNote, onClose }: {
  row: PriceRow | null; sales: Sale[]; asks: Sale[]; currency: Currency; filterNote: string; onClose: () => void;
}) {
  return (
    <Sheet open={!!row} onOpenChange={open => { if (!open) onClose(); }}>
      {/* Focus on the panel, not on the IV field: on phones the keyboard would cover the prices. */}
      <SheetContent className="w-full gap-0 overflow-y-auto outline-none sm:max-w-xl"
        onOpenAutoFocus={event => { event.preventDefault(); (event.currentTarget as HTMLElement).focus(); }}>
        {row && <Detail key={row.key} row={row} sales={sales} asks={asks} currency={currency} filterNote={filterNote} />}
      </SheetContent>
    </Sheet>
  );
}

function Detail({ row, sales, asks, currency, filterNote }: { row: PriceRow; sales: Sale[]; asks: Sale[]; currency: Currency; filterNote: string }) {
  const [shown, setShown] = useState(PAGE);
  const seen = asks.filter(ask => keyOf(ask) === row.key && askedOf(ask, currency));
  const asked = summaryOf(seen.map(ask => askedOf(ask, currency)));
  const cheapest = Math.min(...seen.map(ask => askedOf(ask, currency)));
  return (
    <>
      <SheetHeader className="border-b pr-12">
        <div className="flex items-center gap-3">
          <Sprite src={artUrl(row.id, row.shiny)} size={80} className="rounded-xl bg-muted/60" />
          <div className="grid gap-1.5">
            <SheetTitle className="flex flex-wrap items-center gap-2 text-xl">{row.name} <Marks row={row} /></SheetTitle>
            <div className="flex flex-wrap gap-1">{row.types.map(type => <TypeBadge key={type} type={type} />)}</div>
            <SheetDescription>{plural(row.count, 'venda', 'vendas')} · última {timeAgo(row.latest * 1000)}{filterNote && ` · ${filterNote}`}</SheetDescription>
          </div>
        </div>
      </SheetHeader>
      <div className="grid grid-cols-1 gap-6 p-4">
        {!row.refined && <Estimator row={row} sales={sales} currency={currency} />}
        <section className="grid grid-cols-1 gap-2">
          <h3 className="font-semibold">Vendas por data</h3>
          <PriceChart sales={row.sales} currency={currency} median={row.median} />
        </section>
        {asked && (
          <p className="rounded-lg border px-3 py-2 text-sm">
            <span className="font-semibold">Anúncios que você viu:</span> a partir de <b className="tabular-nums">{priceText(cheapest, currency)}</b>
            <span className="text-muted-foreground"> · {plural(asked.count, 'anúncio', 'anúncios')}, visto {timeAgo(Math.max(...seen.map(ask => ask.at)) * 1000)}. É preço pedido, não vendido.</span>
          </p>
        )}
        <section className="grid grid-cols-1 gap-2">
          <h3 className="font-semibold">Todas as vendas</h3>
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader className="bg-muted/50"><TableRow><TableHead>Preço</TableHead><TableHead>IV</TableHead><TableHead>Nível</TableHead><TableHead className="text-right">Data</TableHead></TableRow></TableHeader>
              <TableBody>
                {row.sales.slice(0, shown).map(sale => (
                  <TableRow key={sale.id}>
                    <TableCell className="font-semibold tabular-nums">{priceText(valueOf(sale, currency), currency)}</TableCell>
                    <TableCell className="tabular-nums" title={sale.ivs ? `HP, Atq, Def, Atq. Esp., Def. Esp., Vel: ${sale.ivs.join(', ')}` : undefined}>
                      {sale.iv}
                      {sale.boost > 0 && <Badge variant="secondary" className="ml-1.5">+{sale.boost}</Badge>}
                      {sale.star > 0 && <Badge variant="secondary" className="ml-1.5">Star {sale.star}</Badge>}
                    </TableCell>
                    <TableCell className="tabular-nums">{sale.level || '—'}</TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">{date.format(sale.at * 1000)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {row.count > shown && <Button variant="outline" size="sm" className="justify-self-center" onClick={() => setShown(shown + PAGE)}>Mostrar mais</Button>}
        </section>
      </div>
    </>
  );
}

export function Marks({ row }: { row: PriceRow }) {
  return (
    <>
      {row.shiny && <Badge variant="outline" className="border-shiny/50 text-shiny">✨ Shiny</Badge>}
      {row.refined && <Badge variant="secondary">Com Boost ou Star Sign</Badge>}
    </>
  );
}

/** The same suggestion the userscript shows in the sell screen, for an IV typed here. */
function Estimator({ row, sales, currency }: { row: PriceRow; sales: Sale[]; currency: Currency }) {
  const [iv, setIv] = useState(() => row.sales[0].iv);
  const target = { dex: row.dex, form: row.sales[0].form, shiny: row.shiny, boost: 0, star: 0, iv };
  const result = priceEstimate(target, sales, currency) as (Summary & { ivGap: number; days: number; latest: number }) | null;
  return (
    <section className="grid gap-3 rounded-xl bg-best p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <NumberInput id="price-iv" label="IV total do seu Pokémon" value={iv} min={0} max={IV_MAX} onChange={setIv} inputClassName="w-28 bg-card" selectOnFocus />
        <div className="text-right">
          <p className="text-xs font-medium text-muted-foreground">Preço de vendas parecidas</p>
          <p className="text-2xl font-bold tabular-nums">{result ? priceText(result.median, currency) : '—'}</p>
        </div>
      </div>
      <p className="text-xs text-muted-foreground tabular-nums">
        {result ? (
          <>
            {result.count < ENOUGH && <b className="text-mid">Poucas vendas · </b>}
            {result.count > 1 && `${priceText(result.low, currency)} a ${priceText(result.high, currency)} · `}
            {plural(result.count, 'venda', 'vendas')} com IV {Math.max(0, iv - result.ivGap)} a {Math.min(IV_MAX, iv + result.ivGap)} · última {timeAgo(result.latest * 1000)}
          </>
        ) : 'Nenhuma venda com IV próximo.'}
      </p>
    </section>
  );
}
