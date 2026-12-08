import { Crosshair, Crown, Swords } from 'lucide-react';

/** One icon per list (DESIGN.md "Lista Geral"): crosshair = Hunt, crown = Boss, crossed swords = Competitivo. */
export const LIST_ICONS = { pve: Crosshair, boss: Crown, pvp: Swords } as const;
export const LIST_SHORT = { pve: 'Hunt', boss: 'Boss', pvp: 'Comp' } as const;
