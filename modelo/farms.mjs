// Shiny farms (pedido do usuário, 2026-11-28): for each evolution line whose best final form is S or
// A tier (PvE or Competitivo, or only Geral since 2026-12-23, pedido do usuário), hunts where a wild form can reach an S/A evolution. Each hunt and
// encounter method has its own capture rate, summing the rates of its eligible forms.
//
// Pace (decisão do usuário, 2026-12-02): about SHINY_PER_HOUR shinies show up per hour in a hunt, of
// any species there. The config odds (1 in 2.000, Outland 1 in 1.000, Nightmare "1") and the MAPA's
// 270 kills per hour gave 0,135 per hour and "all shiny" in Nightmare, far from what the user sees. So,
// for a species, the pace is SHINY_PER_HOUR × its share of the hunt (slot weight share), adjusted by
// Outland's multiplier. Zero means Outland only rolls shinies outside the hunt table. Nightmare is left out: "todo
// selvagem aparece shiny, mas é um Pokémon comum… a captura dá um Pokémon que não é shiny".
//
// Capture (guide "Captura", pedido do usuário: AFK Ball as the base): each defeated wild one takes ONE
// ball; with VIP the misses add up ("Sorte acumulada", the shiny has its own). In the game's capture
// calculator (selectStyle: Dx / main: LC), shinies use profitSchedule.from (Gs(0) = 10%) and discrete
// ball-by-ball stepping (rule 2), computed by meanCaptureBalls in capture.mjs.
// The shiny capture price comes from the game's shinyCatch table (selectStyle: mE), the species' own
// capture tier, and does not depend on the hunt.
import { meanCaptureBalls, shinyCaptureMargin } from './capture.mjs';
import { LEGENDARY_DEX as LEGENDARY, evolutionParents } from './core.mjs';

const TIER_RANK = { S: 0, A: 1, B: 2, C: 3, D: 4 };
export const SHINY_PER_HOUR = 1.4;
const GOOD = new Set(['S', 'A']);
const faster = (a, b) => (a.catchHours ?? Infinity) - (b.catchHours ?? Infinity);
export const REGION_NAMES = {
  kanto: 'Kanto', johto: 'Johto', hoenn: 'Hoenn', boreal: 'Sinnoh', outland: 'Outland', frontier: 'Fronteira', orre: 'Orre', nightmare: 'Nightmare', castelo: 'Castelo',
};

/** Multiplier of the shiny pace in a hunt; 0 where the hunt table gives no shiny to keep. */
function regionMultOf(hunt, shiny) {
  if (hunt.region === 'nightmare' || hunt.shinyOdds === 0) return 0;
  return hunt.region === 'outland' ? shiny.outlandMult ?? 2 : 1;
}

/** Slots and share of a species among the wild ones of the same kind (land, surf, each rod). */
function shareOf(hunt, dex, on) {
  const sameKind = hunt.slots.filter(other => other.on === on);
  const slots = sameKind.filter(other => other.dex === dex && !other.fm);
  return { slots, share: slots.reduce((sum, other) => sum + other.w, 0) / sameKind.reduce((sum, other) => sum + other.w, 0) };
}

/** Capture price of the shiny of a species and the AFK Balls it takes on average with VIP. */
function shinyCatcher(snapshot) {
  const { capture } = snapshot;
  const byId = new Map(snapshot.species.map(species => [species.id, species]));
  const margin = shinyCaptureMargin(capture.profitSchedule);
  const afkValue = capture.balls?.afk ?? 260;
  return {
    price: dex => {
      const tier = capture.first.includes(dex) ? 'first' : byId.get(dex)?.catchTier;
      return tier === undefined ? null : capture.shinyCatch[tier] ?? null;
    },
    balls: price => (price ? Math.max(1, meanCaptureBalls(price, afkValue, margin, capture)) : null),
  };
}

/**
 * Hours until catching the shiny of every species, not only the S/A lines: { hunt: { land: [[dex, hours], …] } }.
 * The page multiplies it by the market price of each shiny (pedido do usuário, 2026-12-26).
 */
export function shinySpots(snapshot) {
  const { capture, hunts = [], shiny } = snapshot;
  if (!capture || !shiny) return {};
  const catcher = shinyCatcher(snapshot);
  const spots = {};
  for (const hunt of hunts) {
    const mult = regionMultOf(hunt, shiny);
    if (!mult) continue;
    const kinds = {};
    for (const { dex, on, fm, w } of hunt.slots) {
      if (fm || w <= 0 || kinds[on]?.some(([known]) => known === dex)) continue;
      const balls = catcher.balls(catcher.price(dex));
      if (balls) (kinds[on] ??= []).push([dex, Math.round(balls / (SHINY_PER_HOUR * shareOf(hunt, dex, on).share * mult) * 10) / 10]);
    }
    spots[hunt.id] = kinds;
  }
  return spots;
}

export function buildFarms(snapshot, guide) {
  const { capture, hunts = [], shiny } = snapshot;
  if (!capture || !shiny) return [];
  const byId = new Map(snapshot.species.map(species => [species.id, species]));
  const parent = evolutionParents(snapshot.species);
  const ancestry = dex => {
    const path = new Set([dex]);
    while (parent.has(dex) && !path.has(parent.get(dex))) {
      dex = parent.get(dex);
      path.add(dex);
    }
    return { root: dex, path };
  };
  const catcher = shinyCatcher(snapshot);
  const tierOf = (id, mode) => guide.profiles[id]?.[mode]?.tier;
  const bestTier = tiers => tiers.filter(Boolean).sort((a, b) => TIER_RANK[a] - TIER_RANK[b])[0];

  const lines = new Map();
  const lineOf = root => {
    if (lines.has(root)) return lines.get(root);
    const species = byId.get(root);
    const finals = (guide.species[root]?.finals ?? [root]).filter(id => guide.profiles[id]).map(id => {
      const pve = tierOf(id, 'pve');
      const pvp = tierOf(id, 'pvp');
      const general = tierOf(id, 'general');
      const best = bestTier([pve, pvp]);
      // Geral only lets in who has no S/A in the two lists (Absol, Breloom…): the others keep their tier and weight.
      return { id, name: guide.profiles[id].name, pve, pvp, general, tier: !GOOD.has(best) && GOOD.has(general) ? general : best };
    }).filter(final => GOOD.has(final.tier)).sort((a, b) => TIER_RANK[a.tier] - TIER_RANK[b.tier]);
    const line = species && !LEGENDARY.has(root) && finals.length ? {
      dex: root, name: species.name, types: species.types.map(type => type.toLowerCase()), best: finals[0].tier, finals, hunts: new Map(),
    } : null;
    lines.set(root, line);
    return line;
  };

  for (const hunt of hunts) {
    const regionMult = regionMultOf(hunt, shiny);
    if (regionMult === 0) continue;
    for (const slot of hunt.slots) {
      if (slot.fm || slot.w <= 0) continue;
      const { root, path } = ancestry(slot.dex);
      const line = lineOf(root);
      const final = line?.finals.find(form => ancestry(form.id).path.has(slot.dex));
      if (!final) continue;
      const key = `${hunt.id}:${slot.on}`;
      const route = line.hunts.get(key) ?? {
        hunt: hunt.id, place: (hunt.name.split(' · ').slice(1).join(' · ') || hunt.name).replace(/ \(pesca\)$/i, ''),
        region: hunt.region, badge: hunt.badge ?? 0, recLv: hunt.recLv, on: slot.on, shinyMult: regionMult, targets: [],
      };
      if (route.targets.some(target => target.dex === slot.dex)) continue;
      const { slots, share } = shareOf(hunt, slot.dex, slot.on);
      const levels = slots.flatMap(other => other.lv);
      const perHour = SHINY_PER_HOUR * share * regionMult;
      const price = catcher.price(slot.dex);
      const afk = catcher.balls(price);
      route.targets.push({
        dex: slot.dex, name: byId.get(slot.dex)?.name ?? `#${slot.dex}`, stage: path.size, final,
        levels: [Math.min(...levels), Math.max(...levels)],
        share: Math.round(share * 1000) / 10, hours: 1 / perHour, shinyPrice: price,
        afk: afk && Math.round(afk), catchHours: afk ? afk / perHour : null,
      });
      line.hunts.set(key, route);
    }
  }

  const result = [...lines.values()].filter(line => line?.hunts.size);
  for (const line of result) {
    line.hunts = [...line.hunts.values()];
    for (const route of line.hunts) {
      route.targets.sort((a, b) => faster(a, b) || a.stage - b.stage || a.name.localeCompare(b.name));
      const rate = route.targets.reduce((sum, target) => sum + (target.catchHours ? 1 / target.catchHours : 0), 0);
      route.catchHours = rate ? 1 / rate : null;
    }
    line.hunts.sort((a, b) => faster(a, b) || a.targets[0].stage - b.targets[0].stage || a.recLv - b.recLv || a.place.localeCompare(b.place));
  }
  return result.sort((a, b) => TIER_RANK[a.best] - TIER_RANK[b.best] || faster(a.hunts[0], b.hunts[0]) || a.name.localeCompare(b.name));
}
