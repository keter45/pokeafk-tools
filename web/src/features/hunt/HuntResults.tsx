import { Fragment, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUpDown, ChevronDown, Sparkles } from 'lucide-react';
import { displayLevel } from '../../../../modelo/hunt-sim.mjs';
import { MetricBar as BaseMetricBar } from '@/components/form-controls';
import { InfoTip, TipBody } from '@/components/info-tip';
import { MoveChip } from '@/components/move-chip';
import { Sprite } from '@/components/sprite';
import { TierBadge } from '@/components/tier-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { decimal, hoursText, integer, percent as pct } from '@/lib/format';
import { shortNumber } from '@/lib/pokemon';
import { artUrl, iconUrl } from '@/lib/sprites';
import { cn } from '@/lib/utils';
import { REGIONS } from '../farms/data';
import { GOLD_TEXT } from '../farms/parts';
import { goldHourText, shinyPriceText, shinyValueLines, type ShinyPrices } from '../prices/shiny';
import { HUNT, huntMoveByName } from './data';
import { MoveUsageList } from './MoveUsageList';
import { MAX_HITS, hitsLines, hitsText, hurtLines, hurtText, moveUseEntries, placeOf, riskWhy, totalGold, type HuntResult, type HuntShinies, type PricedShiny, type Ranked, type ShinyFarm } from './results';
import type { HuntSort } from './state';

function ShinyTip({ farm, prices }: { farm: ShinyFarm; prices: ShinyPrices }) {
  const final = farm.final;
  return (
    <TipBody title={'Shiny de ' + farm.name + ' · linha ' + farm.tier} lines={[
      final ? [(String(final.id) !== String(farm.dex) ? 'Evolui para ' : '') + final.name, 'Geral ' + final.general + ' · Hunt ' + final.pve + ' · Comp ' + final.pvp] : '',
      ['Aparece', '1 a cada ~' + decimal.format(farm.hours) + ' h (' + decimal.format(farm.share) + '% dos encontros)'],
      farm.catchHours ? ['Captura', hoursText(farm.catchHours) + ' · ~' + integer.format(farm.afk ?? 0) + ' AFK Balls'] : '',
      ...shinyValueLines(prices, farm.dex, farm.catchHours),
    ]} />
  );
}
const OtherTip = ({ shiny, prices }: { shiny: PricedShiny; prices: ShinyPrices }) => (
  <TipBody title={'Shiny de ' + shiny.name} lines={[['Captura', hoursText(shiny.catchHours)], ...shinyValueLines(prices, shiny.dex, shiny.catchHours)]} />
);

/** "✨ S Larvitar ₽45 mi ~120 h": the S/A shinies of the hunt and the ones that sell for more than most; at most "max", the rest as "+N". */
export function ShinyLine({ shiny, max, prices }: { shiny: HuntShinies; max: number; prices: ShinyPrices }) {
  const items = [
    ...shiny.list.map(farm => ({ dex: farm.dex, name: farm.name, tier: farm.tier as 'S' | 'A' | null, hours: farm.catchHours, tip: <ShinyTip key={farm.dex} farm={farm} prices={prices} /> })),
    ...shiny.others.map(other => ({ dex: other.dex, name: other.name, tier: null, hours: other.catchHours as number | null, tip: <OtherTip key={other.dex} shiny={other} prices={prices} /> })),
  ];
  if (!items.length) return null;
  return (
    <span className="flex flex-wrap items-center gap-1">
      <Sparkles className="size-3.5 shrink-0 text-shiny" aria-label="Shinies que valem a pena" />
      {items.slice(0, max).map(item => {
        const price = prices.priceOf(item.dex);
        return (
          <InfoTip key={item.dex} content={item.tip}>
            <button type="button" className={cn('inline-flex items-center gap-1 rounded-full bg-shiny/10 py-0.5 pr-2 text-xs font-medium ring-1 ring-shiny/30', item.tier ? 'pl-0.5' : 'pl-2')}>
              {item.tier && <TierBadge tier={item.tier} className="h-4 min-w-4 px-1 text-[10px]" />}
              {item.name}
              {price && <span className={cn('tabular-nums', price.few ? 'text-muted-foreground italic' : 'font-bold ' + GOLD_TEXT)}>{shinyPriceText(price)}</span>}
              {item.hours && <span className="text-muted-foreground tabular-nums">{hoursText(item.hours)}</span>}
            </button>
          </InfoTip>
        );
      })}
      {items.length > max && (
        <InfoTip content={<div className="grid gap-3">{items.slice(max).map(item => item.tip)}</div>}>
          <button type="button" className="rounded-full px-1.5 text-xs text-muted-foreground ring-1 ring-border">+{items.length - max}</button>
        </InfoTip>
      )}
    </span>
  );
}

const lossTone = (row: Ranked, maxLoss: number) => (row.dies || !(row.lossMinute <= maxLoss + 1e-9) ? 'text-destructive'
  : row.lossMinute >= maxLoss * 0.6 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400');

export function HitsValue({ row }: { row: Ranked }) {
  return (
    <InfoTip content={<TipBody title="Golpes até cair" lines={[...hitsLines(row), 'Com selvagens chegando sem parar']} />}>
      <button type="button" className={cn('font-semibold tabular-nums underline decoration-dotted underline-offset-4', !row.fewHits && 'text-destructive')}>{hitsText(row)}</button>
    </InfoTip>
  );
}
export function LossValue({ row, maxLoss }: { row: Ranked; maxLoss: number }) {
  return (
    <InfoTip content={<TipBody title="Vida perdida por minuto" lines={hurtLines(row)} />}>
      <button type="button" className={cn('font-semibold tabular-nums underline decoration-dotted underline-offset-4', lossTone(row, maxLoss))}>{hurtText(row)}</button>
    </InfoTip>
  );
}
export function GoldValue({ row, dropBonus, bold }: { row: Ranked; dropBonus: number; bold?: boolean }) {
  const loot = Math.round(row.netGoldHour);
  const net = Math.round(totalGold(row));
  const sign = net < 0 ? '−' : '';
  const potionCost = Math.round(row.potionCostHour);
  const lines: ([string, string] | string)[] = [
    ['Loot + capturas', '₽' + integer.format(Math.round(row.goldHour)) + '/h'],
    potionCost > 0
      ? [row.potionName || 'Poções', '−₽' + integer.format(potionCost) + '/h (≈ ' + integer.format(Math.round(row.potionsHour)) + '/h)']
      : ['Poções', '₽0/h'],
    ['Saldo líquido', (loot < 0 ? '−' : '') + '₽' + integer.format(Math.abs(loot)) + '/h'],
    row.shiny.gold ? ['Vendendo os shinies', goldHourText(row.shiny.gold) + ' em média, com AFK Ball e VIP'] : '',
    dropBonus > 0 ? ['Bônus de Drop', '+' + integer.format(dropBonus) + '% no loot'] : 'Sem Bônus de Drop · venda ao balconista com VIP',
  ];
  return (
    <InfoTip content={<TipBody title={sign + '₽' + integer.format(Math.abs(net)) + ' líquidos por hora'} lines={lines} />}>
      <button type="button" className={cn('tabular-nums underline decoration-dotted underline-offset-4', bold && 'font-bold', net < 0 && 'text-destructive')}>
        {sign}~₽{shortNumber(Math.abs(net))}
        {row.shiny.gold >= 500 && <span className={cn('block text-[11px] leading-tight font-medium no-underline', GOLD_TEXT)}>✨ ₽{shortNumber(row.shiny.gold)}<span className="sr-only"> por hora vem dos shinies</span></span>}
      </button>
    </InfoTip>
  );
}

function MetricBar({ value, max, tone }: { value: number; max: number; tone: 'xp' | 'gold' }) {
  if (!(max > 0) || !(value > 0)) return null;
  return <BaseMetricBar ratio={Math.max(0.04, value / max)} className="mt-1" barClassName={tone === 'gold' ? 'bg-amber-500/80' : 'bg-primary/80'} />;
}

// ---------- Highlights ----------
const PICK_TONES: Record<string, string> = {
  xp: 'bg-primary text-primary-foreground', gold: 'bg-amber-500 text-black', shiny: 'bg-shiny text-black', safe: 'bg-emerald-600 text-white', game: 'bg-muted text-foreground', league: 'bg-sky-600 text-white',
};
function PickCard({ tone, title, row, why, maxLoss, dropBonus, prices }: { prices: ShinyPrices; tone: string; title: string; row: Ranked; why: string; maxLoss: number; dropBonus: number }) {
  const place = placeOf(row.hunt, REGIONS);
  const moveKey = row.move ? huntMoveByName.get(row.move) : undefined;
  const moveObj = moveKey ? HUNT.moves[moveKey] : undefined;
  return (
    <article className="grid content-start gap-3 rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-bold', PICK_TONES[tone])}>{title}</span>
        <Sprite src={artUrl(row.hunt.main, false)} size={56} className="-my-2 -mr-1" />
      </div>
      <div className="-mt-4 grid min-w-0 gap-0.5">
        <h3 className="truncate text-base font-bold">{place.title}</h3>
        <p className="truncate text-xs text-muted-foreground tabular-nums">{place.sub} · Nv. {displayLevel(row.hunt.region, row.hunt.recLv)}</p>
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">XP/h</dt>
          <dd className={cn('leading-tight font-bold tabular-nums', tone === 'xp' || tone === 'shiny' || tone === 'league' ? 'text-lg text-foreground' : 'text-base')}>~{shortNumber(row.xpHour)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">₽/h líquido</dt>
          <dd className={cn('leading-tight font-bold tabular-nums', tone === 'gold' ? 'text-lg text-amber-600 dark:text-amber-400' : 'text-base')}><GoldValue row={row} dropBonus={dropBonus} bold /></dd>
        </div>
        <div><dt className="text-xs text-muted-foreground">Golpes/abate</dt><dd><HitsValue row={row} /></dd></div>
        <div><dt className="text-xs text-muted-foreground">Vida/min</dt><dd className={cn(tone === 'safe' && 'text-base')}><LossValue row={row} maxLoss={maxLoss} /></dd></div>
      </dl>
      {moveObj && (
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground">Melhor golpe</span>
          <MoveChip name={moveObj.name} type={moveObj.type} className="h-5 px-1.5 text-[11px]" />
        </div>
      )}
      {why && <p className="text-xs text-pretty text-muted-foreground">{why}</p>}
      <ShinyLine shiny={row.shiny} max={2} prices={prices} />
    </article>
  );
}

export function Picks({ result, maxLoss, dropBonus, prices }: { prices: ShinyPrices; result: HuntResult; maxLoss: number; dropBonus: number }) {
  const { best, bestGold, mixed, safest, game, picked, rows } = result;
  if (!best) {
    const fewHits = rows.filter(row => row.fewHits);
    const text = !rows.length ? 'Nenhuma hunt com esses filtros.'
      : fewHits.length ? 'Toda hunt de até ' + MAX_HITS + ' golpes/abate tira vida demais (mínimo: ' + hurtText([...fewHits].sort((a, b) => a.lossMinute - b.lossMinute)[0]) + '/min). Aceite mais vida perdida, troque um golpe ou suba de nível.'
      : 'Nenhuma hunt derruba em até ' + MAX_HITS + ' golpes (mais perto: ' + hitsText([...rows].sort((a, b) => a.hits - b.hits)[0]) + '). Troque um golpe ou suba de nível.';
    return <p className="flex gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-pretty"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />{text}</p>;
  }
  const bestWhy = game && game !== best
    ? (best.xpHour >= game.xpHour ? '+' + integer.format(Math.round((best.xpHour / game.xpHour - 1) * 100)) + '% de XP sobre a sugestão do jogo.' : 'A do jogo ' + riskWhy(game, maxLoss) + '.')
    : 'Mesma escolha sugerida pelo jogo.';
  const cards = [
    picked && picked !== best && { tone: 'league', title: 'Guia da Liga', row: picked, why: picked.ok ? 'Rota planejada.' : 'Não recomendada: ' + riskWhy(picked, maxLoss) + '.' },
    { tone: 'xp', title: 'Mais XP', row: best, why: bestWhy },
    bestGold && { tone: 'gold', title: 'Mais ₽/h', row: bestGold, why: bestGold.shiny.gold ? 'Loot e capturas, menos as poções, mais a venda dos shinies.' : 'Maior saldo líquido (' + (bestGold.potionName || 'poções') + ' descontadas).' },
    mixed && { tone: 'shiny', title: 'XP + shiny', row: mixed, why: integer.format(Math.round(mixed.xpHour / best.xpHour * 100)) + '% da melhor XP com ' + (mixed.shiny.list.length ? 'shiny S/A' : 'shiny') + (mixed.shiny.gold ? ' (' + goldHourText(mixed.shiny.gold) + ').' : '.') },
    safest && safest !== best && { tone: 'safe', title: 'Mais segura', row: safest, why: 'Menor dano com pelo menos 50% da melhor XP.' },
    game && game !== best && { tone: 'game', title: 'Jogo sugere', row: game, why: game.ok ? 'Filtro do jogo (selvagens −20 níveis).' : 'Não recomendada: ' + riskWhy(game, maxLoss) + '.' },
  ].filter((card): card is { tone: string; title: string; row: Ranked; why: string } => Boolean(card));
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3">
      {cards.map(card => <PickCard key={card.title} {...card} maxLoss={maxLoss} dropBonus={dropBonus} prices={prices} />)}
    </div>
  );
}

// ---------- Expandable row breakdown (NN/g progressive disclosure) ----------
function HuntDetails({ row, dropBonus }: { row: Ranked; dropBonus: number }) {
  const species = [...row.bySpecies].filter(one => one.share >= 0.01).sort((a, b) => b.share - a.share);
  const usesEntries = moveUseEntries(row.moveUses);
  const net = Math.round(row.netGoldHour);
  const netSign = net < 0 ? '−' : '';
  const potionCost = Math.round(row.potionCostHour);
  return (
    <div className="grid gap-4 rounded-lg bg-muted/35 p-3 text-xs sm:grid-cols-3">
      <div className="grid content-start gap-2">
        <p className="font-semibold text-muted-foreground uppercase tracking-wide text-[11px]">Selvagens da hunt</p>
        <ul className="grid gap-1.5">
          {species.map(one => {
            const sp = HUNT.species[one.dex];
            if (!sp) return null;
            return (
              <li key={one.dex} className="flex items-center gap-2">
                <img src={iconUrl(one.dex)} alt="" width={32} height={24} loading="lazy" className="pixel shrink-0" />
                <span className="min-w-0 flex-1 truncate font-medium">{sp.name} <span className="text-muted-foreground tabular-nums">Nv. {one.level}</span></span>
                <span className="text-muted-foreground tabular-nums">{Math.round(one.share * 100)}%</span>
                <span className={cn('font-semibold tabular-nums', one.hits > MAX_HITS + 0.05 && 'text-destructive')}>
                  {Number.isFinite(one.hits) ? decimal.format(Math.round(one.hits * 10) / 10) : '—'} g
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="grid content-start gap-2">
        <p className="font-semibold text-muted-foreground uppercase tracking-wide text-[11px]">Ritmo e golpes usados</p>
        <dl className="grid grid-cols-3 gap-2 rounded-md bg-background/60 p-2 tabular-nums">
          <div><dt className="text-[10px] text-muted-foreground">Abates/h</dt><dd className="font-bold">~{shortNumber(row.killsHour)}</dd></div>
          <div><dt className="text-[10px] text-muted-foreground">Por abate</dt><dd className="font-bold">{decimal.format(Math.round(row.perKill * 10) / 10)} s</dd></div>
          <div><dt className="text-[10px] text-muted-foreground">De pé juntos</dt><dd className="font-bold">~{Math.round(row.standing ?? row.pack)} selv.</dd></div>
        </dl>
        {usesEntries.length > 0 ? (
          <MoveUsageList entries={usesEntries} />
        ) : row.move ? (
          <p className="text-muted-foreground">Melhor golpe: <b className="text-foreground">{row.move}</b></p>
        ) : null}
      </div>

      <div className="grid content-start gap-2">
        <p className="font-semibold text-muted-foreground uppercase tracking-wide text-[11px]">Economia e cura</p>
        <dl className="grid gap-1 tabular-nums">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Loot + capturas{dropBonus > 0 ? ' (+' + integer.format(dropBonus) + '% Drop)' : ''}</dt>
            <dd className="font-medium">₽{integer.format(Math.round(row.goldHour))}/h</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">{row.potionName || 'Poções'}{row.potionsHour >= 0.5 ? ' (≈ ' + integer.format(Math.round(row.potionsHour)) + '/h)' : ''}</dt>
            <dd className={cn('font-medium', potionCost > 0 && 'text-destructive')}>{potionCost > 0 ? '−₽' + integer.format(potionCost) + '/h' : '₽0/h'}</dd>
          </div>
          <div className="flex justify-between gap-2 border-t pt-1">
            <dt className="font-semibold">Saldo líquido</dt>
            <dd className={cn('font-bold', net < 0 ? 'text-destructive' : 'text-emerald-600 dark:text-emerald-400')}>{netSign}₽{integer.format(Math.abs(net))}/h</dd>
          </div>
          {row.shiny.gold > 0 && (
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Venda dos shinies (média)</dt>
              <dd className={cn('font-medium', GOLD_TEXT)}>+{goldHourText(row.shiny.gold)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-2 pt-1 text-muted-foreground">
            <dt>Vida lutando / esperando</dt>
            <dd>{Number.isFinite(row.hurtMinute) ? pct(row.hurtMinute) + ' / +' + pct(row.regenMinute) + '/min' : '—'}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

// ---------- All hunts ----------
function HuntName({ row, maxLoss, expanded, isTarget, prices, onToggle }: { prices: ShinyPrices; row: Ranked; maxLoss: number; expanded: boolean; isTarget?: boolean; onToggle: () => void }) {
  const place = placeOf(row.hunt, REGIONS);
  return (
    <div className="flex min-w-0 items-start gap-2">
      <button type="button" onClick={onToggle} aria-expanded={expanded} aria-label={(expanded ? 'Recolher ' : 'Detalhar ') + place.title}
        className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground active:scale-[0.96] transition-transform">
        <ChevronDown className={cn('size-4 transition-transform duration-150', expanded && 'rotate-180')} aria-hidden />
      </button>
      <img src={iconUrl(row.hunt.main)} alt="" width={40} height={30} loading="lazy" className="pixel -my-0.5 shrink-0" />
      <div className="grid min-w-0 gap-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <button type="button" onClick={onToggle} className="truncate text-left font-bold hover:underline">{place.title}</button>
          {isTarget && <Badge className="h-5 bg-primary px-1.5 text-[11px] text-primary-foreground">alvo</Badge>}
          {row.gameWouldShow && <Badge variant="secondary" className="h-5 px-1.5 text-[11px]">jogo sugere</Badge>}
        </p>
        <p className="truncate text-xs text-muted-foreground">{place.sub} · selvagens até Nv. {row.maxWild}</p>
        {!row.ok && <p className="flex items-center gap-1 text-xs text-destructive"><AlertTriangle className="size-3.5 shrink-0" aria-hidden />{riskWhy(row, maxLoss)}</p>}
        <ShinyLine shiny={row.shiny} max={2} prices={prices} />
      </div>
    </div>
  );
}
const levelText = (row: Ranked) => displayLevel(row.hunt.region, row.hunt.recLv) + (row.gap > 0 ? ' (+' + row.gap + ')' : '');

function SortHead({ label, sortKey, current, onSort, className }: {
  label: string; sortKey: HuntSort; current: HuntSort; onSort: (sort: HuntSort) => void; className?: string;
}) {
  const active = current === sortKey;
  return (
    <TableHead aria-sort={active ? 'descending' : 'none'} className={cn('text-right', className)}>
      <button type="button" onClick={() => onSort(sortKey)}
        className={cn('inline-flex items-center gap-1 font-semibold hover:text-foreground transition-colors', active ? 'text-foreground' : 'text-muted-foreground')}>
        {label}
        {active ? <ArrowDown className="size-3.5" aria-hidden /> : <ArrowUpDown className="size-3 opacity-50" aria-hidden />}
      </button>
    </TableHead>
  );
}

export function HuntTable({ result, shown, maxLoss, dropBonus, prices, sort, highlightHuntId, onSort, onMore }: {
  result: HuntResult; prices: ShinyPrices; shown: number; maxLoss: number; dropBonus: number; sort: HuntSort; highlightHuntId?: string; onSort: (sort: HuntSort) => void; onMore: () => void;
}) {
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const toggle = (id: string) => setOpen(current => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const rows = result.rows.slice(0, shown);
  const firstRisky = rows.findIndex(row => !row.ok);
  const sepText = 'Não recomendadas: pedem mais de ' + MAX_HITS + ' golpes por abate ou tiram mais vida do que ' + (Number.isFinite(maxLoss) ? pct(maxLoss) + ' por minuto.' : 'as poções curam.');
  const more = result.rows.length - shown;
  const xpFocus = sort === 'xp' || sort === 'shiny';
  const goldFocus = sort === 'gold';

  return (
    <section aria-labelledby="hunt-all" className="grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="hunt-all" className="text-base font-bold">Comparação das hunts</h2>
        <p className="text-xs text-muted-foreground">Clique numa hunt para ver selvagens, golpes usados e custo das poções.</p>
      </div>
      {/* Desktop: 6 scannable columns + expandable row breakdown (Baymard + NN/g). */}
      <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <TableHead className="w-[44%]">Hunt</TableHead>
              <TableHead className="text-right">Nv.</TableHead>
              <SortHead label="XP/h" sortKey="xp" current={sort} onSort={onSort} className="w-[15%]" />
              <SortHead label="₽/h líq." sortKey="gold" current={sort} onSort={onSort} className="w-[15%]" />
              <SortHead label="Golpes" sortKey="fast" current={sort} onSort={onSort} />
              <SortHead label="Vida/min" sortKey="safe" current={sort} onSort={onSort} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => {
              const expanded = open.has(row.hunt.id);
              return (
                <Fragment key={row.hunt.id}>
                  {index === firstRisky && (
                    <TableRow className="hover:bg-transparent"><TableCell colSpan={6} className="bg-destructive/5 text-xs font-medium whitespace-normal text-destructive">{sepText}</TableCell></TableRow>
                  )}
                  <TableRow className={cn('align-top', !row.ok && 'opacity-75', expanded && 'bg-muted/25', highlightHuntId === row.hunt.id && 'bg-primary/5')}>
                    <TableCell className="whitespace-normal"><HuntName prices={prices} row={row} maxLoss={maxLoss} expanded={expanded} isTarget={highlightHuntId === row.hunt.id} onToggle={() => toggle(row.hunt.id)} /></TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{levelText(row)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      <span className={cn(xpFocus ? 'font-bold text-foreground' : 'font-medium')}>~{shortNumber(row.xpHour)}</span>
                      {row.ok && <MetricBar value={row.xpHour} max={result.maxXp} tone="xp" />}
                    </TableCell>
                    <TableCell className="text-right">
                      <GoldValue row={row} dropBonus={dropBonus} bold={goldFocus} />
                      {row.ok && goldFocus && <MetricBar value={totalGold(row)} max={result.maxGold} tone="gold" />}
                    </TableCell>
                    <TableCell className="text-right"><HitsValue row={row} /></TableCell>
                    <TableCell className="text-right"><LossValue row={row} maxLoss={maxLoss} /></TableCell>
                  </TableRow>
                  {expanded && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={6} className="p-2 pt-0 whitespace-normal">
                        <HuntDetails row={row} dropBonus={dropBonus} />
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {/* Phone: one card per hunt, primary metric first + expandable breakdown. */}
      <div className="grid gap-2 md:hidden">
        {rows.map((row, index) => {
          const expanded = open.has(row.hunt.id);
          return (
            <Fragment key={row.hunt.id}>
              {index === firstRisky && <p className="rounded-lg bg-destructive/5 px-3 py-2 text-xs font-medium text-destructive">{sepText}</p>}
              <article className={cn('grid gap-3 rounded-xl border bg-card p-3', !row.ok && 'opacity-80', highlightHuntId === row.hunt.id && 'border-primary/50 bg-primary/5')}>
                <HuntName prices={prices} row={row} maxLoss={maxLoss} expanded={expanded} isTarget={highlightHuntId === row.hunt.id} onToggle={() => toggle(row.hunt.id)} />
                <dl className="grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">XP/h</dt>
                    <dd className="font-bold tabular-nums">~{shortNumber(row.xpHour)}</dd>
                    {row.ok && <MetricBar value={row.xpHour} max={result.maxXp} tone="xp" />}
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">₽/h líq.</dt>
                    <dd><GoldValue row={row} dropBonus={dropBonus} bold={goldFocus} /></dd>
                    {row.ok && goldFocus && <MetricBar value={totalGold(row)} max={result.maxGold} tone="gold" />}
                  </div>
                  <div><dt className="text-xs text-muted-foreground">Vida/min</dt><dd><LossValue row={row} maxLoss={maxLoss} /></dd></div>
                  <div><dt className="text-xs text-muted-foreground">Nv. rec.</dt><dd className="tabular-nums">{levelText(row)}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Golpes</dt><dd><HitsValue row={row} /></dd></div>
                  <div><dt className="text-xs text-muted-foreground">Abates/h</dt><dd className="tabular-nums">~{shortNumber(row.killsHour)}</dd></div>
                </dl>
                {expanded && <HuntDetails row={row} dropBonus={dropBonus} />}
              </article>
            </Fragment>
          );
        })}
      </div>
      {more > 0 && <Button type="button" variant="outline" className="justify-self-center active:scale-[0.96] transition-transform" onClick={onMore}>Mostrar mais {Math.min(30, more)} de {more}</Button>}
    </section>
  );
}
