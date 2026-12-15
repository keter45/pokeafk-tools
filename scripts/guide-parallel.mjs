// buildGuide in parallel worker threads (pedido do usuário, 2026-12-15: com a nota exata da Hunt, o
// cálculo da página passou de ~4 para ~28 min). Each species profile is independent, so the workers
// (guide-parallel-worker.mjs) profile one id at a time and buildGuide finishes each list here (scores,
// tiers by percentile), with the same result as in one process. The options travel as one message:
// a snapshot shared by several jobs is copied once per worker.
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { buildGuide, guideProfileIds } from '../modelo/rank-pokemon.mjs';

// jobs: [{ rows, options }] as buildGuide takes them. Returns the guides in the same order.
export async function buildGuides(jobs, { threads = Math.max(1, availableParallelism() - 1), label = 'Perfis' } = {}) {
  const queue = jobs.flatMap(({ rows, options }, job) => guideProfileIds(rows, options)
    .filter(id => !options.only || options.only.has(id)).map(id => ({ job, id })));
  const results = jobs.map(() => ({}));
  const total = queue.length;
  let done = 0;
  const started = Date.now();
  const run = () => new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./guide-parallel-worker.mjs', import.meta.url), { workerData: { jobs } });
    const next = () => {
      const task = queue.shift();
      if (task) worker.postMessage(task);
      else worker.terminate().then(() => resolve(), reject);
    };
    worker.on('message', ({ job, id, profile, hidden }) => {
      // plan and huntResult are hidden (not enumerable) in pve, and a message copies only the visible fields.
      if (profile) Object.defineProperties(profile.pve, { plan: { value: hidden.plan }, huntResult: { value: hidden.huntResult } });
      results[job][id] = profile;
      done++;
      if (total >= 100 && (done % 100 === 0 || done === total)) {
        console.log(`${label}: ${done}/${total} (${Math.round((Date.now() - started) / 1000)} s)`);
      }
      next();
    });
    worker.on('error', reject);
    next();
  });
  await Promise.all(Array.from({ length: Math.min(threads, total) }, run));
  return jobs.map(({ rows, options }, job) => buildGuide(rows, { ...options, precomputed: results[job] }));
}

export const buildGuideParallel = (rows, options, settings) => buildGuides([{ rows, options }], settings).then(([guide]) => guide);
