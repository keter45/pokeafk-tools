import { TYPE_COLORS, TYPE_NAMES } from '@/lib/pokemon';
import { cn } from '@/lib/utils';

/** Fill of a type: the game's color deepened (DESIGN.md "Cor dos tipos escurecida"), always light ink. */
export const typeFill = (type: string) => `color-mix(in srgb, ${TYPE_COLORS[type] ?? '#888'} var(--fill), var(--deep))`;

export function TypeBadge({ type, className, children }: { type: string; className?: string; children?: React.ReactNode }) {
  return (
    <span className={cn('inline-flex h-5 items-center rounded-md px-1.5 text-[11px] font-bold tracking-wide uppercase', className)}
      style={{ background: typeFill(type), color: 'var(--fill-ink)' }}>
      {children ?? TYPE_NAMES[type] ?? type}
    </span>
  );
}
