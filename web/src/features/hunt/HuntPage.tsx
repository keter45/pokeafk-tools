import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Search, Sparkles, X } from 'lucide-react';
import { Combobox, type ComboOption } from '@/components/combobox';
import { HelpButton, PageTitle } from '@/components/help-block';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { integer } from '@/lib/format';
import { iconUrl } from '@/lib/sprites';
import { FARMS, REGIONS } from '../farms/data';
import { LIST } from '../tierlist/data';
import { HUNT, huntLearnable, huntTargetByDex, huntTargetSpecies } from './data';
import { FormPanel } from './FormPanel';
import { HuntTable, Picks } from './HuntResults';
import { MovesetCard, useMovesetSearch } from './moveset';
import { recognizeHuntImage } from './ocr.js';
import { DEFAULT_LOSS, huntResult, targetHuntRows } from './results';
import { HUNT_IVS, NATURE_NAMES, fromQuery, loadForm, saveForm, speciesOf, withMoves, type HuntForm, type HuntSort } from './state';
import { TargetCompareCard } from './TargetCompareCard';

const HUNT_REGIONS = Object.keys(REGIONS).filter(region => HUNT.hunts.some(hunt => hunt.region === region));
const SORTS: [HuntSort, string][] = [['xp', 'Mais XP por hora'], ['gold', 'Mais ₽/h (líquido)'], ['shiny', 'XP + shiny S/A'], ['safe', 'Menos dano'], ['fast', 'Abate mais rápido']];
const LOSSES = [0.25, 0.5, 1, 1.5, 2];

// Shiny S/A tier per wild dex, to show a subtle hint in the target Pokémon picker.
const SHINY_TIER_BY_DEX = new Map<number, string>();
for (const line of FARMS) {
  for (const { targets } of line.hunts) {
    for (const target of targets) {
      const prev = SHINY_TIER_BY_DEX.get(target.dex);
      if (!prev || (target.final.tier === 'S' && prev !== 'S')) SHINY_TIER_BY_DEX.set(target.dex, target.final.tier);
    }
  }
}

const TARGET_OPTIONS: ComboOption[] = [
  { value: '', label: 'Qualquer (melhor hunt)' },
  ...huntTargetSpecies.map(item => {
    const tier = SHINY_TIER_BY_DEX.get(item.dex);
    const huntsCount = item.huntIds.length === 1 ? '1 hunt' : item.huntIds.length + ' hunts';
    return {
      value: String(item.dex),
      label: item.name,
      search: String(item.dex) + ' ' + item.searchExtra + (tier ? ' shiny ' + tier : ''),
      icon: <img src={iconUrl(item.dex)} alt="" width={40} height={30} loading="lazy" className="pixel -my-1 shrink-0" />,
      hint: '#' + String(item.dex).padStart(3, '0') + ' · ' + huntsCount + (tier ? ' · ✨ ' + tier : ''),
    };
  }),
];

// What the screenshot reader found (recognizeHuntImage in ocr.js); every field may be missing.
interface OcrFound {
  species?: { id: number; name: string }; level?: number; nature?: number; ivs?: number[]; ivChoices?: number[][]; ivSlots?: number[][];
  shiny?: boolean; byPower?: boolean; power?: number; powerMismatch?: boolean; stats?: number[]; moves?: string[];
}

function ToolbarSelect({ label, value, onChange, items }: { label: string; value: string; onChange: (value: string) => void; items: [string, string][] }) {
  return (
    <label className="grid min-w-0 flex-1 basis-36 gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-9 w-full bg-card" aria-label={label}><SelectValue /></SelectTrigger>
        <SelectContent>{items.map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}</SelectContent>
      </Select>
    </label>
  );
}

/** Active filters as removable chips (Baymard / PatternFly filter toolbar). */
function AppliedFilters({ form, searchQuery, onClearSearch, update, reset }: {
  form: HuntForm; searchQuery: string; onClearSearch: () => void;
  update: (patch: Partial<HuntForm>) => void; reset: () => void;
}) {
  const chips: [string, () => void][] = [];
  if (form.targetDex) {
    const targetName = huntTargetByDex.get(form.targetDex)?.name ?? '#' + form.targetDex;
    chips.push(['Alvo: ' + targetName, () => update({ targetDex: null, targetHunt: '' })]);
  }
  if (searchQuery.trim()) chips.push(['Busca: ' + searchQuery.trim(), onClearSearch]);
  if (form.region !== 'all') chips.push([REGIONS[form.region] ?? form.region, () => update({ region: 'all' })]);
  if (Number.isFinite(form.above)) chips.push([form.above ? 'Até +' + form.above + ' níveis' : 'Até o nível dele', () => update({ above: Infinity })]);
  if (form.maxLoss !== DEFAULT_LOSS) {
    chips.push([Number.isFinite(form.maxLoss) ? 'Vida até ' + integer.format(form.maxLoss * 100) + '%/min' : 'Até as poções darem conta', () => update({ maxLoss: DEFAULT_LOSS })]);
  }
  if (form.onlyOk) chips.push(['Só recomendadas', () => update({ onlyOk: false })]);
  if (!chips.length) return null;
  return (
    <div className="-mt-1 flex flex-wrap items-center gap-1.5" role="region" aria-label="Filtros ativos">
      {chips.map(([label, remove]) => (
        <Badge key={label} variant="secondary" className="gap-1 py-1 pr-1 pl-2.5 text-xs">
          {label}
          <button type="button" onClick={remove} className="rounded-full p-0.5 hover:bg-foreground/10" aria-label={'Remover ' + label}>
            <X className="size-3" />
          </button>
        </Badge>
      ))}
      {chips.length > 1 && (
        <Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-xs text-muted-foreground" onClick={reset}>
          Limpar filtros
        </Button>
      )}
    </div>
  );
}

export function HuntPage({ query }: { query: string }) {
  const [form, setForm] = useState<HuntForm>(() => fromQuery(loadForm(), query));
  const [searchQuery, setSearchQuery] = useState('');
  const [status, setStatus] = useState('');
  // A new #hunt?… link (the userscript's "Simular hunts" on the game's sheet) replaces the Pokémon.
  // The link is read once: the address goes back to #hunt, so a reload keeps what the user changed since.
  const lastQuery = useRef(query);
  useEffect(() => {
    if (query !== lastQuery.current) { lastQuery.current = query; if (query) setForm(current => fromQuery(current, query)); }
    if (query) history.replaceState(null, '', location.pathname + location.search + '#hunt');
  }, [query]);
  useEffect(() => saveForm(form), [form]);

  const update = useCallback((patch: Partial<HuntForm>, opts?: { resetMoves?: boolean }) => {
    setForm(current => {
      let next: HuntForm = { ...current, ...patch, shown: patch.shown ?? 30 };
      next = withMoves(next, !!opts?.resetMoves);
      // A lower level drops moves it has not learned yet.
      if (patch.level !== undefined && !opts?.resetMoves) {
        const species = speciesOf(next);
        const usable = new Set(species ? huntLearnable(species.id, next.level).map(([moveKey]) => moveKey) : []);
        next = withMoves({ ...next, moves: next.moves.filter(moveKey => usable.has(moveKey)) });
      }
      return next;
    });
  }, []);

  const resetFilters = useCallback(() => {
    setSearchQuery('');
    update({ region: 'all', above: Infinity, maxLoss: DEFAULT_LOSS, onlyOk: false, targetDex: null, targetHunt: '' });
  }, [update]);

  const species = speciesOf(form);
  const deferred = useDeferredValue(form);
  const deferredQuery = useDeferredValue(searchQuery);
  const deferredSpecies = speciesOf(deferred);
  const result = useMemo(() => (deferredSpecies && deferred.moves.length ? huntResult(deferredSpecies, deferred, deferredQuery) : null), [deferredSpecies, deferred, deferredQuery]);
  const targetRows = useMemo(
    () => (deferredSpecies && deferred.moves.length && deferred.targetDex ? targetHuntRows(deferredSpecies, deferred, deferred.targetDex) : []),
    [deferredSpecies, deferred],
  );
  const targetRow = useMemo(
    () => (targetRows.length ? targetRows.find(row => row.hunt.id === deferred.targetHunt) ?? targetRows[0] : null),
    [targetRows, deferred.targetHunt],
  );
  const { search, start } = useMovesetSearch(species, form, targetRow?.hunt.id ?? null);

  // Screenshot reader (OCR in the browser, a copy of the old page's code in ocr.js).
  const read = useCallback(async (blob: Blob) => {
    try {
      const found = (await recognizeHuntImage(blob, setStatus)) as OcrFound;
      const patch: Partial<HuntForm> = { source: 'print' };
      const done: string[] = [], missing: string[] = [];
      const base = form;
      if (found.species) { patch.species = found.species.name; done.push(found.species.name); } else missing.push('espécie');
      if (found.level) { patch.level = found.level; patch.trainer = Math.max(base.trainer, found.level); done.push('Nv. ' + found.level); } else missing.push('nível');
      if (found.nature !== undefined) { patch.nature = found.nature; done.push(NATURE_NAMES[found.nature]); } else if (!found.stats) missing.push('natureza');
      if (found.ivs) { patch.ivs = found.ivs; done.push('IVs ' + found.ivs.join('/')); }
      if (found.ivChoices) done.push('(ou ' + found.ivChoices.slice(1).map((ivs: number[]) => ivs.join('/')).join(' ou ') + ')');
      else if (!found.ivs && found.ivSlots) {
        missing.push('IV de ' + HUNT_IVS.filter((_, index) => !found.ivSlots![index].length).map(([, label]) => label).join(' e '));
        patch.ivs = found.ivSlots.map((list: number[], index: number) => (list.length ? list[0] : base.ivs[index]));
      } else if (!found.ivs && !found.stats) missing.push('IVs');
      if (found.shiny !== undefined) { patch.shiny = found.shiny; done.push(found.shiny ? 'shiny' : 'não shiny'); }
      if (found.byPower) done.push('conferido pelo Poder ' + integer.format(found.power ?? 0));
      else if (!found.stats && !found.power) missing.push('Poder');
      if (found.stats) { patch.stats = found.stats; patch.statsFrom = 'print'; done.push('atributos ' + found.stats.join('/')); }
      else { patch.stats = null; patch.statsFrom = ''; }
      if (found.moves && (found.species || species)) { patch.moves = found.moves; patch.movesFor = (found.species ?? species)!.id; done.push(found.moves.map((moveKey: string) => HUNT.moves[moveKey].name).join(', ')); }
      else if (found.species) { patch.moves = []; patch.movesFor = null; }
      update(patch);
      const notes = [];
      if (missing.length) notes.push('Não li: ' + missing.join(', ') + '.');
      if (!found.stats && found.shiny === undefined) notes.push('Não deu para saber se é shiny: marque Shiny se for.');
      if (found.powerMismatch) notes.push('O Poder ' + integer.format(found.power ?? 0) + ' não bate com o que li: confira natureza e IVs.');
      setStatus(done.length ? 'Lido do print: ' + done.join(' · ') + '. ' + notes.join(' ') + ' Confira os atributos com a ficha do jogo.'
        : 'Não consegui ler o print. Tente um recorte maior do cartão do PC ou da ficha.');
    } catch (error) {
      setStatus('Erro ao ler o print: ' + (error as Error).message);
    }
  }, [form, species, update]);
  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      const item = [...(event.clipboardData?.items ?? [])].find(entry => entry.type.startsWith('image/'));
      if (item) { event.preventDefault(); const blob = item.getAsFile(); if (blob) read(blob); }
    };
    document.addEventListener('paste', paste);
    return () => document.removeEventListener('paste', paste);
  }, [read]);

  const aboveSteps = [...new Set([0, 10, 20, 50, 100, ...(Number.isFinite(form.above) ? [form.above] : [])])].sort((a, b) => a - b);
  const sortMode: 'xp' | 'gold' = form.sort === 'gold' ? 'gold' : 'xp';
  const refRow = result ? (sortMode === 'gold' ? (result.bestGold ?? result.best) : result.best) : undefined;
  const findingTarget = Boolean(search?.running && search.targetHunt);

  return (
    <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-4 px-4 py-5">
      <PageTitle help={<HelpButton help={LIST.help.hunt} />}>Sugestão de hunt</PageTitle>
      <div className="grid items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <FormPanel form={form} species={species} update={update} onRead={read} status={status} onFind={() => start(null)} finding={!!search?.running && !search.targetHunt} />
        <section id="hunt-results" aria-label="Hunts" className="grid min-w-0 scroll-mt-2 content-start gap-4">
          <div className="grid gap-2.5 rounded-xl border bg-muted/40 p-3">
            <div className="flex flex-wrap items-end gap-2">
              <div className="grid min-w-0 flex-1 basis-52 gap-1">
                <span className="text-xs text-muted-foreground">Caçar Pokémon alvo</span>
                <Combobox label="Caçar Pokémon alvo" value={form.targetDex ? String(form.targetDex) : ''} options={TARGET_OPTIONS}
                  placeholder="Qualquer (melhor hunt)" searchPlaceholder="Nome, nº ou evolução (ex.: Gardevoir)"
                  empty="Nenhum selvagem encontrado."
                  onChange={value => update({ targetDex: value ? Number(value) : null, targetHunt: '' })} />
              </div>
              <label className="grid min-w-0 flex-1 basis-44 gap-1">
                <span className="text-xs text-muted-foreground">Filtrar tabela</span>
                <span className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input type="search" value={searchQuery} onChange={event => setSearchQuery(event.target.value)}
                    placeholder="Local, região ou selvagem" className="h-9 bg-card pl-8" />
                </span>
              </label>
              <ToolbarSelect label="Região" value={form.region} onChange={region => update({ region })}
                items={[['all', 'Todas as regiões'], ...HUNT_REGIONS.map(region => [region, REGIONS[region]] as [string, string])]} />
              <ToolbarSelect label="Nível das hunts" value={Number.isFinite(form.above) ? String(form.above) : 'all'}
                onChange={value => update({ above: value === 'all' ? Infinity : Number(value) })}
                items={[['all', 'Sem limite'], ...aboveSteps.map(step => [String(step), step ? 'Até +' + step + ' níveis' : 'Até o nível dele'] as [string, string])]} />
              <ToolbarSelect label="Vida perdida" value={Number.isFinite(form.maxLoss) ? String(form.maxLoss) : 'max'}
                onChange={value => update({ maxLoss: value === 'max' ? Infinity : Number(value) || DEFAULT_LOSS })}
                items={[...LOSSES.map(step => [String(step), 'Até ' + integer.format(step * 100) + '%/min'] as [string, string]), ['max', 'Até as poções darem conta']]} />
              <ToolbarSelect label="Ordenar" value={form.sort} onChange={sort => update({ sort: sort as HuntSort })} items={SORTS} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground select-none hover:text-foreground">
                <Checkbox checked={!!form.onlyOk} onCheckedChange={checked => update({ onlyOk: checked === true })} />
                Mostrar só recomendadas
              </label>
              {species && !search && (
                <Button type="button" variant="outline" size="sm" className="h-7 gap-1.5 text-xs active:scale-[0.96] transition-transform" onClick={() => start(null)}>
                  <Sparkles className="size-3.5 text-shiny" aria-hidden />
                  Achar melhor moveset ({sortMode === 'gold' ? '₽/h' : 'XP/h'})
                </Button>
              )}
            </div>
          </div>

          <AppliedFilters form={form} searchQuery={searchQuery} onClearSearch={() => setSearchQuery('')} update={update} reset={resetFilters} />

          {!species ? <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Escolha um Pokémon.</p>
            : !form.moves.length ? <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Escolha pelo menos um golpe.</p>
            : result && (
              <>
                {deferred.targetDex && targetRow && (
                  <TargetCompareCard
                    targetDex={deferred.targetDex}
                    targetRows={targetRows}
                    targetRow={targetRow}
                    refRow={refRow}
                    sortMode={sortMode}
                    maxLoss={deferred.maxLoss}
                    dropBonus={deferred.dropBonus ?? 0}
                    findingTarget={findingTarget}
                    onPickHunt={huntId => update({ targetHunt: huntId })}
                    onClear={() => update({ targetDex: null, targetHunt: '' })}
                    onOptimize={hunt => start(hunt)}
                  />
                )}
                {search && (
                  <MovesetCard
                    search={search}
                    form={form}
                    bestXp={result.best?.xpHour ?? 0}
                    bestGold={(result.bestGold ?? result.best)?.netGoldHour ?? 0}
                    targetRow={targetRow}
                    onUse={moves => update({ moves })}
                  />
                )}
                <p className="text-sm text-muted-foreground tabular-nums">
                  <b className="text-foreground">{integer.format(result.recommended)}</b> recomendadas de {integer.format(result.total)} hunts
                  {form.region !== 'all' && ' em ' + REGIONS[form.region]}
                  {form.onlyOk && result.total > result.recommended && ' (ocultando ' + integer.format(result.total - result.recommended) + ' não recomendadas)'}
                </p>
                <Picks result={result} maxLoss={deferred.maxLoss} dropBonus={deferred.dropBonus ?? 0} />
                {result.rows.length > 0 && (
                  <HuntTable result={result} shown={deferred.shown} maxLoss={deferred.maxLoss} dropBonus={deferred.dropBonus ?? 0}
                    sort={form.sort} highlightHuntId={targetRow?.hunt.id} onSort={sort => update({ sort })} onMore={() => update({ shown: form.shown + 30 })} />
                )}
              </>
            )}
        </section>
      </div>
    </div>
  );
}
