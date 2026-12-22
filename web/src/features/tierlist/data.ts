import listData from '@/data/tierlist.json';
import newMoves from '@/data/new-moves.json';
import type { Tier } from '@/components/tier-badge';
import { decimal } from '@/lib/format';
import type { ListMode } from '@/lib/router';
import { effectiveness } from '../../../../modelo/hunt-sim.mjs';
import { HUNT } from '../hunt/data';

// Tier lists (rank-pokemon.mjs via build-tierlist-page.mjs → web/src/data/tierlist.json).
export interface HuntOption { hunt: string; region: string; recLv: number; dex: number; kph: number; xph: number; gph: number }
export interface MoveAlt { name: string; reason: string; machine?: string }
export interface Build {
  tier: Tier; score: number; role: string; moves: string[]; machine: string[]; fillers?: string[]; alts?: MoveAlt[];
  natures: string[]; priority: string[]; note?: string;
  warn?: string[]; levels?: { lv: number; options: HuntOption[] }[]; why?: string[]; strong?: string[][];
  gen3?: string; gen?: number; covered?: number; slots?: number;
  /** Against each boss, packed: [score, tier, move indexes in moves, HM/TM mask, damage per second]. */
  vs?: Record<string, [number, Tier, number[], number, number]>;
}
export interface GeneralBuild { tier: Tier; score: number; role: string }
interface Lists { pve: Build; pvp: Build; boss: Build; general: GeneralBuild }
export interface Entry extends Lists {
  id: string; dex: number; name: string; types: string[]; mega: boolean; legendary: boolean;
  regions: string[]; wiki: string; tm: Lists;
}
export interface MoveRow {
  name: string; type: string; category: string; power: number | null; hits: number; accuracy: number | null; cooldown: number | null;
  cast: number | null; shape: string; range: number | null; radius: number | null; reach: number; damage: number | null; tiles: number; targets: number; huntMult: number;
  dodge: number; dps: number | null; hunt: number | null; pvp: number | null; kind: string; fixed: boolean; variable: boolean;
  learn: number; machine: string | null; box?: string; desc: string; huntTier: Tier | null; pvpTier: Tier | null;
  /** What the drawing of the move needs besides shape, range and radius (drawFields in modelo/move-preview.mjs). */
  draw: Record<string, number | string | boolean>;
}
export interface Boss { id: string; dex: number; name: string; types: string[]; def: number; spd: number }
export interface BossGroup { key: string; name: string; lead: string; items: { id: string; level?: number | null; hp?: number | null }[] }
type Thresholds = Record<'pve' | 'pvp' | 'boss' | 'general', Record<Tier, number>> & { bossVs: Record<string, Record<Tier, number>> };
interface ListData {
  generated: string; thresholds: Thresholds; tmThresholds: Thresholds; hms: string[]; miniTms?: string[]; tms: string[]; entries: Entry[];
  moves: MoveRow[]; bosses: Boss[]; bossGroups: BossGroup[]; clans: Record<string, { name: string; types: string[] }>;
  help: Record<string, { lead: string; summary: string; body: string }>; regions: Record<string, string>;
  lastUpdate: { date: string; report: string; tierChanges: number } | null; repo: string; assets: string;
}

export const LIST = listData as unknown as ListData;
export const MOVES = new Map(LIST.moves.map(move => [move.name, move]));
export const BOSSES = new Map(LIST.bosses.map(boss => [boss.id, boss]));
export const HM = new Set(LIST.hms);
export const MINI_TM = new Set(LIST.miniTms ?? []);
export const TM = new Set(LIST.tms);
export const TIERS: Tier[] = ['S', 'A', 'B', 'C', 'D'];
export const MODE_NAMES: Record<ListMode, string> = { general: 'Geral', pve: 'Hunt (XP e ₽)', boss: 'Boss', pvp: 'Competitivo' };
export const typeMultiplier = (moveType: string, defenders: string[]) => effectiveness(HUNT.chart, moveType, defenders) as number;

export type MoveSet = 'base' | 'tm';

/** The build shown: against a picked boss, the moveset, score and tier against it (nature and IVs stay). */
export function pickBuild(entry: Entry, mode: Exclude<ListMode, 'general'>, moveSet: MoveSet, bossId: string): Build {
  const build = (moveSet === 'tm' ? entry.tm : entry)[mode];
  const boss = mode === 'boss' && bossId ? BOSSES.get(bossId) : undefined;
  if (!boss) return build;
  const versus = build.vs?.[boss.id];
  if (!versus) return { ...build, score: 0, tier: 'D' };
  const moves = versus[2].map(index => LIST.moves[index].name);
  return {
    ...build, score: versus[0], tier: versus[1], moves, machine: moves.filter((_, index) => versus[3] >> index & 1),
    note: 'Contra ' + boss.name + ': ' + decimal.format(versus[4]) + ' de dano por segundo',
  };
}

type NewMarks = Record<string, Partial<Record<Exclude<ListMode, 'general'>, Record<string, string>>>>;
const NEW_MOVES = newMoves as unknown as { days: number } & Record<MoveSet, NewMarks>;
export const NEW_DAYS = NEW_MOVES.days;
const today = new Date();
const isRecent = (date: string) => (today.getTime() - new Date(date + 'T00:00:00-03:00').getTime()) / 86400000 < NEW_DAYS;

/** Moves that entered this suggested moveset lately (move → date), only in tiers S and A (scripts/movesets-novos.mjs). */
export function newMovesOf(entry: Entry, mode: Exclude<ListMode, 'general'>, moveSet: MoveSet, bossId = ''): Record<string, string> {
  // The movesets against a picked boss have no history.
  if (mode === 'boss' && bossId) return {};
  if (!['S', 'A'].includes((moveSet === 'tm' ? entry.tm : entry)[mode].tier)) return {};
  return Object.fromEntries(Object.entries(NEW_MOVES[moveSet][entry.id]?.[mode] ?? {}).filter(([, date]) => isRecent(date)));
}

/** "HM", "Mini" (Mini TM Box), "TM" (rare TM Box) or nothing: only moves this species gets from a machine. */
export const machineOf = (build: Build, name: string) => (!build.machine?.includes(name) ? '' : HM.has(name) ? 'HM' : MINI_TM.has(name) ? 'Mini' : TM.has(name) ? 'TM' : '');

/** "Forte contra": the best multiplier of the shown moveset's damage moves (in Geral, of the three lists). */
export function bestAgainst(entry: Entry, types: string[], mode: ListMode, moveSet: MoveSet, bossId: string) {
  const list = moveSet === 'tm' ? entry.tm : entry;
  const names = mode === 'general' ? [...list.pve.moves, ...list.boss.moves, ...list.pvp.moves] : pickBuild(entry, mode, moveSet, bossId).moves;
  let best = 0;
  for (const name of names) {
    const move = MOVES.get(name);
    if (move && move.category !== 'status') best = Math.max(best, typeMultiplier(move.type, types));
  }
  return best;
}

/** The model's note as short lines (DESIGN.md "Dicas"): one fact per line. */
export function noteLines(note: string): string[] {
  return String(note || '')
    .replace(/^Dano estimado por segundo contra um alvo só \(boss\): /, 'Dano por segundo num alvo só: ')
    .replace(/, com golpe de reforço/, '\nCom golpe de reforço')
    .replace(/^Duelo de referência: /, 'Duelo: ')
    .replace(/; set ("[^"]*") com (\d+\/\d+) golpes por nível/, '\nSet $1: $2 golpes por nível')
    .replace(/ \(faltam ([^)]*)\)/, '\nFaltam: $1')
    .replace(/\. (?=\S)/g, '\n').replace(/\.$/, '')
    .split('\n');
}
