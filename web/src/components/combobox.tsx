import { useState, type ReactNode } from 'react';
import { ChevronsUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export interface ComboOption { value: string; label: string; search?: string; icon?: ReactNode; hint?: ReactNode }

/**
 * A select with search, for long lists (species, moves). shadcn/ui "Combobox" (Popover + Command):
 * the field shows the choice, typing filters by name or number, arrows and Enter pick.
 */
export function Combobox({ value, options, onChange, placeholder, searchPlaceholder, empty, label, className, children }: {
  value: string; options: ComboOption[]; onChange: (value: string) => void; placeholder: string; searchPlaceholder: string;
  empty: string; label: string; className?: string; children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find(option => option.value === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-expanded={open} aria-label={label}
          className={cn('h-9 w-full min-w-0 justify-between gap-2 px-2.5 font-normal', className)}>
          {children ?? (
            <span className="flex min-w-0 items-center gap-2">
              {current?.icon}
              <span className={cn('truncate', !current && 'text-muted-foreground')}>{current?.label ?? placeholder}</span>
            </span>
          )}
          <ChevronsUpDown className="size-4 shrink-0 opacity-50" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(22rem,calc(100vw-2rem))] p-0" align="start">
        <Command filter={(item, search, keywords) => (((keywords ?? []).join(' ') + ' ' + item).toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
          .includes(search.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')) ? 1 : 0)}>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList className="max-h-72">
            <CommandEmpty>{empty}</CommandEmpty>
            <CommandGroup>
              {options.map(option => (
                <CommandItem key={option.value} value={option.value} keywords={[option.label, option.search ?? '']}
                  onSelect={() => { onChange(option.value); setOpen(false); }}
                  className={cn(option.value === value && 'bg-accent/60')}>
                  {option.icon}
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  {option.hint && <span className="shrink-0 text-xs text-muted-foreground">{option.hint}</span>}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
