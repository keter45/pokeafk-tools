import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { priceText, valueOf, type Currency, type Sale } from './data';

const HEIGHT = 220;
const PAD = { top: 14, right: 14, bottom: 26, left: 58 };
const day = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const full = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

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

/** Each sale by date and price, with the typical price as a dashed line. The sales table below has the same data. */
export function PriceChart({ sales, currency, median }: { sales: Sale[]; currency: Currency; median: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(480);
  const [active, setActive] = useState<number | null>(null);
  useEffect(() => {
    const observer = new ResizeObserver(entries => setWidth(Math.max(240, entries[0].contentRect.width)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => setActive(null), [sales]);

  const points = [...sales].sort((a, b) => a.at - b.at);
  const values = points.map(sale => valueOf(sale, currency));
  const lowest = Math.min(...values);
  const highest = Math.max(...values);
  // One sale at a silly price would flatten all the others on a linear scale.
  const log = highest / lowest > 30;
  const [min, max] = log ? [lowest / 1.3, highest * 1.3] : [0, highest * 1.12];
  const from = points[0].at;
  const span = points[points.length - 1].at - from;
  const innerWidth = width - PAD.left - PAD.right;
  const innerHeight = HEIGHT - PAD.top - PAD.bottom;
  const x = (at: number) => PAD.left + (span ? (at - from) / span : 0.5) * innerWidth;
  const y = (value: number) => PAD.top + innerHeight * (1 - (log ? Math.log(value / min) / Math.log(max / min) : value / max));
  const days = span / 86400;
  const dates = !span ? [from] : days < 2 ? [from, from + span] : [0, 1, 2, 3].map(index => from + (span * index) / 3).slice(0, width < 340 ? 4 : undefined);

  const nearest = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    let best = 0;
    let distance = Infinity;
    points.forEach((sale, index) => {
      const next = Math.hypot(x(sale.at) - (event.clientX - rect.left), y(values[index]) - (event.clientY - rect.top));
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

  return (
    <div ref={box} className="relative min-w-0">
      <svg width={width} height={HEIGHT} role="img" tabIndex={0} className="block touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Vendas por data e preço. Preço típico ${priceText(median, currency)}. Use as setas para passar pelas vendas.`}
        onPointerMove={nearest} onPointerDown={nearest} onPointerLeave={() => setActive(null)} onKeyDown={onKey}
        onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setActive(points.length - 1); }} onBlur={() => setActive(null)}>
        {ticksOf(min, max, log).map(value => (
          <g key={value}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(value)} y2={y(value)} stroke="var(--border)" />
            <text x={PAD.left - 8} y={y(value) + 4} textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">{priceText(value, currency).replace(/ gemas?$/, '')}</text>
          </g>
        ))}
        {dates.map((at, index) => (
          <text key={index} x={x(at)} y={HEIGHT - 6} textAnchor={dates.length === 1 ? 'middle' : index === 0 ? 'start' : index === dates.length - 1 ? 'end' : 'middle'}
            className="fill-muted-foreground text-[11px] tabular-nums">{day.format(at * 1000)}</text>
        ))}
        <line x1={PAD.left} x2={width - PAD.right} y1={y(median)} y2={y(median)} stroke="var(--foreground)" strokeOpacity={0.6} strokeWidth={1.5} strokeDasharray="5 4" />
        {points.map((sale, index) => (
          <circle key={sale.id} cx={x(sale.at)} cy={y(values[index])} r={index === active ? 7 : 5} fill="var(--primary)" stroke="var(--card)" strokeWidth={2} />
        ))}
      </svg>
      <p className="mt-1 text-xs text-muted-foreground">
        <span className="mr-1.5 inline-block w-5 border-t-2 border-dashed border-foreground/60 align-middle" aria-hidden />
        Preço típico: {priceText(median, currency)}{log && ' · escala logarítmica'}
      </p>
      {hit && (
        <div role="status" className="pointer-events-none absolute z-10 grid w-40 gap-0.5 rounded-lg border bg-popover px-3 py-2 text-xs shadow-md"
          style={{ left: Math.max(0, Math.min(width - 160, x(hit.at) - 80)), ...(y(values[active!]) > 100 ? { bottom: HEIGHT + 24 - y(values[active!]) + 12 } : { top: y(values[active!]) + 14 }) }}>
          <b className="text-sm tabular-nums">{priceText(values[active!], currency)}</b>
          <span className="tabular-nums">IV {hit.iv}{hit.level ? ` · Nv. ${hit.level}` : ''}</span>
          <span className="text-muted-foreground tabular-nums">{full.format(hit.at * 1000)}</span>
        </div>
      )}
    </div>
  );
}
