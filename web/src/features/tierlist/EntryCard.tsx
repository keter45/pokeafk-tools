import { MoveChip, NewTag } from '@/components/move-chip';
import { Sprite } from '@/components/sprite';
import { TierBadge } from '@/components/tier-badge';
import { TypeBadge } from '@/components/type-badge';
import { decimal } from '@/lib/format';
import { ROLES, STATS, typeNames } from '@/lib/pokemon';
import type { ListMode } from '@/lib/router';
import { artUrl } from '@/lib/sprites';
import { cn } from '@/lib/utils';
import { MOVES, bestAgainst, machineOf, newMovesOf, pickBuild, type Entry, type MoveSet } from './data';
import { LIST_ICONS, LIST_SHORT } from './icons';

/**
 * One Pokémon in a tier row. The whole card is one button that opens the detail panel (moves explained,
 * nature, IVs, hunts, the model's note): the card itself keeps only what tells the Pokémon apart.
 */
export function EntryCard({ entry, mode, moveSet, bossId, vs, onOpen }: {
  entry: Entry; mode: ListMode; moveSet: MoveSet; bossId: string; vs: string[]; onOpen: () => void;
}) {
  const list = moveSet === 'tm' ? entry.tm : entry;
  const build = mode === 'general' ? null : pickBuild(entry, mode, moveSet, bossId);
  const score = build ? build.score : list.general.score;
  const original = build && moveSet === 'tm' && mode !== 'general' ? pickBuild(entry, mode, 'base', bossId) : null;
  const fresh = mode === 'general' ? {} : newMovesOf(entry, mode, moveSet, bossId);
  const hit = vs.length ? bestAgainst(entry, vs, mode, moveSet, bossId) : 0;
  return (
    <button type="button" onClick={onOpen} aria-haspopup="dialog"
      className="group grid content-start gap-2.5 rounded-xl border bg-card p-3 text-left transition-[border-color,box-shadow] outline-none hover:border-primary/50 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring">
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
            {(entry.mega || entry.legendary) && <span className="rounded border px-1 text-[10px] font-semibold text-muted-foreground uppercase">{entry.mega ? 'Mega' : 'Lendário'}</span>}
            {original && original.tier !== build!.tier && <TierBadge tier={original.tier} label="sem TMs" className="h-4 text-[10px]" />}
          </div>
        </div>
      </div>
      {hit > 0 && (
        <span className="w-fit rounded-md bg-primary/15 px-1.5 py-0.5 text-xs font-semibold text-primary">{decimal.format(hit)}× {typeNames(vs)}</span>
      )}
      {mode === 'general' ? (
        <div className="grid grid-cols-3 gap-1.5">
          {(['pve', 'boss', 'pvp'] as const).map(key => {
            const Icon = LIST_ICONS[key];
            const hasNew = Object.keys(newMovesOf(entry, key, moveSet)).length > 0;
            return (
              <span key={key} className="relative flex items-center justify-center gap-1.5 rounded-md bg-muted/70 py-1 text-xs font-medium text-muted-foreground">
                <Icon className="size-3.5" aria-hidden />{LIST_SHORT[key]} <TierBadge tier={list[key].tier} className="h-4 px-1" />
                {hasNew && <NewTag className="absolute -top-2.5 left-1" />}
              </span>
            );
          })}
        </div>
      ) : (
        <>
          <div className={cn('grid grid-cols-2 gap-1', Object.keys(fresh).length > 0 && 'gap-y-3 pt-1.5')}>
            {build!.moves.map(name => {
              const isFiller = build!.fillers?.includes(name);
              return (
                <MoveChip key={name} name={name} type={MOVES.get(name)?.type} machine={machineOf(build!, name)}
                  filler={isFiller} isNew={!!fresh[name]} title={isFiller ? 'Golpe opcional (filler) — abra o cartão para ver alternativas' : undefined} />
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
