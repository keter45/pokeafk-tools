import { typeFill } from '@/components/type-badge';
import { cn } from '@/lib/utils';

/** A move on the color of its type (DESIGN.md "Golpes na cor do tipo"); HM blue, Mini TM teal, rare TM green; dashed border when optional (filler). */
export function MoveChip({ name, type, machine, filler, title, className }: {
  name: string; type?: string; machine?: string; filler?: boolean; title?: string; className?: string;
}) {
  return (
    <span title={title}
      className={cn('flex h-7 min-w-0 items-center gap-1 rounded-md px-2 text-xs font-semibold',
        filler && 'border border-dashed border-black/40 opacity-85 dark:border-white/50', className)}
      style={{ background: type ? typeFill(type) : 'var(--muted)', color: type ? 'var(--fill-ink)' : undefined }}>
      <span className="min-w-0 truncate">{name}</span>
      {machine && (
        <span className={cn('ml-auto shrink-0 rounded px-1 text-[10px] leading-4 font-extrabold text-white ring-1 ring-white/60',
          machine === 'HM' ? 'bg-[#1746a2]' : machine === 'Mini' ? 'bg-[#0f766e]' : 'bg-[#15703a]')}>{machine}</span>
      )}
    </span>
  );
}
