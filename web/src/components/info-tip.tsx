import type { ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useFinePointer } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';

/** One fact per line (DESIGN.md "Dicas"): a short label, a colon and the values. */
export type TipLine = string | [label: string, value: ReactNode];

/** Tip content: a title line and one fact per line. */
export function TipBody({ title, lines }: { title?: ReactNode; lines: TipLine[] }) {
  return (
    <div className="grid gap-1 text-left">
      {title && <p className="font-semibold">{title}</p>}
      {lines.filter(Boolean).map((line, index) => typeof line === 'string'
        ? <p key={index} className="text-muted-foreground">{line}</p>
        : <p key={index}><span className="text-muted-foreground">{line[0]}: </span><span className="tabular-nums">{line[1]}</span></p>)}
    </div>
  );
}

const richTip = 'max-w-xs bg-popover px-3 py-2 text-[13px] leading-snug text-popover-foreground shadow-md ring-1 ring-border';

/**
 * Extra detail for an element. Tooltip on a mouse (shadcn/ui Tooltip, Radix), popover on touch,
 * because a tooltip never opens with a tap (NN/g, shadcn/ui issue #86). Keep what the task needs on
 * the screen: the tip only adds detail. The trigger must be focusable (a button or a link).
 */
export function InfoTip({ content, children, side = 'top', rich = true, className }: {
  content: ReactNode; children: ReactNode; side?: 'top' | 'bottom' | 'left' | 'right'; rich?: boolean; className?: string;
}) {
  const fine = useFinePointer();
  if (fine) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent side={side} sideOffset={6} className={cn(rich && richTip, className)} arrowClassName={rich ? 'bg-popover fill-popover' : undefined}>{content}</TooltipContent>
      </Tooltip>
    );
  }
  return (
    <Popover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent side={side} sideOffset={6} className={cn('w-auto max-w-[min(20rem,calc(100vw-2rem))] px-3 py-2 text-[13px] leading-snug', className)}>{content}</PopoverContent>
    </Popover>
  );
}
