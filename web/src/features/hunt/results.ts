import { PACK, huntTable, makeMon as simMakeMon, viable } from '../../../../modelo/hunt-sim.mjs';
import { decimal, integer, percent as pct, searchKey } from '@/lib/format';
import { FARMS, REGIONS, type FarmTarget, type Method } from '../farms/data';
import { shinyGold, shinySpots, type ShinyPrices } from '../prices/shiny';
import { HUNT, huntLearnable, huntMoveByName, huntTargetByDex, type HuntSpecies, type HuntSpot } from './data';
import type { HuntForm } from './state';

// The simulation's row for one hunt (estimateHunt in modelo/hunt-sim.mjs).
export interface HuntRow {
  hunt: HuntSpot & { goldPerKill?: number }; pack: number; perKill: number; killsHour: number; hurt: number; hurtMinute: number;
  regenMinute: number; lossMinute: number; potionName: string; potionsHour: number; potionCostHour: number; dies: boolean; hits: number;
  bySpecies: { dex: number; share: number; level: number; hits: number }[]; fewHits: boolean; xpHour: number; goldHour: number; netGoldHour: number;
  spawnHour?: number; capacityHour?: number; moveUses?: Map<string, { uses: number; targets: number }> | null;
  faintsHour: number; standing: number | null;
  offense: number; move: string | null; gap: number; maxWild: number; gameWouldShow: boolean;
}
/** Sorted moves actually cast in the simulated hunt, with type and usage share (%). */
export function moveUseEntries(moveUses?: Map<string, { uses: number; targets: number }> | null): { name: string; type?: string; uses: number; share: number }[] {
  if (!moveUses) return [];
  const list = [...moveUses.entries()].filter(([, v]) => v && v.uses > 0).sort((a, b) => b[1].uses - a[1].uses);
  const total = list.reduce((sum, [, v]) => sum + v.uses, 0);
  return list.map(([name, v]) => {
    const key = huntMoveByName.get(name);
    return { name, type: key ? HUNT.moves[key]?.type : undefined, uses: v.uses, share: total > 0 ? Math.round(v.uses / total * 100) : 0 };
  });
}
export interface ShinyFarm extends FarmTarget { on: Method; tier: 'S' | 'A' }
export interface Ranked extends HuntRow { ok: boolean; shiny: HuntShinies; mixed: number }
/** Shiny that is not S or A but sells for more than most of the others. */
export interface PricedShiny { dex: number; name: string; catchHours: number }
/** `gold` = ₽ per hour of selling every shiny of the hunt with a known price, S/A or not; `total` of a row adds it to the loot. */
export interface HuntShinies { list: ShinyFarm[]; others: PricedShiny[]; pace: number; gold: number }
export const totalGold = (row: Ranked) => row.netGoldHour + row.shiny.gold;

/** The Pokémon the simulation works with (makeMon in modelo/hunt-sim.mjs). */
export interface Mon { dex: number | string; lv: number; trainerLevel: number; types: string[]; stats: Record<string, number>; moves: string[]; xpBonus: number; dropBonus: number }
const makeMon = simMakeMon as unknown as (data: unknown, options: Record<string, unknown>) => Mon;

export const MAX_HITS: number = PACK.maxHits;
export const DEFAULT_LOSS: number = PACK.maxLoss;
// "XP + shiny" (pedido do usuário, 2026-12-03): share of the best XP per hour + 40% × share of the best
// pace of S/A shinies (S 1, A 0,6 per hour of catching), among the recommended hunts. With market prices
// (pedido do usuário, 2026-12-26) half of the shiny part is the pace and half the ₽ per hour of selling them.
const SHINY_TIER_WEIGHT = { S: 1, A: 0.6 } as const;
const SHINY_WEIGHT = 0.4;
// Moves the Pokémon does not know yet must pay for themselves in the moveset search: an HM or a rare TM 3%
// more XP per hour (the tier list's rule for HMs), a Mini TM 1% (cheap, but random and used up).
export const MOVESET_COST = { bought: 0.03, mini: 0.01 };

const huntShinies = new Map<string, ShinyFarm[]>();
for (const line of FARMS) {
  for (const { hunt, on, targets } of line.hunts) {
    if (!huntShinies.has(hunt)) huntShinies.set(hunt, []);
    for (const target of targets) huntShinies.get(hunt)!.push({ ...target, on, tier: target.final.tier as 'S' | 'A' });
  }
}
/** S/A shinies of the table the simulation hunts (land, surf or a rod), fastest to catch first. */
export function shinyOf(hunt: HuntSpot, prices: ShinyPrices): HuntShinies {
  const table = huntTable(hunt);
  const list = (huntShinies.get(hunt.id) ?? []).filter(farm => farm.on === table)
    .sort((a, b) => (a.catchHours ?? Infinity) - (b.catchHours ?? Infinity) || a.stage - b.stage || 'SA'.indexOf(a.tier) - 'SA'.indexOf(b.tier));
  const pace = list.reduce((sum, farm) => sum + (farm.catchHours ? SHINY_TIER_WEIGHT[farm.tier] / farm.catchHours : 0), 0);
  let gold = 0;
  const others: PricedShiny[] = [];
  for (const [dex, catchHours] of shinySpots(hunt.id, table)) {
    const hour = shinyGold(prices, dex, catchHours);
    gold += hour;
    if (hour && !list.some(farm => farm.dex === dex) && prices.priceOf(dex)!.median >= prices.typical) others.push({ dex, name: HUNT.species[dex]?.name ?? '#' + dex, catchHours });
  }
  others.sort((a, b) => prices.priceOf(b.dex)!.median - prices.priceOf(a.dex)!.median);
  return { list, others, pace, gold };
}

/** The user's Pokémon as the form describes it, with these moves. */
export function huntMon(species: HuntSpecies, form: HuntForm, moves = form.moves) {
  const stats = form.stats ? { hp: form.stats[0], atk: form.stats[1], def: form.stats[2], spa: form.stats[3], spd: form.stats[4], spe: form.stats[5] } : null;
  return makeMon(HUNT, { dex: species.id, level: form.level, nature: form.nature, ivs: form.ivs, shiny: form.shiny,
    moves, trainerLevel: form.trainer, xpBonus: 1 + form.bonus / 100, dropBonus: 1 + (form.dropBonus ?? 0) / 100, stats });
}

export interface HuntResult {
  rows: Ranked[]; total: number; recommended: number; maxXp: number; maxGold: number; maxLoot: number;
  best?: Ranked; bestGold?: Ranked; mixed?: Ranked; safest?: Ranked; game?: Ranked; picked?: Ranked;
}
/** The simulated hunts (useHuntSimulation) that pass the filters, the recommended ones first (by the chosen order), and the highlights. */
export function huntResult(simulated: HuntRow[], form: HuntForm, prices: ShinyPrices, query = ''): HuntResult {
  let all = simulated.filter(row => row.gap <= form.above);
  if (form.region !== 'all') all = all.filter(row => row.hunt.region === form.region);
  const needle = searchKey(query.trim());
  if (needle) {
    all = all.filter(row => {
      const regionLabel = REGIONS[row.hunt.region] ?? row.hunt.region;
      if (searchKey(row.hunt.name + ' ' + regionLabel).includes(needle)) return true;
      return row.bySpecies.some(one => searchKey(HUNT.species[one.dex]?.name ?? '').includes(needle));
    });
  }
  const rows: Ranked[] = all.map(row => ({ ...row, ok: viable(row, form.maxLoss), shiny: shinyOf(row.hunt, prices), mixed: 0 }));
  // Hunts that need more than 2 hits per knockout, or cost more HP than the user accepts or the potions
  // heal, go last, apart, and are never highlighted (pedido do usuário, 2026-12-04 e 2026-12-06).
  const few = rows.filter(row => row.ok);
  const topXp = few[0]?.xpHour ?? 0;
  const topPace = Math.max(0, ...few.map(row => row.shiny.pace));
  const topShinyGold = Math.max(0, ...few.map(row => row.shiny.gold));
  for (const row of rows) {
    const pace = topPace > 0 ? row.shiny.pace / topPace : 0;
    // No recorded price for the good shinies of the hunt: missing data must not count against it.
    const unpriced = topShinyGold <= 0 || (row.shiny.list.length > 0 && !row.shiny.list.some(farm => prices.priceOf(farm.dex)));
    row.mixed = (topXp > 0 ? row.xpHour / topXp : 0) + SHINY_WEIGHT * (unpriced ? pace : (pace + row.shiny.gold / topShinyGold) / 2);
  }
  const order = (list: Ranked[]) => {
    if (form.sort === 'gold') return [...list].sort((a, b) => totalGold(b) - totalGold(a) || b.xpHour - a.xpHour);
    if (form.sort === 'shiny') return [...list].sort((a, b) => b.mixed - a.mixed || b.xpHour - a.xpHour);
    if (form.sort === 'safe') return [...list].sort((a, b) => a.lossMinute - b.lossMinute || b.xpHour - a.xpHour);
    if (form.sort === 'fast') return [...list].sort((a, b) => a.perKill - b.perKill || b.xpHour - a.xpHour);
    return list;
  };
  const best = few[0];
  const bestGold = [...few].sort((a, b) => totalGold(b) - totalGold(a) || b.xpHour - a.xpHour)[0];
  const mixed = [...few].sort((a, b) => b.mixed - a.mixed || b.xpHour - a.xpHour)[0];
  const visible = form.onlyOk ? order(few) : [...order(few), ...order(rows.filter(row => !row.ok))];
  return {
    rows: visible,
    total: rows.length,
    recommended: few.length,
    maxXp: Math.max(0, ...few.map(row => row.xpHour)),
    maxGold: Math.max(0, ...few.map(totalGold)),
    maxLoot: Math.max(0, ...few.map(row => row.netGoldHour)),
    best,
    bestGold: bestGold && bestGold !== best ? bestGold : undefined,
    mixed: mixed && mixed !== best && (mixed.shiny.list.length || mixed.shiny.gold) ? mixed : undefined,
    // The safest among those with at least half of the best XP.
    safest: best ? few.filter(row => row.xpHour >= best.xpHour * 0.5).sort((a, b) => a.lossMinute - b.lossMinute || b.xpHour - a.xpHour)[0] : undefined,
    game: rows.find(row => row.gameWouldShow),
    picked: form.pickedHunt ? rows.find(row => row.hunt.id === form.pickedHunt) : undefined,
  };
}

// ---------- Texts ----------
/** Hits each wild one takes before falling. */
export const hitsText = (row: HuntRow) => (Number.isFinite(row.hits) ? decimal.format(Math.round(row.hits * 10) / 10) : '—');
export const hitsLines = (row: HuntRow): [string, string][] => row.bySpecies.filter(one => one.share >= 0.05).map(one => [HUNT.species[one.dex].name + ' Nv. ' + one.level,
  (Number.isFinite(one.hits) ? decimal.format(Math.round(one.hits * 10) / 10) : '—') + ' golpes · ' + Math.round(one.share * 100) + '% da hunt']);
/** Share of the HP lost per minute with the pack hitting, minus what it regains waiting (net). */
/** How long it lasts between faints: "menos de 5 s", "~40 s", "~4 min". */
function lastsText(row: HuntRow) {
  const seconds = 3600 / row.faintsHour;
  if (seconds < 5) return 'menos de 5 s';
  return seconds < 90 ? '~' + integer.format(Math.round(seconds / 5) * 5) + ' s' : '~' + integer.format(Math.round(seconds / 60)) + ' min';
}
export const hurtText = (row: HuntRow) => (row.dies ? 'cai' : Number.isFinite(row.lossMinute) ? pct(row.lossMinute) : '—');
export function hurtLines(row: HuntRow): ([string, string] | string)[] {
  if (!Number.isFinite(row.hurtMinute)) return [];
  const lines: ([string, string] | string)[] = [['Lutando', pct(row.hurtMinute) + ' da vida por minuto'], ['Recupera esperando', pct(row.regenMinute) + ' por minuto'],
    ['Por abate', decimal.format(Math.round(row.hurt * 1000) / 10) + '% da vida']];
  if (row.faintsHour >= 1) lines.push(['Cai em', lastsText(row)], 'XP/h e ₽/h supõem Reviver sem parar, sem contar o preço dele.');
  if (row.dies) lines.push(`A ${row.potionName || 'Hiperpoção'} (uma a cada 7 s) não dá conta: o Pokémon cai.`);
  else if (row.potionsHour >= 0.5) lines.push([row.potionName || 'Hiperpoção', '≈ ' + integer.format(Math.round(row.potionsHour)) + '/h (−₽' + integer.format(Math.round(row.potionCostHour)) + ')']);
  return lines;
}
/** Why a hunt is not recommended (it may be both). */
export function riskWhy(row: HuntRow, maxLoss: number) {
  const why = [];
  if (!row.fewHits) why.push('pede mais de ' + MAX_HITS + ' golpes por abate');
  if (row.dies) why.push(row.faintsHour >= 1 ? 'o Pokémon cai em ' + lastsText(row) : 'perde mais vida do que as poções curam');
  else if (!(row.lossMinute <= maxLoss + 1e-9)) why.push('perde ' + hurtText(row) + ' da vida por minuto');
  return why.join(' e ');
}
/** "Rota 24" and "Abra · Kanto" from "Abra · Rota 24". */
export function placeOf(hunt: HuntSpot, regions: Record<string, string>) {
  const [who, ...where] = hunt.name.split(' · ');
  return { title: where.length ? where.join(' · ') : hunt.name, sub: (where.length ? who + ' · ' : '') + (regions[hunt.region] ?? hunt.region) };
}

export interface TargetHuntRow extends Ranked { targetShare: number; targetLevel: number }

/** Every hunt where targetDex spawns (on its active table), sorted with viable + best metric first. */
export function targetHuntRows(simulated: HuntRow[], form: HuntForm, prices: ShinyPrices, targetDex: number): TargetHuntRow[] {
  const target = huntTargetByDex.get(targetDex);
  if (!target) return [];
  const rowOf = new Map(simulated.map(row => [row.hunt.id, row]));
  const list: TargetHuntRow[] = [];
  for (const id of target.huntIds) {
    const row = rowOf.get(id);
    if (!row) continue;
    const { hunt } = row;
    const entry = row.bySpecies.find(one => one.dex === targetDex);
    list.push({
      ...row,
      ok: viable(row, form.maxLoss),
      shiny: shinyOf(hunt, prices),
      mixed: 0,
      targetShare: entry?.share ?? 0,
      targetLevel: entry?.level ?? hunt.recLv,
    });
  }
  const byMetric = (a: TargetHuntRow, b: TargetHuntRow) => {
    if (a.ok !== b.ok) return a.ok ? -1 : 1;
    if (form.sort === 'gold') return totalGold(b) - totalGold(a) || b.xpHour - a.xpHour;
    if (form.sort === 'safe') return a.lossMinute - b.lossMinute || b.xpHour - a.xpHour;
    if (form.sort === 'fast') return a.perKill - b.perKill || b.xpHour - a.xpHour;
    return b.xpHour - a.xpHour || b.targetShare - a.targetShare;
  };
  return list.sort(byMetric);
}

/** Moves for the moveset search: level-up moves always, HMs and TMs as the user picks. */
export function movesetPool(species: HuntSpecies, form: HuntForm) {
  return huntLearnable(species.id, form.level)
    .filter(([, origin]) => origin.startsWith('Nv.') || (origin === 'HM' ? form.pool.hm : origin === 'Mini TM' ? form.pool.mini : form.pool.tm));
}
