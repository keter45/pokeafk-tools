import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Coins, Diamond, DollarSign, Gem, Info, RefreshCw, Sparkles, TrendingUp } from 'lucide-react';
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
  lead: 'Veja quanto vale cada moeda do pokeAFK (Gold, Gemas e Diamantes) em relação a USDT e Reais, com ou sem as taxas do jogo.',
  summary: 'Como as conversões e taxas funcionam no jogo',
  body: `
    <div class="help-topic">
      <h4>As três moedas do jogo</h4>
      <ul>
        <li><strong>Diamantes:</strong> compram VIP, boosts, skins e itens da Loja de Diamantes. Custam <strong>R$ 0,60 no Pix</strong> e <strong>nunca</strong> viram gemas nem podem ser sacados.</li>
        <li><strong>Gemas:</strong> moeda do Mercado da Comunidade e do saque. <strong>100 gemas = 1 USDT</strong> no depósito (rede Solana). Viram diamantes em <em>GEMAS &gt; TRANSFERIR</em> na taxa fixa de <strong>12 gemas = 1 diamante</strong> (só de ida).</li>
        <li><strong>Gold (₽):</strong> farmado nas caças e negociado por gemas com outros treinadores no Mercado de Gemas.</li>
      </ul>
    </div>
    <div class="help-topic">
      <h4>Taxas oficiais aplicadas no modo "Com taxas"</h4>
      <ul>
        <li><strong>Comprar gemas com ₽ (Mercado):</strong> quem recebe gemas paga <strong>10% em gemas</strong> (recebe 90% das gemas).</li>
        <li><strong>Vender gemas por ₽ (Mercado):</strong> quem recebe ₽ paga <strong>5% em ₽</strong> (recebe 95% do valor).</li>
        <li><strong>Sacar gemas em USDT:</strong> taxa de <strong>10%</strong> no saque.</li>
        <li><strong>Gemas → Diamantes:</strong> 12 gemas = 1 diamante, sem taxa extra (irreversível).</li>
      </ul>
    </div>
    <div class="help-topic">
      <h4>Sincronização automática com o jogo</h4>
      <p>Com o userscript <strong>PokeAFK Tools</strong> instalado, basta abrir a aba <strong>Gemas</strong> no Mercado da Comunidade dentro do jogo para a cotação atual (menor venda, maior compra e média 24 h) aparecer aqui automaticamente.</p>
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

const CURRENCY_META: { key: CurrencyKey; label: string; unit: string; icon: typeof Coins; accent: string }[] = [
  { key: 'gold', label: 'Gold', unit: '₽', icon: Coins, accent: 'text-amber-600 dark:text-amber-400' },
  { key: 'gems', label: 'Gemas', unit: 'gemas', icon: Gem, accent: 'text-emerald-600 dark:text-emerald-400' },
  { key: 'diamonds', label: 'Diamantes', unit: '💎', icon: Diamond, accent: 'text-sky-600 dark:text-sky-400' },
  { key: 'usdt', label: 'USDT', unit: 'USDT', icon: DollarSign, accent: 'text-teal-600 dark:text-teal-400' },
  { key: 'brl', label: 'Reais', unit: 'R$', icon: TrendingUp, accent: 'text-primary' },
];

const QUICK_AMOUNTS: { label: string; key: CurrencyKey; value: number }[] = [
  { label: '1 mi ₽', key: 'gold', value: 1_000_000 },
  { label: '10 mi ₽', key: 'gold', value: 10_000_000 },
  { label: '100 gemas', key: 'gems', value: 100 },
  { label: '100 💎', key: 'diamonds', value: 100 },
  { label: '10 USDT', key: 'usdt', value: 10 },
  { label: 'R$ 60', key: 'brl', value: 60 },
];

export function CotacaoPage() {
  const [cfg, setCfg] = useState<CotacaoConfig>(loadConfig);
  const [source, setSource] = useState<CurrencyKey>('gold');
  const [rawAmount, setRawAmount] = useState<string>('1000000');
  const [usdStatus, setUsdStatus] = useState<{ loading: boolean; msg: string }>({ loading: false, msg: '' });

  // Draft strings for numeric config inputs so the user can clear/edit freely.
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
    setUsdStatus({ loading: true, msg: 'Consultando dólar…' });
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
      setUsdStatus({ loading: false, msg: 'Não foi possível buscar agora; digite a cotação manualmente.' });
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

  return (
    <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-5 px-4 py-5">
      <PageTitle help={<HelpButton help={help} />}>Cotação das moedas</PageTitle>

      {/* Live quote synced from the game's Gem Market via userscript (if available) */}
      {cfg.market && (cfg.market.lowSell || cfg.market.avg24h || cfg.market.highBuy) && (
        <section aria-label="Cotação lida do jogo" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Badge variant="secondary" className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">Lido do jogo</Badge>
            <span className="text-muted-foreground">
              Mercado de Gemas {timeAgo(cfg.market.at)}
              {cfg.market.onSale ? ` · ${integer.format(cfg.market.onSale)} gemas à venda` : ''}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {cfg.market.lowSell && (
              <Button type="button" size="sm" variant={cfg.basis === 'sell' ? 'default' : 'outline'} className="h-7 px-2.5 text-xs tabular-nums" onClick={() => applyBasis('sell')}>
                Menor venda: ₽{integer.format(cfg.market.lowSell)}
              </Button>
            )}
            {cfg.market.avg24h && (
              <Button type="button" size="sm" variant={cfg.basis === 'avg24h' ? 'default' : 'outline'} className="h-7 px-2.5 text-xs tabular-nums" onClick={() => applyBasis('avg24h')}>
                Média 24 h: ₽{integer.format(cfg.market.avg24h)}
              </Button>
            )}
            {cfg.market.highBuy && (
              <Button type="button" size="sm" variant={cfg.basis === 'buy' ? 'default' : 'outline'} className="h-7 px-2.5 text-xs tabular-nums" onClick={() => applyBasis('buy')}>
                Maior compra: ₽{integer.format(cfg.market.highBuy)}
              </Button>
            )}
          </div>
        </section>
      )}

      {/* Market inputs bar */}
      <section aria-label="Parâmetros de cotação" className="grid gap-3 rounded-xl border bg-muted/40 p-3.5 sm:grid-cols-3">
        <div className="grid gap-1">
          <Label htmlFor="cot-gem-gold" className="text-xs text-muted-foreground">Preço de 1 gema no mercado (₽)</Label>
          <Input id="cot-gem-gold" type="text" inputMode="numeric" value={gemGoldText} className="h-9 bg-card font-semibold tabular-nums"
            onChange={event => {
              const raw = event.target.value;
              setGemGoldText(raw);
              const parsed = Number(raw.replace(/\D+/g, ''));
              if (parsed > 0) setCfg(current => ({ ...current, gemGold: parsed, basis: 'manual' }));
            }}
            onBlur={() => setGemGoldText(String(cfg.gemGold))} />
          <p className="text-[11px] text-muted-foreground">Veja em Mercado da Comunidade → Gemas.</p>
        </div>

        <div className="grid gap-1">
          <Label htmlFor="cot-usd-brl" className="text-xs text-muted-foreground">Cotação do dólar (R$ por 1 USDT)</Label>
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
              Atualizar
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            {usdStatus.msg || (cfg.usdFetchedAt ? `Dólar atualizado ${timeAgo(cfg.usdFetchedAt)}.` : 'Usado para converter USDT ↔ R$.')}
          </p>
        </div>

        <div className="grid gap-1">
          <Label htmlFor="cot-pix" className="text-xs text-muted-foreground">Diamante no Pix (R$ por 💎)</Label>
          <Input id="cot-pix" type="text" inputMode="decimal" value={pixText} className="h-9 bg-card font-semibold tabular-nums"
            onChange={event => {
              const raw = event.target.value;
              setPixText(raw);
              const parsed = Number(raw.replace(',', '.'));
              if (Number.isFinite(parsed) && parsed > 0) setCfg(current => ({ ...current, pixDiamondBrl: parsed }));
            }}
            onBlur={() => setPixText(cfg.pixDiamondBrl.toFixed(2).replace('.', ','))} />
          <p className="text-[11px] text-muted-foreground">Oficial no jogo: R$ 0,60 (mín. 10 💎 = R$ 6,00).</p>
        </div>
      </section>

      {/* KPI cards */}
      <section aria-label="Resumo das cotações" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <article className="grid content-start gap-2 rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Gem className="size-4" aria-hidden />1 Gema
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">100 = 1 USDT</span>
          </div>
          <p className="text-2xl font-bold tracking-tight tabular-nums">₽{integer.format(Math.round(rates.gemGoldGross))}</p>
          <dl className="grid gap-1 text-xs text-muted-foreground tabular-nums">
            <div className="flex justify-between gap-2"><dt>Depósito (bruto)</dt><dd className="font-medium text-foreground">0,01 USDT · {formatBrl(rates.gemBrlGross)}</dd></div>
            <div className="flex justify-between gap-2"><dt>Saque (−10%)</dt><dd className="font-medium text-foreground">0,009 USDT · {formatBrl(rates.gemBrlWithdrawNet)}</dd></div>
            <div className="flex justify-between gap-2"><dt>Custo comprando c/ ₽ (−10%)</dt><dd className="font-medium text-foreground">₽{integer.format(Math.round(rates.goldCostPerNetGem))}</dd></div>
            <div className="flex justify-between gap-2"><dt>Recebe vendendo p/ ₽ (−5%)</dt><dd className="font-medium text-foreground">₽{integer.format(Math.round(rates.goldReceivedPerGem))}</dd></div>
          </dl>
        </article>

        <article className="grid content-start gap-2 rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400">
              <Diamond className="size-4" aria-hidden />1 Diamante
            </span>
            {rates.cheaperDiamondCash !== 'tie' && (
              <Badge variant="secondary" className="text-[11px] font-semibold">
                {rates.cheaperDiamondCash === 'pix' ? `Pix −${Math.round(rates.diamondSavingsPct)}%` : `USDT −${Math.round(rates.diamondSavingsPct)}%`}
              </Badge>
            )}
          </div>
          <p className="text-2xl font-bold tracking-tight tabular-nums">{formatBrl(rates.diamondBrlPix)} <span className="text-sm font-normal text-muted-foreground">no Pix</span></p>
          <dl className="grid gap-1 text-xs text-muted-foreground tabular-nums">
            <div className="flex justify-between gap-2"><dt>Via 12 gemas (USDT)</dt><dd className="font-medium text-foreground">0,12 USDT · {formatBrl(rates.diamondBrlViaGems)}</dd></div>
            <div className="flex justify-between gap-2"><dt>Via Gold no mercado</dt><dd className="font-medium text-foreground">~₽{shortNumber(rates.diamondGoldViaMarket)}</dd></div>
            <div className="flex justify-between gap-2"><dt>Pix em USDT</dt><dd className="font-medium text-foreground">{formatUsdt(rates.diamondUsdtPix)}</dd></div>
          </dl>
          <p className="text-[11px] text-muted-foreground">Só serve na Loja de Diamantes (não vira gema).</p>
        </article>

        <article className="grid content-start gap-2 rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
              <Coins className="size-4" aria-hidden />1 milhão de Gold (₽)
            </span>
            <span className="text-xs text-muted-foreground">Líquido</span>
          </div>
          <p className="text-2xl font-bold tracking-tight tabular-nums">{formatBrl(rates.millionGoldBrlWithdrawNet)} <span className="text-sm font-normal text-muted-foreground">no saque</span></p>
          <dl className="grid gap-1 text-xs text-muted-foreground tabular-nums">
            <div className="flex justify-between gap-2"><dt>Em gemas (−10% mercado)</dt><dd className="font-medium text-foreground">{num2.format(rates.millionGoldGemsNet)} gemas</dd></div>
            <div className="flex justify-between gap-2"><dt>Em USDT (−10% + −10%)</dt><dd className="font-medium text-foreground">{formatUsdt(rates.millionGoldUsdtWithdrawNet)}</dd></div>
            <div className="flex justify-between gap-2"><dt>Em diamantes (via gemas)</dt><dd className="font-medium text-foreground">{num2.format(rates.millionGoldDiamondsNet)} 💎</dd></div>
            <div className="flex justify-between gap-2"><dt>Valor bruto (sem taxas)</dt><dd className="font-medium text-foreground">{formatBrl(rates.millionGoldBrlGross)}</dd></div>
          </dl>
        </article>

        <article className="grid content-start gap-2 rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Sparkles className="size-4" aria-hidden />Pix × USDT p/ Diamantes
            </span>
          </div>
          <p className="text-2xl font-bold tracking-tight tabular-nums">
            {rates.cheaperDiamondCash === 'pix' ? 'Pix é mais barato' : rates.cheaperDiamondCash === 'usdt' ? 'USDT é mais barato' : 'Empate exato'}
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Ponto de empate: <strong className="text-foreground tabular-nums">1 USDT = {formatBrl(rates.pixBreakEvenUsdBrl)}</strong>.
            {rates.cheaperDiamondCash === 'pix'
              ? ` Com o dólar a ${formatBrl(cfg.usdBrl)}, comprar diamantes no Pix economiza ${decimal.format(Math.round(rates.diamondSavingsPct * 10) / 10)}% frente a depositar USDT e converter gemas.`
              : rates.cheaperDiamondCash === 'usdt'
                ? ` Com o dólar abaixo de ${formatBrl(rates.pixBreakEvenUsdBrl)}, depositar USDT e converter 12 gemas → 1 diamante sai ${decimal.format(Math.round(rates.diamondSavingsPct * 10) / 10)}% mais barato que o Pix.`
                : ' Os dois caminhos custam exatamente o mesmo em Reais.'}
          </p>
        </article>
      </section>

      {/* Interactive bidirectional converter */}
      <section aria-labelledby="cot-conv-title" className="grid gap-3.5 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="cot-conv-title" className="text-base font-bold">Conversor entre moedas</h2>
            <p className="text-xs text-muted-foreground">Digite em qualquer moeda para ver o equivalente nas outras quatro.</p>
          </div>
          <div role="group" aria-label="Modo de cálculo" className="inline-flex rounded-lg border bg-muted/50 p-0.5">
            <button type="button" onClick={() => setCfg(current => ({ ...current, includeFees: true }))}
              className={cn('rounded-md px-3 py-1.5 text-xs font-semibold transition-colors', cfg.includeFees ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
              Com taxas do jogo
            </button>
            <button type="button" onClick={() => setCfg(current => ({ ...current, includeFees: false }))}
              className={cn('rounded-md px-3 py-1.5 text-xs font-semibold transition-colors', !cfg.includeFees ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
              Cotação bruta
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {CURRENCY_META.map(item => {
            const Icon = item.icon;
            const active = source === item.key;
            const displayValue = active ? rawAmount : formatInput(item.key, converted[item.key]);
            const note = active ? 'Valor de entrada' : converted.notes[item.key];
            return (
              <div key={item.key} className={cn('grid content-start gap-1.5 rounded-lg border p-3 transition-colors',
                active ? 'border-primary bg-primary/5 ring-1 ring-primary/30' : 'bg-muted/20')}>
                <Label htmlFor={'conv-' + item.key} className={cn('inline-flex items-center gap-1.5 text-xs font-semibold', item.accent)}>
                  <Icon className="size-3.5" aria-hidden />{item.label}
                  <span className="ml-auto font-normal text-muted-foreground">{item.unit}</span>
                </Label>
                <Input id={'conv-' + item.key} type="text" inputMode="decimal" value={displayValue}
                  className="h-10 bg-card text-base font-bold tabular-nums"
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
                <p className="min-h-8 text-[11px] leading-snug text-muted-foreground">{note || '—'}</p>
              </div>
            );
          })}
        </div>

        {source === 'diamonds' && cfg.includeFees && (
          <p className="flex items-start gap-2 rounded-lg border border-sky-500/30 bg-sky-500/5 px-3 py-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden />
            <span><strong>Diamantes são só de ida</strong> (não viram gemas, Gold nem USDT). Os valores acima mostram quanto custa adquirir {num2.format(amount)} 💎 por cada caminho.</span>
          </p>
        )}

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted-foreground">Atalhos:</span>
          {QUICK_AMOUNTS.map(preset => (
            <Button key={preset.label} type="button" variant="outline" size="sm" className="h-7 px-2.5 text-xs tabular-nums"
              onClick={() => { setSource(preset.key); setRawAmount(String(preset.value)); }}>
              {preset.label}
            </Button>
          ))}
        </div>
      </section>

      {/* Two practical calculators side by side */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Path comparison for N diamonds */}
        <section aria-labelledby="cot-paths-title" className="grid content-start gap-3.5 rounded-xl border bg-card p-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="cot-paths-title" className="text-base font-bold">Melhor caminho para conseguir Diamantes</h2>
              <p className="text-xs text-muted-foreground">Compare o custo de comprar ou farmar uma meta de diamantes.</p>
            </div>
            <div className="grid w-32 gap-1">
              <Label htmlFor="cot-goal" className="text-xs text-muted-foreground">Meta (💎)</Label>
              <Input id="cot-goal" type="text" inputMode="numeric" value={goalText} className="h-9 font-semibold tabular-nums"
                onChange={event => {
                  const raw = event.target.value;
                  setGoalText(raw);
                  const parsed = Number(raw.replace(/\D+/g, ''));
                  if (parsed > 0) setCfg(current => ({ ...current, diamondGoal: parsed }));
                }}
                onBlur={() => setGoalText(String(cfg.diamondGoal))} />
            </div>
          </div>

          <div className="grid gap-2.5">
            <div className={cn('flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3',
              rates.cheaperDiamondCash === 'pix' && 'border-primary/40 bg-primary/5')}>
              <div className="grid gap-0.5">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  1. Pix direto na Loja de Diamantes
                  {rates.cheaperDiamondCash === 'pix' && <Badge className="h-5 px-1.5 text-[11px]">Mais barato em R$</Badge>}
                </p>
                <p className="text-xs text-muted-foreground">{integer.format(goal)} 💎 × {formatBrl(rates.diamondBrlPix)}</p>
              </div>
              <p className="text-lg font-bold tabular-nums">{formatBrl(goalPixBrl)}</p>
            </div>

            <div className={cn('flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3',
              rates.cheaperDiamondCash === 'usdt' && 'border-primary/40 bg-primary/5')}>
              <div className="grid gap-0.5">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  2. USDT → Gemas → Diamantes
                  {rates.cheaperDiamondCash === 'usdt' && <Badge className="h-5 px-1.5 text-[11px]">Mais barato em R$</Badge>}
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">{formatUsdt(goalUsdt)} → {integer.format(goal * RULES.gemsPerDiamond)} gemas → {integer.format(goal)} 💎</p>
              </div>
              <p className="text-lg font-bold tabular-nums">{formatBrl(goalUsdtBrl)}</p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
              <div className="grid gap-0.5">
                <p className="text-sm font-semibold">3. Farmar Gold → Gemas (−10%) → Diamantes</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  Precisa comprar {integer.format(Math.ceil((goal * RULES.gemsPerDiamond) / (1 - RULES.marketGemFee)))} gemas brutas para sobrar {integer.format(goal * RULES.gemsPerDiamond)}
                </p>
              </div>
              <div className="text-right tabular-nums">
                <p className="text-lg font-bold">~₽{shortNumber(goalGold)}</p>
                {Number.isFinite(farm.hoursForGoal) && (
                  <p className="text-xs text-muted-foreground">~{decimal.format(Math.round(farm.hoursForGoal * 10) / 10)} h de farm</p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Farm yield calculator */}
        <section aria-labelledby="cot-farm-title" className="grid content-start gap-3.5 rounded-xl border bg-card p-4">
          <div>
            <h2 id="cot-farm-title" className="text-base font-bold">Quanto rende seu farm em ₽/h</h2>
            <p className="text-xs text-muted-foreground">Informe o Gold/h da sua hunt (do Analisador ou da Sugestão de hunt) para ver o retorno líquido.</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1">
              <Label htmlFor="cot-gph" className="text-xs text-muted-foreground">Gold por hora (₽/h)</Label>
              <Input id="cot-gph" type="text" inputMode="numeric" value={gphText} className="h-9 font-semibold tabular-nums"
                onChange={event => {
                  const raw = event.target.value;
                  setGphText(raw);
                  const parsed = Number(raw.replace(/\D+/g, ''));
                  if (Number.isFinite(parsed) && parsed >= 0) setCfg(current => ({ ...current, goldPerHour: parsed }));
                }}
                onBlur={() => setGphText(String(cfg.goldPerHour))} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="cot-hpd" className="text-xs text-muted-foreground">Horas de caça por dia</Label>
              <Input id="cot-hpd" type="text" inputMode="decimal" value={hpdText} className="h-9 font-semibold tabular-nums"
                onChange={event => {
                  const raw = event.target.value;
                  setHpdText(raw);
                  const parsed = Number(raw.replace(',', '.'));
                  if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 24) setCfg(current => ({ ...current, hoursPerDay: parsed }));
                }}
                onBlur={() => setHpdText(String(cfg.hoursPerDay))} />
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-2.5 text-sm">
            <div className="rounded-lg border bg-muted/30 p-3">
              <dt className="text-xs text-muted-foreground">Gemas líquidas / hora</dt>
              <dd className="mt-0.5 text-lg font-bold tabular-nums">{num2.format(farm.gemsPerHourNet)} gemas</dd>
              <dd className="text-[11px] text-muted-foreground tabular-nums">{num2.format(farm.gemsPerHourNet * cfg.hoursPerDay)} por dia</dd>
            </div>
            <div className="rounded-lg border bg-muted/30 p-3">
              <dt className="text-xs text-muted-foreground">Retorno líquido (saque)</dt>
              <dd className="mt-0.5 text-lg font-bold tabular-nums">{formatBrl(farm.brlPerHourNet)}<span className="text-xs font-normal text-muted-foreground">/h</span></dd>
              <dd className="text-[11px] text-muted-foreground tabular-nums">{formatBrl(farm.brlPerDayNet)}/dia ({formatUsdt(farm.usdtPerDayNet)})</dd>
            </div>
            <div className="rounded-lg border bg-muted/30 p-3">
              <dt className="text-xs text-muted-foreground">Tempo p/ 1 Diamante</dt>
              <dd className="mt-0.5 text-lg font-bold tabular-nums">
                {Number.isFinite(farm.hoursPerDiamond) ? `~${decimal.format(Math.round(farm.hoursPerDiamond * 10) / 10)} h` : '—'}
              </dd>
              <dd className="text-[11px] text-muted-foreground">Comprando gemas (−10%) → 12:1</dd>
            </div>
            <div className="rounded-lg border bg-muted/30 p-3">
              <dt className="text-xs text-muted-foreground">Tempo p/ {integer.format(goal)} 💎</dt>
              <dd className="mt-0.5 text-lg font-bold tabular-nums">
                {Number.isFinite(farm.hoursForGoal)
                  ? cfg.hoursPerDay > 0
                    ? `~${decimal.format(Math.round((farm.hoursForGoal / cfg.hoursPerDay) * 10) / 10)} dias`
                    : `~${decimal.format(Math.round(farm.hoursForGoal * 10) / 10)} h`
                  : '—'}
              </dd>
              <dd className="text-[11px] text-muted-foreground tabular-nums">
                {Number.isFinite(farm.hoursForGoal) ? `${integer.format(Math.round(farm.hoursForGoal))} h no total` : 'Informe um ₽/h > 0'}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Reference table of official routes & fees */}
      <section aria-labelledby="cot-rules-title" className="grid gap-3">
        <h2 id="cot-rules-title" className="text-base font-bold">Tabela de conversões e taxas oficiais</h2>
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead>Conversão</TableHead>
                <TableHead>Onde</TableHead>
                <TableHead className="text-right">Taxa</TableHead>
                <TableHead className="text-right">Resultado prático</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              <TableRow>
                <TableCell className="font-semibold">Pix <ArrowRight className="mx-1 inline size-3.5 text-muted-foreground" aria-hidden /> Diamantes</TableCell>
                <TableCell className="text-muted-foreground">Loja de Diamantes (só de ida)</TableCell>
                <TableCell className="text-right">0%</TableCell>
                <TableCell className="text-right font-medium">1 💎 = {formatBrl(rates.diamondBrlPix)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-semibold">USDT <ArrowRight className="mx-1 inline size-3.5 text-muted-foreground" aria-hidden /> Gemas</TableCell>
                <TableCell className="text-muted-foreground">Gemas → Depositar (Solana)</TableCell>
                <TableCell className="text-right">0% (jogo)</TableCell>
                <TableCell className="text-right font-medium">1 USDT = 100 gemas ({formatBrl(rates.gemBrlGross)}/gema)</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-semibold">Gemas <ArrowRight className="mx-1 inline size-3.5 text-muted-foreground" aria-hidden /> Diamantes</TableCell>
                <TableCell className="text-muted-foreground">Gemas → Transferir (só de ida)</TableCell>
                <TableCell className="text-right">0%</TableCell>
                <TableCell className="text-right font-medium">12 gemas = 1 💎 ({formatBrl(rates.diamondBrlViaGems)})</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-semibold">Gold (₽) <ArrowRight className="mx-1 inline size-3.5 text-muted-foreground" aria-hidden /> Gemas</TableCell>
                <TableCell className="text-muted-foreground">Mercado de Gemas (comprando)</TableCell>
                <TableCell className="text-right text-amber-600 dark:text-amber-400">−10% gemas</TableCell>
                <TableCell className="text-right font-medium">1 mi ₽ → {num2.format(rates.millionGoldGemsNet)} gemas</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-semibold">Gemas <ArrowRight className="mx-1 inline size-3.5 text-muted-foreground" aria-hidden /> Gold (₽)</TableCell>
                <TableCell className="text-muted-foreground">Mercado de Gemas (vendendo)</TableCell>
                <TableCell className="text-right text-amber-600 dark:text-amber-400">−5% ₽</TableCell>
                <TableCell className="text-right font-medium">100 gemas → ₽{integer.format(Math.round(rates.goldReceivedPerGem * 100))}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-semibold">Gemas <ArrowRight className="mx-1 inline size-3.5 text-muted-foreground" aria-hidden /> USDT</TableCell>
                <TableCell className="text-muted-foreground">Gemas → Sacar (PayPlayer)</TableCell>
                <TableCell className="text-right text-amber-600 dark:text-amber-400">−10% saque</TableCell>
                <TableCell className="text-right font-medium">100 gemas → 0,90 USDT ({formatBrl(0.9 * cfg.usdBrl)})</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-semibold">Gold (₽) <ArrowRight className="mx-1 inline size-3.5 text-muted-foreground" aria-hidden /> Gemas <ArrowRight className="mx-1 inline size-3.5 text-muted-foreground" aria-hidden /> Saque</TableCell>
                <TableCell className="text-muted-foreground">Rota completa do farm ao saque</TableCell>
                <TableCell className="text-right text-amber-600 dark:text-amber-400">−19% total</TableCell>
                <TableCell className="text-right font-medium">1 mi ₽ → {formatUsdt(rates.millionGoldUsdtWithdrawNet)} ({formatBrl(rates.millionGoldBrlWithdrawNet)})</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
