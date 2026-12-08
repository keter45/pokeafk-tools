import { Fragment } from 'react';
import { AlertTriangle, Sparkles } from 'lucide-react';
import { displayLevel } from '../../../../modelo/hunt-sim.mjs';
import { InfoTip, TipBody } from '@/components/info-tip';
import { Sprite } from '@/components/sprite';
import { TierBadge } from '@/components/tier-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { decimal, hoursText, integer } from '@/lib/format';
import { shortNumber } from '@/lib/pokemon';
import { artUrl, iconUrl } from '@/lib/sprites';
import { cn } from '@/lib/utils';
import { REGIONS } from '../farms/data';
import { HUNT } from './data';
import { MAX_HITS, hitsLines, hitsText, hurtLines, hurtText, placeOf, riskWhy, type HuntResult, type Ranked, type ShinyFarm } from './results';

const pct = (value: number) => integer.format(Math.round(value * 100)) + '%';

function ShinyTip({ farm }: { farm: ShinyFarm }) {
  const final = farm.final;
  return (
    <TipBody title={'Shiny de ' + farm.name + ' · linha ' + farm.tier} lines={[
      final ? [(String(final.id) !== String(farm.dex) ? 'Evolui para ' : '') + final.name, 'Hunt ' + final.pve + ' · Comp ' + final.pvp] : '',
      ['Aparece', '1 a cada ~' + decimal.format(farm.hours) + ' h (' + decimal.format(farm.share) + '% dos encontros)'],
      farm.catchHours ? ['Captura', hoursText(farm.catchHours) + ' · ~' + integer.format(farm.afk ?? 0) + ' AFK Balls'] : '',
      farm.shinyPrice ? ['Preço do shiny', '₽' + integer.format(farm.shinyPrice) + ' · AFK Ball e VIP'] : '',
    ]} />
  );
}

/** "✨ S Larvitar ~120 h": the S/A shinies of the hunt, at most "max", the rest as "+N". */
function ShinyLine({ list, max }: { list: ShinyFarm[]; max: number }) {
  if (!list.length) return null;
  return (
    <span className="flex flex-wrap items-center gap-1">
      <Sparkles className="size-3.5 shrink-0 text-shiny" aria-label="Shiny S ou A" />
      {list.slice(0, max).map(farm => (
        <InfoTip key={farm.dex + farm.on} content={<ShinyTip farm={farm} />}>
          <button type="button" className="inline-flex items-center gap-1 rounded-full bg-shiny/10 py-0.5 pr-2 pl-0.5 text-xs font-medium ring-1 ring-shiny/30">
            <TierBadge tier={farm.tier} className="h-4 min-w-4 px-1 text-[10px]" />
            {farm.name}
            {farm.catchHours && <span className="text-muted-foreground tabular-nums">{hoursText(farm.catchHours)}</span>}
          </button>
        </InfoTip>
      ))}
      {list.length > max && (
        <InfoTip content={<div className="grid gap-3">{list.slice(max).map(farm => <ShinyTip key={farm.dex} farm={farm} />)}</div>}>
          <button type="button" className="rounded-full px-1.5 text-xs text-muted-foreground ring-1 ring-border">+{list.length - max}</button>
        </InfoTip>
      )}
    </span>
  );
}

const lossTone = (row: Ranked, maxLoss: number) => (row.dies || !(row.lossMinute <= maxLoss + 1e-9) ? 'text-destructive'
  : row.lossMinute >= maxLoss * 0.6 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400');

function HitsValue({ row }: { row: Ranked }) {
  return (
    <InfoTip content={<TipBody title="Golpes até cair" lines={[...hitsLines(row), 'Contra o bando de 3 a 5']} />}>
      <button type="button" className={cn('font-semibold tabular-nums underline decoration-dotted underline-offset-4', !row.fewHits && 'text-destructive')}>{hitsText(row)}</button>
    </InfoTip>
  );
}
function LossValue({ row, maxLoss }: { row: Ranked; maxLoss: number }) {
  return (
    <InfoTip content={<TipBody title="Vida perdida por minuto" lines={hurtLines(row)} />}>
      <button type="button" className={cn('font-semibold tabular-nums underline decoration-dotted underline-offset-4', lossTone(row, maxLoss))}>{hurtText(row)}</button>
    </InfoTip>
  );
}
function GoldValue({ row }: { row: Ranked }) {
  return (
    <InfoTip content={<TipBody title={'₽' + integer.format(Math.round(row.goldHour)) + ' por hora'} lines={[
      'Loot + lucro das capturas', 'Venda ao balconista com VIP',
      ['Ultra Ball por abate', '₽' + HUNT.config.loot.ballValue], ['Margem', pct(HUNT.config.loot.margin)], 'Sem Boost de Drop, custos de cura à parte']} />}>
      <button type="button" className="tabular-nums underline decoration-dotted underline-offset-4">~₽{shortNumber(row.goldHour)}</button>
    </InfoTip>
  );
}

// ---------- Highlights ----------
const PICK_TONES: Record<string, string> = {
  xp: 'bg-primary text-primary-foreground', shiny: 'bg-shiny text-black', safe: 'bg-emerald-600 text-white', game: 'bg-muted text-foreground', league: 'bg-sky-600 text-white',
};
function PickCard({ tone, title, row, why, maxLoss }: { tone: string; title: string; row: Ranked; why: string; maxLoss: number }) {
  const place = placeOf(row.hunt, REGIONS);
  return (
    <article className="grid content-start gap-3 rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-bold', PICK_TONES[tone])}>{title}</span>
        <Sprite src={artUrl(row.hunt.main, false)} size={56} className="-my-2 -mr-1" />
      </div>
      <div className="-mt-4 grid min-w-0 gap-0.5">
        <h3 className="truncate text-base font-bold">{place.title}</h3>
        <p className="truncate text-xs text-muted-foreground">{place.sub} · Nv. {displayLevel(row.hunt.region, row.hunt.recLv)}</p>
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
        <div><dt className="text-xs text-muted-foreground">XP por hora</dt><dd className="text-lg leading-tight font-bold tabular-nums">~{shortNumber(row.xpHour)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Abates por hora</dt><dd className="font-semibold tabular-nums">~{shortNumber(row.killsHour)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Golpes por abate</dt><dd><HitsValue row={row} /></dd></div>
        <div><dt className="text-xs text-muted-foreground">Vida perdida/min</dt><dd><LossValue row={row} maxLoss={maxLoss} /></dd></div>
      </dl>
      {why && <p className="text-xs text-muted-foreground">{why}</p>}
      <ShinyLine list={row.shiny.list} max={2} />
    </article>
  );
}

export function Picks({ result, maxLoss }: { result: HuntResult; maxLoss: number }) {
  const { best, mixed, safest, game, picked, rows } = result;
  if (!best) {
    const fewHits = rows.filter(row => row.fewHits);
    const text = !rows.length ? 'Nenhuma hunt com esses filtros.'
      : fewHits.length ? 'Toda hunt que ele derruba em até ' + MAX_HITS + ' golpes tira vida demais: a que menos tira perde ' + hurtText([...fewHits].sort((a, b) => a.lossMinute - b.lossMinute)[0]) + ' por minuto. Aceite mais vida perdida, troque um golpe por um mais forte ou de área, ou suba de nível.'
      : 'Nenhuma hunt derruba os selvagens em até ' + MAX_HITS + ' golpes. A mais perto pede ' + hitsText([...rows].sort((a, b) => a.hits - b.hits)[0]) + ' golpes por abate: troque um golpe por um mais forte ou de área, ou suba de nível.';
    return <p className="flex gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />{text}</p>;
  }
  const bestWhy = (best.move ? best.move + ' é o melhor golpe aqui. ' : '') + (game && game !== best
    ? (best.xpHour >= game.xpHour ? integer.format(Math.round((best.xpHour / game.xpHour - 1) * 100)) + '% a mais que a melhor que o jogo mostraria.' : 'O jogo mostraria uma com mais XP, mas ela ' + riskWhy(game, maxLoss) + '.')
    : 'É também a que o jogo mostraria.');
  const cards = [
    picked && picked !== best && { tone: 'league', title: 'Do Guia da Liga', row: picked, why: picked.ok ? 'Local da rota planejada.' : 'Não recomendada: ' + riskWhy(picked, maxLoss) + '.' },
    { tone: 'xp', title: 'Mais XP', row: best, why: bestWhy },
    mixed && { tone: 'shiny', title: 'XP + shiny', row: mixed, why: integer.format(Math.round(mixed.xpHour / best.xpHour * 100)) + '% da XP da melhor, com um shiny S ou A para farmar junto.' },
    safest && safest !== best && { tone: 'safe', title: 'Mais segura', row: safest, why: 'Menos vida perdida entre as que dão pelo menos metade da XP da melhor.' },
    game && game !== best && { tone: 'game', title: 'O jogo sugeriria', row: game, why: 'A melhor em XP no filtro do jogo (selvagens 20 níveis abaixo com bando).' + (game.ok ? '' : ' Não recomendada: ' + riskWhy(game, maxLoss) + '.') },
  ].filter(Boolean) as { tone: string; title: string; row: Ranked; why: string }[];
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3">
      {cards.map(card => <PickCard key={card.title} {...card} maxLoss={maxLoss} />)}
    </div>
  );
}

// ---------- All hunts ----------
function HuntName({ row, maxLoss }: { row: Ranked; maxLoss: number }) {
  const place = placeOf(row.hunt, REGIONS);
  return (
    <div className="flex min-w-0 items-start gap-2">
      <img src={iconUrl(row.hunt.main)} alt="" width={40} height={30} loading="lazy" className="pixel -my-0.5 shrink-0" />
      <div className="grid min-w-0 gap-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <b className="truncate">{place.title}</b>
          {row.gameWouldShow && <Badge variant="secondary" className="h-5 px-1.5 text-[11px]">jogo sugere</Badge>}
        </p>
        <p className="truncate text-xs text-muted-foreground">{place.sub} · selvagens até Nv. {row.maxWild}</p>
        {!row.ok && <p className="flex items-center gap-1 text-xs text-destructive"><AlertTriangle className="size-3.5 shrink-0" aria-hidden />{riskWhy(row, maxLoss)}</p>}
        <ShinyLine list={row.shiny.list} max={2} />
      </div>
    </div>
  );
}
const levelText = (row: Ranked) => displayLevel(row.hunt.region, row.hunt.recLv) + (row.gap > 0 ? ' (+' + row.gap + ')' : '');

export function HuntTable({ result, shown, maxLoss, onMore }: { result: HuntResult; shown: number; maxLoss: number; onMore: () => void }) {
  const rows = result.rows.slice(0, shown);
  const firstRisky = rows.findIndex(row => !row.ok);
  const sepText = 'Não recomendadas: pedem mais de ' + MAX_HITS + ' golpes por abate ou tiram mais vida do que ' + (Number.isFinite(maxLoss) ? pct(maxLoss) + ' por minuto.' : 'as poções curam.');
  const more = result.rows.length - shown;
  return (
    <section aria-labelledby="hunt-all" className="grid gap-3">
      <h2 id="hunt-all" className="text-base font-bold">Todas as hunts</h2>
      {/* Desktop: a table (PatternFly, tabular numbers, the main column bold). */}
      <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <TableHead className="w-[38%]">Hunt</TableHead>
              <TableHead className="text-right">Nv. rec.</TableHead>
              <TableHead className="text-right">Golpes/abate</TableHead>
              <TableHead className="text-right">Por abate</TableHead>
              <TableHead className="text-right">Abates/h</TableHead>
              <TableHead className="text-right">XP/h</TableHead>
              <TableHead className="text-right">₽/h</TableHead>
              <TableHead className="text-right">Vida/min</TableHead>
              <TableHead>Melhor golpe</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <Fragment key={row.hunt.id}>
                {index === firstRisky && (
                  <TableRow className="hover:bg-transparent"><TableCell colSpan={9} className="bg-destructive/5 text-xs font-medium whitespace-normal text-destructive">{sepText}</TableCell></TableRow>
                )}
                <TableRow className={cn('align-top', !row.ok && 'opacity-75')}>
                  <TableCell className="whitespace-normal"><HuntName row={row} maxLoss={maxLoss} /></TableCell>
                  <TableCell className="text-right tabular-nums">{levelText(row)}</TableCell>
                  <TableCell className="text-right"><HitsValue row={row} /></TableCell>
                  <TableCell className="text-right tabular-nums">{decimal.format(Math.round(row.perKill * 10) / 10)} s</TableCell>
                  <TableCell className="text-right tabular-nums">~{shortNumber(row.killsHour)}</TableCell>
                  <TableCell className="text-right font-bold tabular-nums">~{shortNumber(row.xpHour)}</TableCell>
                  <TableCell className="text-right"><GoldValue row={row} /></TableCell>
                  <TableCell className="text-right"><LossValue row={row} maxLoss={maxLoss} /></TableCell>
                  <TableCell className="whitespace-normal">{row.move ?? '—'}</TableCell>
                </TableRow>
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </div>
      {/* Phone: one card per hunt, XP per hour first. */}
      <div className="grid gap-2 md:hidden">
        {rows.map((row, index) => (
          <Fragment key={row.hunt.id}>
            {index === firstRisky && <p className="rounded-lg bg-destructive/5 px-3 py-2 text-xs font-medium text-destructive">{sepText}</p>}
            <article className={cn('grid gap-3 rounded-xl border bg-card p-3', !row.ok && 'opacity-80')}>
              <HuntName row={row} maxLoss={maxLoss} />
              <dl className="grid grid-cols-3 gap-2 text-sm">
                <div><dt className="text-xs text-muted-foreground">XP/h</dt><dd className="font-bold tabular-nums">~{shortNumber(row.xpHour)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Golpes/abate</dt><dd><HitsValue row={row} /></dd></div>
                <div><dt className="text-xs text-muted-foreground">Vida/min</dt><dd><LossValue row={row} maxLoss={maxLoss} /></dd></div>
                <div><dt className="text-xs text-muted-foreground">Nv. rec.</dt><dd className="tabular-nums">{levelText(row)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Abates/h</dt><dd className="tabular-nums">~{shortNumber(row.killsHour)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">₽/h</dt><dd><GoldValue row={row} /></dd></div>
              </dl>
              {row.move && <p className="text-xs text-muted-foreground">Melhor golpe: <span className="font-medium text-foreground">{row.move}</span></p>}
            </article>
          </Fragment>
        ))}
      </div>
      {more > 0 && <Button type="button" variant="outline" className="justify-self-center" onClick={onMore}>Mostrar mais {Math.min(30, more)} de {more}</Button>}
    </section>
  );
}
