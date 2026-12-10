import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, ArrowRight, Coins, Diamond, DollarSign, Gem, Info, RefreshCw, SlidersHorizontal, TrendingUp } from 'lucide-react';
import { HelpButton, PageTitle } from '@/components/help-block';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { decimal, integer } from '@/lib/format';
import { shortNumber } from '@/lib/pokemon';
import { cn } from '@/lib/utils';
import { LIST } from '../tierlist/data';
import {
  DEFAULT_CONFIG, RULES, computeFarmYield, computeRates, convertCurrency,
  type CotacaoConfig, type CurrencyKey, type MarketSnapshot, type PriceBasis,
} from './math';

type HelpPage = { lead: string; summary: string; body: string };

const STORE = 'pafk-cotacao';

const COTACAO_HELP: HelpPage = {
  lead: 'Cotação rápida entre Gold (₽), Gemas e USDT, com equivalentes em Reais e Diamantes.',
  summary: 'Regras e taxas oficiais das moedas',
  body: `
    <div class="help-topic">
      <h4>As três moedas</h4>
      <ul>
        <li><strong>Gold (₽):</strong> farmado nas caças e trocado por gemas no Mercado.</li>
        <li><strong>Gemas:</strong> moeda do Mercado e do saque. <strong>100 gemas = 1 USDT</strong> (Solana) e <strong>12 gemas = 1 diamante</strong> (só de ida).</li>
        <li><strong>Diamantes:</strong> <strong>R$ 0,60 no Pix</strong>; compram VIP, boosts e itens da loja. Nunca viram gemas nem sacam.</li>
      </ul>
    </div>
    <div class="help-topic">
      <h4>Taxas oficiais</h4>
      <ul>
        <li><strong>Mercado (₽ → Gemas):</strong> −10% em gemas.</li>
        <li><strong>Mercado (Gemas → ₽):</strong> −5% em ₽.</li>
        <li><strong>Saque (Gemas → USDT):</strong> −10% no saque.</li>
      </ul>
    </div>
    <div class="help-topic">
      <h4>Sincronização com o jogo</h4>
      <p>Com o userscript <strong>PokeAFK Tools</strong>, abrir <strong>Mercado → Gemas</strong> preenche a cotação automaticamente.</p>
    </div>`,
};

const brl2 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const brl3 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 3, maximumFractionDigits: 3 });
const usdt2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usdt4 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const num2 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

function formatBrl(value: number) {
  if (!Number.isFinite(value)) return '—';
  return value > 0 && value < 0.1 ? brl3.format(value) : brl2.format(value);
}

function formatUsdt(value: number) {
  if (!Number.isFinite(value)) return '—';
  return (value > 0 && value < 0.1 ? usdt4.format(value) : usdt2.format(value)) + ' USDT';
}

function formatInput(key: CurrencyKey, value: number): string {
  if (!Number.isFinite(value) || value === 0) return '0';
  if (key === 'gold') return String(Math.round(value));
  if (key === 'gems' || key === 'diamonds') return String(Math.round(value * 100) / 100);
  return String(Math.round(value * 10000) / 10000);
}

function loadConfig(): CotacaoConfig {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || '{}') as Partial<CotacaoConfig>;
    return { ...DEFAULT_CONFIG, ...saved };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function saveConfig(cfg: CotacaoConfig) {
  try { localStorage.setItem(STORE, JSON.stringify(cfg)); } catch { /* private mode */ }
}

function timeAgo(at?: number): string {
  if (!at) return '';
  const mins = Math.max(0, Math.round((Date.now() - at) / 60_000));
  if (mins < 1) return 'agora';
  if (mins < 60) return `há ${mins} min`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `há ${hours} h`;
  return `há ${Math.round(hours / 24)} d`;
}

function pickMarketPrice(market: MarketSnapshot | undefined, basis: PriceBasis): number | undefined {
  if (!market) return undefined;
  if (basis === 'sell') return market.lowSell;
  if (basis === 'avg24h') return market.avg24h;
  if (basis === 'buy') return market.highBuy;
  return undefined;
}

interface CurrencySpec {
  key: CurrencyKey; label: string; unit: string; icon: typeof Coins;
  tone: string; ring: string; tint: string;
}

const PRIMARY_CURRENCIES: CurrencySpec[] = [
  { key: 'gold', label: 'Gold', unit: '₽', icon: Coins, tone: 'text-amber-600 dark:text-amber-400', ring: 'border-amber-500/50 ring-amber-500/20', tint: 'bg-amber-500/5' },
  { key: 'gems', label: 'Gemas', unit: 'gemas', icon: Gem, tone: 'text-emerald-600 dark:text-emerald-400', ring: 'border-emerald-500/50 ring-emerald-500/20', tint: 'bg-emerald-500/5' },
  { key: 'usdt', label: 'USDT', unit: 'USDT', icon: DollarSign, tone: 'text-teal-600 dark:text-teal-400', ring: 'border-teal-500/50 ring-teal-500/20', tint: 'bg-teal-500/5' },
];

const SECONDARY_CURRENCIES: CurrencySpec[] = [
  { key: 'brl', label: 'Reais', unit: 'R$', icon: TrendingUp, tone: 'text-primary', ring: 'border-primary/50 ring-primary/20', tint: 'bg-primary/5' },
  { key: 'diamonds', label: 'Diamantes', unit: '💎 · só ida', icon: Diamond, tone: 'text-sky-600 dark:text-sky-400', ring: 'border-sky-500/50 ring-sky-500/20', tint: 'bg-sky-500/5' },
];

const QUICK_AMOUNTS: { label: string; key: CurrencyKey; value: number }[] = [
  { label: '1 mi ₽', key: 'gold', value: 1_000_000 },
  { label: '10 mi ₽', key: 'gold', value: 10_000_000 },
  { label: '100 gemas', key: 'gems', value: 100 },
  { label: '10 USDT', key: 'usdt', value: 10 },
  { label: '100 💎', key: 'diamonds', value: 100 },
];

/** Compact comparative bar for visual scanning instead of dense text. */
function CompareBar({ label, sub, valueText, pct, highlight, tone }: {
  label: string; sub: string; valueText: string; pct: number; highlight?: boolean; tone: string;
}) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="flex items-center gap-1.5 font-semibold">
          {label}
          {highlight && <Badge className="h-4.5 px-1.5 text-[10px]">Menor custo</Badge>}
        </span>
        <span className="font-bold tabular-nums">{valueText}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className={cn('h-full rounded-full transition-[width] duration-200', tone)} style={{ width: `${Math.max(8, Math.min(100, Math.round(pct)))}%` }} />
      </div>
      <p className="text-[11px] text-muted-foreground tabular-nums">{sub}</p>
    </div>
  );
}

export function CotacaoPage() {
  const [cfg, setCfg] = useState<CotacaoConfig>(loadConfig);
  const [source, setSource] = useState<CurrencyKey>('gold');
  const [rawAmount, setRawAmount] = useState<string>('1000000');
  const [usdStatus, setUsdStatus] = useState<{ loading: boolean; msg: string }>({ loading: false, msg: '' });

  const [gemGoldText, setGemGoldText] = useState(() => String(cfg.gemGold));
  const [usdBrlText, setUsdBrlText] = useState(() => String(cfg.usdBrl).replace('.', ','));
  const [pixText, setPixText] = useState(() => cfg.pixDiamondBrl.toFixed(2).replace('.', ','));
  const [gphText, setGphText] = useState(() => String(cfg.goldPerHour));
  const [hpdText, setHpdText] = useState(() => String(cfg.hoursPerDay));
  const [goalText, setGoalText] = useState(() => String(cfg.diamondGoal));

  useEffect(() => saveConfig(cfg), [cfg]);

  // Listen for live gem market prices sent by the PokeAFK Tools userscript bridge (src/league-bridge.js).
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || event.data?.source !== 'pokeafk-tools' || event.data?.type !== 'cotacao-sync') return;
      let quote: MarketSnapshot | null = null;
      try {
        quote = typeof event.data.quote === 'string' ? JSON.parse(event.data.quote) : event.data.quote;
      } catch {
        quote = null;
      }
      if (!quote || typeof quote !== 'object') return;
      setCfg(current => {
        const nextBasis: PriceBasis = current.basis === 'manual' ? (quote.lowSell ? 'sell' : quote.avg24h ? 'avg24h' : 'manual') : current.basis;
        const picked = pickMarketPrice(quote, nextBasis);
        const gemGold = picked ?? current.gemGold;
        if (picked && picked !== current.gemGold) setGemGoldText(String(picked));
        return { ...current, market: quote, basis: nextBasis, gemGold };
      });
    };
    window.addEventListener('message', onMessage);
    window.postMessage({ source: 'pokeafk-guide', type: 'cotacao-request' }, '*');
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const fetchUsdBrl = useCallback(async () => {
    setUsdStatus({ loading: true, msg: 'Consultando…' });
    try {
      let rate: number | null = null;
      try {
        const res = await fetch('https://economia.awesomeapi.com.br/json/last/USD-BRL');
        if (res.ok) {
          const data = await res.json();
          const bid = Number(data?.USDBRL?.bid);
          if (Number.isFinite(bid) && bid > 0) rate = bid;
        }
      } catch { /* fallback below */ }
      if (!rate) {
        const res = await fetch('https://open.er-api.com/v6/latest/USD');
        if (res.ok) {
          const data = await res.json();
          const brl = Number(data?.rates?.BRL);
          if (Number.isFinite(brl) && brl > 0) rate = brl;
        }
      }
      if (!rate) throw new Error('sem resposta');
      const rounded = Math.round(rate * 100) / 100;
      setCfg(current => ({ ...current, usdBrl: rounded, usdFetchedAt: Date.now() }));
      setUsdBrlText(rounded.toFixed(2).replace('.', ','));
      setUsdStatus({ loading: false, msg: `Atualizado: R$ ${rounded.toFixed(2).replace('.', ',')}` });
    } catch {
      setUsdStatus({ loading: false, msg: 'Falha ao buscar; digite manualmente.' });
    }
  }, []);

  const applyBasis = (basis: Exclude<PriceBasis, 'manual'>) => {
    const picked = pickMarketPrice(cfg.market, basis);
    if (!picked) return;
    setCfg(current => ({ ...current, basis, gemGold: picked }));
    setGemGoldText(String(picked));
  };

  const amount = useMemo(() => {
    const parsed = Number(rawAmount.replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }, [rawAmount]);

  const rates = useMemo(() => computeRates(cfg), [cfg]);
  const converted = useMemo(() => convertCurrency(source, amount, cfg), [source, amount, cfg]);
  const farm = useMemo(() => computeFarmYield(cfg), [cfg]);
  const help = (LIST.help as Record<string, HelpPage>).cotacao ?? COTACAO_HELP;

  const goal = Math.max(1, cfg.diamondGoal || 1);
  const goalPixBrl = goal * rates.diamondBrlPix;
  const goalUsdt = goal * rates.diamondUsdtViaGems;
  const goalUsdtBrl = goal * rates.diamondBrlViaGems;
  const goalGold = goal * rates.diamondGoldViaMarket;
  const maxCashGoal = Math.max(goalPixBrl, goalUsdtBrl, 0.01);

  const renderConverterField = (item: CurrencySpec, large: boolean) => {
    const Icon = item.icon;
    const active = source === item.key;
    const displayValue = active ? rawAmount : formatInput(item.key, converted[item.key]);
    const note = active ? 'Entrada ativa' : converted.notes[item.key];
    return (
      <div key={item.key} className={cn('grid content-start gap-1.5 rounded-xl border p-3.5 transition-colors',
        active ? cn(item.ring, item.tint, 'ring-2') : large ? 'bg-card' : 'bg-muted/20')}>
        <Label htmlFor={'conv-' + item.key} className={cn('flex items-center gap-1.5 text-xs font-bold', item.tone)}>
          <Icon className="size-4" aria-hidden />
          <span>{item.label}</span>
          <span className="ml-auto font-normal text-muted-foreground">{item.unit}</span>
        </Label>
        <Input id={'conv-' + item.key} type="text" inputMode="decimal" value={displayValue}
          className={cn('bg-background font-extrabold tabular-nums', large ? 'h-11 text-xl' : 'h-9 text-base')}
          onFocus={() => {
            if (!active) {
              setSource(item.key);
              setRawAmount(formatInput(item.key, converted[item.key]));
            }
          }}
          onChange={event => {
            setSource(item.key);
            setRawAmount(event.target.value);
          }} />
        <p className="truncate text-[11px] text-muted-foreground" title={note}>{note || '—'}</p>
      </div>
    );
  };

  return (
    <div className="mx-auto grid max-w-[1280px] grid-cols-[minmax(0,1fr)] gap-6 px-4 py-5">
      {/* Header + compact active-rate context pill */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle help={<HelpButton help={help} />}>Cotação</PageTitle>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-full border bg-card px-3 py-1.5 tabular-nums">
            {cfg.market && (cfg.market.lowSell || cfg.market.avg24h) && (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />Jogo
              </span>
            )}
            <span><span className="text-muted-foreground">Gema:</span> <strong>₽{integer.format(cfg.gemGold)}</strong></span>
            <span className="text-border" aria-hidden>·</span>
            <span><span className="text-muted-foreground">USDT:</span> <strong>{formatBrl(cfg.usdBrl)}</strong></span>
          </div>
          <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 rounded-full text-xs"
            onClick={() => document.getElementById('cot-setup')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
            <SlidersHorizontal className="size-3.5" aria-hidden />Ajustar
          </Button>
        </div>
      </div>

      {/* LEVEL 1 (HERO): Core parity Gold <-> Gem <-> USDT */}
      <section aria-label="Cotação principal Gold, Gema e USDT" className="grid gap-3 md:grid-cols-3">
        {/* 1 mi Gold */}
        <article className="grid content-between gap-3 rounded-xl border border-amber-500/25 bg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-amber-600 uppercase dark:text-amber-400">
              <Coins className="size-4" aria-hidden />1 mi Gold (₽)
            </span>
            <Badge variant="secondary" className="text-[10px] font-semibold">Líquido</Badge>
          </div>
          <div className="grid gap-0.5 tabular-nums">
            <p className="text-3xl font-extrabold tracking-tight">{num2.format(rates.millionGoldGemsNet)} <span className="text-base font-semibold text-emerald-600 dark:text-emerald-400">gemas</span></p>
            <p className="text-lg font-bold text-teal-600 dark:text-teal-400">{formatUsdt(rates.millionGoldUsdtWithdrawNet)} <span className="text-sm font-medium text-muted-foreground">({formatBrl(rates.millionGoldBrlWithdrawNet)})</span></p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
            <Badge variant="outline" className="font-normal text-muted-foreground">Bruto: {num2.format(rates.millionGoldGemsGross)} gemas</Badge>
            <Badge variant="outline" className="border-amber-500/30 font-medium text-amber-700 dark:text-amber-300">−10% mercado · −10% saque</Badge>
          </div>
        </article>

        {/* 1 Gem */}
        <article className="grid content-between gap-3 rounded-xl border border-emerald-500/30 bg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-emerald-600 uppercase dark:text-emerald-400">
              <Gem className="size-4" aria-hidden />1 Gema
            </span>
            <Badge variant="secondary" className="text-[10px] font-semibold tabular-nums">100 = 1 USDT</Badge>
          </div>
          <div className="grid gap-0.5 tabular-nums">
            <p className="text-3xl font-extrabold tracking-tight">₽{integer.format(Math.round(rates.gemGoldGross))}</p>
            <p className="text-lg font-bold text-teal-600 dark:text-teal-400">0,01 USDT <span className="text-sm font-medium text-muted-foreground">({formatBrl(rates.gemBrlGross)})</span></p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
            <Badge variant="outline" className="font-normal">Compra: ₽{integer.format(Math.round(rates.goldCostPerNetGem))}</Badge>
            <Badge variant="outline" className="font-normal">Venda: ₽{integer.format(Math.round(rates.goldReceivedPerGem))}</Badge>
            <Badge variant="outline" className="font-normal">Saque: 0,009 USDT</Badge>
          </div>
        </article>

        {/* 1 USDT */}
        <article className="grid content-between gap-3 rounded-xl border border-teal-500/25 bg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-teal-600 uppercase dark:text-teal-400">
              <DollarSign className="size-4" aria-hidden />1 USDT
            </span>
            <Badge variant="secondary" className="text-[10px] font-semibold tabular-nums">{formatBrl(cfg.usdBrl)}</Badge>
          </div>
          <div className="grid gap-0.5 tabular-nums">
            <p className="text-3xl font-extrabold tracking-tight">100 <span className="text-base font-semibold text-emerald-600 dark:text-emerald-400">gemas</span></p>
            <p className="text-lg font-bold text-amber-600 dark:text-amber-400">~₽{shortNumber(rates.goldReceivedPerGem * RULES.gemsPerUsdt)} <span className="text-sm font-medium text-muted-foreground">vendendo</span></p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
            <Badge variant="outline" className="font-normal">Bruto: ~₽{shortNumber(rates.gemGoldGross * RULES.gemsPerUsdt)}</Badge>
            <Badge variant="outline" className="border-amber-500/30 font-medium text-amber-700 dark:text-amber-300">−5% em ₽</Badge>
          </div>
        </article>
      </section>

      {/* LEVEL 2: Fast Converter — Gold <-> Gems <-> USDT highlighted on top */}
      <section aria-labelledby="cot-conv-title" className="grid gap-4 rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="size-4 text-primary" aria-hidden />
            <h2 id="cot-conv-title" className="text-base font-bold">Conversor Gold ↔ Gema ↔ USDT</h2>
          </div>
          <div role="group" aria-label="Modo de cálculo" className="inline-flex rounded-lg border bg-muted/50 p-0.5">
            <button type="button" onClick={() => setCfg(current => ({ ...current, includeFees: true }))}
              className={cn('rounded-md px-3 py-1 text-xs font-semibold transition-colors', cfg.includeFees ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
              Com taxas
            </button>
            <button type="button" onClick={() => setCfg(current => ({ ...current, includeFees: false }))}
              className={cn('rounded-md px-3 py-1 text-xs font-semibold transition-colors', !cfg.includeFees ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
              Bruto
            </button>
          </div>
        </div>

        {/* Main 3 currencies */}
        <div className="grid gap-3 md:grid-cols-3">
          {PRIMARY_CURRENCIES.map(item => renderConverterField(item, true))}
        </div>

        {/* Secondary 2 currencies + quick presets */}
        <div className="grid gap-3 md:grid-cols-2">
          {SECONDARY_CURRENCIES.map(item => renderConverterField(item, false))}
        </div>

        {source === 'diamonds' && cfg.includeFees && (
          <p className="flex items-center gap-2 rounded-lg border border-sky-500/30 bg-sky-500/5 px-3 py-2 text-xs text-muted-foreground">
            <Info className="size-4 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden />
            <span><strong className="text-foreground">Diamantes são só de ida:</strong> os valores mostram quanto custa conseguir {num2.format(amount)} 💎.</span>
          </p>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_AMOUNTS.map(preset => (
            <Button key={preset.label} type="button" variant="outline" size="sm" className="h-7 px-2.5 text-xs tabular-nums"
              onClick={() => { setSource(preset.key); setRawAmount(String(preset.value)); }}>
              {preset.label}
            </Button>
          ))}
        </div>
      </section>

      {/* LEVEL 3: Farm yield & Diamonds comparison side by side */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Farm yield */}
        <section aria-labelledby="cot-farm-title" className="grid content-start gap-4 rounded-xl border bg-card p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="cot-farm-title" className="text-base font-bold">Rendimento do farm</h2>
            <div className="flex gap-2">
              <div className="grid w-32 gap-1">
                <Label htmlFor="cot-gph" className="text-[11px] text-muted-foreground">Gold / hora (₽)</Label>
                <Input id="cot-gph" type="text" inputMode="numeric" value={gphText} className="h-8 font-semibold tabular-nums"
                  onChange={event => {
                    const raw = event.target.value;
                    setGphText(raw);
                    const parsed = Number(raw.replace(/\D+/g, ''));
                    if (Number.isFinite(parsed) && parsed >= 0) setCfg(current => ({ ...current, goldPerHour: parsed }));
                  }}
                  onBlur={() => setGphText(String(cfg.goldPerHour))} />
              </div>
              <div className="grid w-20 gap-1">
                <Label htmlFor="cot-hpd" className="text-[11px] text-muted-foreground">h / dia</Label>
                <Input id="cot-hpd" type="text" inputMode="decimal" value={hpdText} className="h-8 font-semibold tabular-nums"
                  onChange={event => {
                    const raw = event.target.value;
                    setHpdText(raw);
                    const parsed = Number(raw.replace(',', '.'));
                    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 24) setCfg(current => ({ ...current, hoursPerDay: parsed }));
                  }}
                  onBlur={() => setHpdText(String(cfg.hoursPerDay))} />
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-3 gap-2.5">
            <div className="rounded-lg border bg-muted/25 p-3">
              <dt className="text-[11px] text-muted-foreground">Gemas / h</dt>
              <dd className="mt-0.5 text-lg font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">{num2.format(farm.gemsPerHourNet)}</dd>
              <dd className="text-[11px] text-muted-foreground tabular-nums">{num2.format(farm.gemsPerHourNet * cfg.hoursPerDay)}/dia</dd>
            </div>
            <div className="rounded-lg border bg-muted/25 p-3">
              <dt className="text-[11px] text-muted-foreground">USDT / dia</dt>
              <dd className="mt-0.5 text-lg font-extrabold text-teal-600 tabular-nums dark:text-teal-400">{usdt2.format(farm.usdtPerDayNet)}</dd>
              <dd className="text-[11px] text-muted-foreground tabular-nums">{formatBrl(farm.brlPerDayNet)}/dia</dd>
            </div>
            <div className="rounded-lg border bg-muted/25 p-3">
              <dt className="text-[11px] text-muted-foreground">Por 1 💎</dt>
              <dd className="mt-0.5 text-lg font-extrabold text-sky-600 tabular-nums dark:text-sky-400">
                {Number.isFinite(farm.hoursPerDiamond) ? `~${decimal.format(Math.round(farm.hoursPerDiamond * 10) / 10)} h` : '—'}
              </dd>
              <dd className="text-[11px] text-muted-foreground tabular-nums">{formatBrl(farm.brlPerHourNet)}/h</dd>
            </div>
          </dl>
        </section>

        {/* Diamonds comparison with visual bars */}
        <section aria-labelledby="cot-dia-title" className="grid content-start gap-4 rounded-xl border bg-card p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex items-center gap-2">
              <Diamond className="size-4 text-sky-600 dark:text-sky-400" aria-hidden />
              <h2 id="cot-dia-title" className="text-base font-bold">Diamantes: Pix × USDT × Gold</h2>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-[11px] font-medium tabular-nums">Empate: {formatBrl(rates.pixBreakEvenUsdBrl)}/USDT</Badge>
              <div className="grid w-20 gap-1">
                <Label htmlFor="cot-goal" className="text-[11px] text-muted-foreground">Meta (💎)</Label>
                <Input id="cot-goal" type="text" inputMode="numeric" value={goalText} className="h-8 font-semibold tabular-nums"
                  onChange={event => {
                    const raw = event.target.value;
                    setGoalText(raw);
                    const parsed = Number(raw.replace(/\D+/g, ''));
                    if (parsed > 0) setCfg(current => ({ ...current, diamondGoal: parsed }));
                  }}
                  onBlur={() => setGoalText(String(cfg.diamondGoal))} />
              </div>
            </div>
          </div>

          <div className="grid gap-3">
            <CompareBar
              label="Pix direto"
              valueText={formatBrl(goalPixBrl)}
              sub={`${integer.format(goal)} 💎 × ${formatBrl(rates.diamondBrlPix)}`}
              pct={(goalPixBrl / maxCashGoal) * 100}
              highlight={rates.cheaperDiamondCash === 'pix'}
              tone="bg-sky-500"
            />
            <CompareBar
              label="USDT → Gemas → 💎"
              valueText={formatBrl(goalUsdtBrl)}
              sub={`${formatUsdt(goalUsdt)} · ${integer.format(goal * RULES.gemsPerDiamond)} gemas (12:1)`}
              pct={(goalUsdtBrl / maxCashGoal) * 100}
              highlight={rates.cheaperDiamondCash === 'usdt'}
              tone="bg-teal-500"
            />
            <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/25 px-3 py-2 text-xs tabular-nums">
              <span className="font-semibold text-amber-700 dark:text-amber-300">Via Gold no mercado (−10%)</span>
              <span className="font-bold">
                ~₽{shortNumber(goalGold)}
                {Number.isFinite(farm.hoursForGoal) && (
                  <span className="ml-1.5 font-normal text-muted-foreground">
                    ({cfg.hoursPerDay > 0 ? `~${decimal.format(Math.round((farm.hoursForGoal / cfg.hoursPerDay) * 10) / 10)} d` : `~${integer.format(Math.round(farm.hoursForGoal))} h`})
                  </span>
                )}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* LEVEL 4 (BOTTOM): Setup & official fee reference */}
      <section id="cot-setup" aria-labelledby="cot-setup-title" className="grid gap-4 rounded-xl border bg-muted/35 p-5 scroll-mt-16">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="size-4 text-muted-foreground" aria-hidden />
            <h2 id="cot-setup-title" className="text-sm font-bold">Ajustes da cotação</h2>
          </div>
          {cfg.market && (cfg.market.lowSell || cfg.market.avg24h || cfg.market.highBuy) && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <Badge variant="secondary" className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                Jogo · {timeAgo(cfg.market.at)}{cfg.market.onSale ? ` · ${integer.format(cfg.market.onSale)} à venda` : ''}
              </Badge>
              {cfg.market.lowSell && (
                <Button type="button" size="sm" variant={cfg.basis === 'sell' ? 'default' : 'outline'} className="h-7 px-2 text-xs tabular-nums" onClick={() => applyBasis('sell')}>
                  Venda: ₽{integer.format(cfg.market.lowSell)}
                </Button>
              )}
              {cfg.market.avg24h && (
                <Button type="button" size="sm" variant={cfg.basis === 'avg24h' ? 'default' : 'outline'} className="h-7 px-2 text-xs tabular-nums" onClick={() => applyBasis('avg24h')}>
                  24 h: ₽{integer.format(cfg.market.avg24h)}
                </Button>
              )}
              {cfg.market.highBuy && (
                <Button type="button" size="sm" variant={cfg.basis === 'buy' ? 'default' : 'outline'} className="h-7 px-2 text-xs tabular-nums" onClick={() => applyBasis('buy')}>
                  Compra: ₽{integer.format(cfg.market.highBuy)}
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="grid gap-1">
            <Label htmlFor="cot-gem-gold" className="text-xs text-muted-foreground">1 Gema no mercado (₽)</Label>
            <Input id="cot-gem-gold" type="text" inputMode="numeric" value={gemGoldText} className="h-9 bg-card font-semibold tabular-nums"
              onChange={event => {
                const raw = event.target.value;
                setGemGoldText(raw);
                const parsed = Number(raw.replace(/\D+/g, ''));
                if (parsed > 0) setCfg(current => ({ ...current, gemGold: parsed, basis: 'manual' }));
              }}
              onBlur={() => setGemGoldText(String(cfg.gemGold))} />
          </div>

          <div className="grid gap-1">
            <Label htmlFor="cot-usd-brl" className="text-xs text-muted-foreground">Dólar (R$ / USDT)</Label>
            <div className="flex gap-1.5">
              <Input id="cot-usd-brl" type="text" inputMode="decimal" value={usdBrlText} className="h-9 bg-card font-semibold tabular-nums"
                onChange={event => {
                  const raw = event.target.value;
                  setUsdBrlText(raw);
                  const parsed = Number(raw.replace(',', '.'));
                  if (Number.isFinite(parsed) && parsed > 0) setCfg(current => ({ ...current, usdBrl: parsed }));
                }}
                onBlur={() => setUsdBrlText(cfg.usdBrl.toFixed(2).replace('.', ','))} />
              <Button type="button" variant="outline" size="sm" className="h-9 shrink-0" disabled={usdStatus.loading} onClick={fetchUsdBrl}>
                <RefreshCw className={cn('size-3.5', usdStatus.loading && 'animate-spin')} aria-hidden />
                Dólar
              </Button>
            </div>
            {usdStatus.msg && <p className="text-[11px] text-muted-foreground">{usdStatus.msg}</p>}
          </div>

          <div className="grid gap-1">
            <Label htmlFor="cot-pix" className="text-xs text-muted-foreground">1 Diamante no Pix (R$)</Label>
            <Input id="cot-pix" type="text" inputMode="decimal" value={pixText} className="h-9 bg-card font-semibold tabular-nums"
              onChange={event => {
                const raw = event.target.value;
                setPixText(raw);
                const parsed = Number(raw.replace(',', '.'));
                if (Number.isFinite(parsed) && parsed > 0) setCfg(current => ({ ...current, pixDiamondBrl: parsed }));
              }}
              onBlur={() => setPixText(cfg.pixDiamondBrl.toFixed(2).replace('.', ','))} />
          </div>
        </div>
      </section>

      {/* Compact official fees table */}
      <section aria-labelledby="cot-rules-title" className="grid gap-2.5">
        <h2 id="cot-rules-title" className="text-sm font-bold text-muted-foreground">Taxas oficiais do jogo</h2>
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead>Rota</TableHead>
                <TableHead>Local</TableHead>
                <TableHead className="text-right">Taxa</TableHead>
                <TableHead className="text-right">Equivalente</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              <TableRow>
                <TableCell className="font-semibold">Gold (₽) <ArrowRight className="mx-1 inline size-3 text-muted-foreground" aria-hidden /> Gemas</TableCell>
                <TableCell className="text-muted-foreground">Mercado (compra)</TableCell>
                <TableCell className="text-right"><Badge variant="outline" className="border-amber-500/40 text-amber-700 dark:text-amber-300">−10%</Badge></TableCell>
                <TableCell className="text-right font-medium">1 mi ₽ → {num2.format(rates.millionGoldGemsNet)} gemas</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-semibold">Gemas <ArrowRight className="mx-1 inline size-3 text-muted-foreground" aria-hidden /> Gold (₽)</TableCell>
                <TableCell className="text-muted-foreground">Mercado (venda)</TableCell>
                <TableCell className="text-right"><Badge variant="outline" className="border-amber-500/40 text-amber-700 dark:text-amber-300">−5%</Badge></TableCell>
                <TableCell className="text-right font-medium">100 gemas → ₽{integer.format(Math.round(rates.goldReceivedPerGem * 100))}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-semibold">USDT <ArrowRight className="mx-1 inline size-3 text-muted-foreground" aria-hidden /> Gemas</TableCell>
                <TableCell className="text-muted-foreground">Depósito (Solana)</TableCell>
                <TableCell className="text-right"><Badge variant="outline" className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300">0%</Badge></TableCell>
                <TableCell className="text-right font-medium">1 USDT = 100 gemas</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-semibold">Gemas <ArrowRight className="mx-1 inline size-3 text-muted-foreground" aria-hidden /> USDT</TableCell>
                <TableCell className="text-muted-foreground">Saque (PayPlayer)</TableCell>
                <TableCell className="text-right"><Badge variant="outline" className="border-amber-500/40 text-amber-700 dark:text-amber-300">−10%</Badge></TableCell>
                <TableCell className="text-right font-medium">100 gemas → 0,90 USDT ({formatBrl(0.9 * cfg.usdBrl)})</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-semibold">Gemas <ArrowRight className="mx-1 inline size-3 text-muted-foreground" aria-hidden /> Diamantes</TableCell>
                <TableCell className="text-muted-foreground">Transferir (só ida)</TableCell>
                <TableCell className="text-right"><Badge variant="outline" className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300">0%</Badge></TableCell>
                <TableCell className="text-right font-medium">12 gemas = 1 💎 ({formatBrl(rates.diamondBrlViaGems)})</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-semibold">Pix <ArrowRight className="mx-1 inline size-3 text-muted-foreground" aria-hidden /> Diamantes</TableCell>
                <TableCell className="text-muted-foreground">Loja (só ida)</TableCell>
                <TableCell className="text-right"><Badge variant="outline" className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300">0%</Badge></TableCell>
                <TableCell className="text-right font-medium">1 💎 = {formatBrl(rates.diamondBrlPix)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
