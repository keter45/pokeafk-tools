import { ChevronDown } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

/**
 * Help of a tab (scripts/tierlist-help.mjs, the same text as tierlist.html): one lead sentence and the
 * details folded (DESIGN.md "Ajuda por aba"). The body is the project's own HTML.
 */
export function HelpBlock({ help }: { help?: { lead: string; summary: string; body: string } }) {
  if (!help) return null;
  return (
    <div className="grid gap-1">
      <p className="text-muted-foreground">{help.lead}</p>
      <Collapsible>
        <CollapsibleTrigger className="group inline-flex items-center gap-1 text-sm font-medium text-primary">
          <ChevronDown className="size-4 transition-transform group-data-[state=open]:rotate-180" aria-hidden />{help.summary}
        </CollapsibleTrigger>
        <CollapsibleContent>
          {/* Radix passes children to the content, so the HTML goes in an element of its own. */}
          <div className="help-body mt-2 grid gap-4 rounded-xl border bg-card p-4 text-sm md:grid-cols-2" dangerouslySetInnerHTML={{ __html: help.body }} />
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
