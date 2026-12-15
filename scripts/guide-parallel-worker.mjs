// Worker of guide-parallel.mjs: profiles one species (or Mega) of one job at a time.
import { parentPort, workerData } from 'node:worker_threads';
import { guideProfiler } from '../modelo/rank-pokemon.mjs';

const profilers = [];
parentPort.on('message', ({ job, id }) => {
  const { rows, options } = workerData.jobs[job];
  profilers[job] ??= guideProfiler(rows, options);
  const profile = profilers[job]([id])[id];
  const hidden = profile ? { plan: profile.pve.plan, huntResult: profile.pve.huntResult } : null;
  parentPort.postMessage({ job, id, profile, hidden });
});
