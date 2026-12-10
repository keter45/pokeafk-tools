// Economy rules and currency math for pokeAFK (checked against the game client on 2026-12-10):
// - Diamonds: R$ 0,60 via Pix (editable); buy VIP, boosts & shop items; NEVER convert back to gems/USDT.
// - Gems: 100 gems = 1 USDT (Solana deposit); 12 gems = 1 diamond (one-way in GEMAS > TRANSFERIR).
// - Gem Market (Gold ₽ <-> Gems): buyer receiving gems pays 10% fee in gems; seller receiving ₽ pays 5% fee in ₽.
// - Withdrawal (Gems -> USDT): 10% fee in USDT.

export const RULES = {
  gemsPerUsdt: 100,
  gemsPerDiamond: 12,
  marketGemFee: 0.10,       // quem recebe gemas paga 10% em gemas
  marketGoldFee: 0.05,      // quem recebe ₽ paga 5% em ₽
  withdrawFee: 0.10,        // saque em USDT tem taxa de 10%
  defaultPixDiamondBrl: 0.60,
  defaultUsdBrl: 5.75,
  defaultGemGold: 120_000,
} as const;

export type CurrencyKey = 'gold' | 'gems' | 'diamonds' | 'usdt' | 'brl';
export type PriceBasis = 'sell' | 'avg24h' | 'buy' | 'manual';

export interface MarketSnapshot {
  lowSell?: number;
  highBuy?: number;
  avg24h?: number;
  onSale?: number;
  at?: number;
}

export interface CotacaoConfig {
  /** Market price of 1 gem in Gold (₽). */
  gemGold: number;
  /** Exchange rate: R$ per 1 USDT. */
  usdBrl: number;
  /** Official Pix price of 1 diamond in R$. */
  pixDiamondBrl: number;
  /** Selected market reference when synced from the game. */
  basis: PriceBasis;
  /** Whether the converter applies real in-game fees or shows pure market parity. */
  includeFees: boolean;
  /** Gold per hour for the farm income calculator. */
  goldPerHour: number;
  /** Hours hunted per day for daily estimates. */
  hoursPerDay: number;
  /** Target diamonds to compare acquisition paths. */
  diamondGoal: number;
  /** Last USD/BRL auto-fetch timestamp. */
  usdFetchedAt?: number;
  /** Last gem market snapshot read from the game via userscript bridge. */
  market?: MarketSnapshot;
}

export const DEFAULT_CONFIG: CotacaoConfig = {
  gemGold: RULES.defaultGemGold,
  usdBrl: RULES.defaultUsdBrl,
  pixDiamondBrl: RULES.defaultPixDiamondBrl,
  basis: 'manual',
  includeFees: true,
  goldPerHour: 600_000,
  hoursPerDay: 8,
  diamondGoal: 100,
};

/** Price of 1 gem in USDT (official deposit parity: 100 gems = 1 USDT). */
export const GEM_USDT = 1 / RULES.gemsPerUsdt; // 0.01 USDT

export interface EconomyRates {
  // 1 Gem
  gemUsdtGross: number;
  gemUsdtWithdrawNet: number;
  gemBrlGross: number;
  gemBrlWithdrawNet: number;
  gemGoldGross: number;
  /** ₽ needed to RECEIVE 1 net gem from the market (10% gem fee). */
  goldCostPerNetGem: number;
  /** Net ₽ received when SELLING 1 gem on the market (5% ₽ fee). */
  goldReceivedPerGem: number;

  // 1 Diamond
  diamondBrlPix: number;
  diamondUsdtPix: number;
  diamondUsdtViaGems: number;
  diamondBrlViaGems: number;
  /** USD/BRL break-even point where Pix == USDT->Gems->Diamonds (Pix / 0.12). */
  pixBreakEvenUsdBrl: number;
  cheaperDiamondCash: 'pix' | 'usdt' | 'tie';
  diamondSavingsPct: number;
  /** ₽ needed to buy 12 net gems on the market and convert to 1 diamond. */
  diamondGoldViaMarket: number;

  // 1,000,000 Gold (1 mi ₽)
  millionGoldGemsGross: number;
  millionGoldGemsNet: number;
  millionGoldUsdtGross: number;
  millionGoldUsdtWithdrawNet: number;
  millionGoldBrlGross: number;
  millionGoldBrlWithdrawNet: number;
  millionGoldDiamondsNet: number;
}

export function computeRates(cfg: CotacaoConfig): EconomyRates {
  const gemGold = Math.max(1, cfg.gemGold || RULES.defaultGemGold);
  const usdBrl = Math.max(0.01, cfg.usdBrl || RULES.defaultUsdBrl);
  const pixBrl = Math.max(0.01, cfg.pixDiamondBrl || RULES.defaultPixDiamondBrl);

  const gemUsdtGross = GEM_USDT;
  const gemUsdtWithdrawNet = GEM_USDT * (1 - RULES.withdrawFee);
  const gemBrlGross = gemUsdtGross * usdBrl;
  const gemBrlWithdrawNet = gemUsdtWithdrawNet * usdBrl;

  const goldCostPerNetGem = gemGold / (1 - RULES.marketGemFee);
  const goldReceivedPerGem = gemGold * (1 - RULES.marketGoldFee);

  const diamondUsdtViaGems = RULES.gemsPerDiamond * GEM_USDT; // 0.12 USDT
  const diamondBrlViaGems = diamondUsdtViaGems * usdBrl;
  const diamondUsdtPix = pixBrl / usdBrl;
  const pixBreakEvenUsdBrl = pixBrl / diamondUsdtViaGems; // 0.60 / 0.12 = R$ 5,00
  const diff = Math.abs(pixBrl - diamondBrlViaGems);
  const cheaperDiamondCash: 'pix' | 'usdt' | 'tie' = diff < 0.0005 ? 'tie' : pixBrl < diamondBrlViaGems ? 'pix' : 'usdt';
  const expensive = Math.max(pixBrl, diamondBrlViaGems);
  const diamondSavingsPct = expensive > 0 ? (diff / expensive) * 100 : 0;

  const diamondGoldViaMarket = RULES.gemsPerDiamond * goldCostPerNetGem;

  const millionGoldGemsGross = 1_000_000 / gemGold;
  const millionGoldGemsNet = (1_000_000 / gemGold) * (1 - RULES.marketGemFee);
  const millionGoldUsdtGross = millionGoldGemsGross * GEM_USDT;
  const millionGoldUsdtWithdrawNet = millionGoldGemsNet * gemUsdtWithdrawNet;
  const millionGoldBrlGross = millionGoldUsdtGross * usdBrl;
  const millionGoldBrlWithdrawNet = millionGoldUsdtWithdrawNet * usdBrl;
  const millionGoldDiamondsNet = millionGoldGemsNet / RULES.gemsPerDiamond;

  return {
    gemUsdtGross,
    gemUsdtWithdrawNet,
    gemBrlGross,
    gemBrlWithdrawNet,
    gemGoldGross: gemGold,
    goldCostPerNetGem,
    goldReceivedPerGem,
    diamondBrlPix: pixBrl,
    diamondUsdtPix,
    diamondUsdtViaGems,
    diamondBrlViaGems,
    pixBreakEvenUsdBrl,
    cheaperDiamondCash,
    diamondSavingsPct,
    diamondGoldViaMarket,
    millionGoldGemsGross,
    millionGoldGemsNet,
    millionGoldUsdtGross,
    millionGoldUsdtWithdrawNet,
    millionGoldBrlGross,
    millionGoldBrlWithdrawNet,
    millionGoldDiamondsNet,
  };
}

export interface ConvertedValues {
  gold: number;
  gems: number;
  diamonds: number;
  usdt: number;
  brl: number;
  notes: Partial<Record<CurrencyKey, string>>;
}

/**
 * Converts a given amount from `source` to all 5 currencies.
 * - Gross (`includeFees = false`): pure market parity (100 gems = 1 USDT, 12 gems = 1 diamond, 1 gem = gemGold ₽).
 * - Net (`includeFees = true`): realistic executable outputs after in-game fees on each directional path.
 */
export function convertCurrency(source: CurrencyKey, amount: number, cfg: CotacaoConfig): ConvertedValues {
  const value = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const r = computeRates(cfg);
  const usdBrl = Math.max(0.01, cfg.usdBrl || RULES.defaultUsdBrl);

  if (!cfg.includeFees) {
    // Pure parity anchored on Gems (and Pix shown in note for Diamonds).
    let gems = 0;
    if (source === 'gems') gems = value;
    else if (source === 'gold') gems = value / r.gemGoldGross;
    else if (source === 'diamonds') gems = value * RULES.gemsPerDiamond;
    else if (source === 'usdt') gems = value * RULES.gemsPerUsdt;
    else if (source === 'brl') gems = (value / usdBrl) * RULES.gemsPerUsdt;

    return {
      gold: source === 'gold' ? value : gems * r.gemGoldGross,
      gems: source === 'gems' ? value : gems,
      diamonds: source === 'diamonds' ? value : gems / RULES.gemsPerDiamond,
      usdt: source === 'usdt' ? value : gems * GEM_USDT,
      brl: source === 'brl' ? value : gems * GEM_USDT * usdBrl,
      notes: {
        diamonds: source === 'brl'
          ? `Via Pix direto: ${(value / r.diamondBrlPix).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} 💎`
          : `No Pix direto: R$ ${( (source === 'diamonds' ? value : gems / RULES.gemsPerDiamond) * r.diamondBrlPix ).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      },
    };
  }

  // Realistic directional conversion WITH official fees:
  if (source === 'gold') {
    const gems = (value / r.gemGoldGross) * (1 - RULES.marketGemFee); // -10% gem fee
    const diamonds = gems / RULES.gemsPerDiamond;
    const usdt = gems * r.gemUsdtWithdrawNet;                         // -10% withdraw fee
    const brl = usdt * usdBrl;
    return {
      gold: value, gems, diamonds, usdt, brl,
      notes: {
        gems: 'Após 10% de taxa do mercado',
        diamonds: 'Via gemas líquidas (12:1)',
        usdt: 'Mercado (−10%) + saque (−10%)',
        brl: 'Saque líquido em USDT × dólar',
      },
    };
  }

  if (source === 'gems') {
    const gold = value * r.goldReceivedPerGem;                        // -5% gold fee
    const diamonds = value / RULES.gemsPerDiamond;                    // 12:1 one-way
    const usdt = value * r.gemUsdtWithdrawNet;                        // -10% withdraw fee
    const brl = usdt * usdBrl;
    return {
      gold, gems: value, diamonds, usdt, brl,
      notes: {
        gold: 'Vendendo no mercado (−5% em ₽)',
        diamonds: 'Transferência 12:1 (só de ida)',
        usdt: 'Saque em USDT (−10% de taxa)',
        brl: 'Saque líquido em USDT × dólar',
      },
    };
  }

  if (source === 'usdt') {
    const gems = value * RULES.gemsPerUsdt;                           // deposit 1:100
    const gold = gems * r.goldReceivedPerGem;                         // sell gems -> ₽ (-5%)
    const diamonds = gems / RULES.gemsPerDiamond;                     // gems -> diamonds (12:1)
    const brl = value * usdBrl;
    return {
      gold, gems, diamonds, usdt: value, brl,
      notes: {
        gems: 'Depósito Solana (1 USDT = 100)',
        gold: 'Depositando e vendendo (−5% em ₽)',
        diamonds: 'Via gemas (12:1); Pix daria ' + (brl / r.diamondBrlPix).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' 💎',
        brl: 'Cotação informada do dólar',
      },
    };
  }

  if (source === 'brl') {
    const usdt = value / usdBrl;
    const gems = usdt * RULES.gemsPerUsdt;
    const gold = gems * r.goldReceivedPerGem;
    const diamonds = value / r.diamondBrlPix;                         // direct Pix!
    return {
      gold, gems, diamonds, usdt, brl: value,
      notes: {
        diamonds: `Pix direto (R$ ${r.diamondBrlPix.toFixed(2).replace('.', ',')}/💎)`,
        usdt: 'Convertido pelo dólar informado',
        gems: 'Via USDT na Solana (100/USDT)',
        gold: 'Via USDT → gemas → venda (−5% ₽)',
      },
    };
  }

  // source === 'diamonds' (one-way currency: show acquisition COST in every other currency)
  const gemsNeeded = value * RULES.gemsPerDiamond;
  const goldNeeded = value * r.diamondGoldViaMarket;
  const usdtViaGems = value * r.diamondUsdtViaGems;
  const brlPix = value * r.diamondBrlPix;
  return {
    gold: goldNeeded,
    gems: gemsNeeded,
    diamonds: value,
    usdt: usdtViaGems,
    brl: brlPix,
    notes: {
      gold: 'Custo em ₽ p/ comprar gemas (−10%) e virar 💎',
      gems: 'Custo em gemas (12 por 💎 · mão única)',
      usdt: 'Custo via USDT → gemas (💎 não saca)',
      brl: `Custo no Pix direto (via USDT: R$ ${(usdtViaGems * usdBrl).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`,
    },
  };
}

export interface FarmYield {
  gemsPerHourNet: number;
  usdtPerHourNet: number;
  brlPerHourNet: number;
  brlPerDayNet: number;
  usdtPerDayNet: number;
  diamondsPerHourNet: number;
  hoursPerDiamond: number;
  hoursForGoal: number;
}

export function computeFarmYield(cfg: CotacaoConfig): FarmYield {
  const r = computeRates(cfg);
  const gph = Math.max(0, cfg.goldPerHour || 0);
  const hpd = Math.max(0, Math.min(24, cfg.hoursPerDay || 0));
  const goal = Math.max(1, cfg.diamondGoal || 1);

  const gemsPerHourNet = (gph / r.gemGoldGross) * (1 - RULES.marketGemFee);
  const usdtPerHourNet = gemsPerHourNet * r.gemUsdtWithdrawNet;
  const brlPerHourNet = usdtPerHourNet * Math.max(0.01, cfg.usdBrl || RULES.defaultUsdBrl);
  const diamondsPerHourNet = gemsPerHourNet / RULES.gemsPerDiamond;

  return {
    gemsPerHourNet,
    usdtPerHourNet,
    brlPerHourNet,
    brlPerDayNet: brlPerHourNet * hpd,
    usdtPerDayNet: usdtPerHourNet * hpd,
    diamondsPerHourNet,
    hoursPerDiamond: diamondsPerHourNet > 0 ? 1 / diamondsPerHourNet : Infinity,
    hoursForGoal: diamondsPerHourNet > 0 ? goal / diamondsPerHourNet : Infinity,
  };
}
