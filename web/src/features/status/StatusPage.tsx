import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Copy } from 'lucide-react';
import { Combobox } from '@/components/combobox';
import { CopyLinkButton, NumberInput } from '@/components/form-controls';
import { HelpButton, PageTitle } from '@/components/help-block';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { huntSpecies } from '../hunt/data';
import { recognizeHuntImage } from '../hunt/ocr.js';
import { SPECIES_OPTIONS } from '../hunt/species-options';
import { LIST } from '../tierlist/data';
import {
  NATURE_NAMES, compareMons,
  type AttackFocus, type MonBuild,
} from './calc';
import { ComparePanel } from './ComparePanel';
import { MonCard } from './MonCard';
import {
  fromStatusQuery, loadStatusState, saveStatusState, shareStatusLink, speciesByName,
  type StatusCalcState,
} from './state';

const QUICK_LEVELS = [50, 100, 200, 300] as const;

const FOCUS_OPTIONS: [AttackFocus, string][] = [
  ['auto', 'Auto (perfil da espécie)'],
  ['physical', 'Físico (Ataque)'],
  ['special', 'Especial (Atq. Esp.)'],
  ['mixed', 'Misto (Atq + Atq. Esp.)'],
];

export function StatusPage({ query }: { query: string }) {
  const [state, setState] = useState<StatusCalcState>(() => fromStatusQuery(loadStatusState(), query));
  const [ocrState, setOcrState] = useState<{ a: { busy: boolean; msg: string }; b: { busy: boolean; msg: string } }>({
    a: { busy: false, msg: '' },
    b: { busy: false, msg: '' },
  });

  const lastQuery = useRef(query);
  useEffect(() => {
    if (query !== lastQuery.current) {
      lastQuery.current = query;
      if (query) setState(current => fromStatusQuery(current, query));
    }
    if (query) history.replaceState(null, '', location.pathname + location.search + '#status');
  }, [query]);

  useEffect(() => saveStatusState(state), [state]);

  const updateSide = useCallback((side: 'a' | 'b', patch: Partial<MonBuild>) => {
    setState(current => {
      const nextSide = { ...current[side], ...patch };
      if (current.syncSpeciesLevel && (patch.species !== undefined || patch.level !== undefined)) {
        const other = side === 'a' ? 'b' : 'a';
        return {
          ...current,
          [side]: nextSide,
          [other]: {
            ...current[other],
            ...(patch.species !== undefined ? { species: nextSide.species } : {}),
            ...(patch.level !== undefined ? { level: nextSide.level } : {}),
          },
        };
      }
      return { ...current, [side]: nextSide };
    });
  }, []);

  const toggleSync = useCallback((checked: boolean) => {
    setState(current => ({
      ...current,
      syncSpeciesLevel: checked,
      b: checked ? { ...current.b, species: current.a.species, level: current.a.level } : current.b,
    }));
  }, []);

  const swapSides = useCallback(() => {
    setState(current => ({ ...current, a: current.b, b: current.a }));
  }, []);

  const copyAToB = useCallback(() => {
    setState(current => ({
      ...current,
      b: { ...current.a, ivs: [...current.a.ivs] as MonBuild['ivs'] },
    }));
  }, []);

  const readPrintFor = useCallback(async (side: 'a' | 'b', blob: Blob) => {
    setOcrState(prev => ({ ...prev, [side]: { busy: true, msg: 'Lendo print…' } }));
    try {
      const found = await recognizeHuntImage(blob, (msg: string) => {
        setOcrState(prev => ({ ...prev, [side]: { busy: true, msg } }));
      });

      const patch: Partial<MonBuild> = {};
      const parts: string[] = [];

      if (found.species) {
        patch.species = found.species.name;
        parts.push(found.species.name);
      }
      if (found.level) {
        patch.level = Math.max(1, Math.min(1000, found.level));
        parts.push('Nv. ' + patch.level);
      }
      if (found.nature !== undefined) {
        patch.nature = found.nature;
        parts.push(NATURE_NAMES[found.nature]);
      }
      if (found.ivs && found.ivs.length === 6) {
        patch.ivs = found.ivs.map(v => Math.max(0, Math.min(31, v))) as MonBuild['ivs'];
        parts.push('IVs ' + patch.ivs.join('/'));
      } else if (found.ivSlots) {
        const fallback = state[side].ivs;
        const ivs = found.ivSlots.map((slot, idx) => (slot.length ? slot[0] : fallback[idx])) as MonBuild['ivs'];
        patch.ivs = ivs;
        parts.push('IVs parciais ' + ivs.join('/'));
      }
      if (found.shiny !== undefined) {
        patch.shiny = found.shiny;
        parts.push(found.shiny ? 'Shiny' : 'Normal');
      }

      if (Object.keys(patch).length > 0) {
        // If species or level differs from the other side, unlock sync automatically so we don't overwrite the other card.
        setState(current => {
          const other = side === 'a' ? 'b' : 'a';
          const nextSide = { ...current[side], ...patch };
          const shouldUnsync = current.syncSpeciesLevel && (
            (patch.species && patch.species !== current[other].species) ||
            (patch.level && patch.level !== current[other].level)
          );
          return {
            ...current,
            syncSpeciesLevel: shouldUnsync ? false : current.syncSpeciesLevel,
            [side]: nextSide,
          };
        });
      }

      setOcrState(prev => ({
        ...prev,
        [side]: {
          busy: false,
          msg: parts.length
            ? 'Lido: ' + parts.join(' · ') + '. Confira os valores.'
            : 'Não foi possível ler os dados do print. Tente um recorte do cartão do PC ou da ficha.',
        },
      }));
    } catch (error) {
      setOcrState(prev => ({
        ...prev,
        [side]: { busy: false, msg: 'Erro ao ler o print: ' + (error as Error).message },
      }));
    }
  }, [state]);

  const speciesA = speciesByName(state.a.species) ?? huntSpecies[0];
  const speciesB = speciesByName(state.b.species) ?? speciesA;

  const summary = useMemo(
    () => compareMons(speciesA, state.a, speciesB, state.b, state.focus),
    [speciesA, state.a, speciesB, state.b, state.focus],
  );

  return (
    <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-4 px-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageTitle help={<HelpButton help={LIST.help.status} />}>Calculadora de status</PageTitle>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={swapSides}
            className="h-8 gap-1.5 text-xs active:scale-[0.96] transition-transform"
          >
            <ArrowLeftRight className="size-3.5" aria-hidden />
            Trocar A ↔ B
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={copyAToB}
            className="h-8 gap-1.5 text-xs active:scale-[0.96] transition-transform"
          >
            <Copy className="size-3.5" aria-hidden />
            Copiar A → B
          </Button>
          <CopyLinkButton getLink={() => shareStatusLink(state)} copiedLabel="Copiado" className="h-8 gap-1.5 text-xs" />
        </div>
      </div>

      {/* Shared Controls Bar */}
      <div className="grid gap-3 rounded-xl border bg-muted/40 p-3">
        <div className="flex flex-wrap items-end gap-3">
          {state.syncSpeciesLevel && (
            <>
              <div className="grid min-w-0 flex-1 basis-56 gap-1">
                <span className="text-xs text-muted-foreground">Espécie (A e B)</span>
                <Combobox
                  label="Espécie"
                  value={speciesA.name}
                  options={SPECIES_OPTIONS}
                  placeholder="Escolha a espécie"
                  searchPlaceholder="Nome, nº ou Mega"
                  empty="Nenhum Pokémon encontrado."
                  onChange={name => updateSide('a', { species: name })}
                />
              </div>

              <div className="grid gap-1">
                <Label htmlFor="status-shared-lv" className="text-xs text-muted-foreground">Nível (A e B)</Label>
                <div className="flex items-center gap-1.5">
                  <NumberInput
                    id="status-shared-lv"
                    value={state.a.level}
                    min={1}
                    max={1000}
                    inputClassName="w-22 bg-card font-semibold"
                    onChange={level => updateSide('a', { level })}
                  />
                  <div className="hidden items-center gap-1 sm:flex" role="group" aria-label="Níveis rápidos">
                    {QUICK_LEVELS.map(lv => (
                      <button
                        key={lv}
                        type="button"
                        onClick={() => updateSide('a', { level: lv })}
                        className={cn(
                          'h-9 rounded-md border px-2 text-xs font-semibold tabular-nums transition-colors active:scale-[0.96]',
                          state.a.level === lv
                            ? 'border-primary bg-primary/15 text-primary'
                            : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
                        )}
                      >
                        {lv}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          <div className="grid min-w-0 flex-1 basis-48 gap-1">
            <span className="text-xs text-muted-foreground">Foco de ataque</span>
            <Select value={state.focus} onValueChange={v => setState(current => ({ ...current, focus: v as AttackFocus }))}>
              <SelectTrigger className="h-9 w-full bg-card" aria-label="Foco de ataque">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FOCUS_OPTIONS.map(([key, label]) => (
                  <SelectItem key={key} value={key}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border bg-card px-3 text-xs font-medium select-none hover:bg-accent/50">
            <Checkbox checked={state.syncSpeciesLevel} onCheckedChange={checked => toggleSync(checked === true)} />
            Mesma espécie e nível
          </label>
        </div>
      </div>

      {/* Side-by-side Pokémon A vs Pokémon B */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <MonCard
          side="a"
          computed={summary.a}
          syncSpeciesLevel={state.syncSpeciesLevel}
          speciesOptions={SPECIES_OPTIONS}
          ocrBusy={ocrState.a.busy}
          ocrMessage={ocrState.a.msg}
          isWinner={summary.winner === 'a'}
          onChange={patch => updateSide('a', patch)}
          onReadPrint={file => readPrintFor('a', file)}
        />
        <MonCard
          side="b"
          computed={summary.b}
          syncSpeciesLevel={state.syncSpeciesLevel}
          speciesOptions={SPECIES_OPTIONS}
          ocrBusy={ocrState.b.busy}
          ocrMessage={ocrState.b.msg}
          isWinner={summary.winner === 'b'}
          onChange={patch => updateSide('b', patch)}
          onReadPrint={file => readPrintFor('b', file)}
        />
      </div>

      {/* Verdict, KPIs, Factor Breakdown & Stat-by-Stat Comparison */}
      <ComparePanel
        summary={summary}
        onlyDiffs={state.onlyDiffs}
        onOnlyDiffsChange={onlyDiffs => setState(current => ({ ...current, onlyDiffs }))}
      />
    </div>
  );
}
