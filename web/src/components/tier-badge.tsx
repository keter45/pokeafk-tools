import { cn } from '@/lib/utils';

export type Tier = 'S' | 'A' | 'B' | 'C' | 'D';
export const TIER_BG: Record<Tier, string> = { S: 'bg-tier-s', A: 'bg-tier-a', B: 'bg-tier-b', C: 'bg-tier-c', D: 'bg-tier-d' };

/** The tier letter on its fixed color (S red, A orange, B yellow, C green, D blue), dark ink. */
export function TierBadge({ tier, label, className }: { tier: Tier; label?: string; className?: string }) {
  return (
    <span className={cn('inline-flex h-5 items-center gap-1 rounded-md px-1.5 text-xs font-bold text-tier-ink', TIER_BG[tier], className)}>
      {label && <span className="font-semibold opacity-80">{label}</span>}
      {tier}
    </span>
  );
}
