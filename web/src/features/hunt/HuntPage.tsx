import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { HelpButton, PageTitle } from '@/components/help-block';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { integer } from '@/lib/format';
import { REGIONS } from '../farms/data';
import { LIST } from '../tierlist/data';
import { HUNT, huntLearnable } from './data';
import { FormPanel } from './FormPanel';
import { MovesetCard, useMovesetSearch } from './moveset';
import { recognizeHuntImage } from './ocr.js';
import { HuntTable, Picks } from './HuntResults';
import { DEFAULT_LOSS, huntResult } from './results';
import { HUNT_IVS, NATURE_NAMES, fromQuery, loadForm, saveForm, speciesOf, withMoves, type HuntForm, type HuntSort } from './state';

const HUNT_REGIONS = Object.keys(REGIONS).filter(region => HUNT.hunts.some(hunt => hunt.region === region));
const SORTS: [HuntSort, string][] = [['xp', 'Mais XP por hora'], ['shiny', 'XP + shiny S/A'], ['safe', 'Menos dano'], ['fast', 'Abate mais rápido']];
const LOSSES = [0.25, 0.5, 1, 1.5, 2];

// What the screenshot reader found (recognizeHuntImage in ocr.js); every field may be missing.
interface OcrFound {
  species?: { id: number; name: string }; level?: number; nature?: number; ivs?: number[]; ivChoices?: number[][]; ivSlots?: number[][];
  shiny?: boolean; byPower?: boolean; power?: number; powerMismatch?: boolean; stats?: number[]; moves?: string[];
}

function ToolbarSelect({ label, value, onChange, items }: { label: string; value: string; onChange: (value: string) => void; items: [string, string][] }) {
  return (
    <label className="grid min-w-0 flex-1 basis-44 gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-9 w-full bg-card" aria-label={label}><SelectValue /></SelectTrigger>
        <SelectContent>{items.map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}</SelectContent>
      </Select>
    </label>
  );
}

export function HuntPage({ query }: { query: string }) {
  const [form, setForm] = useState<HuntForm>(() => fromQuery(loadForm(), query));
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

  const species = speciesOf(form);
  const deferred = useDeferredValue(form);
  const deferredSpecies = speciesOf(deferred);
  const result = useMemo(() => (deferredSpecies && deferred.moves.length ? huntResult(deferredSpecies, deferred) : null), [deferredSpecies, deferred]);
  const { search, start } = useMovesetSearch(species, form);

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
  return (
    <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-4 px-4 py-5">
      <PageTitle help={<HelpButton help={LIST.help.hunt} />}>Sugestão de hunt</PageTitle>
      <div className="grid items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <FormPanel form={form} species={species} update={update} onRead={read} status={status} onFind={start} finding={!!search?.running} />
        <section id="hunt-results" aria-label="Hunts" className="grid min-w-0 scroll-mt-2 content-start gap-4">
          <div className="flex flex-wrap gap-2 rounded-xl border bg-muted/40 p-3">
            <ToolbarSelect label="Região" value={form.region} onChange={region => update({ region })}
              items={[['all', 'Todas as regiões'], ...HUNT_REGIONS.map(region => [region, REGIONS[region]] as [string, string])]} />
            <ToolbarSelect label="Nível das hunts" value={Number.isFinite(form.above) ? String(form.above) : 'all'}
              onChange={value => update({ above: value === 'all' ? Infinity : Number(value) })}
              items={[['all', 'Sem limite'], ...aboveSteps.map(step => [String(step), step ? 'Até ' + step + ' níveis acima' : 'Até o nível dele'] as [string, string])]} />
            <ToolbarSelect label="Vida perdida aceita" value={Number.isFinite(form.maxLoss) ? String(form.maxLoss) : 'max'}
              onChange={value => update({ maxLoss: value === 'max' ? Infinity : Number(value) || DEFAULT_LOSS })}
              items={[...LOSSES.map(step => [String(step), 'Até ' + integer.format(step * 100) + '% por minuto'] as [string, string]), ['max', 'Até as poções darem conta']]} />
            <ToolbarSelect label="Ordenar" value={form.sort} onChange={sort => update({ sort: sort as HuntSort })} items={SORTS} />
          </div>
          {!species ? <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Escolha um Pokémon.</p>
            : !form.moves.length ? <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Escolha pelo menos um golpe.</p>
            : result && (
              <>
                <p className="text-sm text-muted-foreground tabular-nums">
                  <b className="text-foreground">{integer.format(result.recommended)}</b> recomendadas de {integer.format(result.rows.length)} hunts
                  {form.region !== 'all' && ' em ' + REGIONS[form.region]}
                </p>
                {search && <MovesetCard search={search} form={form} bestXp={result.best?.xpHour ?? 0} onUse={moves => update({ moves })} />}
                <Picks result={result} maxLoss={deferred.maxLoss} />
                <HuntTable result={result} shown={deferred.shown} maxLoss={deferred.maxLoss} onMore={() => update({ shown: form.shown + 30 })} />
              </>
            )}
        </section>
      </div>
    </div>
  );
}
