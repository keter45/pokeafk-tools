import farmsData from '@/data/farms.json';
import { POKEAPI_MEGA } from '../../../modelo/core.mjs';

// Pokémon images from PokeAPI/sprites (pedido do usuário, 2026-12-03): art (shiny in shiny/) and the Gen 7 icons.
// The Megas have their own PokeAPI number (POKEAPI_MEGA in modelo/core.mjs + build-tierlist-page.mjs).
const { sprites, pokeapiMega } = farmsData.meta;
const mega: Record<string, number> = { ...POKEAPI_MEGA, ...(pokeapiMega as Record<string, number>) };
const pokeapiId = (id: number | string) => String(mega[id] ?? String(id).split('-')[0]);

export const artUrl = (id: number | string, shiny = false) => sprites + (shiny ? 'shiny/' : '') + pokeapiId(id) + '.png';
export const iconUrl = (id: number | string) => sprites + 'versions/generation-vii/icons/' + pokeapiId(id) + '.png';
