import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, Camera, Check, Link2, RotateCcw, Sparkles } from 'lucide-react';
import { gcdMs } from '../../../../modelo/hunt-sim.mjs';
import { Combobox, type ComboOption } from '@/components/combobox';
import { MoveChip } from '@/components/move-chip';
import { MoveText } from '@/components/move-text';
import { Sprite } from '@/components/sprite';
import { TypeBadge } from '@/components/type-badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { decimal, integer } from '@/lib/format';
import { STATS, TYPE_NAMES } from '@/lib/pokemon';
import { artUrl, iconUrl } from '@/lib/sprites';
import { cn } from '@/lib/utils';
import { HUNT, huntLearnable, huntSpecies, type HuntSpecies } from './data';
import { MOVESET_HELP } from './moveset';
import { huntMon } from './results';
import { HUNT_IVS, NATURE_NAMES, shareLink, type HuntForm } from './state';

const NATURE_STATS = ['atk', 'def', 'spe', 'spa', 'spd'];
const natureLabel = (index: number) => {
  const up = NATURE_STATS[Math.floor(index / 5)], down = NATURE_STATS[index % 5];
  return up === down ? NATURE_NAMES[index] + ' (neutra)' : NATURE_NAMES[index] + ' (+' + STATS[up] + ' −' + STATS[down] + ')';
};
const SPECIES_OPTIONS: ComboOption[] = huntSpecies.map(species => ({
  value: species.name, label: species.name, search: String(species.baseId ?? species.id) + (species.mega ? ' mega' : ''),
  icon: <img src={iconUrl(species.id)} alt="" width={40} height={30} loading="lazy" className="pixel -my-1 shrink-0" />,
  hint: '#' + String(species.baseId ?? species.id).padStart(3, '0') + (species.mega ? ' · Mega' : ''),
}));

/** A number field that lets the user clear it while typing; the value only changes when it is valid. */
function NumberField({ id, label, value, min, max, onChange, className }: {
  id: string; label: string; value: number; min: number; max: number; onChange: (value: number) => void; className?: string;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <div className={cn('grid gap-1', className)}>
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      <Input id={id} type="number" inputMode="numeric" min={min} max={max} value={text} className="h-9 tabular-nums"
        onChange={event => {
          setText(event.target.value);
          const number = Number(event.target.value);
          if (event.target.value !== '' && Number.isFinite(number)) onChange(Math.max(min, Math.min(max, Math.round(number))));
        }}
        onBlur={() => setText(String(value))} />
    </div>
  );
}

/** "Pokémon · Nv. 100" on the right of each section title, so a closed section still says what it holds. */
function Section({ value, title, meta, children }: { value: string; title: string; meta: string; children: ReactNode }) {
  return (
    <AccordionItem value={value} className="border-b last:border-b-0">
      <AccordionTrigger className="px-4 py-3 hover:no-underline">
        <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
          <span className="font-semibold">{title}</span>
          <span className="truncate text-xs font-normal text-muted-foreground tabular-nums">{meta}</span>
        </span>
      </AccordionTrigger>
      <AccordionContent className="px-4">{children}</AccordionContent>
    </AccordionItem>
  );
}

/** The six stats in use. Typed over, they become exact (the game's sheet shows them). */
function StatsFields({ form, stats, update }: { form: HuntForm; stats: Record<string, number>; update: (patch: Partial<HuntForm>) => void }) {
  const [draft, setDraft] = useState<(string | null)[]>([null, null, null, null, null, null]);
  useEffect(() => setDraft([null, null, null, null, null, null]), [form.stats, form.species, form.level, form.nature, form.shiny, form.ivs]);
  const note = !form.stats
    ? 'Calculados pelos IVs e natureza. Digite por cima para usar os números exatos da ficha.'
    : form.statsFrom === 'print' ? 'Lidos do print. Confira com a ficha.'
    : form.statsFrom === 'ficha' ? 'Exatos da ficha do jogo.' : 'Usando números digitados.';
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-3 gap-2">
        {HUNT_IVS.map(([stat, label], index) => (
          <div key={stat} className="grid gap-1">
            <Label htmlFor={'hunt-st' + index} className="text-xs text-muted-foreground">{label}</Label>
            <Input id={'hunt-st' + index} type="number" inputMode="numeric" min={1} max={99999}
              className={cn('h-9 tabular-nums', form.stats && 'border-primary/60 font-semibold')}
              value={draft[index] ?? String(stats[stat])}
              onChange={event => {
                const next = draft.map((value, at) => (at === index ? event.target.value : value ?? String(stats[HUNT_IVS[at][0]])));
                setDraft(next);
                const typed = next.map(value => Math.round(Number(value)));
                if (typed.every(number => number >= 1 && number <= 99999)) update({ stats: typed, statsFrom: 'manual' });
              }} />
          </div>
        ))}
      </div>
      <p className="text-xs text-pretty text-muted-foreground">{note}</p>
      {form.stats && (
        <Button type="button" variant="outline" size="sm" className="justify-self-start active:scale-[0.96] transition-transform"
          onClick={() => update({ stats: null, statsFrom: '' })}>
          <RotateCcw aria-hidden />Calcular pelos IVs
        </Button>
      )}
    </div>
  );
}

export function FormPanel({ form, species, update, onRead, status, onFind, finding }: {
  form: HuntForm; species: HuntSpecies | undefined; update: (patch: Partial<HuntForm>, opts?: { resetMoves?: boolean }) => void;
  onRead: (file: Blob) => void; status: string; onFind: () => void; finding: boolean;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const mon = species ? huntMon(species, form) : null;
  const learnable = species ? huntLearnable(species.id, form.level) : [];
  const originMap = new Map(learnable);
  const moveOptions: ComboOption[] = [{ value: '', label: '— vazio —' }, ...learnable.map(([moveKey, origin]) => {
    const move = HUNT.moves[moveKey];
    return { value: moveKey, label: move.name, search: TYPE_NAMES[move.type] ?? move.type,
      hint: (TYPE_NAMES[move.type] ?? move.type) + (move.power ? ' ' + move.power : '') + ' · ' + origin };
  })];
  // Fields that change the stats drop the exact stats read from the sheet.
  const statChange = (patch: Partial<HuntForm>, opts?: { resetMoves?: boolean }) => update({ ...patch, stats: null, statsFrom: '' }, opts);
  const copy = async () => {
    try { await navigator.clipboard.writeText(shareLink(form)); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { prompt('Copie o link:', shareLink(form)); }
  };
  const power = mon ? Object.values(mon.stats).reduce((sum, value) => sum + value, 0) : 0;
  const statOrigin = form.stats ? ({ manual: 'Digitados', print: 'Do print', ficha: 'Da ficha' } as Record<string, string>)[form.statsFrom] ?? 'Exatos' : 'Calculados';
  const statSummary = power ? `${statOrigin} · Poder ${integer.format(power)}` : statOrigin;
  const isGoldSort = form.sort === 'gold';

  return (
    <aside aria-label="Seu Pokémon" className="grid content-start gap-3 lg:sticky lg:top-[76px] lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:pr-0.5">
      <section className="grid gap-3 rounded-xl border bg-card p-4">
        {species && mon ? (
          <>
            <div className="flex items-center gap-3">
              <span className="grid size-20 shrink-0 place-items-center rounded-lg bg-muted/60 ring-1 ring-black/10 dark:ring-white/10">
                <Sprite src={artUrl(species.id, form.shiny)} size={72} />
              </span>
              <div className="grid min-w-0 gap-1.5">
                <h2 className="truncate text-lg leading-tight font-bold text-balance">
                  {species.name}{' '}
                  <span className="font-semibold text-muted-foreground tabular-nums">Nv. {form.level}</span>
                  {form.shiny && <Sparkles className="ml-1 inline size-4 text-shiny" aria-label="shiny" />}
                </h2>
                <div className="flex flex-wrap gap-1">{species.types.map(type => <TypeBadge key={type} type={type} />)}</div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                  <span>1 golpe / {decimal.format(gcdMs(HUNT.config, mon.stats.spe, mon.lv) / 1000)} s</span>
                  {form.stats && <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">Atributos exatos</Badge>}
                </div>
              </div>
            </div>
            {(form.bonus > 0 || (form.dropBonus ?? 0) > 0 || form.trainer !== form.level) && (
              <div className="flex flex-wrap gap-1.5 text-[11px] tabular-nums">
                <span className="rounded-md bg-muted/70 px-2 py-0.5 text-muted-foreground">Treinador Nv. <b className="text-foreground">{form.trainer}</b></span>
                {form.bonus > 0 && <span className="rounded-md bg-primary/10 px-2 py-0.5 font-semibold text-primary">+{integer.format(form.bonus)}% XP</span>}
                {(form.dropBonus ?? 0) > 0 && <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-700 dark:text-amber-400">+{integer.format(form.dropBonus)}% Drop</span>}
              </div>
            )}
            {form.moves.length > 0 && (
              <div className="grid grid-cols-2 gap-1.5" aria-label="Golpes ativos">
                {form.moves.map(moveKey => {
                  const move = HUNT.moves[moveKey];
                  if (!move) return null;
                  const origin = originMap.get(moveKey) ?? '';
                  const machine = origin === 'HM' ? 'HM' : origin === 'Mini TM' ? 'Mini' : origin === 'TM' ? 'TM' : undefined;
                  return <MoveChip key={moveKey} name={move.name} type={move.type} machine={machine} className="h-6 text-[11px]" />;
                })}
              </div>
            )}
          </>
        ) : <p className="text-sm text-muted-foreground">Escolha um Pokémon.</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" className="active:scale-[0.96] transition-transform" onClick={() => file.current?.click()}>
            <Camera aria-hidden />Ler print
          </Button>
          <Button type="button" variant="outline" size="sm" className="active:scale-[0.96] transition-transform" onClick={copy} disabled={!species}>
            {copied ? <Check aria-hidden /> : <Link2 aria-hidden />}{copied ? 'Copiado' : 'Copiar link'}
          </Button>
          {/* On a phone the form comes first: a shortcut to the result. */}
          <Button type="button" size="sm" className="active:scale-[0.96] transition-transform lg:hidden" disabled={!species}
            onClick={() => document.getElementById('hunt-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
            <ArrowDown aria-hidden />Ver hunts
          </Button>
          <input ref={file} type="file" accept="image/*" hidden onChange={event => { const picked = event.target.files?.[0]; if (picked) onRead(picked); event.target.value = ''; }} />
        </div>
        <p role="status" className={cn('text-xs text-pretty', status ? 'rounded-lg bg-muted/60 px-2.5 py-2' : 'text-muted-foreground')}>
          {status ? <MoveText text={status} strong="font-semibold" /> : 'Print do PC ou da ficha: selecione o arquivo ou cole com Ctrl+V.'}
        </p>
      </section>

      <Accordion type="multiple" defaultValue={['pokemon', 'moves']} className="rounded-xl border bg-card">
        <Section value="pokemon" title="Pokémon" meta={species ? species.name + ' · Nv. ' + form.level : 'Escolha a espécie'}>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 grid gap-1">
              <span className="text-xs text-muted-foreground">Espécie</span>
              <Combobox label="Espécie" value={species?.name ?? ''} options={SPECIES_OPTIONS} placeholder="Escolha a espécie"
                searchPlaceholder="Nome, nº ou Mega" empty="Nenhum Pokémon encontrado."
                onChange={name => statChange({ species: name }, { resetMoves: true })} />
            </div>
            <NumberField id="hunt-level" label="Nível" value={form.level} min={1} max={1000} onChange={level => statChange({ level })} />
            <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium">
              <Checkbox checked={form.shiny} onCheckedChange={checked => statChange({ shiny: checked === true })} />
              Shiny <span className="text-xs font-normal text-muted-foreground">×{String(HUNT.config.shinyStats).replace('.', ',')}</span>
            </label>
            <div className="col-span-2 grid gap-1">
              <span className="text-xs text-muted-foreground">Natureza</span>
              <Select value={String(form.nature)} onValueChange={value => statChange({ nature: Number(value) })}>
                <SelectTrigger className="h-9 w-full" aria-label="Natureza"><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-72">{NATURE_NAMES.map((_, index) => <SelectItem key={index} value={String(index)}>{natureLabel(index)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
        </Section>
        <Section value="moves" title="Golpes" meta={(species ? form.moves.length : 0) + ' de 4'}>
          <div className="grid gap-3">
            <div className="grid gap-2">
              {[0, 1, 2, 3].map(slot => (
                <Combobox key={slot} label={'Golpe ' + (slot + 1)} value={form.moves[slot] ?? ''} options={moveOptions} placeholder="— vazio —"
                  searchPlaceholder="Nome ou tipo do golpe" empty="Nenhum golpe encontrado."
                  onChange={moveKey => {
                    const moves = [...form.moves];
                    moves[slot] = moveKey;
                    update({ moves: [...new Set(moves.filter(Boolean))] });
                  }} />
              ))}
            </div>
            <div className="grid gap-2.5 rounded-lg bg-muted/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold">Otimizar moveset</p>
                <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
                  {isGoldSort ? 'Foco: ₽/h líq.' : 'Foco: XP/h'}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {([['hm', 'HMs'], ['mini', 'Mini TMs'], ['tm', 'TMs raras']] as const).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 text-sm">
                    <Checkbox checked={form.pool[key]} onCheckedChange={checked => update({ pool: { ...form.pool, [key]: checked === true } })} />{label}
                  </label>
                ))}
              </div>
              <Button type="button" onClick={onFind} disabled={!species || finding} className="justify-self-start active:scale-[0.96] transition-transform">
                <Sparkles aria-hidden />{finding ? 'Procurando…' : 'Achar melhor moveset'}
              </Button>
              <p className="text-xs text-pretty text-muted-foreground">{MOVESET_HELP}</p>
            </div>
          </div>
        </Section>
        <Section value="stats" title="Atributos" meta={statSummary}>
          {mon && <StatsFields form={form} stats={mon.stats} update={update} />}
        </Section>
        <Section value="ivs" title="IVs" meta={form.ivs.every(value => value === 31) ? 'Todos 31' : form.ivs.join(' · ')}>
          <div className="grid grid-cols-3 gap-2">
            {HUNT_IVS.map(([stat, label], index) => (
              <NumberField key={stat} id={'hunt-iv' + index} label={label} value={form.ivs[index]} min={0} max={31}
                onChange={value => statChange({ ivs: form.ivs.map((old, at) => (at === index ? value : old)) })} />
            ))}
            {form.stats && <p className="col-span-3 pt-1 text-xs text-pretty text-muted-foreground">Usando atributos exatos ({statOrigin.toLowerCase()}). Alterar um IV volta a calcular.</p>}
          </div>
        </Section>
        <Section value="account" title="Sua conta" meta={'Nv. ' + form.trainer + (form.bonus ? ' · +' + form.bonus + '% XP' : '') + (form.dropBonus ? ' · +' + form.dropBonus + '% Drop' : '')}>
          <div className="grid grid-cols-3 gap-2">
            <NumberField id="hunt-trainer" label="Treinador" value={form.trainer} min={1} max={99999} onChange={trainer => update({ trainer })} />
            <NumberField id="hunt-bonus" label="Bônus XP (%)" value={form.bonus} min={0} max={1000} onChange={bonus => update({ bonus })} />
            <NumberField id="hunt-drop" label="Bônus Drop (%)" value={form.dropBonus ?? 0} min={0} max={1000} onChange={dropBonus => update({ dropBonus })} />
          </div>
        </Section>
      </Accordion>
    </aside>
  );
}
