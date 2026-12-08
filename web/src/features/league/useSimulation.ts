import { useEffect, useState } from 'react';
import { LEAGUE, leagueCaptureSuggestions, leagueEvaluate, leaguePlan, type Evaluation, type Region, type Stage } from './data';
import { isStepWon, nextStage, reached, simProfile, store, type Profile } from './store';

// The League model is slow (48 seeded fights per stage, the training plan, the captures): it runs as a
// generator in slices of ~20 ms, so the page answers clicks while it fills in (like tierlist.html).

/** Runs a generator in slices while signature stays the same; out is filled by the generator as it goes. */
function useSliced<T>(signature: string | null, start: () => { out: T; task: Generator<unknown, unknown, unknown> | null }) {
  const [state, setState] = useState<{ signature: string | null; out: T | null; pending: boolean; tick: number }>({ signature: null, out: null, pending: true, tick: 0 });
  useEffect(() => {
    if (signature === null) return;
    const { out, task } = start();
    let cancelled = false;
    let timer = 0;
    setState({ signature, out, pending: !!task, tick: 0 });
    if (!task) return;
    const pump = () => {
      if (cancelled) return;
      const until = performance.now() + 20;
      let finished = false;
      do finished = !!task.next().done; while (!finished && performance.now() < until);
      setState(current => (current.signature === signature ? { ...current, pending: !finished, tick: current.tick + 1 } : current));
      if (!finished) timer = window.setTimeout(pump, 0);
    };
    timer = window.setTimeout(pump, 0);
    return () => { cancelled = true; clearTimeout(timer); };
    // start() is the one of the render that changed the signature.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
  return state.signature === signature ? state : { signature, out: null, pending: signature !== null, tick: 0 };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface Chances { results: (Evaluation | null | undefined)[]; series: Evaluation | null; plan: any; target: any[] | null }

/** Chance against each fight, the full League in a row, the next step and the target team. */
export function useChances(profile: Profile, region: Region, stages: Stage[]) {
  const signature = JSON.stringify([store.current, region.id, profile]);
  return useSliced<Chances>(signature, () => {
    const out: Chances = { results: [], series: null, plan: null, target: null };
    const next = nextStage(profile, region, stages);
    const fights = [next, ...stages].filter((stage, index, all): stage is Stage => !!stage && all.indexOf(stage) === index);
    const task = function* () {
      if (profile.party.length) for (const stage of fights) {
        out.results[stage.index] = leagueEvaluate(LEAGUE, profile.party, profile.trainer, [stage], 48);
        yield;
      }
      if (profile.party.length) {
        out.series = leagueEvaluate(LEAGUE, profile.party, profile.trainer, stages.slice(8), 48);
        yield;
      }
      if (next && reached(profile, region)) {
        const upcoming = stages.slice(next.index);
        out.plan = yield* leaguePlan(LEAGUE, simProfile(profile), next.kind === 'gym' ? [next] : upcoming, upcoming.slice(next.kind === 'gym' ? 1 : 0), region);
        yield;
        if (out.plan.goalTeam) out.target = yield* out.plan.goalTeam;
      }
    }();
    return { out, task };
  });
}

/**
 * The first fight from the next one on that the current team does not win often enough.
 * undefined = the chances are still being computed; null = nothing below the goal.
 */
export function captureTarget(profile: Profile, region: Region, stages: Stage[], results: Chances['results'] | undefined) {
  const next = nextStage(profile, region, stages);
  if (!next) return null;
  if (!profile.party.length) return next;
  for (const stage of stages.slice(next.index)) {
    if (isStepWon(profile, region, stage)) continue;
    if (!results || results[stage.index] === undefined) return undefined;
    if ((results[stage.index]?.chance ?? 0) < profile.goal / 100) return stage;
  }
  return null;
}

export interface CaptureResult { trainer: number; baseline: Evaluation | null; baselineChampion: any; ideas: any[] }

/** Captures that help: against the next hard fight with the team as it is now, or the Champion / the League ahead. */
export function useCaptures(profile: Profile, region: Region, stages: Stage[], goal: 'next' | 'champion' | 'series', nowOnly: boolean, target: Stage | null | undefined) {
  const input = { ...profile, wanted: undefined };
  const waiting = !reached(profile, region) || (goal === 'next' && !target);
  const signature = waiting ? null : JSON.stringify([store.current, region.id, input, goal, nowOnly, goal === 'next' ? target!.index : null]);
  return useSliced<{ value: CaptureResult | null }>(signature, () => {
    const out = { value: null as CaptureResult | null };
    const inner = goal === 'next' ? leagueCaptureSuggestions(LEAGUE, simProfile(profile), region, [target], { now: true })
      : leagueCaptureSuggestions(LEAGUE, simProfile(profile), region, stages.slice(8), { series: goal === 'series', nowOnly });
    const task = function* () { out.value = yield* inner; }();
    return { out, task };
  });
}
/* eslint-enable @typescript-eslint/no-explicit-any */
