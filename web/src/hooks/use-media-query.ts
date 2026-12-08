import { useSyncExternalStore } from 'react';

export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    notify => {
      const list = window.matchMedia(query);
      list.addEventListener('change', notify);
      return () => list.removeEventListener('change', notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** A mouse or trackpad: tooltips open on hover. Touch screens get a popover opened by a tap instead. */
export const useFinePointer = () => useMediaQuery('(hover: hover) and (pointer: fine)');
