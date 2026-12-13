import { ArrowUpRight, Equal, Gauge, Info, Scale, Shield, Sparkles, Swords, Trophy, Zap } from 'lucide-react';
import { InfoTip, TipBody } from '@/components/info-tip';
import { Sprite } from '@/components/sprite';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { decimal, integer } from '@/lib/format';
import { artUrl } from '@/lib/sprites';
import { cn } from '@/lib/utils';
import {
  STAT_FULL, STAT_KEYS, STAT_SHORT, pctDelta,
  type ComparisonSummary, type ResolvedFocus, type StatKey,
} from './calc';

const FOCUS_LABELS: Record<ResolvedFocus, string> = {
  physical: 'Ataque físico',
  special: 'Ataque especial',
  mixed: 'Ataque misto',
};

function fmtPct(value: number, digits = 1): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Math.abs(value)) + '%';
}

function fmtSignedPct(value: number): string {
  if (Math.abs(value) < 0.05) return '0,0%';
  return (value > 0 ? '+' : '−') + fmtPct(value, 1);
}

/** Shows which side is ahead and by how much % over the weaker side. */
function AdvantageBadge({ valueA, valueB, higherIsBetter = true, compact = false }: {
  valueA: number;
  valueB: number;
  higherIsBetter?: boolean;
  compact?: boolean;
}) {
  const ratioDiff = higherIsBetter
    ? (valueA === valueB ? 0 : valueB > valueA ? pctDelta(valueA, valueB) : -pctDelta(valueB, valueA))
    : (valueA === valueB ? 0 : valueB < valueA ? pctDelta(valueB, valueA) : -pctDelta(valueA, valueB));

  if (Math.abs(ratioDiff) < 0.05) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground tabular-nums">
        <Equal className="size-3" aria-hidden />
        Empate
      </span>
    );
  }
  const bWins = ratioDiff > 0;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-bold tabular-nums',
        compact ? 'text-[11px]' : 'text-xs',
        bWins
          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
          : 'bg-primary/15 text-primary',
      )}
    >
      <ArrowUpRight className="size-3.5 shrink-0" aria-hidden />
      <span>{bWins ? 'B' : 'A'} +{fmtPct(ratioDiff, 1)}</span>
    </span>
  );
}

function KpiTile({
  title,
  icon: Icon,
  tip,
  valueA,
  valueB,
  labelA,
  labelB,
  sub,
  higherIsBetter = true,
}: {
  title: string;
  icon: typeof Swords;
  tip?: React.ReactNode;
  valueA: number;
  valueB: number;
  labelA: string;
  labelB: string;
  sub?: string;
  higherIsBetter?: boolean;
}) {
  const aWins = higherIsBetter ? valueA > valueB : valueA < valueB;
  const bWins = higherIsBetter ? valueB > valueA : valueB < valueA;

  return (
    <div className="grid content-between gap-2 rounded-lg border bg-muted/35 p-3">
      <div className="flex items-center justify-between gap-1.5">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <Icon className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{title}</span>
          {tip && (
            <InfoTip content={tip}>
              <button
                type="button"
                aria-label={`Sobre ${title}`}
                className="inline-flex size-4 items-center justify-center rounded-full text-muted-foreground/80 hover:text-foreground"
              >
                <Info className="size-3.5" aria-hidden />
              </button>
            </InfoTip>
          )}
        </span>
        <AdvantageBadge valueA={valueA} valueB={valueB} higherIsBetter={higherIsBetter} compact />
      </div>

      <div className="grid grid-cols-2 gap-2 pt-0.5">
        <div className="grid gap-0.5">
          <span className="text-[11px] font-semibold text-primary">A</span>
          <span className={cn('text-base leading-tight tabular-nums', aWins ? 'font-extrabold text-foreground' : 'font-semibold text-muted-foreground')}>
            {labelA}
          </span>
        </div>
        <div className="grid gap-0.5 border-l pl-2">
          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">B</span>
          <span className={cn('text-base leading-tight tabular-nums', bWins ? 'font-extrabold text-foreground' : 'font-semibold text-muted-foreground')}>
            {labelB}
          </span>
        </div>
      </div>

      {sub && <p className="text-[11px] text-muted-foreground tabular-nums">{sub}</p>}
    </div>
  );
}

export function ComparePanel({
  summary,
  onlyDiffs,
  onOnlyDiffsChange,
}: {
  summary: ComparisonSummary;
  onlyDiffs: boolean;
  onOnlyDiffsChange: (next: boolean) => void;
}) {
  const { a, b, winner, equivalentLevel, factors } = summary;
  const winnerMon = winner === 'b' ? b : winner === 'a' ? a : null;
  const winnerDpsAdvantage = winner === 'b'
    ? pctDelta(a.dpsIndex, b.dpsIndex)
    : winner === 'a'
      ? pctDelta(b.dpsIndex, a.dpsIndex)
      : 0;
  const winnerPowerAdvantage = winner === 'b'
    ? pctDelta(a.power, b.power)
    : winner === 'a'
      ? pctDelta(b.power, a.power)
      : 0;
  const winnerBulkAdvantage = winner === 'b'
    ? pctDelta(a.bulkIndex, b.bulkIndex)
    : winner === 'a'
      ? pctDelta(b.bulkIndex, a.bulkIndex)
      : 0;

  const sameSpecies = a.species.id === b.species.id;
  const offenseLabel = a.focus === b.focus
    ? FOCUS_LABELS[a.focus]
    : `${STAT_SHORT[a.focus === 'special' ? 'spa' : 'atk']} × ${STAT_SHORT[b.focus === 'special' ? 'spa' : 'atk']}`;

  const mainStatsA: StatKey[] = a.focus === 'physical' ? ['atk'] : a.focus === 'special' ? ['spa'] : ['atk', 'spa'];
  const mainStatsB: StatKey[] = b.focus === 'physical' ? ['atk'] : b.focus === 'special' ? ['spa'] : ['atk', 'spa'];

  const visibleStats = onlyDiffs
    ? STAT_KEYS.filter(key => a.stats[key] !== b.stats[key])
    : STAT_KEYS;

  const maxFactorAbs = Math.max(10, ...factors.map(f => Math.abs(f.dpsPct)));

  return (
    <div className="grid gap-4">
      {/* Verdict Hero Card */}
      <section
        aria-label="Resultado da comparação"
        className={cn(
          'grid gap-4 rounded-xl border bg-card p-4 shadow-xs',
          winner === 'b' && 'border-emerald-500/45',
          winner === 'a' && 'border-primary/45',
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            {winnerMon ? (
              <span className={cn(
                'grid size-14 shrink-0 place-items-center rounded-lg ring-1',
                winner === 'b'
                  ? 'bg-emerald-500/12 ring-emerald-500/30'
                  : 'bg-primary/12 ring-primary/30',
              )}>
                <Sprite src={artUrl(winnerMon.species.id, winnerMon.build.shiny)} size={48} />
              </span>
            ) : (
              <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                <Scale className="size-6" aria-hidden />
              </span>
            )}

            <div className="grid min-w-0 gap-1">
              <div className="flex flex-wrap items-center gap-2">
                {winner !== 'tie' ? (
                  <Badge className={cn(
                    'gap-1 font-bold',
                    winner === 'b'
                      ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                      : 'bg-primary text-primary-foreground',
                  )}>
                    <Trophy className="size-3" aria-hidden />
                    Pokémon {winner.toUpperCase()} vence
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="gap-1 font-bold">
                    <Equal className="size-3" aria-hidden />
                    Empate técnico
                  </Badge>
                )}
                {winnerMon?.build.shiny && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-shiny">
                    <Sparkles className="size-3.5" aria-hidden />Shiny
                  </span>
                )}
              </div>

              <h2 className="text-lg leading-snug font-extrabold text-balance tabular-nums sm:text-xl">
                {winner === 'tie' ? (
                  'Os dois Pokémon têm desempenho praticamente idêntico'
                ) : Math.abs(winnerDpsAdvantage) >= 0.05 ? (
                  <>
                    Pokémon {winner.toUpperCase()} é{' '}
                    <span className={winner === 'b' ? 'text-emerald-600 dark:text-emerald-400' : 'text-primary'}>
                      +{fmtPct(winnerDpsAdvantage, 1)} melhor
                    </span>{' '}
                    no DPS efetivo
                  </>
                ) : (
                  <>
                    Mesmo DPS, mas Pokémon {winner.toUpperCase()} tem{' '}
                    <span className={winner === 'b' ? 'text-emerald-600 dark:text-emerald-400' : 'text-primary'}>
                      +{fmtPct(winnerPowerAdvantage, 1)} mais Poder
                    </span>
                  </>
                )}
              </h2>

              {equivalentLevel && (
                <p className="text-xs text-pretty text-muted-foreground tabular-nums">
                  Para o <b className="text-foreground">Pokémon {equivalentLevel.weaker.toUpperCase()}</b> igualar esse DPS, precisaria subir para o{' '}
                  <b className="text-foreground">
                    {equivalentLevel.capped ? 'Nv. 1000+' : `Nv. ${integer.format(equivalentLevel.neededLevel)}`}
                  </b>{' '}
                  ({equivalentLevel.capped ? `+${integer.format(1000 - equivalentLevel.currentLevel)} níveis ou mais` : `+${integer.format(equivalentLevel.deltaLevels)} níveis`}).
                </p>
              )}
            </div>
          </div>

          {winner !== 'tie' && (
            <div className="flex flex-wrap gap-2 text-xs tabular-nums">
              <div className="rounded-lg bg-muted/50 px-3 py-2">
                <span className="block text-[11px] text-muted-foreground">Poder total</span>
                <span className="font-bold">
                  {winnerPowerAdvantage >= 0 ? '+' : '−'}{fmtPct(winnerPowerAdvantage, 1)}
                </span>
              </div>
              <div className="rounded-lg bg-muted/50 px-3 py-2">
                <span className="block text-[11px] text-muted-foreground">Sobrevivência</span>
                <span className="font-bold">
                  {winnerBulkAdvantage >= 0 ? '+' : '−'}{fmtPct(winnerBulkAdvantage, 1)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* 4 Core KPI Cards */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <KpiTile
            title="DPS efetivo"
            icon={Swords}
            tip={
              <TipBody
                title="Índice de DPS efetivo"
                lines={[
                  ['Fórmula', `${offenseLabel} × (1 ÷ intervalo entre golpes)`],
                  ['Por quê', 'No pokeAFK, Velocidade reduz o intervalo (GCD) e aumenta quantos golpes cabem por segundo.'],
                ]}
              />
            }
            valueA={a.dpsIndex}
            valueB={b.dpsIndex}
            labelA={integer.format(Math.round(a.dpsIndex))}
            labelB={integer.format(Math.round(b.dpsIndex))}
            sub={`${offenseLabel} × golpes/s`}
          />

          <KpiTile
            title="Dano por golpe"
            icon={Zap}
            tip={
              <TipBody
                title={offenseLabel}
                lines={[
                  ['Pokémon A', `${a.species.name}: ${integer.format(Math.round(a.offense))}`],
                  ['Pokémon B', `${b.species.name}: ${integer.format(Math.round(b.offense))}`],
                  ['Uso', 'Determina o dano bruto de cada acerto antes da velocidade de ataque.'],
                ]}
              />
            }
            valueA={a.offense}
            valueB={b.offense}
            labelA={integer.format(Math.round(a.offense))}
            labelB={integer.format(Math.round(b.offense))}
            sub={offenseLabel}
          />

          <KpiTile
            title="Cadência (GCD)"
            icon={Gauge}
            tip={
              <TipBody
                title="Intervalo entre golpes"
                lines={[
                  ['Regra do jogo', 'clamp(0,7 s; 2,0 s; 1,2 s × √((1,75·Nv + 5) ÷ Vel))'],
                  ['Pokémon A', `${decimal.format(a.attacksPerSec)} golpes/s (${a.gcdMs} ms)`],
                  ['Pokémon B', `${decimal.format(b.attacksPerSec)} golpes/s (${b.gcdMs} ms)`],
                ]}
              />
            }
            valueA={a.attacksPerSec}
            valueB={b.attacksPerSec}
            labelA={`${decimal.format(a.gcdMs / 1000)} s`}
            labelB={`${decimal.format(b.gcdMs / 1000)} s`}
            sub={`${decimal.format(a.attacksPerSec)}/s × ${decimal.format(b.attacksPerSec)}/s`}
          />

          <KpiTile
            title="Sobrevivência"
            icon={Shield}
            tip={
              <TipBody
                title="Resistência efetiva (Bulk)"
                lines={[
                  ['Fórmula', 'HP × média geométrica de Def e Def. Esp.'],
                  ['Efeito Shiny', 'Como HP e Defesas sobem ×1,5 juntos, um Shiny aguenta ~2,25× (+125%) mais dano!'],
                  ['Físico (A × B)', `${integer.format(Math.round(a.physBulk / 1000))}k × ${integer.format(Math.round(b.physBulk / 1000))}k`],
                  ['Especial (A × B)', `${integer.format(Math.round(a.specBulk / 1000))}k × ${integer.format(Math.round(b.specBulk / 1000))}k`],
                ]}
              />
            }
            valueA={a.bulkIndex}
            valueB={b.bulkIndex}
            labelA={`${decimal.format(a.bulkIndex / 1000)}k`}
            labelB={`${decimal.format(b.bulkIndex / 1000)}k`}
            sub="HP × Defesas (dano aguentado)"
          />
        </div>

        {/* Factor Breakdown: Why one is better */}
        {factors.length > 0 && (
          <div className="grid gap-2.5 border-t pt-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                Impacto de cada fator no DPS (A → B)
              </h3>
              <span className="text-[11px] text-muted-foreground">
                Verde favorece B · Azul favorece A
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {factors.map(factor => {
                const favorsB = factor.dpsPct > 0.05;
                const favorsA = factor.dpsPct < -0.05;
                const widthPct = Math.min(100, Math.max(6, (Math.abs(factor.dpsPct) / maxFactorAbs) * 100));
                return (
                  <div key={factor.key} className="grid gap-1.5 rounded-lg bg-muted/40 px-3 py-2">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-bold">{factor.label}</span>
                      <span className={cn(
                        'font-bold tabular-nums',
                        favorsB ? 'text-emerald-600 dark:text-emerald-400'
                          : favorsA ? 'text-primary'
                            : 'text-muted-foreground',
                      )}>
                        {fmtSignedPct(factor.dpsPct)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
                      <div
                        className={cn(
                          'h-full rounded-full transition-[width] duration-200',
                          favorsB ? 'bg-emerald-500' : favorsA ? 'bg-primary' : 'bg-muted-foreground/40',
                        )}
                        style={{ width: `${Math.abs(factor.dpsPct) < 0.05 ? 4 : widthPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground tabular-nums">
                      <span className="truncate">{factor.detail}</span>
                      {Math.abs(factor.powerPct - factor.dpsPct) >= 1 && (
                        <span className="shrink-0">Poder {fmtSignedPct(factor.powerPct)}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Stat-by-Stat Visual Comparison Table */}
      <section aria-label="Comparação atributo por atributo" className="grid gap-3 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold">Atributo por atributo</h3>
            <span className="inline-flex items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-primary" aria-hidden />
                <b className="text-foreground">A</b>{!sameSpecies && ` (${a.species.name})`}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-emerald-500" aria-hidden />
                <b className="text-foreground">B</b>{!sameSpecies && ` (${b.species.name})`}
              </span>
            </span>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground select-none hover:text-foreground">
            <Checkbox checked={onlyDiffs} onCheckedChange={checked => onOnlyDiffsChange(checked === true)} />
            Mostrar só diferenças
          </label>
        </div>

        {visibleStats.length === 0 ? (
          <p className="rounded-lg bg-muted/40 px-4 py-6 text-center text-sm text-muted-foreground">
            Todos os 6 atributos são idênticos entre Pokémon A e Pokémon B.
          </p>
        ) : (
          <div className="grid divide-y">
            {/* Column labels (desktop) */}
            <div className="hidden grid-cols-[120px_68px_minmax(0,1fr)_68px_138px] items-center gap-3 pb-2 text-[11px] font-semibold text-muted-foreground uppercase sm:grid">
              <span>Atributo</span>
              <span className="text-right text-primary">A</span>
              <span className="text-center">Comparação visual</span>
              <span className="text-emerald-600 dark:text-emerald-400">B</span>
              <span className="text-right">Vantagem</span>
            </div>

            {visibleStats.map(key => {
              const valA = a.stats[key];
              const valB = b.stats[key];
              const maxVal = Math.max(valA, valB, 1);
              const pctA = Math.round((valA / maxVal) * 100);
              const pctB = Math.round((valB / maxVal) * 100);
              const diffAbs = Math.abs(valB - valA);
              const isMain = mainStatsA.includes(key) || mainStatsB.includes(key);
              const aNat = a.nature.up === key ? 'up' : a.nature.down === key ? 'down' : null;
              const bNat = b.nature.up === key ? 'up' : b.nature.down === key ? 'down' : null;

              return (
                <div
                  key={key}
                  className={cn(
                    'grid grid-cols-1 items-center gap-2 py-2.5 sm:grid-cols-[120px_68px_minmax(0,1fr)_68px_138px] sm:gap-3',
                    isMain && '-mx-2 rounded-lg bg-muted/30 px-2',
                  )}
                >
                  {/* Stat name + badges */}
                  <div className="flex items-center justify-between gap-2 sm:justify-start">
                    <div className="flex items-center gap-1.5">
                      <span className={cn('text-sm', isMain ? 'font-bold text-foreground' : 'font-medium')}>
                        {STAT_FULL[key]}
                      </span>
                      {isMain && (
                        <Badge variant="secondary" className="h-4.5 px-1.5 text-[10px]">
                          Alvo
                        </Badge>
                      )}
                    </div>
                    {/* Mobile advantage badge */}
                    <div className="sm:hidden">
                      <AdvantageBadge valueA={valA} valueB={valB} compact />
                    </div>
                  </div>

                  {/* Value A */}
                  <div className="hidden items-center justify-end gap-1 text-right tabular-nums sm:flex">
                    {aNat === 'up' && <span className="text-[10px] font-bold text-ok" title="Natureza A +10%">▲</span>}
                    {aNat === 'down' && <span className="text-[10px] font-bold text-low" title="Natureza A −10%">▼</span>}
                    <span className={cn('text-sm', valA > valB ? 'font-extrabold text-primary' : 'font-semibold text-muted-foreground')}>
                      {integer.format(valA)}
                    </span>
                  </div>

                  {/* Paired bars */}
                  <div className="grid gap-1">
                    <div className="flex items-center gap-2">
                      <span className="w-12 text-right text-xs font-bold text-primary tabular-nums sm:hidden">
                        {integer.format(valA)}
                      </span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                        <div
                          className="h-full rounded-full bg-primary transition-[width] duration-200"
                          style={{ width: `${Math.max(4, pctA)}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-12 text-right text-xs font-bold text-emerald-600 tabular-nums dark:text-emerald-400 sm:hidden">
                        {integer.format(valB)}
                      </span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-[width] duration-200"
                          style={{ width: `${Math.max(4, pctB)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Value B */}
                  <div className="hidden items-center gap-1 tabular-nums sm:flex">
                    <span className={cn('text-sm', valB > valA ? 'font-extrabold text-emerald-600 dark:text-emerald-400' : 'font-semibold text-muted-foreground')}>
                      {integer.format(valB)}
                    </span>
                    {bNat === 'up' && <span className="text-[10px] font-bold text-ok" title="Natureza B +10%">▲</span>}
                    {bNat === 'down' && <span className="text-[10px] font-bold text-low" title="Natureza B −10%">▼</span>}
                  </div>

                  {/* Desktop advantage */}
                  <div className="hidden flex-col items-end gap-0.5 sm:flex">
                    <AdvantageBadge valueA={valA} valueB={valB} compact />
                    {diffAbs > 0 && (
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        +{integer.format(diffAbs)} pts
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Total Power Summary Row */}
            <div className="grid grid-cols-1 items-center gap-2 pt-3 sm:grid-cols-[120px_68px_minmax(0,1fr)_68px_138px] sm:gap-3">
              <div className="flex items-center justify-between gap-2 sm:justify-start">
                <span className="text-sm font-extrabold">Poder total</span>
                <div className="sm:hidden">
                  <AdvantageBadge valueA={a.power} valueB={b.power} compact />
                </div>
              </div>
              <span className={cn('hidden text-right text-base tabular-nums sm:block', a.power > b.power ? 'font-extrabold text-primary' : 'font-bold text-muted-foreground')}>
                {integer.format(a.power)}
              </span>
              <div className="grid gap-1">
                <div className="flex items-center gap-2">
                  <span className="w-12 text-right text-xs font-extrabold text-primary tabular-nums sm:hidden">
                    {integer.format(a.power)}
                  </span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-200"
                      style={{ width: `${Math.max(4, Math.round((a.power / Math.max(a.power, b.power, 1)) * 100))}%` }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-12 text-right text-xs font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400 sm:hidden">
                    {integer.format(b.power)}
                  </span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-[width] duration-200"
                      style={{ width: `${Math.max(4, Math.round((b.power / Math.max(a.power, b.power, 1)) * 100))}%` }}
                    />
                  </div>
                </div>
              </div>
              <span className={cn('hidden text-base tabular-nums sm:block', b.power > a.power ? 'font-extrabold text-emerald-600 dark:text-emerald-400' : 'font-bold text-muted-foreground')}>
                {integer.format(b.power)}
              </span>
              <div className="hidden flex-col items-end gap-0.5 sm:flex">
                <AdvantageBadge valueA={a.power} valueB={b.power} compact />
                {a.power !== b.power && (
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    +{integer.format(Math.abs(b.power - a.power))} pts
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
