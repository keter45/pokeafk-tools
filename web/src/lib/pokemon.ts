// Game constants shared by the screens (the same tables as build-tierlist-page.mjs).
export const TYPE_COLORS: Record<string, string> = { normal: '#9a9a6e', fighting: '#c63129', flying: '#8e78e8', poison: '#a542a5', ground: '#d4ad4c', rock: '#a8922e', bug: '#93a51a', ghost: '#735a9c', steel: '#8f8fb3', fire: '#ef7a28', water: '#4f7fee', grass: '#5fb53c', electric: '#e7b800', psychic: '#f0507f', ice: '#5fc4c4', dragon: '#6a35f0', dark: '#6b5444', fairy: '#d474ad' };
export const TYPE_NAMES: Record<string, string> = { normal: 'Normal', fighting: 'Lutador', flying: 'Voador', poison: 'Venenoso', ground: 'Terrestre', rock: 'Pedra', bug: 'Inseto', ghost: 'Fantasma', steel: 'Aço', fire: 'Fogo', water: 'Água', grass: 'Planta', electric: 'Elétrico', psychic: 'Psíquico', ice: 'Gelo', dragon: 'Dragão', dark: 'Sombrio', fairy: 'Fada', crystal: 'Cristal' };
export const TYPES = Object.keys(TYPE_COLORS);
export const ROLES: Record<string, string> = { physical: 'Físico', special: 'Especial', mixed: 'Misto', support: 'Suporte' };
export const STATS: Record<string, string> = { hp: 'HP', atk: 'Atq', def: 'Def', spa: 'Atq. Esp.', spd: 'Def. Esp.', spe: 'Vel' };
export const CATEGORIES: Record<string, string> = { physical: 'Físico', special: 'Especial', status: 'Status' };
export const KINDS: Record<string, string> = { boost: 'Reforço', debuff: 'Enfraquece o alvo', ailment: 'Estado no alvo', heal: 'Cura', protect: 'Proteção', weather: 'Clima', control: 'Controle', none: 'Sem efeito no jogo' };
export const typeNames = (types: string[]) => types.map(type => TYPE_NAMES[type] ?? type).join('/');
/** "1,4 mi", "730 mil", "92". */
export function shortNumber(value: number) {
  const format = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
  return value >= 1e6 ? format.format(Math.round(value / 1e5) / 10) + ' mi' : value >= 1e3 ? format.format(Math.round(value / 100) / 10) + ' mil' : format.format(Math.round(value));
}
