import { CircleHelp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

type Help = { lead: string; summary: string; body: string };

/**
 * Help of a tab (scripts/tierlist-help.mjs): a small "Como funciona" button next to the title that opens
 * the explanation in a dialog (pedido do usuário, 2026-12-08: the lead sentence under the title took
 * space on every tab). The body is the project's own HTML; `children` replaces it on tabs with their own.
 */
export function HelpButton({ help, title, lead, children, className }: {
  help?: Help; title?: string; lead?: string; children?: React.ReactNode; className?: string;
}) {
  if (!help && !children) return null;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className={cn('h-7 gap-1 px-2 text-xs font-medium text-muted-foreground hover:text-foreground', className)}>
          <CircleHelp className="size-4" aria-hidden />Como funciona
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title ?? help?.summary}</DialogTitle>
          <DialogDescription>{lead ?? help?.lead}</DialogDescription>
        </DialogHeader>
        {children ?? <div className="help-body grid gap-4 text-sm md:grid-cols-2" dangerouslySetInnerHTML={{ __html: help!.body }} />}
      </DialogContent>
    </Dialog>
  );
}

/** Title of a tab with its help button beside it. */
export function PageTitle({ children, help, extra }: { children: React.ReactNode; help?: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <h1 className="flex items-center gap-2 text-xl font-bold">{children}</h1>
      {help}
      {extra}
    </div>
  );
}
