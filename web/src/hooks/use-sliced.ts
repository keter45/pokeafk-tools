import { useEffect, useState } from 'react';

/** Runs a generator in short time slices while signature stays the same, keeping the UI responsive. */
export function useSliced<T>(
  signature: string | null,
  start: () => { out: T; task: Generator<unknown, unknown, unknown> | null },
  sliceMs = 20,
) {
  const [state, setState] = useState<{ signature: string | null; out: T | null; pending: boolean; tick: number }>({
    signature: null, out: null, pending: true, tick: 0,
  });

  useEffect(() => {
    if (signature === null) return;
    const { out, task } = start();
    let cancelled = false;
    let timer = 0;
    setState({ signature, out, pending: !!task, tick: 0 });
    if (!task) return;
    const pump = () => {
      if (cancelled) return;
      const until = performance.now() + sliceMs;
      let finished = false;
      do finished = !!task.next().done; while (!finished && performance.now() < until);
      setState(current => (current.signature === signature ? { ...current, pending: !finished, tick: current.tick + 1 } : current));
      if (!finished) timer = window.setTimeout(pump, 0);
    };
    timer = window.setTimeout(pump, 0);
    return () => { cancelled = true; clearTimeout(timer); };
    // start() is the one of the render that changed the signature.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, sliceMs]);

  return state.signature === signature ? state : { signature, out: null, pending: signature !== null, tick: 0 };
}
