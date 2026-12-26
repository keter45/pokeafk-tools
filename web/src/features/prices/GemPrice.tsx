import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { integer, timeAgo } from '@/lib/format';
import { readStorage } from '@/lib/storage';
import { cn } from '@/lib/utils';
import { RULES, type CotacaoConfig, type MarketSnapshot } from '../cotacao/math';
import { gemsText, priceText, type Currency } from './data';

// The image has empty space around the gem, so it is drawn larger than the text line.
const ICON = 'https://pokeafk.io/assets/ui/hud-icons/42-gemas.png';
const Quote = createContext<MarketSnapshot | null>(null);

/** Last gem price read in the game (Mercado → Gemas), sent by the userscript; the Cotação tab keeps a copy of it. */
export function useGemQuote() {
  const [quote, setQuote] = useState(() => readStorage<Partial<CotacaoConfig>>('pafk-cotacao', {}).market ?? null);
  useEffect(() => {
    const target = location.origin && location.origin !== 'null' ? location.origin : '*';
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || (target !== '*' && event.origin !== target) || event.data?.source !== 'pokeafk-tools' || event.data?.type !== 'cotacao-sync') return;
      try {
        const next = typeof event.data.quote === 'string' ? JSON.parse(event.data.quote) : event.data.quote;
        if (next && typeof next === 'object') setQuote(next);
      } catch { /* not a quote */ }
    };
    const ask = () => window.postMessage({ source: 'pokeafk-guide', type: 'cotacao-request' }, target);
    window.addEventListener('message', onMessage);
    ask();
    const timer = window.setTimeout(ask, 1000); // the userscript may start after the page
    return () => { window.removeEventListener('message', onMessage); clearTimeout(timer); };
  }, []);
  return quote;
}
/** ₽ of one gem, or 0 when no quote was read. */
export const goldPerGem = (quote: MarketSnapshot | null) => quote?.lowSell || quote?.avg24h || quote?.highBuy || 0;

export function GemQuoteProvider({ children }: { children: ReactNode }) {
  return <Quote.Provider value={useGemQuote()}>{children}</Quote.Provider>;
}

const digits = (value: number, max: number, min = 0) => value.toLocaleString('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: max });
// Same short forms the userscript writes in the game's market (src/market/gem-value.js).
const usdText = (value: number) => '$' + (value >= 1e3 ? digits(value / 1e3, 1) + 'K' : value >= 100 ? digits(value, 0) : digits(value, 2, 2));
function goldText(value: number) {
  for (const [size, unit] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']] as const) if (value >= size) return '₽' + digits(value / size, size === 1e9 ? 2 : value / size >= 100 ? 0 : 1) + unit;
  return '₽' + integer.format(Math.round(value));
}

/** A price in ₽, or in gems as in the game's market: icon and green number, with dollars and ₽ below. */
export function PriceValue({ value, currency, few = false, big = false, end = false, title, className }: {
  value: number; currency: Currency; few?: boolean; big?: boolean; end?: boolean; title?: string; className?: string;
}) {
  const quote = useContext(Quote);
  const weight = few ? 'italic' : big ? 'font-extrabold' : 'font-bold';
  if (currency === 'money') return <span title={title} className={cn('tabular-nums', weight, few && 'text-muted-foreground', className)}>{priceText(value, currency)}</span>;
  const gold = goldPerGem(quote);
  const note = gold ? `1 gema = ₽${integer.format(gold)}${quote?.at ? `, lido ${timeAgo(quote.at)}` : ''}` : 'Abra Mercado → Gemas no jogo para ver o valor em ₽';
  return (
    <span title={[title, note].filter(Boolean).join('\n')} className={cn('inline-grid gap-0.5 tabular-nums', end && 'justify-items-end', className)}>
      <span className={cn('inline-flex items-center gap-1 leading-tight text-[#0b6e4f] dark:text-[#5eead4]', weight)}>
        <img src={ICON} alt="" className={big ? '-my-1 size-9' : '-my-1 size-5.5'} />
        {gemsText(value)}<span className="sr-only">{value === 1 ? ' gema' : ' gemas'}</span>
      </span>
      <span className={cn('leading-tight font-semibold whitespace-nowrap', big ? 'text-sm' : 'text-[11px]')}>
        <span className="text-[#0b6e4f] dark:text-[#5eead4]">{usdText(value / RULES.gemsPerUsdt)}</span>
        {gold > 0 && <><span className="text-muted-foreground"> · </span><span className="text-[#945600] dark:text-[#f2c14e]">{goldText(value * gold)}</span></>}
      </span>
    </span>
  );
}
