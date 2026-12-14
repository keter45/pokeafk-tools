import { MoveChip } from '@/components/move-chip';

export interface MoveUseEntry { name: string; type?: string; share: number }

/** Renders a list of move chips with optional usage percentage badges. */
export function MoveUsageList({ entries, label }: { entries: MoveUseEntry[]; label?: string }) {
  if (!entries.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {label && <span className="text-xs text-muted-foreground">{label}</span>}
      {entries.map(entry => (
        <span key={entry.name} className="inline-flex items-center gap-1">
          <MoveChip name={entry.name} type={entry.type} className="h-6 text-[11px]" />
          {entry.share > 0 && <span className="text-[11px] text-muted-foreground tabular-nums">{entry.share}%</span>}
        </span>
      ))}
    </div>
  );
}
