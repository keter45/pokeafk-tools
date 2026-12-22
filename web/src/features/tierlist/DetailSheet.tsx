import { createContext, useContext, useState } from 'react';
import { AlertTriangle, ExternalLink, Gauge } from 'lucide-react';
import { MoveChip, NewTag } from '@/components/move-chip';
import { MoveText } from '@/components/move-text';
import { Sprite } from '@/components/sprite';
import { TierBadge } from '@/components/tier-badge';
import { TypeBadge } from '@/components/type-badge';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { decimal, integer } from '@/lib/format';
import { CATEGORIES, KINDS, ROLES, STATS, STAT_FULL, STAT_KEYS, TYPE_NAMES, shortNumber, typeNames } from '@/lib/pokemon';
import type { ListMode } from '@/lib/router';
import { artUrl, iconUrl } from '@/lib/sprites';
import { cn } from '@/lib/utils';
import { LIST, MOVES, machineOf, newMovesOf, noteLines, pickBuild, type Build, type Entry, type MoveSet } from './data';
import { LIST_ICONS } from './icons';
import { HUNT, huntMoveByName } from '../hunt/data';
import { MoveDialog } from '../moves/MoveDialog';

// A move of the moveset opens its details (the same window as the Golpes tab).
const OpenMove = createContext<(name: string) => void>(() => {});

const LIST_NAMES = { pve: 'Hunt', boss: 'Boss', pvp: 'Competitivo' } as const;
type ListKey = keyof typeof LIST_NAMES;

/** Detail of one Pokémon: what the old tooltips held, on the screen, one list per tab. */
export function DetailSheet({ entry, mode, moveSet, bossId, onClose }: {
  entry: Entry | null; mode: ListMode; moveSet: MoveSet; bossId: string; onClose: () => void;
}) {
  const [move, setMove] = useState<string | null>(null);
  return (
    <Sheet open={!!entry} onOpenChange={open => { if (!open) onClose(); }}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-lg">
        <OpenMove.Provider value={setMove}>
          {entry && <Detail entry={entry} mode={mode} moveSet={moveSet} bossId={bossId} />}
        </OpenMove.Provider>
        <MoveDialog name={move} moveSet={moveSet} onClose={() => setMove(null)} />
      </SheetContent>
    </Sheet>
  );
}

function Detail({ entry, mode, moveSet, bossId }: { entry: Entry; mode: ListMode; moveSet: MoveSet; bossId: string }) {
  const list = moveSet === 'tm' ? entry.tm : entry;
  const first: ListKey = mode === 'general' ? 'pve' : mode;
  const pve = pickBuild(entry, 'pve', moveSet, bossId);
  const huntQuery = new URLSearchParams({ dex: String(entry.id), lv: '100',
    moves: pve.moves.filter(name => huntMoveByName.has(name)).map(name => name.toUpperCase()).join('|') });
  return (
    <>
      <SheetHeader className="border-b pr-12">
        <div className="flex items-center gap-3">
          <Sprite src={artUrl(entry.id)} size={80} className="rounded-xl bg-muted/60" />
          <div className="grid gap-1.5">
            <SheetTitle className="text-xl">{entry.name} <span className="text-sm font-normal text-muted-foreground tabular-nums">#{String(entry.dex).padStart(3, '0')}</span></SheetTitle>
            <div className="flex flex-wrap gap-1">{entry.types.map(type => <TypeBadge key={type} type={type} />)}</div>
            <SheetDescription className="flex flex-wrap gap-x-3 gap-y-1">
              <a href={entry.wiki} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                Poképédia <ExternalLink className="size-3" aria-hidden /></a>
              <a href={'#hunt?' + huntQuery} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                <Gauge className="size-3.5" aria-hidden />Simular hunts</a>
            </SheetDescription>
          </div>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1.5 text-center">
          <ScoreBox label="Geral" tier={list.general.tier} score={list.general.score} />
          {(['pve', 'boss', 'pvp'] as const).map(key => <ScoreBox key={key} label={LIST_NAMES[key]} tier={list[key].tier} score={list[key].score} icon={key} />)}
        </div>
        <BaseStats id={entry.id} />
        {moveSet === 'tm' && <p className="text-xs text-muted-foreground">Lista com TMs: inclui também as TMs raras da TM Box e da Sinnoh TM Box (HMs e Mini TMs já entram na lista sem TMs).</p>}
      </SheetHeader>
      <Tabs defaultValue={first} className="gap-4 p-4">
        <TabsList className="w-full">
          {(['pve', 'boss', 'pvp'] as const).map(key => {
            const Icon = LIST_ICONS[key];
            return <TabsTrigger key={key} value={key} className="gap-1.5"><Icon className="size-3.5" aria-hidden />{LIST_NAMES[key]}</TabsTrigger>;
          })}
        </TabsList>
        {(['pve', 'boss', 'pvp'] as const).map(key => (
          <TabsContent key={key} value={key}><BuildDetail build={pickBuild(entry, key, moveSet, bossId)} kind={key} fresh={newMovesOf(entry, key, moveSet, bossId)} /></TabsContent>
        ))}
      </Tabs>
    </>
  );
}

function ScoreBox({ label, tier, score, icon }: { label: string; tier: Entry['pve']['tier']; score: number; icon?: ListKey }) {
  const Icon = icon ? LIST_ICONS[icon] : null;
  return (
    <div className="grid justify-items-center gap-0.5 rounded-lg bg-muted/60 px-1 py-1.5">
      <span className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">{Icon && <Icon className="size-3" aria-hidden />}{label}</span>
      <span className="flex items-center gap-1"><TierBadge tier={tier} /><span className="text-sm font-bold tabular-nums">{decimal.format(score)}</span></span>
    </div>
  );
}

// Weak to strong, after the bands of Pokémon Database (red, yellow, green, blue).
const STAT_BANDS = [
  { from: 120, label: '120+', color: 'bg-peak' }, { from: 90, label: '90+', color: 'bg-ok' },
  { from: 60, label: '60+', color: 'bg-mid' }, { from: 0, label: 'até 59', color: 'bg-low' },
];
const STAT_BAR_MAX = 180; // only a few stats go past it (Blissey's HP, some Megas): their bar is full

/** Base stats as in the Poképédia: the number, and a bar whose length and color say weak or strong. */
function BaseStats({ id }: { id: string }) {
  const base = HUNT.species[id]?.base;
  if (!base) return null;
  return (
    <section aria-label="Status base" className="mt-1 grid gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
        <h3 className="text-xs font-semibold text-foreground">Status base <span className="font-normal text-muted-foreground tabular-nums">· total {STAT_KEYS.reduce((sum, key) => sum + base[key], 0)}</span></h3>
        <ul className="flex gap-2.5 tabular-nums" aria-label="Cores">
          {[...STAT_BANDS].reverse().map(band => <li key={band.from} className="inline-flex items-center gap-1"><span className={cn('size-2 rounded-full', band.color)} aria-hidden />{band.label}</li>)}
        </ul>
      </div>
      <dl className="grid grid-flow-col grid-cols-2 grid-rows-3 gap-x-5 gap-y-1">
        {STAT_KEYS.map(key => (
          <div key={key} className="grid grid-cols-[3.6rem_1.75rem_1fr] items-center gap-1.5 text-xs">
            <dt className="text-muted-foreground"><abbr title={STAT_FULL[key]} className="no-underline">{STATS[key]}</abbr></dt>
            <dd className="text-right text-sm font-bold tabular-nums">{base[key]}</dd>
            <dd className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
              <span className={cn('block h-full rounded-full', STAT_BANDS.find(band => base[key] >= band.from)!.color)} style={{ width: Math.min(100, 100 * base[key] / STAT_BAR_MAX) + '%' }} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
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

function BuildDetail({ build, kind, fresh }: { build: Build; kind: ListKey; fresh: Record<string, string> }) {
  const openMove = useContext(OpenMove);
  return (
    <div className="grid gap-5">
      <div className="grid gap-1">
        <p className="flex items-center gap-2 font-semibold">
          <TierBadge tier={build.tier} className="h-6 px-2 text-sm" /> Nota {decimal.format(build.score)} de 100
          <span className="text-sm font-normal text-muted-foreground">· {ROLES[build.role] ?? build.role}</span>
        </p>
        <ul className="grid gap-0.5 text-sm text-muted-foreground">
          {/* The Hunt note is the same sentence for every Pokémon (what the list measures): it lives in the help. */}
          {kind !== 'pve' && build.note && noteLines(build.note).filter(Boolean).map(line => <li key={line}><MoveText text={line} onOpen={openMove} /></li>)}
          {kind === 'pvp' && build.gen3 && <li>Smogon (Gen {build.gen ?? 3}): {build.gen3}{build.slots ? ` · ${build.covered}/${build.slots} golpes do set` : ''}</li>}
        </ul>
      </div>
      {build.warn?.length ? (
        <p className="flex gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden /><span><MoveText text={build.warn.join(' ')} onOpen={openMove} /></span>
        </p>
      ) : null}
      <Section title="Moveset">
        <ul className="grid gap-2">
          {build.moves.map(name => {
            const move = MOVES.get(name);
            const isFiller = build.fillers?.includes(name);
            return (
              <li key={name} className="grid grid-cols-[9rem_1fr] items-start gap-3">
                <button type="button" onClick={() => openMove(name)} aria-label={'Detalhes de ' + name} className="rounded-md outline-none transition-transform hover:brightness-110 active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-ring">
                  <MoveChip name={name} type={move?.type} machine={machineOf(build, name)} filler={isFiller} />
                </button>
                {move ? (
                  <div className="grid gap-0.5 text-xs">
                    <span className="flex flex-wrap items-center gap-1.5 font-medium">
                      <span>
                        {TYPE_NAMES[move.type] ?? move.type} · {CATEGORIES[move.category] ?? move.category}
                        {move.category === 'status' ? ' · ' + (KINDS[move.kind] ?? move.kind) : move.power ? ' · poder ' + move.power + (move.hits > 1 ? '×' + decimal.format(move.hits) : '') : ''}
                      </span>
                      {fresh[name] && <NewTag className="px-1.5 text-[10px] leading-4 normal-case">Novo desde {fresh[name].slice(8)}/{fresh[name].slice(5, 7)}</NewTag>}
                      {isFiller && <span className="rounded border border-dashed border-muted-foreground/50 px-1.5 py-0 text-[10px] font-semibold text-muted-foreground">Opcional</span>}
                    </span>
                    {move.desc && <span className="text-muted-foreground">{move.desc}</span>}
                  </div>
                ) : <span />}
              </li>
            );
          })}
        </ul>
        {build.fillers?.length && build.alts?.length ? (
          <div className="mt-1 grid gap-2 rounded-lg border border-dashed bg-muted/35 p-3">
            <div className="grid gap-0.5">
              <span className="text-xs font-semibold text-foreground">
                {build.fillers.length === 1 ? 'Outras opções para o slot opcional' : 'Outras opções para os slots opcionais'}
              </span>
              <span className="text-xs text-muted-foreground">
                {build.fillers.length === 1 ? 'O golpe marcado como opcional quase não muda a nota — você pode trocá-lo por:' : 'Os golpes marcados como opcionais quase não mudam a nota — você pode trocá-los por:'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {build.alts.map(alt => {
                const move = MOVES.get(alt.name);
                return (
                  <button key={alt.name} type="button" onClick={() => openMove(alt.name)}
                    className="inline-flex items-center gap-1.5 rounded-md border bg-card pr-2 transition-transform hover:border-primary/50 active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-ring">
                    <MoveChip name={alt.name} type={move?.type} machine={alt.machine} className="h-6 rounded-r-none px-2 text-[11px]" />
                    <span className="text-[11px] font-medium text-muted-foreground">{alt.reason}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </Section>
      <div className="grid grid-cols-2 gap-3">
        <Section title="Natureza">
          <p className="text-sm"><span className="font-semibold">{build.natures[0] ?? '—'}</span>
            {build.natures.length > 1 && <span className="text-muted-foreground"> ou {build.natures.slice(1).join(', ')}</span>}</p>
        </Section>
        <Section title="IVs prioritários">
          <ol className="flex flex-wrap gap-1 text-sm">
            {build.priority.map((stat, index) => <li key={stat} className="rounded-md bg-muted px-1.5 py-0.5 font-semibold">{index + 1}. {STATS[stat] ?? stat}</li>)}
          </ol>
        </Section>
      </div>
      {kind === 'pve' && build.why?.length ? (
        <Section title="Por que essa nota">
          <ul className="grid list-disc gap-1.5 pl-4 text-sm leading-6 text-muted-foreground marker:text-muted-foreground/60">
            {build.why.map(line => <li key={line}><MoveText text={line} onOpen={openMove} /></li>)}
          </ul>
        </Section>
      ) : null}
      {kind === 'pve' && build.strong?.length ? (
        <Section title="Forte contra (4×)">
          <div className="flex flex-wrap gap-1.5">
            {build.strong.map(types => (
              <span key={types.join()} className="flex gap-0.5" title={typeNames(types)}>{types.map(type => <TypeBadge key={type} type={type} />)}</span>
            ))}
          </div>
        </Section>
      ) : null}
      {kind === 'pve' && build.levels?.length ? <HuntBands levels={build.levels} /> : null}
    </div>
  );
}

/** "Caçar contra": up to three options per band of 25 levels, numbers on the screen (they were in tooltips). */
function HuntBands({ levels }: { levels: NonNullable<Build['levels']> }) {
  return (
    <Section title="Onde caçar, por faixa de nível">
      <div className="overflow-hidden rounded-lg border">
        {[...levels].reverse().map(band => (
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
                        <span className="text-xs text-muted-foreground">{who} · {LIST.regions[option.region] ?? option.region} · Nv. rec. {option.recLv} · {integer.format(option.kph)} abates/h</span>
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
      <p className="text-xs text-muted-foreground">XP/h sem bônus de XP; ₽/h com loot e lucro das capturas.</p>
    </Section>
  );
}
