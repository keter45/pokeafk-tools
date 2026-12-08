import { useSyncExternalStore } from 'react';
import { searchKey } from '@/lib/format';
import { NATURE_NAMES } from '../hunt/state';
import { HUNT } from '../hunt/data';
import { LEAGUE, leagueLine, leagueMoves, leagueOpponents, moveOf, safeNumber, type Region, type Stage } from './data';

// Profiles of the Guia da Liga, saved in this browser under the same key as tierlist.html ("pafk-league-v1"),
// the import of the game data (PokeAFK Tools: "Copiar para Liga" or the bridge) and the screen state.
// One mutable store with a version number, like the old page: every change goes through commit().

export interface Mon {
  dex: number; level: number; id?: string; nature?: number | null; ivs?: number[] | null; stats?: number[] | null; moves?: string[];
  xp?: number | null; shiny?: boolean; candy?: boolean; share?: boolean; pin?: boolean; kind?: 'catch' | 'buy'; price?: number | null;
  huntId?: string; manual?: Record<string, boolean>;
}
export interface RegionProgress { badges?: number[]; won?: boolean; pass?: boolean; attempt?: number; rematch?: boolean; manual?: Record<string, boolean> }
export interface Profile {
  name: string; goal: number; trainer: number; trainerXp: number | null; bonus: number; budget: number; candies: number; starter: number;
  keepStarter: boolean; machines: { hm: boolean; mini: boolean; tm: boolean }; diver: boolean; surf: boolean; rod: string;
  progress: Record<string, RegionProgress>; party: Mon[]; box: Mon[]; wanted: Mon[]; offers: Mon[]; balls: Record<string, number>;
  vip: boolean; blue: string; manual: Record<string, boolean>; account?: string; syncedAt?: number; observed?: number;
}
export interface Imported {
  account: string; progress: Record<string, RegionProgress>; trainer?: number; trainerXp?: number; budget?: number; candies?: number; bonus?: number;
  partySize?: number; boxSize?: number; at?: number; diver?: boolean; surf?: boolean; vip?: boolean; balls?: Record<string, number>;
  starter?: number; party?: Mon[]; box?: Mon[]; sheets?: Mon[]; offer?: Mon; offers?: Mon[];
}

export type Zone = 'party' | 'box' | 'wanted';
export type Dialog =
  | { kind: 'new-profile' } | { kind: 'settings' } | { kind: 'progress' } | { kind: 'import' }
  | { kind: 'preview'; data: Imported } | { kind: 'edit'; zone: Zone; index: number } | { kind: 'collection'; zone: 'box' | 'wanted' }
  | { kind: 'win'; stage: Stage } | { kind: 'message'; title: string; text: string };

const STORAGE = 'pafk-league-v1';
export const defaultProfile = (name = 'Meu treinador'): Profile => ({
  name, goal: 80, trainer: 5, trainerXp: null, bonus: 0, budget: 0, candies: 0, starter: 0, keepStarter: true,
  machines: { hm: true, mini: false, tm: false }, diver: false, surf: false, rod: '', progress: {}, party: [], box: [], wanted: [], offers: [],
  balls: {}, vip: false, blue: '', manual: {},
});

export let store: { current: string; profiles: Record<string, Profile> } = { current: 'local', profiles: {} };
try {
  const previous = JSON.parse(localStorage.getItem(STORAGE) ?? 'null');
  if (previous?.profiles && typeof previous.profiles === 'object') store = previous;
} catch { /* storage blocked or broken: start over */ }
if (!Object.hasOwn(store.profiles, store.current)) store.profiles[store.current] = defaultProfile();

/** Screen state: the region and the fight on display, the open dialog, the capture filters. */
export const ui: { profile: string; region: string; stage: number | null; dialog: Dialog | null; goal: 'next' | 'champion' | 'series'; nowOnly: boolean } = {
  profile: store.current, region: '', stage: null, dialog: null, goal: 'next', nowOnly: false,
};

// Data the userscript sends from the game tabs (src/league-bridge.js), by account.
export const sync = { accounts: new Map<string, Imported>(), installed: false, settled: false, wanted: '', timer: 0, wantedTimer: 0, pending: false };

let version = 0;
const listeners = new Set<() => void>();
const notify = () => { version++; for (const listener of listeners) listener(); };
export const useLeague = () => useSyncExternalStore(
  listener => { listeners.add(listener); return () => listeners.delete(listener); },
  () => version,
);
export const profileNow = () => store.profiles[store.current];
const save = () => { try { localStorage.setItem(STORAGE, JSON.stringify(store)); } catch { /* full or blocked */ } };

/** After any change: saves, and with progress: true goes back to the region and the fight still ahead. */
export function commit(options: { progress?: boolean } = {}) {
  if (store.current !== ui.profile || options.progress) {
    ui.profile = store.current;
    ui.region = '';
    ui.stage = null;
  }
  save();
  notify();
}
export const touch = notify;

export function openDialog(dialog: Dialog) { ui.dialog = dialog; notify(); }
export function closeDialog() {
  ui.dialog = null;
  notify();
  if (sync.pending) { sync.pending = false; syncApply(); }
}
/** Closes the dialog and saves. */
export function done(options?: { progress?: boolean }) { ui.dialog = null; commit(options); if (sync.pending) { sync.pending = false; syncApply(); } }

// ---- Progress ----
export const reached = (profile: Profile, region: Region) => region.id === 'kanto' || !!profile.progress[region.id]?.pass
  || !!profile.progress[region.id === 'hoenn' ? 'johto' : 'kanto']?.won;
export const badgeCount = (profile: Profile, id: string) => profile.progress[id]?.badges?.length ?? 0;
export const defaultRegion = (profile: Profile) => LEAGUE.regions.findLast(region => reached(profile, region) && !profile.progress[region.id]?.won)?.id
  ?? LEAGUE.regions.findLast(region => reached(profile, region))!.id;
export const currentRegion = () => LEAGUE.regions.find(region => region.id === ui.region) ?? LEAGUE.regions[0];
export function isStepWon(profile: Profile, region: Region, stage: Stage) {
  const progress = profile.progress[region.id];
  if (stage.kind === 'gym') return !!progress?.badges?.includes(stage.badge!);
  return !!progress?.won || (progress?.attempt ?? 0) > stage.index - 8;
}
export const nextStage = (profile: Profile, region: Region, stages: Stage[]) => stages.find(stage => !isStepWon(profile, region, stage));
export type StepState = 'won' | 'next' | 'locked';
export const stepState = (profile: Profile, region: Region, stage: Stage, next: Stage | undefined): StepState =>
  isStepWon(profile, region, stage) ? 'won' : stage === next && reached(profile, region) ? 'next' : 'locked';
export const STEP_TEXT: Record<StepState, string> = { won: 'Vencido', next: 'Próximo', locked: 'Bloqueado' };
export const stagesOf = (profile: Profile, region: Region) => leagueOpponents(LEAGUE, region, profile);

export const hasWater = (profile: Profile) => profile.party.some(mon => HUNT.species[mon.dex]?.types.includes('water'));
/** Surf access follows the team unless the player set it by hand. */
export const simProfile = (profile: Profile): Profile => (profile.manual?.surf ? profile : { ...profile, surf: profile.surf || hasWater(profile) });
export const highest = (profile: Profile) => Math.max(0, ...profile.party.map(mon => mon.level ?? 0));
/** Empty values (undefined, null, false, []) count as equal when deciding what the player edited by hand. */
export function same(a: unknown, b: unknown) {
  const plain = (value: unknown) => value === undefined || value === null || value === false || (Array.isArray(value) && !value.length) ? null : value;
  return JSON.stringify(plain(a)) === JSON.stringify(plain(b));
}
const plural = (count: number, one: string, many: string) => count + ' ' + (count === 1 ? one : many);

// ---- Import (PokeAFK Tools: "Copiar para Liga", the #liga?dados= link and the bridge) ----
function importMon(input: unknown): Mon | null {
  if (!input || typeof input !== 'object') return null;
  const source = input as Record<string, unknown>;
  const dex = Number(source.dex);
  const level = safeNumber(source.level, 1, 1000);
  if (!HUNT.species[dex] || level === null) return null;
  const mon: Mon = { dex, level };
  if (typeof source.id === 'string' && /^[\w-]{1,100}$/.test(source.id)) mon.id = source.id;
  const nature = typeof source.nature === 'string' ? NATURE_NAMES.findIndex(name => searchKey(name) === searchKey(source.nature as string))
    : safeNumber(source.nature, 0, 24);
  if (nature !== null && nature >= 0) mon.nature = nature;
  const xp = safeNumber(source.xp, 0, 1e15);
  if (xp !== null) mon.xp = xp;
  for (const [field, min, max] of [['ivs', 0, 31], ['stats', 1, 1e6]] as const) {
    const list = source[field];
    if (Array.isArray(list) && list.length === 6 && list.every(value => Number.isInteger(value) && value >= min && value <= max)) mon[field] = [...list];
  }
  for (const name of ['shiny', 'candy', 'share'] as const) if (typeof source[name] === 'boolean') mon[name] = source[name] as boolean;
  if (Array.isArray(source.moves)) mon.moves = source.moves.slice(0, 4).map(value => moveOf(String(value))).filter((id): id is string => !!id);
  return mon;
}

export function parseImport(raw: Record<string, unknown> | null): Imported {
  if (raw?.v !== 1 || (raw.type && raw.type !== 'pokeafk-liga')) throw new Error('Use uma exportação válida do PokeAFK Tools.');
  const result: Imported = { account: typeof raw.account === 'string' ? raw.account.trim().slice(0, 48) : '', progress: {} };
  const numbers: [keyof Imported, number, number][] = [['trainer', 1, 99999], ['trainerXp', 0, 1e15], ['budget', 0, 1e12], ['candies', 0, 999],
    ['bonus', 0, 10000], ['partySize', 0, 6], ['boxSize', 0, 100000], ['at', 0, 1e14]];
  for (const [field, min, max] of numbers) {
    const value = safeNumber(raw[field], min, max);
    if (value !== null) (result as unknown as Record<string, number>)[field] = value;
  }
  for (const field of ['diver', 'surf', 'vip'] as const) if (typeof raw[field] === 'boolean') result[field] = raw[field] as boolean;
  if (raw.balls && typeof raw.balls === 'object') {
    const balls = raw.balls as Record<string, unknown>;
    result.balls = Object.fromEntries(Object.keys(LEAGUE.ballValues).flatMap(id => {
      const count = safeNumber(balls[id], 0, 1e7);
      return count === null ? [] : [[id, count]];
    }));
  }
  if (LEAGUE.starters.includes(raw.starter as number)) result.starter = raw.starter as number;
  for (const [field, limit] of [['party', 6], ['box', 600], ['sheets', 160]] as const) {
    const list = raw[field];
    if (Array.isArray(list)) result[field] = list.slice(0, limit).map(importMon).filter((mon): mon is Mon => !!mon);
  }
  const sighting = raw.sighting as Record<string, unknown> | undefined;
  if (sighting && HUNT.species[Number(sighting.dex)]) {
    const offer = importMon(sighting);
    const price = safeNumber(sighting.price, 0, 1e12);
    if (offer && price !== null) result.offer = { ...offer, price, kind: 'buy' };
  }
  if (Array.isArray(raw.offers)) result.offers = raw.offers.slice(0, 60).flatMap(input => {
    const offer = importMon(input);
    const price = safeNumber((input as Record<string, unknown>)?.price, 0, 1e12);
    return !offer || price === null ? [] : [{ ...offer, price, kind: 'buy' as const }];
  });
  const progress = raw.progress as Record<string, Record<string, unknown>> | undefined;
  for (const { id } of LEAGUE.regions) {
    const source = progress?.[id];
    if (!source || typeof source !== 'object') continue;
    const entry: RegionProgress = {};
    if (Array.isArray(source.badges)) entry.badges = [...new Set(source.badges.filter(badge => Number.isInteger(badge) && badge >= 1 && badge <= 8) as number[])];
    if (typeof source.won === 'boolean') entry.won = source.won;
    if (typeof source.pass === 'boolean') entry.pass = source.pass;
    const attempt = safeNumber(source.attempt, 0, 4);
    if (attempt !== null) entry.attempt = attempt;
    result.progress[id] = entry;
  }
  return result;
}

/** A pasted link (#liga?dados= or #liga?conta=) or the JSON of "Copiar para Liga". Throws a message for the player. */
export function readImport(input: string): Imported {
  let text = input.trim();
  if (/^(?:https?:\/\/|#liga\?)/i.test(text)) {
    const hash = new URL(text, location.href).hash;
    if (!hash.startsWith('#liga?')) throw new Error('Cole um link de importação do Guia da Liga.');
    const params = new URLSearchParams(hash.slice(6));
    const account = params.get('conta');
    if (account && !params.has('dados')) {
      const synced = sync.accounts.get(account);
      if (synced) return synced;
      throw new Error('Este link só traz o nome da conta (' + account + '). Abra o guia neste navegador, com o PokeAFK Tools 2.10 ou mais novo, '
        + 'ou use Copiar para Liga no jogo e cole os dados aqui.');
    }
    text = params.get('dados') ?? '';
  }
  if (text.length > 300000) throw new Error('Dados muito grandes. Importe em partes.');
  let raw;
  try { raw = JSON.parse(text); } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new Error('A exportação está incompleta ou ilegível. Copie os dados novamente no PokeAFK Tools.');
  }
  return parseImport(raw);
}

const sameMon = (a: Mon, b: Mon) => a.dex === b.dex && a.level === b.level && !!a.shiny === !!b.shiny;
function importMatch(input: Mon, entries: Mon[]) {
  const exact = input.id && entries.find(entry => entry.id === input.id);
  if (exact) return exact;
  const matches = entries.filter(entry => (!entry.id || !input.id) && sameMon(entry, input));
  return matches.length === 1 ? matches[0] : null;
}
function mergeMon(input: Mon, existing: Mon | null): Mon {
  if (!existing) return input;
  const merged: Mon = { ...existing };
  for (const [field, value] of Object.entries(input)) if (!existing.manual?.[field]) (merged as unknown as Record<string, unknown>)[field] = value;
  if (merged.level !== existing.level && input.xp === undefined && !existing.manual?.xp) delete merged.xp;
  if (!existing.manual?.stats && input.stats === undefined && (['dex', 'level', 'shiny', 'nature', 'ivs'] as const).some(field =>
    input[field] !== undefined && JSON.stringify(merged[field]) !== JSON.stringify(existing[field]))) delete merged.stats;
  return merged;
}

/** Hand edits block imported values; this counts them so the player can choose the game data instead. */
export function manualFields(profile: Profile) {
  const imported = ['trainer', 'trainerXp', 'budget', 'candies', 'bonus', 'starter', 'diver', 'surf', 'vip', 'balls'];
  const count = Object.keys(profile.manual ?? {}).filter(field => imported.includes(field)).length
    + Object.values(profile.progress).reduce((sum, row) => sum + Object.keys(row.manual ?? {}).length, 0);
  const mons = [...profile.party, ...profile.box].filter(mon => Object.keys(mon.manual ?? {}).length).length;
  const parts = [count ? plural(count, 'dado do perfil', 'dados do perfil') : '', mons ? plural(mons, 'Pokémon', 'Pokémon') : ''].filter(Boolean);
  return parts.join(' e ');
}
function clearManual(profile: Profile) {
  profile.manual = {};
  for (const row of Object.values(profile.progress)) row.manual = {};
  for (const mon of [...profile.party, ...profile.box]) mon.manual = {};
}
/** A profile nobody touched (the one the page creates on the first visit) is replaced by the first import. */
const untouched = (profile: Profile | undefined) => !!profile && !profile.party.length && !profile.box.length && !(profile.starter > 0)
  && !Object.keys(profile.progress).length && !profile.account && profile.name === defaultProfile().name;

export function applyImport(target: string, data: Imported, override = false, silent = false) {
  let id = target;
  const profile = id === '+' ? defaultProfile(data.account || 'Treinador importado') : store.profiles[id];
  if (!profile) return;
  if (id === '+') {
    id = 'importado-' + Date.now();
    if (untouched(store.profiles[store.current]) && Object.keys(store.profiles).length === 1) delete store.profiles[store.current];
  }
  // One game account feeds one profile.
  if (data.account) {
    for (const other of Object.values(store.profiles)) if (other !== profile && other.account === data.account) delete other.account;
    profile.account = data.account;
  }
  if (override) clearManual(profile);
  const fields = ['trainer', 'trainerXp', 'budget', 'candies', 'bonus', 'starter', 'diver', 'surf', 'vip'] as const;
  for (const field of fields) if (data[field] !== undefined && !profile.manual[field]) (profile as unknown as Record<string, unknown>)[field] = data[field];
  if (data.balls && !profile.manual.balls) profile.balls = { ...profile.balls, ...data.balls };
  if (data.offers) profile.offers = data.offers;
  for (const [region, entry] of Object.entries(data.progress)) {
    const old = profile.progress[region] ?? {};
    const row: RegionProgress = { ...old };
    for (const [field, value] of Object.entries(entry)) if (!old.manual?.[field]) (row as Record<string, unknown>)[field] = value;
    profile.progress[region] = row;
  }
  const originalTeam = [...profile.party, ...profile.box];
  for (const zone of ['party', 'box'] as const) {
    const list = data[zone];
    if (!list) continue;
    const originals = profile[zone];
    const updated = new Map<Mon, Mon>();
    const additions: Mon[] = [];
    const incoming = list.map(item => {
      const current = importMatch(item, originals);
      const merged = mergeMon(item, current ?? importMatch(item, originalTeam));
      if (current) updated.set(current, merged);
      else additions.push(merged);
      return merged;
    });
    if (zone === 'party') {
      profile.party = profile.manual.party ? [...originals.map(item => updated.get(item) ?? item), ...additions].slice(0, 6) : incoming;
    } else {
      // With every box Pokémon read, the ones not in it left the game's PC; hand-added ones (no id) stay.
      const complete = data.boxSize !== undefined && list.length >= data.boxSize;
      const unseen = originals.filter(item => !updated.has(item) && !(complete && item.id));
      profile.box = [...unseen, ...incoming].slice(0, 600);
    }
  }
  const partyIds = new Set(profile.party.map(mon => mon.id).filter(Boolean));
  profile.box = profile.box.filter(mon => !partyIds.has(mon.id));
  const observed = [...(data.party ?? []), ...(data.box ?? [])];
  for (const sheet of data.sheets ?? []) {
    const card = importMatch(sheet, observed);
    if (card && !sameMon(card, sheet)) continue;
    const entries = [...profile.party, ...profile.box];
    const match = importMatch(sheet, entries);
    if (match) Object.assign(match, mergeMon(sheet, match));
    else if (profile.box.length < 600 && (sheet.id || (data.sheets!.length === 1 && !entries.some(mon => sameMon(mon, sheet))))) profile.box.push(sheet);
  }
  const offer = data.offer;
  if (offer && !profile.wanted.some(mon => mon.kind === 'buy' && mon.dex === offer.dex && mon.price === offer.price && mon.level === offer.level)) {
    profile.wanted.push(offer);
  }
  if (!(profile.starter > 0) && !profile.manual.starter) {
    // The Kanto starter is the only starter line in the team, else the only one in the team and the PC.
    const lines = (mons: Mon[]) => LEAGUE.starters.filter(dex => leagueLine(LEAGUE, dex).some(stage => mons.some(mon => mon.dex === stage)));
    const party = lines(profile.party);
    const all = lines([...profile.party, ...profile.box]);
    profile.starter = party.length === 1 ? party[0] : all.length === 1 ? all[0] : -1;
  }
  profile.observed = Date.now();
  if (data.at) profile.syncedAt = data.at;
  store.profiles[id] = profile;
  if (silent) { commit(); return; }
  store.current = id;
  done({ progress: true });
}

/** Which profile an import goes to by default: the linked one, one with the account's name, else a new one. */
export function importTarget(data: Imported) {
  const ids = Object.keys(store.profiles);
  return ids.find(id => data.account && store.profiles[id].account === data.account)
    ?? ids.find(id => !store.profiles[id].account && searchKey(store.profiles[id].name) === searchKey(data.account))
    ?? (data.account ? '+' : store.current);
}

// ---- Sync with PokeAFK Tools (src/league-bridge.js) ----
/** New game data goes into the linked profiles by itself; hand edits stay (manual marks), as in an import. */
function syncApply() {
  sync.timer = 0;
  if (ui.dialog) { sync.pending = true; return; }
  for (const [id, profile] of Object.entries(store.profiles)) {
    const data = profile.account && sync.accounts.get(profile.account);
    if (data && (data.at ?? 0) > (profile.syncedAt ?? 0)) applyImport(id, data, false, true);
  }
  syncWanted();
  notify();
}

/** "Abrir Guia da Liga" in the game names the account: show its profile, or offer to create one. */
function syncWanted() {
  const account = sync.wanted;
  const data = account && sync.accounts.get(account);
  if (!data) return;
  sync.wanted = '';
  clearTimeout(sync.wantedTimer);
  const id = Object.keys(store.profiles).find(other => store.profiles[other].account === account);
  if (!id) { openDialog({ kind: 'preview', data }); return; }
  if (store.current === id) return;
  store.current = id;
  commit({ progress: true });
}

function syncMissing() {
  const account = sync.wanted;
  if (!account) return;
  sync.wanted = '';
  openDialog({ kind: 'message', title: 'Importação da Liga', text: sync.installed
    ? 'O PokeAFK Tools está ativo nesta página, mas ainda não salvou dados da conta ' + account + '. No jogo, abra o PC e toque de novo em Abrir Guia da Liga.'
    : 'Os dados da conta ' + account + ' não chegaram. O guia recebe os dados do PokeAFK Tools 2.10 ou mais novo, no mesmo navegador do jogo. '
      + 'Atualize o script ou, no jogo, use Copiar para Liga e cole em Importar do jogo.' });
}

/** #liga?conta= (the game's "Abrir Guia da Liga") and the old #liga?dados= link. Read once, then the address is #liga. */
export function readHash(query: string) {
  const params = new URLSearchParams(query);
  const payload = params.get('dados');
  const account = params.get('conta');
  history.replaceState(null, '', location.pathname + location.search + '#liga');
  if (account && !payload) {
    sync.wanted = account;
    clearTimeout(sync.wantedTimer);
    if (sync.accounts.has(account)) syncWanted();
    else sync.wantedTimer = window.setTimeout(syncMissing, 3000);
    return;
  }
  if (payload) {
    try { openDialog({ kind: 'preview', data: readImport(payload) }); }
    catch (error) { openDialog({ kind: 'message', title: 'Importação da Liga', text: (error as Error).message }); }
  }
}

let listening = false;
/** Starts listening to the bridge (once): the userscript answers the request below on the guide page. */
export function startSync() {
  if (listening) return;
  listening = true;
  window.addEventListener('message', event => {
    const message = event.data;
    if (event.origin !== location.origin || message?.source !== 'pokeafk-tools' || message.type !== 'liga-sync' || typeof message.accounts !== 'string') return;
    let list;
    try { list = JSON.parse(message.accounts); } catch { return; }
    const accounts = new Map<string, Imported>();
    for (const raw of Array.isArray(list) ? list : []) {
      let data;
      // An account saved by an older or newer format is skipped; the others still sync.
      try { data = parseImport(raw); } catch (error) { console.warn('Guia da Liga: conta ignorada.', (error as Error).message); continue; }
      if (data.account && data.at) accounts.set(data.account, data);
    }
    sync.installed = true;
    sync.accounts = accounts;
    clearTimeout(sync.timer);
    // While the player browses the PC, a game tab saves every few seconds: wait for it to settle.
    sync.timer = window.setTimeout(syncApply, sync.settled ? 2500 : 0);
    sync.settled = true;
    notify();
  });
  window.postMessage({ source: 'pokeafk-guide', type: 'liga-request' }, location.origin);
  setTimeout(() => { sync.settled = true; notify(); }, 2000);
  setInterval(notify, 60000);
}

// ---- Actions ----
export function pickStarter(dex: number) {
  const profile = profileNow();
  const mon: Mon = { dex, level: LEAGUE.starterLevel, ivs: Array(6).fill(LEAGUE.starterIv), nature: 0 };
  mon.moves = leagueMovesOf(mon);
  profile.starter = dex;
  profile.party = [mon];
  if (!Object.keys(profile.balls ?? {}).length) profile.balls = { 'poke-ball': LEAGUE.startingBag['poke-ball'] };
  profile.trainer = Math.max(profile.trainer, mon.level);
  commit();
}
export const leagueMovesOf = (mon: Mon) => leagueMoves(LEAGUE, mon);
