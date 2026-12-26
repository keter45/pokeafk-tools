import { useMemo } from 'react';
import { priceEstimate, priceIn } from '../../../../modelo/precos.mjs';
import { decimal, plural } from '@/lib/format';
import { shortNumber } from '@/lib/pokemon';
import { meta } from '../farms/data';
import { ENOUGH, priceText, usePrices, type Sale, type Summary } from './data';
import { goldPerGem, useGemQuote } from './GemPrice';

// What a freshly caught shiny sells for, from the recorded sales (pedido do usuário, 2026-12-26: use it in the shiny
// farms and in the hunt suggestion). Sales in gems count at the last quote.
/** Market fee, paid by the seller (`V` of socialLinks-*.js, 2026-12-26). */
const PRICE_FEE = 0.05;
// Every new shiny has a total IV of 133 or more, and half of them stay up to 139 (game guide "IVs"; `ZS` of selectStyle-*.js).
const NEW_SHINY_IV = 139;
export interface ShinyPrice extends Summary { latest: number; few: boolean }
export interface ShinyPrices {
  /** false = no priced shiny: the pages hide everything about value. */
  ready: boolean;
  priceOf: (dex: number) => ShinyPrice | null;
  /** Median price among all the shinies with sales. */
  typical: number;
}
/** With fewer sales the price is shown, but does not enter the ₽ per hour: one odd sale would put a hunt on top. */
export const MIN_SALES = 3;

export function useShinyPrices(): ShinyPrices {
  const { sales } = usePrices();
  const gold = goldPerGem(useGemQuote());
  return useMemo(() => {
    const byDex = new Map<number, Sale[]>();
    for (const sale of sales) if (sale.shiny && !sale.form) { const list = byDex.get(sale.dex); if (list) list.push(sale); else byDex.set(sale.dex, [sale]); }
    const prices = new Map<number, ShinyPrice>();
    for (const [dex, list] of byDex) {
      const price = priceEstimate({ dex, form: '', shiny: true, boost: 0, star: 0, iv: NEW_SHINY_IV }, list, 'money', {
        value: (sale: Sale) => priceIn(sale, 'money') || priceIn(sale, 'gems') * gold,
      }) as (Summary & { latest: number }) | null;
      if (price) prices.set(dex, { ...price, few: price.count < ENOUGH });
    }
    const sorted = [...prices.values()].filter(price => price.count >= MIN_SALES).map(price => price.median).sort((a, b) => a - b);
    return { ready: prices.size > 0, priceOf: dex => prices.get(dex) ?? null, typical: sorted[sorted.length >> 1] ?? Infinity };
  }, [sales, gold]);
}

/** ₽ per hour of catching and selling this shiny, after the market fee; 0 when the price is unknown or has too few sales. */
export function shinyGold(prices: ShinyPrices, dex: number, catchHours: number | null) {
  const price = prices.priceOf(dex);
  return price && price.count >= MIN_SALES && catchHours ? price.median * (1 - PRICE_FEE) / catchHours : 0;
}

const SPOTS = meta.shinySpots as unknown as Record<string, Record<string, [number, number][]>>;
/** Every wild species of a hunt and encounter method, with the hours until catching its shiny. */
export const shinySpots = (hunt: string, on: string) => SPOTS[hunt]?.[on] ?? [];

export const shinyPriceText = (price: ShinyPrice) => priceText(price.median, 'money');
export const goldHourText = (value: number) => '~₽' + shortNumber(value) + '/h';
export const salesText = (price: ShinyPrice) => plural(price.count, 'venda', 'vendas');
/** Lines for the tips: the price with its sales and what it gives per hour. */
export function shinyValueLines(prices: ShinyPrices, dex: number, catchHours: number | null): [string, string][] {
  const price = prices.priceOf(dex);
  if (!price) return [];
  const hour = shinyGold(prices, dex, catchHours);
  return [['Vende por', shinyPriceText(price) + ' · ' + salesText(price)], ...(hour ? [['Rende', goldHourText(hour) + ' (−' + decimal.format(PRICE_FEE * 100) + '% de taxa)'] as [string, string]] : [])];
}
