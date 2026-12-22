import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import { searchMovesetSteps } from '../../../../modelo/hunt-sim.mjs';
import { MoveChip } from '@/components/move-chip';
import { MoveList } from '@/components/move-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { integer } from '@/lib/format';
import { shortNumber } from '@/lib/pokemon';
import { REGIONS } from '../farms/data';
import { HUNT, type HuntSpecies, type HuntSpot } from './data';
import { MAX_HITS, MOVESET_COST, hitsText, huntMon, movesetPool, placeOf, riskWhy, type HuntRow, type Ranked } from './results';
import type { HuntForm } from './state';

// ---------- Best moveset (pedido do usuário, 2026-12-06; hunt específica em 2026-12-10) ----------
// searchMovesetSteps (hunt-sim.mjs) tries the moves the Pokémon can use, in slices of ~30 ms so the page
// keeps answering. Can optimize globally (all filtered hunts) or for one chosen target hunt.
interface Search {
  key: string;
  objective: 'xp' | 'gold';
  targetHunt: HuntSpot | null;
  running: boolean;
  scored: number;
  origins: Map<string, string>;
  result: { moves: string[]; value: number; row: HuntRow | null; tier?: number } | null;
}

const searchKeyOf = (form: HuntForm) => JSON.stringify([form.species, form.level, form.nature, form.ivs, form.shiny, form.stats,
  form.trainer, form.bonus, form.dropBonus ?? 0, form.sort === 'gold' ? 'gold' : 'xp', String(form.above), String(form.maxLoss), form.region, form.pool]);

export function useMovesetSearch(species: HuntSpecies | undefined, form: HuntForm, activeTargetHuntId: string | null = null) {
  const [search, setSearch] = useState<Search | null>(null);
  const run = useRef<Search | null>(null);
  const key = searchKeyOf(form);
  // A change of the Pokémon, the filters, or the chosen target hunt drops an outdated search.
  useEffect(() => {
    if (run.current && (run.current.key !== key || (run.current.targetHunt && run.current.targetHunt.id !== activeTargetHuntId))) {
      run.current = null;
      setSearch(null);
    }
  }, [key, activeTargetHuntId]);
  useEffect(() => () => { run.current = null; }, []);
  const start = (targetHunt?: HuntSpot | null) => {
    if (!species) return;
    const objective: 'xp' | 'gold' = form.sort === 'gold' ? 'gold' : 'xp';
    const pool = movesetPool(species, form);
    const hunts = targetHunt ? [targetHunt] : (form.region !== 'all' ? HUNT.hunts.filter(hunt => hunt.region === form.region) : HUNT.hunts);
    const costs: Record<string, number> = {};
    for (const [moveKey, origin] of pool) {
      if (form.moves.includes(moveKey) || origin.startsWith('Nv.')) continue;
      costs[moveKey] = origin === 'Mini TM' ? MOVESET_COST.mini : MOVESET_COST.bought;
    }
    const steps = searchMovesetSteps(HUNT, huntMon(species, form), pool.map(([moveKey]) => moveKey), {
      fight: 'stream',
      maxAbove: targetHunt ? Infinity : form.above,
      hunts,
      start: form.moves,
      costs,
      maxLoss: form.maxLoss,
      objective,
      allowNonViable: Boolean(targetHunt),
    });
    const mine: Search = { key, objective, targetHunt: targetHunt ?? null, running: true, scored: 0, origins: new Map(pool), result: null };
    run.current = mine;
    setSearch({ ...mine });
    const slice = () => {
      if (run.current !== mine) return;
      const until = performance.now() + 30;
      for (;;) {
        const step = steps.next();
        if (step.done) { mine.running = false; mine.result = step.value as Search['result']; setSearch({ ...mine }); return; }
        mine.scored = step.value as number;
        if (performance.now() >= until) break;
      }
      setSearch({ ...mine });
      setTimeout(slice, 0);
    };
    setTimeout(slice, 0);
  };
  return { search: search && search.key === key ? search : null, start };
}

/** Where a move comes from, short: "Nv. 47", "₽2,5 mi na Loja de Celadon", "Mini TM Box", "TM Box (rara)". */
function originText(search: Search, moveKey: string) {
  const origin = search.origins.get(moveKey) ?? '';
  const machine = HUNT.machines[moveKey];
  if (origin === 'HM') return machine?.price ? '₽' + shortNumber(machine.price) + ' na Loja de Celadon' : 'Loja de Celadon';
  return origin === 'TM' ? (machine?.box === 'sinnoh' ? 'Sinnoh TM Box' : 'TM Box (rara)') : origin === 'Mini TM' ? 'Mini TM Box' : origin;
}

export function MovesetCard({ search, form, bestXp, bestGold, targetRow, onUse }: {
  search: Search; form: HuntForm; bestXp: number; bestGold: number; targetRow?: Ranked | null; onUse: (moves: string[]) => void;
}) {
  const isGold = search.objective === 'gold';
  const targetPlace = search.targetHunt ? placeOf(search.targetHunt, REGIONS) : null;
  const currentForTarget = search.targetHunt && targetRow && targetRow.hunt.id === search.targetHunt.id ? targetRow : null;
  const currentBest = currentForTarget ? (isGold ? currentForTarget.netGoldHour : currentForTarget.xpHour) : (isGold ? bestGold : bestXp);

  const box = (children: React.ReactNode) => (
    <section aria-live="polite" className="grid gap-3 rounded-xl border border-shiny/40 bg-shiny/5 p-4">
      <h2 className="flex flex-wrap items-center gap-2 text-sm font-bold">
        <Sparkles className="size-4 text-shiny" aria-hidden />
        {targetPlace ? `Moveset sugerido para ${targetPlace.title}` : 'Moveset sugerido'} ({isGold ? '₽/h líquido' : 'XP/h'})
      </h2>
      {children}
    </section>
  );
  if (search.running) return box(<p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden />Testando os {search.origins.size} golpes que ele pode usar · {integer.format(search.scored)} movesets</p>);
  const result = search.result;
  if (!result?.row) return box(<p className="text-sm">Nenhum moveset leva a uma hunt recomendada com esses filtros. Suba de nível{Number.isFinite(form.above) ? ', mostre hunts mais acima' : ''} ou aceite mais vida perdida.</p>);

  const currentTier = currentForTarget ? (currentForTarget.ok ? 2 : !currentForTarget.dies ? 1 : 0) : (currentBest > 0 ? 2 : -1);
  const resultTier = result.tier ?? 2;
  const sameTierAndClose = resultTier === currentTier && (
    currentBest > 0 ? currentBest >= result.value * 0.995
      : currentBest < 0 ? currentBest >= result.value - 1
      : result.value <= 0
  );
  const sameSet = result.moves.length === form.moves.length && result.moves.every(m => form.moves.includes(m));
  if (sameSet || sameTierAndClose) {
    return box(
      <p className="text-sm">
        Os golpes atuais já dão o melhor resultado {targetPlace ? `em ${targetPlace.title}` : 'entre as hunts recomendadas'} ({isGold ? '₽/h líquido' : 'XP/h'}) com os {search.origins.size} golpes disponíveis.
      </p>,
    );
  }

  const place = placeOf(result.row.hunt, REGIONS);
  const out = form.moves.filter(moveKey => !result.moves.includes(moveKey)).map(moveKey => HUNT.moves[moveKey].name);
  const valueText = isGold ? (result.value < 0 ? '−' : '') + '~₽' + shortNumber(Math.abs(result.value)) + '/h líq.' : '~' + shortNumber(result.value) + ' XP/h';
  const becameViable = Boolean(currentForTarget && !currentForTarget.ok && resultTier === 2);
  const stillNonViable = Boolean(search.targetHunt && resultTier < 2);
  const pctGain = currentBest > 0 ? Math.round((result.value / currentBest - 1) * 100) : null;

  return box(
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {result.moves.map(moveKey => {
          const kind = search.origins.get(moveKey) ?? '';
          return (
            <div key={moveKey} className="grid min-w-0 gap-1">
              <MoveChip name={HUNT.moves[moveKey].name} type={HUNT.moves[moveKey].type} machine={kind === 'HM' ? 'HM' : kind === 'Mini TM' ? 'Mini' : kind === 'TM' ? 'TM' : undefined} />
              <small className="truncate text-xs text-muted-foreground">{originText(search, moveKey)}{form.moves.includes(moveKey) ? ' · já tem' : ''}</small>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <b>{place.title}</b>
        <span>·</span>
        <b className="tabular-nums">{valueText}</b>
        {pctGain !== null && pctGain > 0 && (
          <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">· +{integer.format(pctGain)}% sobre os golpes atuais</span>
        )}
        {!currentForTarget && currentBest <= 0 && (
          <span className="text-muted-foreground">· com os golpes atuais nenhuma hunt passa</span>
        )}
        {currentForTarget && (
          <span className="text-xs text-muted-foreground tabular-nums">
            · Golpes/abate: {hitsText(currentForTarget)} → <b className="text-foreground">{hitsText(result.row)}</b>
          </span>
        )}
        {becameViable && (
          <Badge className="gap-1 bg-emerald-600 text-white"><CheckCircle2 className="size-3" aria-hidden />Agora recomendada</Badge>
        )}
      </div>
      {stillNonViable && (
        <p className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
          Melhor moveset possível para esta hunt, mas ela ainda {riskWhy(result.row, form.maxLoss)}.
        </p>
      )}
      {(out.length > 0 || result.moves.length < 4) && (
        <p className="text-xs text-muted-foreground">
          {out.length > 0 && <>Sai: <MoveList names={out} />. </>}
          {result.moves.length < 4 && 'As vagas livres ficam para golpes de status: a simulação não conta, e outro golpe de dano não ajuda.'}
        </p>
      )}
      <Button type="button" className="justify-self-start active:scale-[0.96] transition-transform" onClick={() => onUse(result.moves)}>Usar este moveset</Button>
    </>,
  );
}

export const MOVESET_HELP = 'Testa combinações até achar a melhor hunt viável (até ' + MAX_HITS + ' golpes/abate), otimizando XP/h ou ₽/h líquido conforme a ordenação.';
