import { useState } from 'react';
import { EmptyState } from '@/components/form-controls';
import { Sprite } from '@/components/sprite';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { integer, plural, timeAgo } from '@/lib/format';
import { artUrl } from '@/lib/sprites';
import { IV_CLASSES, IV_MAX, TIER_1, classOf, keyOf, variantOf, type Deal } from './data';
import { PriceValue } from './GemPrice';
import type { OpenPrice } from './PriceDetail';

const HOW = 'No jogo, abra as ofertas de Pokémon no Mercado. Cada anúncio que aparece na tela é conferido, e os baratos ganham um selo verde lá também.';

/** Ads the player saw in the market that cost much less than similar Pokémon were sold for. */
export function DealsView({ deals, hidden, seen, compared, onReset, onOpen }: { deals: Deal[]; hidden: number; seen: number; compared: number; onReset: () => void; onOpen: (open: OpenPrice) => void }) {
  const [all, setAll] = useState(false);
  const best = deals.filter(({ ask }) => ask.shiny || classOf(ask.iv) >= TIER_1);
  const list = all ? deals : best;
  const show = ({ ask, currency }: Deal) => onOpen({ key: keyOf(ask), variant: variantOf(ask), iv: ask.iv, currency });
  if (!seen) return <EmptyState message={`Nenhum anúncio visto nos últimos 2 dias. ${HOW}`} />;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground tabular-nums" role="status">
          <b className="text-foreground">{plural(list.length, 'oferta barata', 'ofertas baratas')}</b> · {plural(seen, 'anúncio visto', 'anúncios vistos')}
          {seen > compared && ` · ${integer.format(seen - compared)} sem vendas parecidas para comparar`}
        </p>
        <ToggleGroup type="single" variant="outline" size="sm" value={all ? 'all' : 'best'} aria-label="Quais ofertas" onValueChange={value => value && setAll(value === 'all')}>
          <ToggleGroupItem value="best" className="px-3">Tier 1 e Shiny</ToggleGroupItem>
          <ToggleGroupItem value="all" className="px-3">Todas</ToggleGroupItem>
        </ToggleGroup>
      </div>
      {!list.length ? (
        deals.length
          ? <EmptyState message="Nenhuma oferta barata de Tier 1 ou Shiny." actionLabel={`Ver as outras ${integer.format(deals.length)}`} onAction={() => setAll(true)} />
          : hidden ? <EmptyState message="Nenhuma oferta barata com esses filtros." onAction={onReset} />
          : <EmptyState message={`Nenhum dos anúncios vistos está bem abaixo do preço. ${HOW}`} />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow><TableHead className="pl-4">Pokémon</TableHead><TableHead className="text-right">Abaixo</TableHead><TableHead className="text-right">Anúncio</TableHead><TableHead className="text-right">Preço típico</TableHead><TableHead className="pr-4 text-right">Visto</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {list.map(deal => (
                  <TableRow key={deal.ask.id} className="cursor-pointer" onClick={() => show(deal)}>
                    <TableCell className="pl-4"><Who deal={deal} button /></TableCell>
                    <TableCell className="text-right"><Off deal={deal} /></TableCell>
                    <TableCell className="text-right"><PriceValue value={deal.asked} currency={deal.currency} end className="text-[15px]" /></TableCell>
                    <TableCell className="text-right"><Normal deal={deal} end /></TableCell>
                    <TableCell className="pr-4 text-right text-muted-foreground tabular-nums">{timeAgo(deal.ask.at * 1000)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="grid gap-2 md:hidden">
            {list.map(deal => (
              <li key={deal.ask.id}>
                <button type="button" onClick={() => show(deal)} className="grid w-full grid-cols-1 gap-2.5 rounded-xl border bg-card p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="flex items-center justify-between gap-2"><Who deal={deal} /><span className="grid justify-items-end gap-1"><Off deal={deal} /><span className="text-xs text-muted-foreground">visto {timeAgo(deal.ask.at * 1000)}</span></span></span>
                  <span className="grid grid-cols-2 gap-x-3 border-t pt-2.5">
                    <span className="grid content-start"><span className="text-xs text-muted-foreground">Anúncio</span><PriceValue value={deal.asked} currency={deal.currency} className="text-[15px]" /></span>
                    <span className="grid content-start"><span className="text-xs text-muted-foreground">Preço típico</span><Normal deal={deal} /></span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Off({ deal }: { deal: Deal }) {
  return <Badge className="bg-ok text-sm font-extrabold text-background tabular-nums">−{Math.round(deal.off * 100)}%</Badge>;
}

function Who({ deal: { ask, id, name }, button = false }: { deal: Deal; button?: boolean }) {
  const Name = button ? 'button' : 'span';
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Sprite src={artUrl(id, ask.shiny)} size={44} className="rounded-lg bg-muted/60" />
      <span className="grid justify-items-start">
        <Name {...(button ? { type: 'button' as const } : {})} className="rounded text-left text-[15px] font-bold whitespace-normal outline-none focus-visible:ring-2 focus-visible:ring-ring">{ask.shiny && '✨ '}{name}{ask.boost > 0 && ` +${ask.boost}`}{ask.star > 0 && ` ★${ask.star}`}</Name>
        <span className="text-xs text-muted-foreground tabular-nums">{IV_CLASSES[classOf(ask.iv)].name}{ask.iv < IV_MAX && ` · IV ${ask.iv}`}{ask.level > 0 && ` · Nv. ${ask.level}`}</span>
      </span>
    </span>
  );
}

function Normal({ deal, end = false }: { deal: Deal; end?: boolean }) {
  return (
    <span className={end ? 'inline-grid justify-items-end' : 'grid justify-items-start'}>
      <PriceValue value={deal.median} currency={deal.currency} end={end} className="text-[15px]" />
      <span className="text-xs text-muted-foreground tabular-nums">{plural(deal.count, 'venda', 'vendas')}</span>
    </span>
  );
}
