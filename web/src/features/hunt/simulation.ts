import { useEffect, useRef, useState } from 'react';
import { estimateHunt } from '../../../../modelo/hunt-sim.mjs';
import { HUNT, type HuntSpecies } from './data';
import { huntMon, type HuntRow } from './results';
import type { HuntForm } from './state';

// Every hunt played by the continuous simulation (streamFight in modelo/hunt-sim.mjs), in slices of ~15 ms
// so typing and scrolling go on. Region, level, loss and order only filter the rows: they never simulate again.
const simulationKey = (form: HuntForm) => JSON.stringify([form.species, form.level, form.nature, form.ivs, form.shiny, form.stats,
  form.moves, form.trainer, form.bonus, form.dropBonus ?? 0]);

export interface Simulation { key: string; rows: HuntRow[]; form: HuntForm; species: HuntSpecies }

/** The last finished simulation (the previous one stays while a new one runs) and the progress, 0 to 1. */
export function useHuntSimulation(species: HuntSpecies | undefined, form: HuntForm) {
  const [done, setDone] = useState<Simulation | null>(null);
  const [progress, setProgress] = useState(0);
  const latest = useRef({ species, form });
  latest.current = { species, form };
  const key = species && form.moves.length ? simulationKey(form) : '';
  useEffect(() => {
    const { species: who, form: with_ } = latest.current;
    if (!key || !who) { setDone(null); return; }
    const mon = huntMon(who, with_);
    const rows: HuntRow[] = [];
    let next = 0, timer = 0;
    const slice = () => {
      const until = performance.now() + 15;
      while (next < HUNT.hunts.length && performance.now() < until) {
        const row = estimateHunt(HUNT, mon, HUNT.hunts[next++], { trackMoves: true, fight: 'stream' }) as unknown as HuntRow;
        if (Number.isFinite(row.perKill)) rows.push(row);
      }
      if (next >= HUNT.hunts.length) {
        rows.sort((a, b) => b.xpHour - a.xpHour);
        setDone({ key, rows, form: with_, species: who });
        setProgress(1);
        return;
      }
      setProgress(next / HUNT.hunts.length);
      timer = window.setTimeout(slice, 0);
    };
    setProgress(0);
    // A short wait so typing a number does not start a simulation per digit.
    timer = window.setTimeout(slice, 120);
    return () => window.clearTimeout(timer);
  }, [key]);
  return { simulation: done, running: !!key && done?.key !== key, progress };
}
