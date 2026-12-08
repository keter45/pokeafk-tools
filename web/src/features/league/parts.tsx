import { useState } from 'react';
import { Check, CircleDot, Lock, Plus, TriangleAlert } from 'lucide-react';
import { Sprite } from '@/components/sprite';
import { TypeBadge } from '@/components/type-badge';
import { artUrl } from '@/lib/sprites';
import { TYPE_COLORS } from '@/lib/pokemon';
import { cn } from '@/lib/utils';
import { HUNT } from '../hunt/data';
import { gameAsset, monName, titleCase, type Level, type Region, type Stage } from './data';
import { STEP_TEXT, type StepState } from './store';

// Pieces of the Guia da Liga. Status always shows an icon with its text (PatternFly status), and the
// chance always shows the number next to its color.

export const LEVEL_TEXT: Record<Level, string> = { ok: 'text-ok', mid: 'text-mid', low: 'text-low', none: 'text-muted-foreground' };
const LEVEL_BAR: Record<Level, string> = { ok: 'bg-ok', mid: 'bg-mid', low: 'bg-low', none: 'bg-muted-foreground/40' };

/** Pokémon art on a tint of its first type. */
export function Art({ dex, shiny, size = 56, className }: { dex: number; shiny?: boolean; size?: number; className?: string }) {
  const color = TYPE_COLORS[HUNT.species[dex]?.types[0] ?? ''] ?? '#888';
  return (
    <span className={cn('grid shrink-0 place-items-center rounded-[28%]', className)}
      style={{ width: size, height: size, background: `color-mix(in srgb, ${color} 16%, transparent)` }}>
      <Sprite src={artUrl(dex, shiny)} size={Math.round(size * 0.86)} />
    </span>
  );
}

/** The game's picture of a leader (pokeafk.io), the initial while it loads or when it fails. */
export function Portrait({ stage, size = 34, className }: { stage: Pick<Stage, 'name' | 'portrait'>; size?: number; className?: string }) {
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const src = gameAsset(stage.portrait);
  return (
    <span className={cn('relative grid shrink-0 place-items-center overflow-hidden rounded-[26%] bg-muted', className)} style={{ width: size, height: size }} aria-hidden>
      {state !== 'ok' && <b className="text-[11px] uppercase text-muted-foreground">{stage.name.slice(0, 1)}</b>}
      {src && state !== 'error' && (
        <img src={src} alt="" width={size} height={size} className={cn('pixel absolute inset-0 size-full object-contain', state !== 'ok' && 'invisible')}
          onLoad={() => setState('ok')} onError={() => setState('error')} />
      )}
    </span>
  );
}

/** A badge from the game's sheet of 8 (24 px each), the number while it loads. */
export function BadgeIcon({ region, stage, size = 24 }: { region: Region; stage: Stage; size?: number }) {
  const [loaded, setLoaded] = useState(false);
  const src = gameAsset(region.badges);
  const scale = size / 24;
  return (
    <span className="relative grid shrink-0 place-items-center overflow-hidden rounded-md" aria-hidden
      style={{ width: size, height: size, background: `color-mix(in srgb, ${TYPE_COLORS[stage.type ?? ''] ?? '#888'} 30%, var(--card))` }}>
      {!loaded && <b className="text-[11px]">{stage.badge}</b>}
      {src && <img src={src} alt="" onLoad={() => setLoaded(true)} className={cn('pixel absolute top-0 left-0 max-w-none', !loaded && 'invisible')}
        style={{ width: 192 * scale, height: size, transform: `translateX(${(stage.badge! - 1) * -size}px)` }} />}
    </span>
  );
}

const STEP_ICON: Record<StepState, typeof Check> = { won: Check, next: CircleDot, locked: Lock };
export const STEP_COLOR: Record<StepState, string> = { won: 'text-ok', next: 'text-primary', locked: 'text-muted-foreground' };
export function StepIcon({ state, className }: { state: StepState; className?: string }) {
  const Icon = STEP_ICON[state];
  return <Icon className={cn('size-3.5 shrink-0', STEP_COLOR[state], className)} aria-hidden strokeWidth={2.5} />;
}
export function StatusPill({ state }: { state: StepState }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold', STEP_COLOR[state],
      state === 'won' && 'border-ok/40 bg-ok/10', state === 'next' && 'border-primary/40 bg-primary/10')}>
      <StepIcon state={state} />{STEP_TEXT[state]}
    </span>
  );
}
export const WarnIcon = ({ className }: { className?: string }) => <TriangleAlert className={cn('size-4 shrink-0 text-mid', className)} aria-hidden />;

/** Chance bar with a tick at the goal. */
export function Meter({ chance, goal, level, className }: { chance: number | null | undefined; goal: number; level: Level; className?: string }) {
  return (
    <span className={cn('relative block h-2 overflow-hidden rounded-full bg-muted', className)} aria-hidden>
      <span className={cn('absolute inset-y-0 left-0 rounded-full transition-[width]', LEVEL_BAR[level])} style={{ width: (chance ?? 0) * 100 + '%' }} />
      <span className="absolute inset-y-0 w-0.5 bg-foreground/50" style={{ left: goal + '%' }} />
    </span>
  );
}

/** A Pokémon of the team, the PC or a rival: art, name, a status line and the types. */
export function MonCard({ dex, shiny, status, lead, warn, types = true, onClick, label }: {
  dex: number; shiny?: boolean; status: string; lead?: boolean; warn?: boolean; types?: boolean; onClick?: () => void; label?: string;
}) {
  const species = HUNT.species[dex];
  if (!species) return null;
  const body = (
    <>
      {lead && <span className="absolute top-1.5 left-1.5 rounded bg-primary px-1 text-[10px] font-bold text-primary-foreground uppercase">Líder</span>}
      <Art dex={dex} shiny={shiny} size={52} />
      <span className="grid min-w-0 justify-items-center gap-0.5">
        <b className="max-w-full truncate text-sm">{species.name}</b>
        <small className={cn('text-xs text-muted-foreground tabular-nums', warn && 'font-semibold text-mid')}>{status}</small>
      </span>
      {types && <span className="flex flex-wrap justify-center gap-1">{species.types.map(type => <TypeBadge key={type} type={type} className="h-4 px-1 text-[10px]" />)}</span>}
    </>
  );
  const frame = cn('relative grid min-w-0 content-start justify-items-center gap-1.5 rounded-xl border bg-card p-2.5 text-center',
    warn && 'border-mid/60', lead && 'border-primary/50');
  return onClick
    ? <button type="button" onClick={onClick} aria-label={label ?? species.name} className={cn(frame, 'transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none')}>{body}</button>
    : <div className={frame}>{body}</div>;
}

export function EmptySlot({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick}
      className={cn('grid min-h-28 place-content-center justify-items-center gap-1 rounded-xl border border-dashed text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground', className)}>
      <Plus className="size-5" aria-hidden />Adicionar
    </button>
  );
}

export const stageTitle = (stage: Stage) => stage.badgeName ? 'Insígnia ' + titleCase(stage.badgeName) : stage.kind === 'champion' ? 'Campeão' : 'Elite ' + (stage.index - 7);
export const rivalName = (stage: Stage) => titleCase(stage.name);
export { monName };
