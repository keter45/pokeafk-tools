import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Camera, Check, Link2, Search, X } from 'lucide-react';
import { typeFill } from '@/components/type-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCopyLink } from '@/hooks/use-copy-link';
import { clampInt } from '@/lib/format';
import { NATURE_NAMES, natureLabel } from '@/lib/pokemon';
import { cn } from '@/lib/utils';

/** Search input with a left-aligned Search icon and accessible sr-only label. */
export function SearchInput({ value, onChange, label, placeholder = label, className }: {
  value: string; onChange: (value: string) => void; label: string; placeholder?: string; className?: string;
}) {
  return (
    <label className={cn('relative w-full sm:w-auto sm:min-w-52 sm:flex-1 sm:max-w-72', className)}>
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input type="search" value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} className="pl-8" />
    </label>
  );
}

/** Compact toolbar select with aria-label and [value, label] options. */
export function LabeledSelect({ value, onChange, label, options, triggerClassName }: {
  value: string; onChange: (value: string) => void; label: string; options: readonly [string, string][]; triggerClassName?: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className={cn('min-w-0 flex-1 basis-32 sm:w-auto sm:flex-none', triggerClassName)}><SelectValue /></SelectTrigger>
      <SelectContent>{options.map(([key, name]) => <SelectItem key={key} value={key}>{name}</SelectItem>)}</SelectContent>
    </Select>
  );
}

export interface FilterChip {
  key: string;
  label: string;
  remove: () => void;
  type?: string;
}

/** Active filters bar: removable chips (optional Pokémon type fill) + "Limpar filtros". */
export function ActiveFilterChips({ chips, onClear, className }: { chips: FilterChip[]; onClear: () => void; className?: string }) {
  if (!chips.length) return null;
  return (
    <div className={cn('-mt-2 flex flex-wrap items-center gap-2', className)} role="region" aria-label="Filtros ligados">
      {chips.map(chip => (
        <Badge key={chip.key} variant="secondary" className="gap-1 py-1 pr-1 pl-2.5 text-xs"
          style={chip.type ? { background: typeFill(chip.type), color: 'var(--fill-ink)' } : undefined}>
          {chip.label}
          <button type="button" onClick={chip.remove} className="rounded-full p-0.5 hover:bg-foreground/10" aria-label={'Remover ' + chip.label}>
            <X className="size-3" />
          </button>
        </Badge>
      ))}
      <Button type="button" variant="link" size="sm" className="h-auto px-1" onClick={onClear}>Limpar filtros</Button>
    </div>
  );
}

/** Centered dashed empty state with an optional reset button. */
export function EmptyState({ message, actionLabel = 'Limpar filtros', onAction, className }: {
  message: string; actionLabel?: string; onAction?: () => void; className?: string;
}) {
  return (
    <div className={cn('grid justify-items-center gap-3 rounded-xl border border-dashed p-10 text-center', className)}>
      <p className="font-medium">{message}</p>
      {onAction && <Button type="button" variant="outline" onClick={onAction}>{actionLabel}</Button>}
    </div>
  );
}

/** Controlled integer input that keeps a string draft while typing and restores on blur. */
export function NumberInput({ id, label, value, min, max, onChange, className, inputClassName, selectOnFocus }: {
  id: string; label?: ReactNode; value: number; min: number; max: number; onChange: (value: number) => void;
  className?: string; inputClassName?: string; selectOnFocus?: boolean;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const input = (
    <Input id={id} type="number" inputMode="numeric" min={min} max={max} value={text}
      className={cn('h-9 tabular-nums', inputClassName)}
      onFocus={selectOnFocus ? event => event.currentTarget.select() : undefined}
      onChange={event => {
        setText(event.target.value);
        if (event.target.value === '') return;
        const num = Number(event.target.value);
        if (Number.isFinite(num)) onChange(clampInt(num, min, max));
      }}
      onBlur={() => setText(String(value))} />
  );
  if (label == null) return input;
  return (
    <div className={cn('grid gap-1', className)}>
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      {input}
    </div>
  );
}

/** Proportional horizontal bar used for times, DPS, yields and comparisons. */
export function MetricBar({ ratio, className, barClassName }: { ratio: number; className?: string; barClassName?: string }) {
  const width = Math.max(0, Math.min(100, ratio * 100));
  return (
    <span className={cn('block h-1.5 w-full overflow-hidden rounded-full bg-muted', className)} aria-hidden>
      <span className={cn('block h-full rounded-full bg-primary transition-[width] duration-300', barClassName)} style={{ width: `${width}%` }} />
    </span>
  );
}

/** Nature selector displaying the 25 natures with their +10% / −10% stat modifiers. */
export function NatureSelect({ id, value, onChange, style = 'medium', triggerClassName }: {
  id?: string; value: number; onChange: (index: number) => void; style?: 'short' | 'medium'; triggerClassName?: string;
}) {
  return (
    <Select value={String(value)} onValueChange={next => onChange(Number(next))}>
      <SelectTrigger id={id} className={cn('h-9 w-full', triggerClassName)}><SelectValue /></SelectTrigger>
      <SelectContent>
        {NATURE_NAMES.map((_, index) => (
          <SelectItem key={index} value={String(index)}>{natureLabel(index, style)}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Button that copies a generated link with temporary "Copiado" feedback. */
export function CopyLinkButton({ getLink, label = 'Copiar link', copiedLabel = 'Link copiado', className, size = 'sm', variant = 'outline' }: {
  getLink: () => string; label?: string; copiedLabel?: string; className?: string;
  size?: 'default' | 'sm' | 'lg' | 'icon'; variant?: 'default' | 'outline' | 'secondary' | 'ghost';
}) {
  const { copied, copy } = useCopyLink();
  return (
    <Button type="button" variant={variant} size={size} className={cn('active:scale-[0.96] transition-transform', className)} onClick={() => copy(getLink())}>
      {copied ? <Check className="size-3.5 text-ok" aria-hidden /> : <Link2 className="size-3.5" aria-hidden />}
      {copied ? copiedLabel : label}
    </Button>
  );
}

/** Hidden image file input + trigger button for browser OCR screenshot reading. */
export function OcrUploadButton({ onFile, label = 'Ler print', busyLabel = 'Lendo…', busy = false, className, size = 'sm', variant = 'outline' }: {
  onFile: (file: File) => void; label?: string; busyLabel?: string; busy?: boolean; className?: string;
  size?: 'default' | 'sm' | 'lg' | 'icon'; variant?: 'default' | 'outline' | 'secondary' | 'ghost';
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={inputRef} type="file" accept="image/*" hidden
        onChange={event => {
          const picked = event.target.files?.[0];
          if (picked) onFile(picked);
          event.target.value = '';
        }} />
      <Button type="button" variant={variant} size={size} disabled={busy}
        className={cn('active:scale-[0.96] transition-transform', className)}
        onClick={() => inputRef.current?.click()}>
        <Camera className="size-3.5" aria-hidden />
        {busy ? busyLabel : label}
      </Button>
    </>
  );
}
