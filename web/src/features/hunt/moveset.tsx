import { useEffect, useRef, useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { searchMovesetSteps } from '../../../../modelo/hunt-sim.mjs';
import { MoveChip } from '@/components/move-chip';
import { Button } from '@/components/ui/button';
import { integer } from '@/lib/format';
import { shortNumber } from '@/lib/pokemon';
import { HUNT, type HuntSpecies } from './data';
import { MoveList } from '@/components/move-text';
import { MAX_HITS, MOVESET_COST, huntMon, movesetPool, placeOf, type HuntRow } from './results';
import type { HuntForm } from './state';
import { REGIONS } from '../farms/data';

// ---------- Best moveset (pedido do usuário, 2026-12-06) ----------
// searchMovesetSteps (hunt-sim.mjs) tries the moves the Pokémon can use, in slices of ~30 ms so the page
// keeps answering. The result stays while the Pokémon, the filters and the move options stay the same.
interface Search { key: string; running: boolean; scored: number; origins: Map<string, string>; result: { moves: string[]; value: number; row: HuntRow | null } | null }

const searchKeyOf = (form: HuntForm) => JSON.stringify([form.species, form.level, form.nature, form.ivs, form.shiny, form.stats,
  form.trainer, form.bonus, String(form.above), String(form.maxLoss), form.region, form.pool]);

export function useMovesetSearch(species: HuntSpecies | undefined, form: HuntForm) {
  const [search, setSearch] = useState<Search | null>(null);
  const run = useRef<Search | null>(null);
  const key = searchKeyOf(form);
  // A change of the Pokémon or the filters drops the search.
  useEffect(() => { if (run.current && run.current.key !== key) { run.current = null; setSearch(null); } }, [key]);
  useEffect(() => () => { run.current = null; }, []);
  const start = () => {
    if (!species) return;
    const pool = movesetPool(species, form);
    const hunts = form.region !== 'all' ? HUNT.hunts.filter(hunt => hunt.region === form.region) : HUNT.hunts;
    const costs: Record<string, number> = {};
    for (const [moveKey, origin] of pool) {
      if (form.moves.includes(moveKey) || origin.startsWith('Nv.')) continue;
      costs[moveKey] = origin === 'Mini TM' ? MOVESET_COST.mini : MOVESET_COST.bought;
    }
    const steps = searchMovesetSteps(HUNT, huntMon(species, form), pool.map(([moveKey]) => moveKey),
      { maxAbove: form.above, hunts, start: form.moves, costs, maxLoss: form.maxLoss });
    const mine: Search = { key, running: true, scored: 0, origins: new Map(pool), result: null };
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
  return origin === 'TM' ? 'TM Box (rara)' : origin === 'Mini TM' ? 'Mini TM Box' : origin;
}

export function MovesetCard({ search, form, bestXp, onUse }: { search: Search; form: HuntForm; bestXp: number; onUse: (moves: string[]) => void }) {
  const box = (children: React.ReactNode) => (
    <section aria-live="polite" className="grid gap-3 rounded-xl border border-shiny/40 bg-shiny/5 p-4">
      <h2 className="flex items-center gap-2 text-sm font-bold"><Sparkles className="size-4 text-shiny" aria-hidden />Moveset sugerido</h2>
      {children}
    </section>
  );
  if (search.running) return box(<p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden />Testando os {search.origins.size} golpes que ele pode usar · {integer.format(search.scored)} movesets</p>);
  const result = search.result;
  if (!result?.row) return box(<p className="text-sm">Nenhum moveset leva a uma hunt recomendada com esses filtros. Suba de nível{Number.isFinite(form.above) ? ', mostre hunts mais acima' : ''} ou aceite mais vida perdida.</p>);
  if (bestXp >= result.value * 0.995) return box(<p className="text-sm">Os golpes atuais já dão a melhor hunt entre os {search.origins.size} golpes que ele pode usar.</p>);
  const place = placeOf(result.row.hunt, REGIONS);
  const out = form.moves.filter(moveKey => !result.moves.includes(moveKey)).map(moveKey => HUNT.moves[moveKey].name);
  return box(
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {result.moves.map(moveKey => {
          const kind = search.origins.get(moveKey) ?? '';
          return (
            <div key={moveKey} className="grid min-w-0 gap-1">
              <MoveChip name={HUNT.moves[moveKey].name} type={HUNT.moves[moveKey].type} machine={kind === 'HM' ? 'HM' : kind.includes('TM') ? 'TM' : undefined} />
              <small className="truncate text-xs text-muted-foreground">{originText(search, moveKey)}{form.moves.includes(moveKey) ? ' · já tem' : ''}</small>
            </div>
          );
        })}
      </div>
      <p className="text-sm">
        <b>{place.title}</b> · <b className="tabular-nums">~{shortNumber(result.value)} XP/h</b>
        {bestXp > 0
          ? <span className="font-semibold text-emerald-600 dark:text-emerald-400"> · +{integer.format(Math.round((result.value / bestXp - 1) * 100))}% sobre os golpes atuais</span>
          : <span className="text-muted-foreground"> · com os golpes atuais nenhuma hunt passa</span>}
      </p>
      {(out.length > 0 || result.moves.length < 4) && (
        <p className="text-xs text-muted-foreground">
          {out.length > 0 && <>Sai: <MoveList names={out} />. </>}
          {result.moves.length < 4 && 'As vagas livres ficam para golpes de status: a simulação não conta, e outro golpe de dano não ajuda.'}
        </p>
      )}
      <Button type="button" className="justify-self-start" onClick={() => onUse(result.moves)}>Usar este moveset</Button>
    </>,
  );
}

export const MOVESET_HELP = 'Testa os golpes que ele pode aprender e troca um por vez enquanto a melhor hunt melhora. Só conta hunts com até ' + MAX_HITS + ' golpes por abate.';
