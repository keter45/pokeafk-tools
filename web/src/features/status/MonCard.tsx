import { useEffect, useRef, useState } from 'react';
import { Camera, ChevronDown, SlidersHorizontal, Sparkles } from 'lucide-react';
import { Combobox, type ComboOption } from '@/components/combobox';
import { Sprite } from '@/components/sprite';
import { TypeBadge } from '@/components/type-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { decimal, integer } from '@/lib/format';
import { artUrl } from '@/lib/sprites';
import { cn } from '@/lib/utils';
import {
  LAB_MAX_LEVEL, NATURE_NAMES, STAR_MAX_LEVEL, STAT_KEYS, STAT_SHORT,
  natureLabel, type ComputedMon, type MonBuild, type StatKey,
} from './calc';

const IV_PRESETS = [0, 15, 25, 28, 31] as const;

const IV_TIER_TONE: Record<number, string> = {
  1: 'border-rose-500/40 bg-rose-500/12 text-rose-700 dark:text-rose-300',
  2: 'border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300',
  3: 'border-yellow-500/40 bg-yellow-500/12 text-yellow-800 dark:text-yellow-300',
  4: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  5: 'border-muted-foreground/30 bg-muted text-muted-foreground',
};

function IvNumberInput({ id, label, value, highlight, natDir, onChange }: {
  id: string;
  label: string;
  value: number;
  highlight: boolean;
  natDir: 'up' | 'down' | null;
  onChange: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);

  return (
    <div className="grid gap-1">
      <Label htmlFor={id} className="flex items-center justify-between gap-1 text-xs text-muted-foreground">
        <span className={cn('truncate', highlight && 'font-semibold text-foreground')}>
          {label}
          {highlight && <span className="ml-0.5 text-primary" title="Atributo principal de ataque">•</span>}
        </span>
        {natDir === 'up' && <span className="text-[10px] font-bold text-ok" title="Natureza +10%">▲</span>}
        {natDir === 'down' && <span className="text-[10px] font-bold text-low" title="Natureza −10%">▼</span>}
      </Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        max={31}
        value={text}
        className={cn(
          'h-9 px-2 text-center font-semibold tabular-nums',
          value === 31 && 'border-ok/60 bg-ok/5',
          value >= 28 && value < 31 && 'border-primary/45',
        )}
        onFocus={event => event.currentTarget.select()}
        onChange={event => {
          setText(event.target.value);
          if (event.target.value === '') return;
          const num = Number(event.target.value);
          if (Number.isFinite(num)) onChange(Math.max(0, Math.min(31, Math.round(num))));
        }}
        onBlur={() => setText(String(value))}
      />
    </div>
  );
}

function SmallNumberInput({ id, label, value, min, max, onChange }: {
  id: string; label: string; value: number; min: number; max: number; onChange: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <div className="grid gap-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={text}
        className="h-9 tabular-nums"
        onChange={event => {
          setText(event.target.value);
          if (event.target.value === '') return;
          const num = Number(event.target.value);
          if (Number.isFinite(num)) onChange(Math.max(min, Math.min(max, Math.round(num))));
        }}
        onBlur={() => setText(String(value))}
      />
    </div>
  );
}

export function MonCard({
  side,
  computed,
  syncSpeciesLevel,
  speciesOptions,
  ocrBusy,
  ocrMessage,
  isWinner,
  onChange,
  onReadPrint,
}: {
  side: 'a' | 'b';
  computed: ComputedMon;
  syncSpeciesLevel: boolean;
  speciesOptions: ComboOption[];
  ocrBusy: boolean;
  ocrMessage: string;
  isWinner: boolean;
  onChange: (patch: Partial<MonBuild>) => void;
  onReadPrint: (file: Blob) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [extrasOpen, setExtrasOpen] = useState(computed.build.labLevel > 0 || computed.build.starSign > 0);
  const { build, species, nature } = computed;
  const sideLabel = side === 'a' ? 'Pokémon A' : 'Pokémon B';
  const sideBadgeClass = side === 'a'
    ? 'bg-primary text-primary-foreground'
    : 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950';
  const cardHighlightClass = isWinner
    ? (side === 'a' ? 'border-primary/50 ring-1 ring-primary/15' : 'border-emerald-500/50 ring-1 ring-emerald-500/15')
    : '';

  const mainStats: StatKey[] = computed.focus === 'physical'
    ? ['atk']
    : computed.focus === 'special'
      ? ['spa']
      : ['atk', 'spa'];

  const natVerdict = (() => {
    if (nature.neutral) return { text: 'Neutra', tone: 'text-muted-foreground' };
    const boostsMain = nature.up && mainStats.includes(nature.up);
    const hurtsMain = nature.down && mainStats.includes(nature.down);
    if (boostsMain) return { text: `+10% ${STAT_SHORT[nature.up!]}`, tone: 'text-ok font-semibold' };
    if (hurtsMain) return { text: `−10% ${STAT_SHORT[nature.down!]}`, tone: 'text-low font-semibold' };
    if (nature.up === 'spe') return { text: '+10% Vel', tone: 'text-primary font-semibold' };
    if (nature.down === 'spe') return { text: '−10% Vel', tone: 'text-mid font-semibold' };
    return { text: `+${STAT_SHORT[nature.up!]} −${STAT_SHORT[nature.down!]}`, tone: 'text-muted-foreground' };
  })();

  const hasExtras = build.labLevel > 0 || build.starSign > 0;

  return (
    <section
      aria-label={sideLabel}
      className={cn('grid content-start gap-3.5 rounded-xl border bg-card p-4 transition-colors', cardHighlightClass)}
    >
      {/* Header: sprite + identity + Shiny toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-16 shrink-0 place-items-center rounded-lg bg-muted/60 ring-1 ring-black/10 dark:ring-white/10">
            <Sprite src={artUrl(species.id, build.shiny)} size={56} />
          </span>
          <div className="grid min-w-0 gap-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge className={cn('h-5 px-2 text-[11px] font-bold', sideBadgeClass)}>
                {side === 'a' ? 'A' : 'B'}
              </Badge>
              <h2 className="truncate text-base leading-tight font-bold">
                {species.name}
              </h2>
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                Nv. {build.level}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {species.types.map(type => <TypeBadge key={type} type={type} />)}
              <span className="ml-1 text-xs font-semibold text-muted-foreground tabular-nums">
                Poder <b className="text-foreground">{integer.format(computed.power)}</b>
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          aria-pressed={build.shiny}
          onClick={() => onChange({ shiny: !build.shiny })}
          className={cn(
            'inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition-colors active:scale-[0.96]',
            build.shiny
              ? 'border-amber-500/60 bg-amber-500/15 text-amber-800 dark:border-amber-400/50 dark:bg-amber-400/15 dark:text-amber-300'
              : 'bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
        >
          <Sparkles className={cn('size-4', build.shiny ? 'fill-current text-shiny' : 'opacity-60')} aria-hidden />
          <span>Shiny</span>
          <span className="text-xs font-normal opacity-80 tabular-nums">×1,5</span>
        </button>
      </div>

      {/* Independent Species & Level (when sync is turned off) */}
      {!syncSpeciesLevel && (
        <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-2.5">
          <div className="grid gap-1">
            <span className="text-xs text-muted-foreground">Espécie</span>
            <Combobox
              label={`Espécie ${sideLabel}`}
              value={species.name}
              options={speciesOptions}
              placeholder="Escolha a espécie"
              searchPlaceholder="Nome, nº ou Mega"
              empty="Nenhum Pokémon encontrado."
              onChange={name => onChange({ species: name })}
            />
          </div>
          <SmallNumberInput
            id={`status-lv-${side}`}
            label="Nível"
            value={build.level}
            min={1}
            max={1000}
            onChange={level => onChange({ level })}
          />
        </div>
      )}

      {/* Nature */}
      <div className="grid gap-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">Natureza</span>
          <span className={cn('text-xs tabular-nums', natVerdict.tone)}>{natVerdict.text}</span>
        </div>
        <Select value={String(build.nature)} onValueChange={value => onChange({ nature: Number(value) })}>
          <SelectTrigger className="h-9 w-full" aria-label={`Natureza ${sideLabel}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="max-h-72">
            {NATURE_NAMES.map((_, index) => (
              <SelectItem key={index} value={String(index)}>{natureLabel(index)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* IVs header + presets + 3x2 grid */}
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs tabular-nums">
            <span className="font-semibold">IVs</span>
            <span className="text-muted-foreground">
              {computed.ivSum}/186 ({integer.format(Math.round(computed.ivPct))}%)
            </span>
            <span className={cn('inline-flex h-5 items-center rounded-md border px-1.5 text-[11px] font-bold', IV_TIER_TONE[computed.ivTier])}>
              Tier {computed.ivTier}
            </span>
            {computed.ivBonus > 1 && (
              <span className="text-[11px] font-semibold text-ok">
                +{decimal.format((computed.ivBonus - 1) * 100)}%
              </span>
            )}
          </div>
          <div className="flex items-center gap-1" role="group" aria-label={`Preencher todos os IVs de ${sideLabel}`}>
            {IV_PRESETS.map(preset => {
              const allMatch = build.ivs.every(v => v === preset);
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChange({ ivs: [preset, preset, preset, preset, preset, preset] })}
                  className={cn(
                    'h-6 min-w-7 rounded-md border px-1.5 text-[11px] font-semibold tabular-nums transition-colors active:scale-[0.96]',
                    allMatch
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                  title={`Definir todos os IVs para ${preset}`}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {STAT_KEYS.map((key, index) => (
            <IvNumberInput
              key={key}
              id={`status-${side}-iv-${key}`}
              label={STAT_SHORT[key]}
              value={build.ivs[index]}
              highlight={mainStats.includes(key)}
              natDir={nature.up === key ? 'up' : nature.down === key ? 'down' : null}
              onChange={val => {
                const next = [...build.ivs] as MonBuild['ivs'];
                next[index] = val;
                onChange({ ivs: next });
              }}
            />
          ))}
        </div>
      </div>

      {/* Discreet footer: OCR print import + Progressive Disclosure for Lab Boost / Star Sign */}
      <Collapsible open={extrasOpen} onOpenChange={setExtrasOpen} className="grid gap-2 border-t pt-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={ocrBusy}
              className="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground active:scale-[0.96] transition-transform"
              onClick={() => fileRef.current?.click()}
            >
              <Camera className="size-3.5" aria-hidden />
              {ocrBusy ? 'Lendo print…' : 'Ler print'}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={event => {
                const picked = event.target.files?.[0];
                if (picked) onReadPrint(picked);
                event.target.value = '';
              }}
            />
          </div>

          <CollapsibleTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <SlidersHorizontal className="size-3.5" aria-hidden />
              <span>Lab / Star Sign</span>
              {hasExtras && (
                <Badge variant="secondary" className="h-4.5 px-1.5 text-[10px] tabular-nums">
                  {[build.labLevel > 0 ? `Lab +${build.labLevel}` : '', build.starSign > 0 ? `SS ${build.starSign}` : ''].filter(Boolean).join(' · ')}
                </Badge>
              )}
              <ChevronDown className={cn('size-3.5 transition-transform duration-150', extrasOpen && 'rotate-180')} aria-hidden />
            </Button>
          </CollapsibleTrigger>
        </div>

        {ocrMessage && (
          <p role="status" className="rounded-lg bg-muted/60 px-2.5 py-1.5 text-xs text-muted-foreground">
            {ocrMessage}
          </p>
        )}

        <CollapsibleContent className="grid grid-cols-2 gap-2.5 rounded-lg bg-muted/40 p-3">
          <div className="grid gap-1">
            <Label htmlFor={`status-lab-${side}`} className="text-xs text-muted-foreground">
              Lab Boost <span className="tabular-nums">(+{decimal.format(computed.labIvBonus)} IV)</span>
            </Label>
            <Select value={String(build.labLevel)} onValueChange={v => onChange({ labLevel: Number(v) })}>
              <SelectTrigger id={`status-lab-${side}`} className="h-8 w-full bg-card text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {Array.from({ length: LAB_MAX_LEVEL + 1 }, (_, i) => (
                  <SelectItem key={i} value={String(i)}>
                    {i === 0 ? 'Sem Lab (0)' : `Lab +${i}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1">
            <Label htmlFor={`status-ss-${side}`} className="text-xs text-muted-foreground">
              Star Sign <span className="tabular-nums">(+{integer.format(Math.round(computed.starBonus * 100))}%)</span>
            </Label>
            <Select value={String(build.starSign)} onValueChange={v => onChange({ starSign: Number(v) })}>
              <SelectTrigger id={`status-ss-${side}`} className="h-8 w-full bg-card text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: STAR_MAX_LEVEL + 1 }, (_, i) => (
                  <SelectItem key={i} value={String(i)}>
                    {i === 0 ? 'Sem Star Sign' : `Star Sign ${i} (+${[0, 20, 50, 100][i]}%)`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}
