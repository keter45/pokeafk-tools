import { NATURES } from '../../../modelo/core.mjs';
import { decimal } from './format';

// Game constants shared by the screens (the same tables as build-tierlist-page.mjs).
export const TYPE_COLORS: Record<string, string> = { normal: '#9a9a6e', fighting: '#c63129', flying: '#8e78e8', poison: '#a542a5', ground: '#d4ad4c', rock: '#a8922e', bug: '#93a51a', ghost: '#735a9c', steel: '#8f8fb3', fire: '#ef7a28', water: '#4f7fee', grass: '#5fb53c', electric: '#e7b800', psychic: '#f0507f', ice: '#5fc4c4', dragon: '#6a35f0', dark: '#6b5444', fairy: '#d474ad' };
export const TYPE_NAMES: Record<string, string> = { normal: 'Normal', fighting: 'Lutador', flying: 'Voador', poison: 'Venenoso', ground: 'Terrestre', rock: 'Pedra', bug: 'Inseto', ghost: 'Fantasma', steel: 'Aço', fire: 'Fogo', water: 'Água', grass: 'Planta', electric: 'Elétrico', psychic: 'Psíquico', ice: 'Gelo', dragon: 'Dragão', dark: 'Sombrio', fairy: 'Fada', crystal: 'Cristal' };
export const TYPES = Object.keys(TYPE_COLORS);
export const ROLES: Record<string, string> = { physical: 'Físico', special: 'Especial', mixed: 'Misto', support: 'Suporte' };
export const STATS: Record<string, string> = { hp: 'HP', atk: 'Atq', def: 'Def', spa: 'Atq. Esp.', spd: 'Def. Esp.', spe: 'Vel' };
export const STAT_KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export const STAT_SHORT: Record<StatKey, string> = { hp: 'HP', atk: 'Atq', def: 'Def', spa: 'At. E', spd: 'Df. E', spe: 'Vel' };
export const STAT_FULL: Record<StatKey, string> = { hp: 'HP', atk: 'Ataque', def: 'Defesa', spa: 'Atq. Esp.', spd: 'Def. Esp.', spe: 'Velocidade' };
export const STAT_IV_PAIRS: [StatKey, string][] = STAT_KEYS.map(key => [key, STAT_SHORT[key]]);
export const CATEGORIES: Record<string, string> = { physical: 'Físico', special: 'Especial', status: 'Status' };
export const KINDS: Record<string, string> = { boost: 'Reforço', debuff: 'Enfraquece o alvo', ailment: 'Estado no alvo', heal: 'Cura', protect: 'Proteção', weather: 'Clima', control: 'Controle', none: 'Sem efeito no jogo' };

/** Order used by the game's 5×5 nature matrix (index = up * 5 + down). */
export const NATURE_STATS: readonly StatKey[] = ['atk', 'def', 'spe', 'spa', 'spd'];
export const NATURE_NAMES = NATURES as readonly string[];

export function natureEffect(natureIndex: number): { name: string; up: StatKey | null; down: StatKey | null; neutral: boolean } {
  const idx = ((Math.trunc(natureIndex) % 25) + 25) % 25;
  const up = NATURE_STATS[Math.floor(idx / 5)];
  const down = NATURE_STATS[idx % 5];
  const neutral = up === down;
  return { name: NATURE_NAMES[idx] ?? 'Hardy', up: neutral ? null : up, down: neutral ? null : down, neutral };
}

export function natureLabel(natureIndex: number, style: 'short' | 'medium' = 'medium'): string {
  const eff = natureEffect(natureIndex);
  if (eff.neutral || !eff.up || !eff.down) return `${eff.name} (neutra)`;
  const labels = style === 'short' ? STAT_SHORT : STATS;
  return `${eff.name} (+${labels[eff.up]} −${labels[eff.down]})`;
}

export const machineBadgeClass = (machine: string) => (
  machine === 'HM' ? 'bg-[#1746a2] text-white' : machine === 'Mini' ? 'bg-[#0f766e] text-white' : 'bg-[#15703a] text-white'
);

export const typeNames = (types: string[]) => types.map(type => TYPE_NAMES[type] ?? type).join('/');

/** "1,4 mi", "730 mil", "92". */
export function shortNumber(value: number) {
  return value >= 1e6 ? decimal.format(Math.round(value / 1e5) / 10) + ' mi'
    : value >= 1e3 ? decimal.format(Math.round(value / 100) / 10) + ' mil'
      : decimal.format(Math.round(value));
}
