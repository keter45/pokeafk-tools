// Shiny farms (pedido do usuário, 2026-11-28): for each evolution line whose best final form is S or
// A tier (PvE or Competitivo), every hunt of every region where a member of the line appears, best
// first for shiny hunting: the user wants shinies, so the higher the capture rate, the better.
//
// Pace (decisão do usuário, 2026-12-02): about SHINY_PER_HOUR shinies show up per hour in a hunt, of
// any species there. The config odds (1 in 2.000, Outland 1 in 1.000, Nightmare "1") and the MAPA's
// 270 kills per hour gave 0,135 per hour and "all shiny" in Nightmare, far from what the user sees. So,
// for a species, the pace is SHINY_PER_HOUR × its share of the hunt (slot weight share), doubled in
// Outland (shiny.outlandMult; "Em Outland a chance é de 1 em 1.000"). Nightmare is left out: "todo
// selvagem aparece shiny, mas é um Pokémon comum… a captura dá um Pokémon que não é shiny".
//
// Capture (guide "Captura", pedido do usuário: AFK Ball as the base): each defeated wild one takes ONE
// ball; with VIP the misses add up ("Sorte acumulada", the shiny has its own) and a capture costs on
// average price ÷ (1 + margin) in ball value. The AFK Ball adds 2 Ultra Balls (capture.balls.afk, 260),
// so a shiny of price P needs about P ÷ (1 + margin) ÷ 260 AFK Balls, one per shiny met.
// The shiny capture price comes from the game's shinyCatch table (selectStyle: j1 = pe(dex,
// shinyCatch)), the species' own capture tier, and does not depend on the hunt.
const TIER_RANK = { S: 0, A: 1, B: 2, C: 3, D: 4 };
export const SHINY_PER_HOUR = 1.4;
// Capture margin on a date (capture.profitSchedule: from, stepPerDay since start, never past to).
export function captureMargin(schedule, date = new Date()) {
  if (!schedule) return 0;
  const days = Math.max(0, Math.floor((date - new Date(schedule.start + 'T00:00:00-03:00')) / 86400000));
  const value = schedule.from + schedule.stepPerDay * days;
  return schedule.stepPerDay < 0 ? Math.max(schedule.to, value) : Math.min(schedule.to, value);
}
const GOOD = new Set(['S', 'A']);
const LEGENDARY = new Set([144, 145, 146, 150, 151, 243, 244, 245, 249, 250, 251, 377, 378, 379, 380, 381, 382, 383, 384, 385, 386]);
export const REGION_NAMES = {
  kanto: 'Kanto', johto: 'Johto', hoenn: 'Hoenn', outland: 'Outland', orre: 'Orre', nightmare: 'Nightmare', castelo: 'Castelo',
};

export function buildFarms(snapshot, guide) {
  const { capture, hunts = [], shiny } = snapshot;
  if (!capture || !shiny) return [];
  const byId = new Map(snapshot.species.map(species => [species.id, species]));
  const parent = new Map();
  for (const species of snapshot.species) for (const into of species.evolutions) if (!parent.has(into)) parent.set(into, species.id);
  const rootOf = dex => {
    let at = dex;
    for (const seen = new Set(); parent.has(at) && !seen.has(at);) { seen.add(at); at = parent.get(at); }
    return at;
  };
  const margin = captureMargin(capture.profitSchedule);
  const afkValue = capture.balls?.afk ?? 260;
  const afkPerShiny = price => (price ? Math.max(1, price / (1 + margin) / afkValue) : null);
  const shinyPrice = dex => {
    const tier = capture.first.includes(dex) ? 'first' : byId.get(dex)?.catchTier;
    return tier === undefined ? null : capture.shinyCatch[tier] ?? null;
  };
  const tierOf = (id, mode) => guide.profiles[id]?.[mode]?.tier;
  const bestTier = tiers => tiers.filter(Boolean).sort((a, b) => TIER_RANK[a] - TIER_RANK[b])[0];

  const lines = new Map();
  const lineOf = root => {
    if (lines.has(root)) return lines.get(root);
    const species = byId.get(root);
    const finals = (guide.species[root]?.finals ?? [root]).filter(id => guide.profiles[id]).map(id => ({
      id, name: guide.profiles[id].name, pve: tierOf(id, 'pve'), pvp: tierOf(id, 'pvp'),
    }));
    const best = bestTier(finals.flatMap(final => [final.pve, final.pvp]));
    const line = species && !LEGENDARY.has(root) && GOOD.has(best) ? {
      dex: root, name: species.name, types: species.types.map(type => type.toLowerCase()), best, finals, hunts: [],
    } : null;
    lines.set(root, line);
    return line;
  };

  for (const hunt of hunts) {
    if (hunt.region === 'nightmare') continue;   // shinies there are common Pokémon when caught
    const regionMult = hunt.region === 'outland' ? shiny.outlandMult ?? 2 : 1;
    for (const slot of hunt.slots) {
      if (slot.fm) continue;   // Mega forms: a different Pokémon to catch.
      const line = lineOf(rootOf(slot.dex));
      if (!line || line.hunts.some(row => row.hunt === hunt.id && row.dex === slot.dex)) continue;
      // Share among the wild ones of the same kind (land, surf, each rod).
      const sameKind = hunt.slots.filter(other => other.on === slot.on);
      const weight = sameKind.filter(other => other.dex === slot.dex && !other.fm).reduce((sum, other) => sum + other.w, 0);
      const share = weight / sameKind.reduce((sum, other) => sum + other.w, 0);
      const levels = sameKind.filter(other => other.dex === slot.dex).flatMap(other => other.lv);
      const perHour = SHINY_PER_HOUR * share * regionMult;
      const price = shinyPrice(slot.dex);
      const afk = afkPerShiny(price);
      line.hunts.push({
        hunt: hunt.id, place: hunt.name.split(' · ').slice(1).join(' · ') || hunt.name, region: hunt.region,
        badge: hunt.badge ?? 0, recLv: hunt.recLv, on: slot.on, rod: hunt.rod ?? null,
        dex: slot.dex, name: byId.get(slot.dex)?.name ?? `#${slot.dex}`,
        levels: [Math.min(...levels), Math.max(...levels)],
        share: Math.round(share * 100), perHour, hours: 1 / perHour, shinyPrice: price,
        afk: afk && Math.round(afk), catchHours: afk ? afk / perHour : Infinity,
      });
    }
  }

  const result = [...lines.values()].filter(line => line?.hunts.length);
  for (const line of result) {
    // Fastest to catch first (AFK Balls needed ÷ shinies per hour), then the lowest level.
    line.hunts.sort((a, b) => a.catchHours - b.catchHours || a.recLv - b.recLv || a.place.localeCompare(b.place));
    line.fastest = line.hunts[0].catchHours;
    line.easiest = Math.min(...line.hunts.map(row => row.recLv));
  }
  return result.sort((a, b) => TIER_RANK[a.best] - TIER_RANK[b.best] || a.fastest - b.fastest || a.easiest - b.easiest
    || a.name.localeCompare(b.name));
}
