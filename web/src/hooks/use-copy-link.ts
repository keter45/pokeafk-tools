import { useCallback, useEffect, useRef, useState } from 'react';

/** Copies text to clipboard with a temporary feedback flag and prompt() fallback. */
export function useCopyLink(durationMs = 2000) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);

  const copy = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), durationMs);
    } catch {
      prompt('Copie o link:', text);
    }
  }, [durationMs]);

  return { copied, copy };
}
