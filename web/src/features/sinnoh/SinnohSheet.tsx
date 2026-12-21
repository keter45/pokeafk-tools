import { createContext, useContext, useState } from 'react';
import { AlertTriangle, ArrowUpRight, FlaskConical } from 'lucide-react';
import { MoveChip } from '@/components/move-chip';
import { MoveText } from '@/components/move-text';
import { Sprite } from '@/components/sprite';
import { TierBadge } from '@/components/tier-badge';
import { TypeBadge } from '@/components/type-badge';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { decimal, integer } from '@/lib/format';
import { CATEGORIES, KINDS, ROLES, STATS, TYPE_NAMES, shortNumber, typeNames } from '@/lib/pokemon';
import type { ListMode } from '@/lib/router';
import { artUrl, iconUrl } from '@/lib/sprites';
import { MoveDialog } from '../moves/MoveDialog';
import { LIST, noteLines, type MoveSet } from '../tierlist/data';
import { LIST_ICONS } from '../tierlist/icons';
import { ALL_SINNOH_MOVES, EXTRA_MOVES, pickSinnohBuild, sinnohMachineOf, type SinnohBuild, type SinnohEntry, type SinnohStats } from './data';

const OpenMove = createContext<(name: string) => void>(() => {});
const LIST_NAMES = { pve: 'Hunt', boss: 'Boss', pvp: 'Competitivo' } as const;
type ListKey = keyof typeof LIST_NAMES;

const STAT_ORDER: (keyof SinnohStats)[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];

export function SinnohSheet({ entry, mode, moveSet, bossId, onClose }: {
  entry: SinnohEntry | null; mode: ListMode; moveSet: MoveSet; bossId: string; onClose: () => void;
}) {
  const [move, setMove] = useState<string | null>(null);
  return (
    <Sheet open={!!entry} onOpenChange={open => { if (!open) onClose(); }}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-lg">
        <OpenMove.Provider value={setMove}>
          {entry && <Detail entry={entry} mode={mode} moveSet={moveSet} bossId={bossId} />}
        </OpenMove.Provider>
        <MoveDialog name={move} moveSet={moveSet} extraMoves={EXTRA_MOVES} onClose={() => setMove(null)} />
      </SheetContent>
    </Sheet>
  );
}

function Detail({ entry, mode, moveSet, bossId }: { entry: SinnohEntry; mode: ListMode; moveSet: MoveSet; bossId: string }) {
  const list = moveSet === 'tm' ? entry.tm : entry;
  const first: ListKey = mode === 'general' ? 'pve' : mode;
  const estimatedSet = new Set(entry.estimatedMoves ?? []);
  const bst = STAT_ORDER.reduce((sum, key) => sum + entry.stats[key], 0);

  return (
    <>
      <SheetHeader className="border-b pr-12">
        <div className="mb-1 flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-800 dark:text-amber-200">
          <FlaskConical className="size-3.5 shrink-0" aria-hidden />
          <span>Previsão hipotética (Gen 4) — sujeito a mudanças no lançamento</span>
        </div>
        <div className="flex items-center gap-3">
          <Sprite src={artUrl(entry.id)} size={80} className="rounded-xl bg-muted/60" />
          <div className="grid gap-1.5">
            <SheetTitle className="text-xl">
              {entry.name} <span className="text-sm font-normal text-muted-foreground tabular-nums">#{String(entry.dex).padStart(3, '0')}</span>
            </SheetTitle>
            <div className="flex flex-wrap gap-1">{entry.types.map(type => <TypeBadge key={type} type={type} />)}</div>
            <SheetDescription className="text-xs">
              {entry.evolvesFrom ? (
                <span className="inline-flex flex-wrap items-center gap-1 text-foreground">
                  <ArrowUpRight className="size-3.5 text-amber-600 dark:text-amber-400" aria-hidden />
                  Evolui de <b>{entry.evolvesFrom.name}</b> (#{String(entry.evolvesFrom.dex).padStart(3, '0')})
                </span>
              ) : (
                <span>Espécie nova de Sinnoh · Total de atributos base: <b>{bst}</b></span>
              )}
            </SheetDescription>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-4 gap-1.5 text-center">
          <ScoreBox label="Geral" tier={list.general.tier} score={list.general.score} prev={entry.evolvesFrom?.current?.general} />
          {(['pve', 'boss', 'pvp'] as const).map(key => (
            <ScoreBox key={key} label={LIST_NAMES[key]} tier={list[key].tier} score={list[key].score}
              prev={entry.evolvesFrom?.current?.[key]} icon={key} />
          ))}
        </div>

        <BaseStatsBar stats={entry.stats} bst={bst} />

        {moveSet === 'tm' && (
          <p className="text-xs text-muted-foreground">
            Lista com TMs: inclui também TMs raras e TMs previstas da Gen 4 (como Stone Edge, Focus Blast, Flash Cannon, X-Scissor).
          </p>
        )}
      </SheetHeader>

      <Tabs defaultValue={first} className="gap-4 p-4">
        <TabsList className="w-full">
          {(['pve', 'boss', 'pvp'] as const).map(key => {
            const Icon = LIST_ICONS[key];
            return <TabsTrigger key={key} value={key} className="gap-1.5"><Icon className="size-3.5" aria-hidden />{LIST_NAMES[key]}</TabsTrigger>;
          })}
        </TabsList>
        {(['pve', 'boss', 'pvp'] as const).map(key => (
          <TabsContent key={key} value={key}>
            <BuildDetail build={pickSinnohBuild(entry, key, moveSet, bossId)} kind={key} estimatedSet={estimatedSet} />
          </TabsContent>
        ))}
      </Tabs>
    </>
  );
}

function BaseStatsBar({ stats, bst }: { stats: SinnohStats; bst: number }) {
  return (
    <div className="mt-2 grid gap-1 rounded-lg border bg-muted/30 p-2.5">
      <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
        <span className="uppercase tracking-wide">Atributos base (Gen 4)</span>
        <span className="tabular-nums">Total {bst}</span>
      </div>
      <div className="grid grid-cols-6 gap-1.5 text-center">
        {STAT_ORDER.map(key => {
          const val = stats[key];
          const pct = Math.min(100, Math.round((val / 160) * 100));
          const tone = val >= 110 ? 'bg-emerald-500' : val >= 80 ? 'bg-primary' : val >= 55 ? 'bg-amber-500' : 'bg-muted-foreground/50';
          return (
            <div key={key} className="grid gap-0.5">
              <span className="text-[10px] font-medium text-muted-foreground">{STATS[key]}</span>
              <span className="text-xs font-bold tabular-nums">{val}</span>
              <span className="h-1 w-full overflow-hidden rounded-full bg-muted">
                <span className={`block h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ScoreBox({ label, tier, score, prev, icon }: {
  label: string; tier: SinnohEntry['pve']['tier']; score: number; prev?: SinnohEntry['pve']['tier']; icon?: ListKey;
}) {
  const Icon = icon ? LIST_ICONS[icon] : null;
  return (
    <div className="grid justify-items-center gap-0.5 rounded-lg bg-muted/60 px-1 py-1.5">
      <span className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
        {Icon && <Icon className="size-3" aria-hidden />}{label}
      </span>
      <span className="flex items-center gap-1">
        <TierBadge tier={tier} /><span className="text-sm font-bold tabular-nums">{decimal.format(score)}</span>
      </span>
      {prev && prev !== tier && (
        <span className="text-[10px] text-muted-foreground">hoje {prev}</span>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-2">
      <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h3>
      {children}
    </section>
  );
}

function BuildDetail({ build, kind, estimatedSet }: { build: SinnohBuild; kind: ListKey; estimatedSet: Set<string> }) {
  const openMove = useContext(OpenMove);
  return (
    <div className="grid gap-5">
      <div className="grid gap-1">
        <p className="flex items-center gap-2 font-semibold">
          <TierBadge tier={build.tier} className="h-6 px-2 text-sm" /> Nota {decimal.format(build.score)} de 100
          <span className="text-sm font-normal text-muted-foreground">· {ROLES[build.role] ?? build.role}</span>
        </p>
        <ul className="grid gap-0.5 text-sm text-muted-foreground">
          {kind !== 'pve' && build.note && noteLines(build.note).filter(Boolean).map(line => (
            <li key={line}><MoveText text={line} onOpen={openMove} /></li>
          ))}
          {kind === 'pvp' && build.gen4 && (
            <li>Smogon Gen 4: {build.gen4}{build.slots ? ` · ${build.covered}/${build.slots} golpes do set` : ''}</li>
          )}
        </ul>
      </div>

      {build.warn?.length ? (
        <p className="flex gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
          <span><MoveText text={build.warn.join(' ')} onOpen={openMove} /></span>
        </p>
      ) : null}

      <Section title="Moveset previsto">
        <ul className="grid gap-2">
          {build.moves.map(name => {
            const move = ALL_SINNOH_MOVES.get(name);
            const isFiller = build.fillers?.includes(name);
            const isEst = estimatedSet.has(name);
            return (
              <li key={name} className="grid grid-cols-[9rem_1fr] items-start gap-3">
                <button type="button" onClick={() => openMove(name)} aria-label={'Detalhes de ' + name}
                  className="rounded-md outline-none transition-transform hover:brightness-110 active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-ring">
                  <MoveChip name={name} type={move?.type} machine={sinnohMachineOf(build, name)} filler={isFiller} estimated={isEst} />
                </button>
                {move ? (
                  <div className="grid gap-0.5 text-xs">
                    <span className="flex flex-wrap items-center gap-1.5 font-medium">
                      <span>
                        {TYPE_NAMES[move.type] ?? move.type} · {CATEGORIES[move.category] ?? move.category}
                        {move.category === 'status' ? ' · ' + (KINDS[move.kind] ?? move.kind)
                          : move.power ? ' · poder ' + move.power + (move.hits > 1 ? '×' + decimal.format(move.hits) : '') : ''}
                      </span>
                      {isEst && (
                        <span className="rounded border border-amber-500/50 bg-amber-500/10 px-1.5 py-0 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                          Previsto
                        </span>
                      )}
                      {isFiller && (
                        <span className="rounded border border-dashed border-muted-foreground/50 px-1.5 py-0 text-[10px] font-semibold text-muted-foreground">
                          Opcional
                        </span>
                      )}
                    </span>
                    {move.desc && <span className="text-muted-foreground">{move.desc}</span>}
                  </div>
                ) : <span />}
              </li>
            );
          })}
        </ul>
      </Section>

      <div className="grid grid-cols-2 gap-3">
        <Section title="Natureza">
          <p className="text-sm">
            <span className="font-semibold">{build.natures[0] ?? '—'}</span>
            {build.natures.length > 1 && <span className="text-muted-foreground"> ou {build.natures.slice(1).join(', ')}</span>}
          </p>
        </Section>
        <Section title="IVs prioritários">
          <ol className="flex flex-wrap gap-1 text-sm">
            {build.priority.map((stat, index) => (
              <li key={stat} className="rounded-md bg-muted px-1.5 py-0.5 font-semibold">{index + 1}. {STATS[stat] ?? stat}</li>
            ))}
          </ol>
        </Section>
      </div>

      {kind === 'pve' && build.why?.length ? (
        <Section title="Por que essa nota (nas hunts atuais)">
          <ul className="grid list-disc gap-1.5 pl-4 text-sm leading-6 text-muted-foreground marker:text-muted-foreground/60">
            {build.why.map(line => <li key={line}><MoveText text={line} onOpen={openMove} /></li>)}
          </ul>
        </Section>
      ) : null}

      {kind === 'pve' && build.strong?.length ? (
        <Section title="Forte contra (4×)">
          <div className="flex flex-wrap gap-1.5">
            {build.strong.map(types => (
              <span key={types.join()} className="flex gap-0.5" title={typeNames(types)}>
                {types.map(type => <TypeBadge key={type} type={type} />)}
              </span>
            ))}
          </div>
        </Section>
      ) : null}

      {kind === 'pve' && build.levels?.length ? (
        <Section title="Onde caçaria hoje, por faixa de nível">
          <div className="overflow-hidden rounded-lg border">
            {[...build.levels].reverse().map(band => (
              <div key={band.lv} className="grid grid-cols-[3.5rem_1fr] gap-2 border-b px-3 py-2 last:border-b-0">
                <span className="pt-1 text-xs font-semibold text-muted-foreground tabular-nums">Nv. {band.lv}</span>
                {band.options.length ? (
                  <ul className="grid gap-1.5">
                    {band.options.map(option => {
                      const [who, ...where] = option.hunt.split(' · ');
                      return (
                        <li key={option.hunt} className="flex items-center gap-2 text-sm">
                          <img src={iconUrl(option.dex)} alt="" width={40} height={30} className="pixel shrink-0" loading="lazy" />
                          <span className="grid min-w-0 flex-1">
                            <span className="truncate font-medium">{where.length ? where.join(' · ') : option.hunt}</span>
                            <span className="text-xs text-muted-foreground">
                              {who} · {LIST.regions[option.region] ?? option.region} · Nv. rec. {option.recLv} · {integer.format(option.kph)} abates/h
                            </span>
                          </span>
                          <span className="grid text-right text-xs tabular-nums">
                            <b>{shortNumber(option.xph)} XP/h</b>
                            <span className="text-muted-foreground">₽{shortNumber(option.gph)}/h</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : <span className="pt-1 text-sm text-muted-foreground">Sem opção recomendada</span>}
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Simulado nas hunts atualmente disponíveis (Kanto–Outland); hunts próprias de Sinnoh ainda não existem.</p>
        </Section>
      ) : null}
    </div>
  );
}
