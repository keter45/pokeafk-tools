import leagueJson from '@/data/league.json';
import * as raw from '../../../../modelo/league-sim.mjs';
import { effectiveness as chartEffect } from '../../../../modelo/hunt-sim.mjs';
import { searchKey } from '@/lib/format';
import { HUNT, huntSpecies } from '../hunt/data';

// Data of the Guia da Liga (modelo/league-data.mjs → web/src/data/league.json) and the League simulation
// (modelo/league-sim.mjs, the same code as tierlist.html). The model is plain JS: the page types it loosely.

export interface TeamMon { dex: number; lv: number; iv: number; moves: string[]; item: string | null; nature?: number }
export interface Gym { trainer: string; name: string; portrait: string; ace: { dex: number; lv: number }; badge: number; badgeName: string; type: string; city: string }
export interface Region { id: string; name: string; ready: boolean; badges: string; gyms: Gym[]; league: Omit<Gym, 'badge' | 'badgeName' | 'type' | 'city'>[] }
export interface Stage {
  index: number; kind: 'gym' | 'elite' | 'champion'; trainer: string; name: string; portrait: string; ace: { dex: number; lv: number };
  badge?: number; badgeName?: string; type?: string; city?: string; variants: string[];
}
export interface LeagueMove { key: string; name: string; type: string; power?: number; accuracy?: number; cooldown?: number }
export interface LeagueData {
  regions: Region[]; teams: Record<string, TeamMon[]>; blue: string[]; moves: Record<string, LeagueMove>;
  starters: number[]; starterLevel: number; starterIv: number; maxLevel: number; startingBag: Record<string, number>;
  candy: { item: string; maxLevel: number }; prizes: Record<string, string[]>; ballValues: Record<string, number | undefined>;
  hunt: typeof HUNT; [key: string]: unknown;
}

export const LEAGUE = { ...(leagueJson as unknown as LeagueData), hunt: HUNT };

/** Result of leagueEvaluate: the share of wins in the seeds, the rivals still up at the end. */
export interface Evaluation { chance: number; seconds: number; remaining: number; partial: boolean; spread: [number, number] | null }

// The simulation (generators run in time slices by the page, like tierlist.html).
/* eslint-disable @typescript-eslint/no-explicit-any */
type Loose = (...args: any[]) => any;
const sim = raw as unknown as Record<string, Loose>;
export const leagueOpponents = sim.leagueOpponents as (data: LeagueData, region: Region, profile: object) => Stage[];
export const leagueEvaluate = sim.leagueEvaluate as (data: LeagueData, party: object[], trainer: number, stages: Stage[], seeds?: number) => Evaluation | null;
export const leagueMoves = sim.leagueMoves as (data: LeagueData, mon: object) => string[];
export const leagueLine = sim.leagueLine as (data: LeagueData, dex: number) => number[];
export const leaguePlan = sim.leaguePlan as (...args: any[]) => Generator<unknown, any, unknown>;
export const leagueCaptureSuggestions = sim.leagueCaptureSuggestions as (...args: any[]) => Generator<unknown, any, unknown>;
/* eslint-enable @typescript-eslint/no-explicit-any */

export const effectiveness = (type: string, defenders: string[]) => (chartEffect as (chart: unknown, type: string, defenders: string[]) => number)(HUNT.chart, type, defenders);

export const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
export const BALLS: [string, string][] = [['poke-ball', 'Poké Balls'], ['great-ball', 'Great Balls'], ['net-ball', 'Net Balls'], ['ultra-ball', 'Ultra Balls']];

export const monName = (dex: number | undefined) => (dex ? HUNT.species[dex]?.name ?? '' : '');
export const moveName = (moveKey: string) => LEAGUE.moves[moveKey]?.name ?? HUNT.moves[moveKey]?.name ?? moveKey;
/** BROCK → Brock, "ROCHA" → Rocha. */
export const titleCase = (name: string) => name.toLowerCase().replace(/(?:^|\s)\p{L}/gu, letter => letter.toUpperCase());
/** Images of the game (portraits, badges): only paths under /v/ of pokeafk.io. */
export const gameAsset = (path: unknown) => (typeof path === 'string' && path.startsWith('/v/') ? 'https://pokeafk.io' + path : '');
const whole = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
export const pct = (value: number | null | undefined) => (value == null ? '—' : whole.format(value * 100) + '%');
export const money = (value: number) => '₽ ' + whole.format(value);
export function duration(hours: number | null | undefined) {
  if (hours == null) return '—';
  if (hours === 0) return 'Agora';
  if (hours < 1) return '≈ ' + Math.max(1, Math.round(hours * 60)) + ' min';
  return '≈ ' + new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(hours) + ' h';
}
export function ago(at: number) {
  const minutes = Math.round((Date.now() - at) / 60000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return 'há ' + minutes + ' min';
  if (minutes < 1440) return 'há ' + Math.round(minutes / 60) + ' h';
  return 'há ' + Math.round(minutes / 1440) + ' d';
}

/** Chance level: at the goal, at least half of it, below that. The number is always shown with the color. */
export type Level = 'ok' | 'mid' | 'low' | 'none';
export const chanceLevel = (chance: number | null | undefined, goal: number): Level =>
  chance == null ? 'none' : chance >= goal / 100 ? 'ok' : chance >= goal / 200 ? 'mid' : 'low';

export const dexOf = (value: string) => {
  const text = value.trim();
  const found = huntSpecies.find(species => searchKey(species.name) === searchKey(text));
  return found?.id ?? (HUNT.species[text] ? Number(text) : 0);
};
export const moveOf = (value: string) => {
  const text = value.trim();
  return Object.hasOwn(LEAGUE.moves, text) ? text : Object.keys(LEAGUE.moves).find(id => searchKey(LEAGUE.moves[id].name) === searchKey(text));
};
export const safeNumber = (value: unknown, min: number, max: number) =>
  value == null || value === '' || !Number.isFinite(Number(value)) ? null : Math.round(Math.max(min, Math.min(max, Number(value))));
