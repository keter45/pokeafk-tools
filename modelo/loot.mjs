import { huntTable } from './hunt-sim.mjs';

// VIP: one Ultra Ball of capture spend per knockout. Sale is at the vendor's capture value.
const ULTRA_BALLS_PER_KILL = 1;

export function lootRules(snapshot) {
  const { drops, itemSales, huntLoot, huntEconomy } = snapshot;
  if (!drops || !itemSales || !huntLoot || !huntEconomy) throw new Error('O catálogo não tem dados de loot. Rode collect-pokepedia.mjs.');
  const mainHunts = new Map();
  for (const hunt of snapshot.hunts) {
    const old = mainHunts.get(hunt.main);
    if (!hunt.mode && !hunt.hand && (!old || (old.region === hunt.region && hunt.levels[0] < old.levels[0]))) {
      mainHunts.set(hunt.main, hunt);
    }
  }
  const evolved = new Set(snapshot.species.flatMap(row => row.evolutions));
  const curve = huntEconomy.commonByWildLevel;
  const sell = item => itemSales[item]?.sell ?? 0;
  const worth = level => {
    // as / sc: interpolate the common loot curve before scaling by wild level.
    if (level <= curve[0][0]) return level * curve[0][1];
    for (let i = 1; i < curve.length; i++) {
      const [high, to] = curve[i];
      const [low, from] = curve[i - 1];
      if (level <= high) return level * (from + (to - from) * (level - low) / (high - low));
    }
    return level * curve.at(-1)[1];
  };
  const baseWorth = new Map([...mainHunts].map(([dex, hunt]) => [dex, worth((hunt.levels[0] + hunt.levels[1]) / 2)]));
  // Sinnoh, Frontier and Outland have a cap and a loot rate per hunt (huntGold); the others, a cap per region.
  const huntGold = snapshot.huntGold ?? {};
  const goldCap = (caps, hunt) => huntGold[hunt.id]?.cap ?? caps[hunt.region] ?? Infinity;
  const cache = new Map();
  function slotDrops(hunt, dex, level, rate) {
    // ec / eu: above the base value, put the extra expected value on the most expensive
    // variable common drop, when there is one. Fixed drops keep their base chance.
    const table = drops[dex] ?? [];
    const scale = baseWorth.has(dex) ? worth(level) / baseWorth.get(dex) : 1;
    let common = -1;
    if (scale > 1) table.forEach(([item, , fixed], index) => {
      if (!fixed && !['stone', 'evo'].includes(itemSales[item]?.category)
        && sell(item) > (common < 0 ? 0 : sell(table[common][0]))) common = index;
    });
    const extra = common < 0 ? 0 : (scale - 1) * table.reduce((sum, [item, chance, fixed]) =>
      sum + (fixed ? 0 : chance * sell(item)), 0);
    // Zm / nc: stones in Kanto are reserved for evolved and strong standalone species.
    const stones = hunt.region !== 'kanto' || evolved.has(dex) || huntLoot.strongStandaloneSpecies.includes(dex);
    const items = [];
    let total = 0;
    for (let index = 0; index < table.length; index++) {
      const [item, chance, fixed] = table[index];
      if (!stones && itemSales[item]?.category === 'stone') continue;
      const scaled = common >= 0 ? Math.min(1, index === common ? chance + extra / sell(item) : chance)
        : fixed ? chance : Math.min(1, chance * scale);
      const dropChance = scaled * rate;
      const price = sell(item);
      if (price > 0) {
        items.push([item, dropChance, price]);
        total += dropChance * price;
      }
    }
    const cap = goldCap(huntLoot.baseGoldPerKoCap, hunt);
    const cut = huntLoot.huntCut[hunt.id];
    const baseFactor = total > cap ? cap / total : 1;
    const factor = baseFactor * (cut >= 0 && cut <= 1 ? cut : 1);
    return { items, factor, preValue: total * factor };
  }

  function lootPerKill(hunt, trainerLevel) {
    // To: the starter rate follows the main species, even on other slots. Its trainer cutoff is Kanto only.
    const rate = huntLoot.beginnerSpecies.includes(hunt.main)
      && (hunt.region !== 'kanto' || trainerLevel < huntLoot.beginnerEndTrainerLv) ? 1 : huntLoot.rate * (huntGold[hunt.id]?.rate ?? 1);
    const key = hunt.id + ':' + rate;
    if (cache.has(key)) return cache.get(key);
    const table = huntTable(hunt);
    let allValue = 0, allWeight = 0;
    const mainSlots = [];
    for (const slot of hunt.slots) {
      let value = 0;
      const levels = slot.lv[1] - slot.lv[0] + 1;
      const isMain = slot.on === table && !slot.fm;
      const dropsByLv = isMain ? [] : null;
      for (let level = slot.lv[0]; level <= slot.lv[1]; level++) {
        const entry = slotDrops(hunt, slot.dex, level, rate);
        value += entry.preValue;
        if (dropsByLv) dropsByLv.push(entry);
      }
      allValue += value * slot.w / levels;
      allWeight += slot.w;
      if (isMain) mainSlots.push({ w: slot.w, levels, dropsByLv });
    }
    // ru / su: the shared cap is computed over the entire hunt, then applies to the main table.
    // Zg / af / ef: regionSellBoost then scales eligible sellable drops (not stones/evo), clamped to 1.
    const mean = allWeight ? allValue / allWeight : 0;
    const cap = goldCap(huntLoot.huntGoldPerKoCap, hunt);
    const huntFactor = mean > cap ? cap / mean : 1;
    const rawBoost = huntLoot.regionSellBoost?.[hunt.region];
    const boost = Number.isFinite(rawBoost) && rawBoost >= 1 ? rawBoost : 1;
    let mainValue = 0, mainWeight = 0;
    for (const { w, levels, dropsByLv } of mainSlots) {
      let value = 0;
      for (const { items, factor } of dropsByLv) {
        const m = huntFactor < 1 ? factor * huntFactor : factor;
        for (const [item, chance, price] of items) {
          const capped = m < 1 ? chance * m : chance;
          const boosted = boost > 1 && !['stone', 'evo'].includes(itemSales[item]?.category) ? capped * boost : capped;
          value += Math.min(1, boosted) * price;
        }
      }
      mainValue += value * w / levels;
      mainWeight += w;
    }
    const result = mainWeight ? mainValue / mainWeight : 0;
    cache.set(key, result);
    return result;
  }

  const margin = snapshot.capture.profitSchedule.to;
  const ballValue = snapshot.capture.balls.ultra;
  const captureProfit = ULTRA_BALLS_PER_KILL * ballValue * margin;
  return { lootPerKill, captureProfit, margin, ballValue, beginnerEnd: huntLoot.beginnerEndTrainerLv };
}
