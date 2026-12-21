import sinnohData from '@/data/sinnoh.json';
import type { Tier } from '@/components/tier-badge';
import { decimal } from '@/lib/format';
import type { ListMode } from '@/lib/router';
import { BOSSES, HM, LIST, MINI_TM, MOVES, TM, type Build, type GeneralBuild, type MoveRow, type MoveSet, typeMultiplier } from '../tierlist/data';

export interface SinnohStats { hp: number; atk: number; def: number; spa: number; spd: number; spe: number }
export interface EvolvesFrom {
  dex: number; name: string;
  current?: { general: Tier; pve: Tier; boss: Tier; pvp: Tier };
}
export interface SinnohBuild extends Build { gen4?: string }
interface SinnohLists { pve: SinnohBuild; pvp: SinnohBuild; boss: SinnohBuild; general: GeneralBuild }
export interface SinnohEntry extends SinnohLists {
  id: string; dex: number; name: string; types: string[]; stats: SinnohStats;
  mega: boolean; legendary: boolean;
  evolvesFrom?: EvolvesFrom;
  estimatedMoves?: string[];
  tm: SinnohLists;
}
export type EstimatedMoveRow = MoveRow & { estimated?: boolean };

interface SinnohPayload {
  active: boolean;
  released: boolean;
  generated: string;
  sourceDate?: string;
  counts?: { total: number; normal: number; evolutions: number; legendary: number; mega: number };
  extraMoves: EstimatedMoveRow[];
  gen4Tms?: string[];
  entries: SinnohEntry[];
}

export const SINNOH = sinnohData as unknown as SinnohPayload;
export const EXTRA_MOVES = new Map<string, EstimatedMoveRow>((SINNOH.extraMoves ?? []).map(m => [m.name, m]));
export const ALL_SINNOH_MOVES = new Map<string, EstimatedMoveRow>([...MOVES, ...EXTRA_MOVES]);
export const GEN4_TM = new Set(SINNOH.gen4Tms ?? []);

const ALL_MOVES_ARRAY: EstimatedMoveRow[] = [...LIST.moves, ...(SINNOH.extraMoves ?? [])];

export function pickSinnohBuild(entry: SinnohEntry, mode: Exclude<ListMode, 'general'>, moveSet: MoveSet, bossId: string): SinnohBuild {
  const build = (moveSet === 'tm' ? entry.tm : entry)[mode];
  const boss = mode === 'boss' && bossId ? BOSSES.get(bossId) : undefined;
  if (!boss) return build;
  const versus = build.vs?.[boss.id];
  if (!versus) return { ...build, score: 0, tier: 'D' };
  const moves = versus[2].map(index => ALL_MOVES_ARRAY[index]?.name ?? '?');
  return {
    ...build, score: versus[0], tier: versus[1], moves,
    machine: moves.filter((_, index) => (versus[3] >> index) & 1),
    note: 'Contra ' + boss.name + ': ' + decimal.format(versus[4]) + ' de dano por segundo',
  };
}

export const sinnohMachineOf = (build: SinnohBuild, name: string) =>
  !build.machine?.includes(name) ? '' : HM.has(name) ? 'HM' : MINI_TM.has(name) ? 'Mini' : (TM.has(name) || GEN4_TM.has(name)) ? 'TM' : '';

export function bestSinnohAgainst(entry: SinnohEntry, types: string[], mode: ListMode, moveSet: MoveSet, bossId: string) {
  const list = moveSet === 'tm' ? entry.tm : entry;
  const names = mode === 'general'
    ? [...list.pve.moves, ...list.boss.moves, ...list.pvp.moves]
    : pickSinnohBuild(entry, mode, moveSet, bossId).moves;
  let best = 0;
  for (const name of names) {
    const move = ALL_SINNOH_MOVES.get(name);
    if (move && move.category !== 'status') best = Math.max(best, typeMultiplier(move.type, types));
  }
  return best;
}

export const SINNOH_HELP = {
  lead: 'Simulação hipotética dos Pokémon da 4ª geração (Sinnoh, #387–#493 + 5 Megas clássicas) antes do lançamento oficial no pokeAFK.',
  summary: 'Como esta previsão foi calculada',
  body: [
    '<h3>De onde vêm os dados</h3>',
    '<ul>',
    '<li><b>Espécies, tipos e atributos base:</b> base oficial de <b>Pokémon Diamond/Pearl/Platinum (Gen 4)</b> via Pokémon Showdown, mantendo o tipo Fada onde o pokeAFK já aplica (como Togekiss Fada/Voador).</li>',
    '<li><b>Golpes que já existem no pokeAFK:</b> usam exatamente os números reais da Poképédia (recarga, preparo, área, forma e efeitos).</li>',
    '<li><b>Golpes novos de Gen 4 (selo <i>Est.</i> / <i>Previsto</i>):</b> poder, tipo, categoria e precisão vêm da Gen 4; forma, recarga, preparo e alcance foram estimados seguindo os golpes equivalentes já existentes no pokeAFK.</li>',
    '<li><b>Evoluções de Gen 1–3 (22 espécies):</b> herdam os golpes reais das pré-evoluções que já estão no jogo (como Electabuzz → Electivire e Rhydon → Rhyperior), mais os novos golpes de nível da Gen 4.</li>',
    '</ul>',
    '<h3>Como as notas e tiers são calibradas</h3>',
    '<ul>',
    '<li>Cada Pokémon passa pelo <b>mesmo simulador da tier list oficial</b> (Hunt nas hunts reais até Nv. 300, Boss em alvo único e contra os chefes atuais, PvP 1v1 + referências da Smogon Gen 4).</li>',
    '<li>As notas e letras <b>S, A, B, C e D</b> usam exatamente a <b>mesma régua e cortes da tier list oficial</b>, para você comparar direto com o meta de hoje.</li>',
    '<li><b>Tudo aqui é hipotético:</b> o pokeAFK pode alterar golpes, recargas, atributos, raridade de TMs ou hunts ao lançar Sinnoh. Quando a região chegar oficialmente, esta prévia será substituída pelos dados reais.</li>',
    '</ul>',
  ].join(''),
};
