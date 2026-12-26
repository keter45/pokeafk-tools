import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { IV_CLASSES, IV_MAX, classOf, priceShort, summarize, valueOf, type Currency, type Sale } from './data';
import { PriceValue } from './GemPrice';

const HEIGHT = 240;
const PAD = { top: 14, right: 14, bottom: 28, left: 62 };
const day = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const full = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
export type Axis = 'iv' | 'date';

/** Round steps from zero, or 1–3–10 steps on the logarithmic scale. */
function ticksOf(min: number, max: number, log: boolean) {
  if (log) {
    const out: number[] = [];
    for (let power = Math.floor(Math.log10(min)); power <= Math.ceil(Math.log10(max)); power++) for (const step of [1, 3]) out.push(step * 10 ** power);
    const inside = out.filter(value => value >= min && value <= max);
    return inside.length > 5 ? inside.filter(value => String(value).startsWith('1')) : inside;
  }
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map(value => value * power).find(value => value >= rough)!);
  return Array.from({ length: Math.floor(max / step) + 1 }, (_, index) => index * step);
}

/** Each sale as a dot, by IV or by date. The dashed lines are the typical price: one per IV class, or one for all by date. */
export function PriceChart({ sales, currency, axis, iv }: { sales: Sale[]; currency: Currency; axis: Axis; iv: number | null }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(480);
  const [active, setActive] = useState<number | null>(null);
  useEffect(() => {
    const observer = new ResizeObserver(entries => setWidth(Math.max(240, entries[0].contentRect.width)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => setActive(null), [sales, axis]);

  const at = (sale: Sale) => (axis === 'iv' ? sale.iv : sale.at);
  const points = [...sales].sort((a, b) => at(a) - at(b));
  const values = points.map(sale => valueOf(sale, currency));
  const lowest = Math.min(...values);
  const highest = Math.max(...values);
  // One sale at a silly price would flatten all the others on a linear scale.
  const log = highest / lowest > 30;
  const [min, max] = log ? [lowest / 1.3, highest * 1.3] : [0, highest * 1.12];
  const spread = [...points.map(at), ...(axis === 'iv' && iv !== null ? [iv] : [])];
  const from = axis === 'iv' ? Math.max(0, Math.min(...spread) - 3) : spread[0];
  const to = axis === 'iv' ? Math.min(IV_MAX, Math.max(...spread) + 3) : spread[spread.length - 1];
  const innerWidth = width - PAD.left - PAD.right;
  const innerHeight = HEIGHT - PAD.top - PAD.bottom;
  const x = (value: number) => PAD.left + (to > from ? (value - from) / (to - from) : 0.5) * innerWidth;
  const y = (value: number) => PAD.top + innerHeight * (1 - (log ? Math.log(value / min) / Math.log(max / min) : value / max));

  const steps = to - from < (axis === 'iv' ? 4 : 2 * 86400) ? 1 : 3;
  const labels = to === from ? [from] : Array.from({ length: steps + 1 }, (_, index) => from + ((to - from) * index) / steps);
  const lines = axis === 'date' ? [{ from, to, median: summarize(sales, currency)!.median }]
    : IV_CLASSES.flatMap((item, index) => {
      const summary = summarize(sales.filter(sale => classOf(sale.iv) === index), currency);
      return summary ? [{ from: Math.max(from, item.min), to: Math.min(to, item.max), median: summary.median }] : [];
    });

  const nearest = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    let best = 0;
    let distance = Infinity;
    points.forEach((sale, index) => {
      const next = Math.hypot(x(at(sale)) - (event.clientX - rect.left), y(values[index]) - (event.clientY - rect.top));
      if (next < distance) { distance = next; best = index; }
    });
    setActive(distance <= 40 ? best : null);
  };
  const onKey = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    setActive(current => Math.max(0, Math.min(points.length - 1, (current ?? -1) + step)));
  };
  const hit = active === null ? null : points[active];
  const crowded = points.length > 80;

  return (
    <div ref={box} className="relative min-w-0">
      <svg width={width} height={HEIGHT} role="img" tabIndex={0} className="block touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`${points.length} vendas por ${axis === 'iv' ? 'IV' : 'data'} e preço. Use as setas para passar pelas vendas.`}
        onPointerMove={nearest} onPointerDown={nearest} onPointerLeave={() => setActive(null)} onKeyDown={onKey}
        onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setActive(points.length - 1); }} onBlur={() => setActive(null)}>
        {ticksOf(min, max, log).map(value => (
          <g key={value}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(value)} y2={y(value)} stroke="var(--border)" />
            <text x={PAD.left - 8} y={y(value) + 4} textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">{priceShort(value, currency)}</text>
          </g>
        ))}
        {labels.map((value, index) => (
          <text key={index} x={x(value)} y={HEIGHT - 8} textAnchor={labels.length === 1 ? 'middle' : index === 0 ? 'start' : index === labels.length - 1 ? 'end' : 'middle'}
            className="fill-muted-foreground text-[11px] tabular-nums">{axis === 'iv' ? `IV ${Math.round(value)}` : day.format(value * 1000)}</text>
        ))}
        {axis === 'iv' && iv !== null && <rect x={x(iv) - 5} width={10} y={PAD.top} height={innerHeight} rx={4} fill="var(--primary)" fillOpacity={0.18} />}
        {points.map((sale, index) => index !== active && (
          <circle key={sale.id} cx={x(at(sale))} cy={y(values[index])} r={crowded ? 4 : 5} fill="var(--primary)" fillOpacity={crowded ? 0.45 : 1} stroke="var(--card)" strokeWidth={crowded ? 1 : 2} />
        ))}
        {lines.map(line => (
          <g key={line.from} strokeLinecap="round">
            <line x1={x(line.from)} x2={Math.max(x(line.to), x(line.from) + 8)} y1={y(line.median)} y2={y(line.median)} stroke="var(--card)" strokeWidth={5} />
            <line x1={x(line.from)} x2={Math.max(x(line.to), x(line.from) + 8)} y1={y(line.median)} y2={y(line.median)} stroke="var(--foreground)" strokeWidth={2} strokeDasharray="5 5" />
          </g>
        ))}
        {hit && <circle cx={x(at(hit))} cy={y(values[active!])} r={7} fill="var(--primary)" stroke="var(--card)" strokeWidth={2} />}
      </svg>
      <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-primary" aria-hidden />Uma venda</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-5 border-t-2 border-dashed border-foreground" aria-hidden />Preço típico{axis === 'iv' && lines.length > 1 ? ' da classe' : ''}</span>
        {axis === 'iv' && iv !== null && <span className="inline-flex items-center gap-1.5"><span className="h-3 w-2 rounded-sm bg-primary/25" aria-hidden />Seu IV</span>}
      </p>
      {hit && (
        <div role="status" className="pointer-events-none absolute z-10 grid w-40 gap-0.5 rounded-lg border bg-popover px-3 py-2 text-xs shadow-md"
          style={{ left: Math.max(0, Math.min(width - 160, x(at(hit)) - 80)), top: y(values[active!]) > 116 ? y(values[active!]) - (currency === 'gems' ? 98 : 82) : y(values[active!]) + 14 }}>
          <PriceValue value={values[active!]} currency={currency} className="text-sm" />
          <span className="tabular-nums">IV {hit.iv}{hit.level ? ` · Nv. ${hit.level}` : ''}</span>
          <span className="text-muted-foreground tabular-nums">{full.format(hit.at * 1000)}</span>
        </div>
      )}
    </div>
  );
}
