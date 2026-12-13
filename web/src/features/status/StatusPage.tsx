import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Check, Copy, Link2 } from 'lucide-react';
import { Combobox, type ComboOption } from '@/components/combobox';
import { HelpButton, PageTitle } from '@/components/help-block';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { iconUrl } from '@/lib/sprites';
import { cn } from '@/lib/utils';
import { huntSpecies } from '../hunt/data';
import { recognizeHuntImage } from '../hunt/ocr.js';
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

type HelpPage = { lead: string; summary: string; body: string };

const STATUS_HELP: HelpPage = {
  lead: 'Compare dois Pokémon lado a lado para medir o impacto real de IVs, Shiny, natureza, Lab Boost e Star Sign.',
  summary: 'Como o pokeAFK calcula os atributos',
  body: `
    <div class="help-topic">
      <h2>Fórmula oficial dos atributos</h2>
      <dl class="help-formulas">
        <div><dt>HP</dt><dd>= ⌊(⌊(2 × Base + IV efetivo) × Nv ÷ 100⌋ + Nv + 10) × Mult⌋</dd></div>
        <div><dt>Demais atributos</dt><dd>= ⌊⌊(⌊(2 × Base + IV efetivo) × Nv ÷ 100⌋ + 5) × Natureza⌋ × Mult⌋</dd></div>
        <div><dt>Multiplicador global</dt><dd>= (Shiny + Star Sign) × Bônus de IV</dd></div>
      </dl>
      <p><strong>Shedinja</strong> tem HP fixo em 1. O jogo não usa EVs.</p>
    </div>
    <div class="help-topic">
      <h2>Shiny, Natureza e Bônus de IV</h2>
      <ul>
        <li><strong>Shiny:</strong> multiplica os 6 atributos por <strong>1,5× (+50%)</strong>. Como HP e Defesas sobem juntos, a sobrevivência sobe ~2,25×.</li>
        <li><strong>Natureza:</strong> <strong>+10%</strong> em um atributo e <strong>−10%</strong> em outro (ou neutra).</li>
        <li><strong>Bônus de IV (Tier 1):</strong> só conta pelos <strong>IVs originais</strong>. Soma <strong>186/186 (6×31)</strong> dá <strong>+5%</strong>; de <strong>163 a 185</strong> dá até <strong>+2,5%</strong> lineares.</li>
        <li><strong>Lab Boost e Star Sign:</strong> Lab soma até +10 IV (Nv. 10) e +0,5 por nível até o Nv. 15 (+12,5 IV), sem alterar o Bônus de IV. Star Sign soma +20%, +50% ou +100% ao multiplicador base.</li>
      </ul>
    </div>
    <div class="help-topic">
      <h2>DPS efetivo e equivalência de nível</h2>
      <p>No pokeAFK, <strong>Velocidade</strong> reduz o intervalo entre golpes (GCD, entre 0,7 s e 2,0 s). O <strong>DPS efetivo</strong> combina o ataque principal com a cadência (<code>Ataque ÷ GCD</code>) para mostrar qual Pokémon causa mais dano por segundo.</p>
      <p>A <strong>equivalência de nível</strong> mostra até que nível o Pokémon mais fraco precisaria upar para alcançar o mesmo DPS do mais forte.</p>
    </div>`,
};

const QUICK_LEVELS = [50, 100, 200, 300] as const;

const FOCUS_OPTIONS: [AttackFocus, string][] = [
  ['auto', 'Auto (perfil da espécie)'],
  ['physical', 'Físico (Ataque)'],
  ['special', 'Especial (Atq. Esp.)'],
  ['mixed', 'Misto (Atq + Atq. Esp.)'],
];

const SPECIES_OPTIONS: ComboOption[] = huntSpecies.map(species => ({
  value: species.name,
  label: species.name,
  search: String(species.baseId ?? species.id) + (species.mega ? ' mega' : ''),
  icon: <img src={iconUrl(species.id)} alt="" width={40} height={30} loading="lazy" className="pixel -my-1 shrink-0" />,
  hint: '#' + String(species.baseId ?? species.id).padStart(3, '0') + (species.mega ? ' · Mega' : ''),
}));

interface OcrFound {
  species?: { id: number; name: string };
  level?: number;
  nature?: number;
  ivs?: number[];
  ivSlots?: number[][];
  shiny?: boolean;
}

export function StatusPage({ query }: { query: string }) {
  const [state, setState] = useState<StatusCalcState>(() => fromStatusQuery(loadStatusState(), query));
  const [levelText, setLevelText] = useState(() => String(state.a.level));
  const [copiedLink, setCopiedLink] = useState(false);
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
  useEffect(() => setLevelText(String(state.a.level)), [state.a.level]);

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

  const copyLink = useCallback(async () => {
    const link = shareStatusLink(state);
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      prompt('Copie o link:', link);
    }
  }, [state]);

  const readPrintFor = useCallback(async (side: 'a' | 'b', blob: Blob) => {
    setOcrState(prev => ({ ...prev, [side]: { busy: true, msg: 'Lendo print…' } }));
    try {
      const found = (await recognizeHuntImage(blob, (msg: string) => {
        setOcrState(prev => ({ ...prev, [side]: { busy: true, msg } }));
      })) as OcrFound;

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
        <PageTitle help={<HelpButton help={STATUS_HELP} />}>Calculadora de status</PageTitle>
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
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={copyLink}
            className="h-8 gap-1.5 text-xs active:scale-[0.96] transition-transform"
          >
            {copiedLink ? <Check className="size-3.5 text-ok" aria-hidden /> : <Link2 className="size-3.5" aria-hidden />}
            {copiedLink ? 'Copiado' : 'Copiar link'}
          </Button>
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
                  <Input
                    id="status-shared-lv"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={1000}
                    value={levelText}
                    className="h-9 w-22 bg-card font-semibold tabular-nums"
                    onChange={event => {
                      setLevelText(event.target.value);
                      if (event.target.value === '') return;
                      const num = Number(event.target.value);
                      if (Number.isFinite(num)) updateSide('a', { level: Math.max(1, Math.min(1000, Math.round(num))) });
                    }}
                    onBlur={() => setLevelText(String(state.a.level))}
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
