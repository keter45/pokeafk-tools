import { Fish, Footprints, Medal, Waves } from 'lucide-react';
import { InfoTip, TipBody } from '@/components/info-tip';
import { TierBadge } from '@/components/tier-badge';
import { decimal, hoursText, integer, plural } from '@/lib/format';
import { cn } from '@/lib/utils';
import { METHODS, REGIONS, stageText, type FarmFinal, type FarmHunt, type FarmTarget, type Method } from './data';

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

/** Region, recommended level, method and badges needed, in one quiet line. */
export function HuntMeta({ hunt, showRegion = true }: { hunt: FarmHunt; showRegion?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
      {showRegion && <span className="font-medium text-foreground/80">{REGIONS[hunt.region] ?? hunt.region}</span>}
      <span className="tabular-nums">Nv. rec. {integer.format(hunt.recLv)}</span>
      <MethodTag on={hunt.on} />
      {hunt.badge > 0 && (
        <span className="inline-flex items-center gap-1 tabular-nums"><Medal className="size-3.5" aria-hidden />{plural(hunt.badge, 'insígnia', 'insígnias')}</span>
      )}
      {hunt.shinyMult > 1 && <span className="font-medium text-shiny">{decimal.format(hunt.shinyMult)}× shinies</span>}
    </div>
  );
}

/** "→ Alakazam" with its Hunt and Comp tiers, the reason the line is on the list. */
export function Finals({ finals, dex }: { finals: FarmFinal[]; dex: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {finals.map(final => (
        <span key={final.id} className="inline-flex items-center gap-1.5 text-xs">
          {final.id !== dex && <span className="text-muted-foreground">→ <span className="font-medium text-foreground">{final.name}</span></span>}
          <TierBadge tier={final.pve} label="Hunt" />
          <TierBadge tier={final.pvp} label="Comp" />
        </span>
      ))}
    </div>
  );
}

/** Relative catch time: the bar grows with the hours (shorter is faster), the number carries the value. */
export function TimeBar({ hours, max, className }: { hours: number | null; max: number; className?: string }) {
  const width = hours && max ? Math.max(6, Math.round(100 * hours / max)) : 0;
  return (
    <div className={cn('grid gap-1', className)}>
      <span className="text-base font-bold tabular-nums">{hoursText(hours)}</span>
      <span className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
        <span className="block h-full rounded-full bg-primary/70" style={{ width: width + '%' }} />
      </span>
    </div>
  );
}

/** The wild forms that count in an option, each with what the old tooltip hid: pace, levels and price. */
export function TargetFacts({ target, many }: { target: FarmTarget; many: boolean }) {
  const levels = target.levels[0] === target.levels[1] ? target.levels[0] : target.levels.join('–');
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
    </div>
  );
}

/** The fastest form of an option: its AFK Balls and the form's name. */
export const mainTarget = (hunt: FarmHunt) =>
  [...hunt.targets].sort((a, b) => (a.catchHours ?? Infinity) - (b.catchHours ?? Infinity))[0];

export function TimeHeader() {
  return (
    <InfoTip content={<TipBody title="Tempo até capturar" lines={[
      ['Base', 'AFK Ball com VIP, Sorte acumulada do zero'],
      ['Shinies', '~1,4 por hora na hunt, divididos pela fatia de encontros da forma'],
      'Sem VIP, a primeira bola custa cerca do dobro.',
    ]} />}>
      <button type="button" className="cursor-help underline decoration-dotted underline-offset-4">Tempo</button>
    </InfoTip>
  );
}
