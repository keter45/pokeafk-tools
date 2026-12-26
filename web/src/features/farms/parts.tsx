import type { ReactNode } from 'react';
import { Fish, Footprints, Medal, Waves } from 'lucide-react';
import { MetricBar } from '@/components/form-controls';
import { InfoTip, TipBody } from '@/components/info-tip';
import { TierBadge } from '@/components/tier-badge';
import { decimal, hoursText, integer, plural } from '@/lib/format';
import { cn } from '@/lib/utils';
import { MODE_NAMES } from '../tierlist/data';
import { goldHourText, salesText, shinyPriceText, shinyValueLines, type ShinyPrices } from '../prices/shiny';
import { METHODS, REGIONS, entryOf, generalTier, stageText, type FarmFinal, type FarmHunt, type FarmTarget, type Method } from './data';

const METHOD_ICONS: Record<Method, typeof Fish> = { land: Footprints, surf: Waves, old: Fish, good: Fish, super: Fish };

/** Encounter method: icon and name (never the icon alone). */
export function MethodTag({ on, className }: { on: Method; className?: string }) {
  const Icon = METHOD_ICONS[on];
  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      <Icon className="size-3.5" aria-hidden />
      {METHODS[on]}
    </span>
  );
}

/** The hunt's recommended level, the first thing the player checks. */
export function LevelTag({ level }: { level: number }) {
  return (
    <span className="inline-flex h-6 shrink-0 items-baseline gap-1 rounded-md border border-muted-foreground/40 bg-secondary px-2 leading-[22px] whitespace-nowrap tabular-nums" title="Nível recomendado da hunt">
      <span className="text-xs font-medium text-muted-foreground">Nv.</span><b className="text-base leading-[22px]">{integer.format(level)}</b>
    </span>
  );
}

/** Region, method and badges needed, in one quiet line. */
export function HuntMeta({ hunt, showRegion = true }: { hunt: FarmHunt; showRegion?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
      {showRegion && <span className="font-medium text-foreground/80">{REGIONS[hunt.region] ?? hunt.region}</span>}
      <MethodTag on={hunt.on} />
      {hunt.badge > 0 && (
        <span className="inline-flex items-center gap-1 tabular-nums"><Medal className="size-3.5" aria-hidden />{plural(hunt.badge, 'insígnia', 'insígnias')}</span>
      )}
      {hunt.shinyMult > 1 && <span className="font-medium text-shiny">{decimal.format(hunt.shinyMult)}× shinies</span>}
    </div>
  );
}

/** The Geral tier of a final form; the tip opens the three lists behind it (tap on touch). */
function GeneralBadge({ final }: { final: FarmFinal }) {
  const entry = entryOf(final);
  const badge = <TierBadge tier={generalTier(final)} label="Geral" />;
  if (!entry) return badge;
  return (
    <InfoTip content={(
      <div className="grid gap-1.5">
        <p className="font-semibold">{final.name}</p>
        <ul className="grid gap-1">
          {(['pve', 'boss', 'pvp'] as const).map(mode => (
            <li key={mode} className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">{MODE_NAMES[mode]}</span>
              <span className="flex items-center gap-2 tabular-nums">{decimal.format(entry[mode].score)}<TierBadge tier={entry[mode].tier} className="w-6 justify-center" /></span>
            </li>
          ))}
        </ul>
      </div>
    )}>
      <button type="button" data-tip className="cursor-help rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`${final.name}: tier Geral ${generalTier(final)}. Ver Hunt, Boss e Competitivo`}>{badge}</button>
    </InfoTip>
  );
}

/** "→ Alakazam" with its Geral tier. */
export function Finals({ finals, dex }: { finals: FarmFinal[]; dex: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {finals.map(final => (
        <span key={final.id} className="inline-flex items-center gap-1.5 text-xs">
          {final.id !== dex && <span className="text-muted-foreground">→ <span className="font-medium text-foreground">{final.name}</span></span>}
          <GeneralBadge final={final} />
        </span>
      ))}
    </div>
  );
}

/** Relative catch time: the bar grows with the hours (shorter is faster), the number carries the value. */
export function TimeBar({ hours, max, className }: { hours: number | null; max: number; className?: string }) {
  const ratio = hours && max ? Math.max(0.06, hours / max) : 0;
  return (
    <div className={cn('grid gap-1', className)}>
      <span className="text-base font-bold tabular-nums">{hoursText(hours)}</span>
      <MetricBar ratio={ratio} barClassName="bg-primary/70" />
    </div>
  );
}

/** The wild forms that count in an option, each with what the old tooltip hid: pace, levels and price. */
export function TargetFacts({ target, many, prices }: { target: FarmTarget; many: boolean; prices: ShinyPrices }) {
  const levels = target.levels[0] === target.levels[1] ? target.levels[0] : target.levels.join('–');
  const price = prices.priceOf(target.dex);
  const final = target.final.id !== target.dex ? prices.priceOf(Number(target.final.id)) : null;
  return (
    <div className="grid gap-0.5 text-xs">
      <div className="flex flex-wrap items-baseline gap-x-1.5">
        <span className="font-semibold">{target.name}</span>
        <span className="text-muted-foreground">{stageText(target.stage)} · Nv. {levels}</span>
        {many && <span className="font-medium tabular-nums">{hoursText(target.catchHours)}</span>}
      </div>
      <div className="flex flex-wrap gap-x-2 text-muted-foreground tabular-nums">
        <span>{decimal.format(target.share)}% dos encontros</span>
        <span>1 shiny a cada ~{decimal.format(target.hours)} h</span>
        {target.shinyPrice && <span>Captura ₽{integer.format(target.shinyPrice)}</span>}
      </div>
      {(price || final) && (
        <div className="flex flex-wrap gap-x-2 tabular-nums">
          {price && <span><span className="text-muted-foreground">Vende por </span><b className={GOLD_TEXT}>{shinyPriceText(price)}</b><span className="text-muted-foreground"> · {salesText(price)}</span></span>}
          {final && <span><span className="text-muted-foreground">{target.final.name} </span><b className={GOLD_TEXT}>{shinyPriceText(final)}</b><span className="text-muted-foreground"> · {salesText(final)}</span></span>}
        </div>
      )}
    </div>
  );
}

/** The fastest form of an option: its AFK Balls and the form's name. */
export const mainTarget = (hunt: FarmHunt) =>
  [...hunt.targets].sort((a, b) => (a.catchHours ?? Infinity) - (b.catchHours ?? Infinity))[0];

export const GOLD_TEXT = 'text-[#945600] dark:text-[#f2c14e]';

/** What the shiny sells for and, below, the ₽ per hour of the whole option. Light italic = few sales. */
export function ShinyWorth({ hunt, prices, gold, className }: { hunt: FarmHunt; prices: ShinyPrices; gold: number; className?: string }) {
  const target = mainTarget(hunt);
  const price = prices.priceOf(target.dex);
  if (!price) return <span className={cn('text-muted-foreground/50', className)} aria-label="Sem vendas gravadas">—</span>;
  return (
    <InfoTip content={<TipBody title={'Shiny de ' + target.name} lines={[...shinyValueLines(prices, target.dex, target.catchHours),
      price.few ? 'Poucas vendas: o preço pode enganar.' : '', 'Vendas de shiny com IV de recém-capturado (133 em diante).']} />}>
      <button type="button" data-tip className={cn('inline-grid cursor-help rounded-md text-left tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring', className)}>
        <span className={cn('text-base', price.few ? 'text-muted-foreground italic' : 'font-bold ' + GOLD_TEXT)}>{shinyPriceText(price)}{price.few && <span className="sr-only"> (poucas vendas)</span>}</span>
        {gold > 0 && <span className="text-xs text-muted-foreground">{goldHourText(gold)}</span>}
      </button>
    </InfoTip>
  );
}

export function TimeTip({ children }: { children: ReactNode }) {
  return (
    <InfoTip content={<TipBody title="Tempo até capturar" lines={[
      ['Base', 'AFK Ball com VIP, Sorte acumulada do zero'],
      ['Shinies', '~1,4 por hora na hunt, divididos pela fatia de encontros da forma'],
      'Sem VIP, a primeira bola custa cerca do dobro.',
    ]} />}>
      {children}
    </InfoTip>
  );
}
