import { AlertTriangle, CheckCircle2, Crosshair, Loader2, Sparkles, TrendingDown, TrendingUp, X } from 'lucide-react';
import { displayLevel } from '../../../../modelo/hunt-sim.mjs';
import { MoveChip } from '@/components/move-chip';
import { Sprite } from '@/components/sprite';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { decimal, integer } from '@/lib/format';
import { shortNumber } from '@/lib/pokemon';
import { artUrl } from '@/lib/sprites';
import { cn } from '@/lib/utils';
import { REGIONS } from '../farms/data';
import { HUNT, type HuntSpot } from './data';
import { GoldValue, HitsValue, LossValue, ShinyLine } from './HuntResults';
import { hitsText, moveUseEntries, placeOf, riskWhy, type Ranked, type TargetHuntRow } from './results';

function DeltaBadge({ diff, pctDiff, higherIsBetter, formatAbs }: {
  diff: number; pctDiff: number | null; higherIsBetter: boolean; formatAbs: (value: number) => string;
}) {
  const zero = Math.abs(diff) < 1e-6;
  const good = zero ? null : higherIsBetter ? diff > 0 : diff < 0;
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '';
  const pctText = pctDiff !== null && Number.isFinite(pctDiff)
    ? ` (${pctDiff > 0 ? '+' : pctDiff < 0 ? '−' : ''}${integer.format(Math.abs(Math.round(pctDiff)))}%)`
    : '';
  return (
    <span className={cn(
      'inline-flex items-center gap-1 text-xs font-semibold tabular-nums',
      good === true ? 'text-emerald-600 dark:text-emerald-400'
        : good === false ? 'text-destructive'
        : 'text-muted-foreground',
    )}>
      {good === true && <TrendingUp className="size-3.5 shrink-0" aria-hidden />}
      {good === false && <TrendingDown className="size-3.5 shrink-0" aria-hidden />}
      {zero ? 'Igual à melhor' : `${sign}${formatAbs(Math.abs(diff))}${pctText}`}
    </span>
  );
}

export function TargetCompareCard({ targetDex, targetRows, targetRow, refRow, sortMode, maxLoss, dropBonus, findingTarget, onPickHunt, onClear, onOptimize }: {
  targetDex: number;
  targetRows: TargetHuntRow[];
  targetRow: TargetHuntRow;
  refRow: Ranked | undefined;
  sortMode: 'xp' | 'gold';
  maxLoss: number;
  dropBonus: number;
  findingTarget: boolean;
  onPickHunt: (huntId: string) => void;
  onClear: () => void;
  onOptimize: (hunt: HuntSpot) => void;
}) {
  const targetSpecies = HUNT.species[targetDex];
  const place = placeOf(targetRow.hunt, REGIONS);
  const refPlace = refRow ? placeOf(refRow.hunt, REGIONS) : null;
  const sameAsBest = Boolean(refRow && refRow.hunt.id === targetRow.hunt.id);
  const targetLv = displayLevel(targetRow.hunt.region, targetRow.hunt.recLv);
  const refLv = refRow ? displayLevel(refRow.hunt.region, refRow.hunt.recLv) : 0;

  const xpDiff = refRow ? targetRow.xpHour - refRow.xpHour : 0;
  const xpPct = refRow && refRow.xpHour > 0 ? (xpDiff / refRow.xpHour) * 100 : null;
  const goldDiff = refRow ? targetRow.netGoldHour - refRow.netGoldHour : 0;
  const goldPct = refRow && Math.abs(refRow.netGoldHour) > 1000 ? (goldDiff / Math.abs(refRow.netGoldHour)) * 100 : null;
  const hitsDiff = refRow && Number.isFinite(targetRow.hits) && Number.isFinite(refRow.hits) ? targetRow.hits - refRow.hits : 0;
  const lossDiff = refRow && Number.isFinite(targetRow.lossMinute) && Number.isFinite(refRow.lossMinute) ? (targetRow.lossMinute - refRow.lossMinute) * 100 : 0;

  const usesEntries = moveUseEntries(targetRow.moveUses);

  return (
    <section aria-label={'Comparação do alvo ' + (targetSpecies?.name ?? '')} className="grid gap-3 rounded-xl border border-primary/40 bg-card p-4 shadow-xs">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-16 shrink-0 place-items-center rounded-lg bg-primary/10 ring-1 ring-primary/25">
            <Sprite src={artUrl(targetDex, false)} size={56} />
          </span>
          <div className="grid min-w-0 gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="gap-1 bg-primary text-primary-foreground">
                <Crosshair className="size-3" aria-hidden />Alvo
              </Badge>
              <h2 className="truncate text-base font-bold text-balance">{targetSpecies?.name ?? '#' + targetDex}</h2>
              <span className="text-xs text-muted-foreground tabular-nums">
                {Math.round(targetRow.targetShare * 100)}% dos encontros · Nv. {targetRow.targetLevel}
              </span>
            </div>
            <p className="truncate text-sm">
              <b>{place.title}</b>{' '}
              <span className="text-muted-foreground">· {place.sub} · Nv. rec. {targetLv}</span>
            </p>
            <ShinyLine list={targetRow.shiny.list} max={2} />
          </div>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={onClear} className="h-8 gap-1 text-xs text-muted-foreground active:scale-[0.96] transition-transform">
          <X className="size-3.5" aria-hidden />Limpar alvo
        </Button>
      </div>

      {/* Hunt selector when target spawns in multiple hunts */}
      {targetRows.length > 1 && (
        <div className="grid gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">
            Onde {targetSpecies?.name} aparece ({targetRows.length} hunts):
          </span>
          {targetRows.length <= 5 ? (
            <div className="flex flex-wrap gap-1.5">
              {targetRows.map(option => {
                const p = placeOf(option.hunt, REGIONS);
                const selected = option.hunt.id === targetRow.hunt.id;
                return (
                  <button key={option.hunt.id} type="button" onClick={() => onPickHunt(option.hunt.id)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors active:scale-[0.96]',
                      selected ? 'border-primary bg-primary/10 font-semibold text-foreground' : 'bg-muted/35 text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                    )}>
                    <span className={cn('size-2 shrink-0 rounded-full', option.ok ? 'bg-emerald-500' : 'bg-destructive')} aria-hidden />
                    <span>{p.title}</span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {REGIONS[option.hunt.region]} · Nv. {displayLevel(option.hunt.region, option.hunt.recLv)} · {Math.round(option.targetShare * 100)}%
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <Select value={targetRow.hunt.id} onValueChange={onPickHunt}>
              <SelectTrigger className="h-9 max-w-md bg-background" aria-label="Escolher hunt do alvo"><SelectValue /></SelectTrigger>
              <SelectContent>
                {targetRows.map(option => {
                  const p = placeOf(option.hunt, REGIONS);
                  return (
                    <SelectItem key={option.hunt.id} value={option.hunt.id}>
                      {(option.ok ? '✓ ' : '⚠ ') + p.title + ' · ' + REGIONS[option.hunt.region] + ' · Nv. ' + displayLevel(option.hunt.region, option.hunt.recLv) + ' (' + Math.round(option.targetShare * 100) + '%)'}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          )}
        </div>
      )}

      {/* Status banner: same as best, or non-viable warning */}
      {sameAsBest ? (
        <p className="flex items-center gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden />
          Esta já é a melhor hunt sugerida ({sortMode === 'gold' ? 'Mais ₽/h líquido' : 'Mais XP/h'}) — você não está perdendo nada farmando aqui!
        </p>
      ) : (
        <div className="grid gap-2">
          {!targetRow.ok && (
            <p className="flex items-center gap-2 rounded-lg border border-destructive/35 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              <AlertTriangle className="size-4 shrink-0" aria-hidden />
              Com os golpes atuais, esta hunt não é recomendada: {riskWhy(targetRow, maxLoss)}.
            </p>
          )}
          {refRow && refPlace && (
            <p className="text-xs text-muted-foreground">
              Comparando com a melhor sugerida ({sortMode === 'gold' ? 'Mais ₽/h líquido' : 'Mais XP/h'}):{' '}
              <b className="text-foreground">{refPlace.title}</b> ({refPlace.sub} · Nv. {refLv})
            </p>
          )}
        </div>
      )}

      {/* 4 comparison delta tiles */}
      <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="grid gap-1 rounded-lg bg-muted/40 p-3">
          <dt className="text-xs text-muted-foreground">XP/h</dt>
          <dd className="text-lg leading-tight font-bold tabular-nums">~{shortNumber(targetRow.xpHour)}</dd>
          {refRow && !sameAsBest && (
            <dd className="grid gap-0.5">
              <DeltaBadge diff={xpDiff} pctDiff={xpPct} higherIsBetter formatAbs={v => shortNumber(v) + '/h'} />
              <span className="text-[11px] text-muted-foreground tabular-nums">Melhor: ~{shortNumber(refRow.xpHour)}</span>
            </dd>
          )}
        </div>

        <div className="grid gap-1 rounded-lg bg-muted/40 p-3">
          <dt className="text-xs text-muted-foreground">₽/h líquido</dt>
          <dd className="text-lg leading-tight font-bold tabular-nums"><GoldValue row={targetRow} dropBonus={dropBonus} bold /></dd>
          {refRow && !sameAsBest && (
            <dd className="grid gap-0.5">
              <DeltaBadge diff={goldDiff} pctDiff={goldPct} higherIsBetter formatAbs={v => '₽' + shortNumber(v) + '/h'} />
              <span className="text-[11px] text-muted-foreground tabular-nums">
                Melhor: {refRow.netGoldHour < 0 ? '−' : ''}~₽{shortNumber(Math.abs(refRow.netGoldHour))}
              </span>
            </dd>
          )}
        </div>

        <div className="grid gap-1 rounded-lg bg-muted/40 p-3">
          <dt className="text-xs text-muted-foreground">Golpes / abate</dt>
          <dd className="text-lg leading-tight"><HitsValue row={targetRow} /></dd>
          {refRow && !sameAsBest && (
            <dd className="grid gap-0.5">
              <DeltaBadge diff={Math.round(hitsDiff * 10) / 10} pctDiff={null} higherIsBetter={false}
                formatAbs={v => decimal.format(Math.round(v * 10) / 10) + ' golpes'} />
              <span className="text-[11px] text-muted-foreground tabular-nums">Melhor: {hitsText(refRow)}</span>
            </dd>
          )}
        </div>

        <div className="grid gap-1 rounded-lg bg-muted/40 p-3">
          <dt className="text-xs text-muted-foreground">Vida / min</dt>
          <dd className="text-lg leading-tight"><LossValue row={targetRow} maxLoss={maxLoss} /></dd>
          {refRow && !sameAsBest ? (
            <dd className="grid gap-0.5">
              <DeltaBadge diff={Math.round(lossDiff)} pctDiff={null} higherIsBetter={false} formatAbs={v => integer.format(Math.round(v)) + ' p.p.'} />
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {targetRow.potionsHour >= 0.5 ? targetRow.potionName : 'Sem gasto de poção'}
              </span>
            </dd>
          ) : (
            <dd className="text-[11px] text-muted-foreground">
              {targetRow.potionsHour >= 0.5 ? targetRow.potionName + ' · ≈ ' + integer.format(Math.round(targetRow.potionsHour)) + '/h' : 'Sem gasto de poção'}
            </dd>
          )}
        </div>
      </dl>

      {/* Footer: optimize moveset specifically for this hunt + moves used */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
        <Button type="button" onClick={() => onOptimize(targetRow.hunt)} disabled={findingTarget} className="gap-1.5 active:scale-[0.96] transition-transform">
          {findingTarget ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
          {findingTarget ? 'Otimizando para ' + place.title + '…' : 'Achar melhor moveset para ' + place.title}
        </Button>
        {usesEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Usados aqui:</span>
            {usesEntries.map(entry => (
              <span key={entry.name} className="inline-flex items-center gap-1">
                <MoveChip name={entry.name} type={entry.type} className="h-6 text-[11px]" />
                {entry.share > 0 && <span className="text-[11px] text-muted-foreground tabular-nums">{entry.share}%</span>}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
