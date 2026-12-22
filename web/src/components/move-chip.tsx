import { typeFill } from '@/components/type-badge';
import { machineBadgeClass } from '@/lib/pokemon';
import { cn } from '@/lib/utils';

/** A move on the color of its type (DESIGN.md "Golpes na cor do tipo"); HM blue, Mini TM teal, rare TM green; dashed border when optional (filler);
 * isNew: the move entered the moveset lately, a "Novo" tag over the corner so the name keeps its room. */
export function MoveChip({ name, type, machine, filler, isNew, title, className }: {
  name: string; type?: string; machine?: string; filler?: boolean; isNew?: boolean; title?: string; className?: string;
}) {
  const chip = (
    <span title={title}
      className={cn('flex h-7 min-w-0 items-center gap-1 rounded-md px-2 text-xs font-semibold',
        filler && 'border border-dashed border-black/40 opacity-85 dark:border-white/50', className)}
      style={{ background: type ? typeFill(type) : 'var(--muted)', color: type ? 'var(--fill-ink)' : undefined }}>
      <span className="min-w-0 truncate">{name}</span>
      {machine && (
        <span className={cn('ml-auto shrink-0 rounded px-1 text-[10px] leading-4 font-extrabold ring-1 ring-white/60',
          machineBadgeClass(machine))}>{machine}</span>
      )}
    </span>
  );
  // Outside the chip: the dashed (optional) chip is translucent and would fade the tag.
  return isNew ? <span className="relative grid min-w-0">{chip}<NewTag className="absolute -top-2.5 left-1" /></span> : chip;
}

/** "Novo" in the page's ink, apart from the tier and type colors. */
export function NewTag({ className, children = 'Novo' }: { className?: string; children?: React.ReactNode }) {
  return <span className={cn('rounded bg-foreground px-1 text-[9px] leading-3.5 font-extrabold tracking-wide text-background uppercase ring-1 ring-card', className)}>{children}</span>;
}
