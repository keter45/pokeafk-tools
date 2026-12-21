import { ArrowUpRight } from 'lucide-react';
import { MoveChip } from '@/components/move-chip';
import { Sprite } from '@/components/sprite';
import { TierBadge } from '@/components/tier-badge';
import { TypeBadge } from '@/components/type-badge';
import { decimal } from '@/lib/format';
import { ROLES, STATS, typeNames } from '@/lib/pokemon';
import type { ListMode } from '@/lib/router';
import { artUrl } from '@/lib/sprites';
import { LIST_ICONS, LIST_SHORT } from '../tierlist/icons';
import type { MoveSet } from '../tierlist/data';
import { ALL_SINNOH_MOVES, bestSinnohAgainst, pickSinnohBuild, sinnohMachineOf, type SinnohEntry } from './data';

/**
 * One hypothetical Sinnoh Pokémon card. Keeps the same scannable structure as EntryCard,
 * while surfacing cross-gen pre-evolutions (what players can farm today) and flagging estimated Gen 4 moves.
 */
export function SinnohCard({ entry, mode, moveSet, bossId, vs, onOpen }: {
  entry: SinnohEntry; mode: ListMode; moveSet: MoveSet; bossId: string; vs: string[]; onOpen: () => void;
}) {
  const list = moveSet === 'tm' ? entry.tm : entry;
  const build = mode === 'general' ? null : pickSinnohBuild(entry, mode, moveSet, bossId);
  const score = build ? build.score : list.general.score;
  const original = build && moveSet === 'tm' && mode !== 'general' ? pickSinnohBuild(entry, mode, 'base', bossId) : null;
  const hit = vs.length ? bestSinnohAgainst(entry, vs, mode, moveSet, bossId) : 0;
  const estimatedSet = new Set(entry.estimatedMoves ?? []);
  const preTier = entry.evolvesFrom?.current?.[mode];

  return (
    <button type="button" onClick={onOpen} aria-haspopup="dialog"
      className="group grid content-start gap-2.5 rounded-xl border border-amber-500/25 bg-card p-3 text-left transition-[border-color,box-shadow] outline-none hover:border-amber-500/60 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring">
      <div className="flex items-start gap-3">
        <Sprite src={artUrl(entry.id)} size={56} className="rounded-lg bg-muted/60" />
        <div className="grid min-w-0 flex-1 gap-1">
          <div className="flex items-baseline gap-2">
            <span className="truncate text-[15px] font-bold group-hover:underline">{entry.name}</span>
            <span className="text-xs text-muted-foreground tabular-nums">#{String(entry.dex).padStart(3, '0')}</span>
            <span className="ml-auto text-lg leading-none font-extrabold tabular-nums">{decimal.format(score)}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {entry.types.map(type => <TypeBadge key={type} type={type} />)}
            {build && <span className="text-xs text-muted-foreground">{ROLES[build.role] ?? build.role}</span>}
            {(entry.mega || entry.legendary) && (
              <span className="rounded border px-1 text-[10px] font-semibold text-muted-foreground uppercase">
                {entry.mega ? 'Mega' : 'Lendário'}
              </span>
            )}
            {original && original.tier !== build!.tier && <TierBadge tier={original.tier} label="sem TMs" className="h-4 text-[10px]" />}
          </div>
        </div>
      </div>

      {entry.evolvesFrom && (
        <div className="flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2 py-1 text-xs text-amber-800 dark:text-amber-200">
          <ArrowUpRight className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">Evolui de <b>{entry.evolvesFrom.name}</b></span>
          {preTier && (
            <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-[11px]">
              <span className="opacity-75">hoje</span>
              <TierBadge tier={preTier} className="h-4 min-w-4 px-1 text-[10px]" />
            </span>
          )}
        </div>
      )}

      {hit > 0 && (
        <span className="w-fit rounded-md bg-primary/15 px-1.5 py-0.5 text-xs font-semibold text-primary">
          {decimal.format(hit)}× {typeNames(vs)}
        </span>
      )}

      {mode === 'general' ? (
        <div className="grid grid-cols-3 gap-1.5">
          {(['pve', 'boss', 'pvp'] as const).map(key => {
            const Icon = LIST_ICONS[key];
            return (
              <span key={key} className="flex items-center justify-center gap-1.5 rounded-md bg-muted/70 py-1 text-xs font-medium text-muted-foreground">
                <Icon className="size-3.5" aria-hidden />{LIST_SHORT[key]} <TierBadge tier={list[key].tier} className="h-4 px-1" />
              </span>
            );
          })}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-1">
            {build!.moves.map(name => {
              const isFiller = build!.fillers?.includes(name);
              const isEst = estimatedSet.has(name);
              return (
                <MoveChip key={name} name={name} type={ALL_SINNOH_MOVES.get(name)?.type}
                  machine={sinnohMachineOf(build!, name)} filler={isFiller} estimated={isEst}
                  title={isEst ? 'Golpe novo de Sinnoh (parâmetros estimados no padrão do pokeAFK)' : isFiller ? 'Golpe opcional (filler)' : undefined} />
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">{build!.natures[0] ?? '—'}</span>
            {' · IVs '}<span className="font-semibold text-foreground">{build!.priority.map(stat => STATS[stat] ?? stat).join(' → ') || '—'}</span>
          </p>
        </>
      )}
    </button>
  );
}
