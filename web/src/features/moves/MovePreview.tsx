import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { decimal } from '@/lib/format';
import { TYPE_COLORS } from '@/lib/pokemon';
import { moveTimeline } from '../../../../modelo/move-preview.mjs';
import type { MoveRow } from '../tierlist/data';
import { seconds, shapeText } from './text';

// The move on the ground, as the game draws it: an outline around the squares that fills from the center
// until the move lands. Real time by default; the clock runs only while the dialog is open.
type Tile = [number, number];
interface Wave { tiles: Tile[]; start: number; land: number; center: Tile; marked: boolean }
interface Flight { from: Tile; to: Tile; start: number; end: number; body: boolean; air?: boolean }
interface Timeline {
  tiles: Tile[]; target: number | null; waves: Wave[]; hits: { tile: Tile; at: number }[]; flights: Flight[]; end: number;
  phases: { kind: 'cast' | 'travel' | 'wait' | 'waves'; seconds: number }[]; push: number; back: boolean; estimated: boolean;
}
const LEAD = 0.5, TAIL = 1.2, FLASH = 0.5, PUSH_SECONDS = 0.25;
const PHASES = {
  cast: { label: 'Preparo', color: 'var(--primary)' },
  travel: { label: 'Viagem', color: 'var(--mid)' },
  wait: { label: 'Espera', color: 'var(--muted-foreground)' },
  waves: { label: 'Repetições', color: 'var(--ok)' },
} as const;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const keyOf = ([front, side]: Tile) => front + ',' + side;
const between = (from: Tile, to: Tile, share: number): Tile => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];

export function MovePreview({ move }: { move: MoveRow }) {
  const line = useMemo(() => moveTimeline({ shape: move.shape, range: move.range ?? undefined, radius: move.radius ?? undefined, ...move.draw }) as Timeline | null, [move]);
  return line && <Board key={move.name} move={move} line={line} />;
}

function Board({ move, line }: { move: MoveRow; line: Timeline }) {
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const [playing, setPlaying] = useState(!still);
  const [speed, setSpeed] = useState('1');
  // Without motion the drawing rests on the moment of the hit, with every square lit.
  const [time, setTime] = useState(still ? line.end : -LEAD);
  const last = useRef(0);
  useEffect(() => {
    if (!playing) return;
    last.current = 0;
    let frame = requestAnimationFrame(function step(now) {
      const passed = last.current ? Math.min(0.1, (now - last.current) / 1000) * Number(speed) : 0;
      last.current = now;
      setTime(current => (current + passed > line.end + TAIL ? -LEAD : current + passed));
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, line]);

  const bounds = useMemo(() => {
    const all: Tile[] = [...line.tiles, [0, 0], [(line.target ?? 0) + line.push, 0]];
    const sides = Math.max(2, ...all.map(([, side]) => Math.abs(side) + 1));
    const left = Math.min(...all.map(([front]) => front)) - 1, right = Math.max(...all.map(([front]) => front)) + 1;
    return { left, top: -sides, cols: right - left + 1, rows: 2 * sides + 1 };
  }, [line]);
  const size = Math.min(30, 250 / bounds.rows);

  const covered = useMemo(() => new Set(line.tiles.map(keyOf)), [line]);
  const edges = useMemo(() => line.tiles.map(([f, s]) => [
    covered.has(keyOf([f, s - 1])) ? '' : `M${f} ${s}h1`, covered.has(keyOf([f, s + 1])) ? '' : `M${f} ${s + 1}h1`,
    covered.has(keyOf([f - 1, s])) ? '' : `M${f} ${s}v1`, covered.has(keyOf([f + 1, s])) ? '' : `M${f + 1} ${s}v1`,
  ].join('')).join(''), [line, covered]);

  // The mark fills from its center outwards (drawTelegraphs in the client): a square grows once the front reaches it.
  const fills: { tile: Tile; share: number }[] = [];
  let marked = false;
  for (const wave of line.waves) {
    if (!wave.marked || time < wave.start || time >= wave.land) continue;
    marked = true;
    const away = wave.tiles.map(([f, s]) => Math.hypot(f - wave.center[0], s - wave.center[1]));
    const front = (time - wave.start) / (wave.land - wave.start) * (Math.max(...away) + 1);
    wave.tiles.forEach((tile, i) => { const share = clamp(front - away[i]); if (share > 0) fills.push({ tile, share }); });
  }
  const flashes = line.hits.filter(hit => time >= hit.at && time < hit.at + FLASH).map(hit => ({ tile: hit.tile, share: 1 - (time - hit.at) / FLASH }));

  let user: Tile = [0, 0], lift = 0;
  const shots: Tile[] = [];
  for (const flight of line.flights) {
    if (time < flight.start) continue;
    const share = flight.end > flight.start ? clamp((time - flight.start) / (flight.end - flight.start)) : 1;
    const at = between(flight.from, flight.to, share);
    if (!flight.body) { if (time < flight.end) shots.push(at); continue; }
    user = line.back && time > flight.end + 0.2 ? flight.from : at;
    if (flight.air) lift = Math.sin(Math.PI * share);
  }
  const pushed = line.push * clamp((time - line.end) / PUSH_SECONDS);
  const targetHit = line.target !== null && flashes.some(({ tile }) => tile[0] === line.target && tile[1] === 0);
  const color = TYPE_COLORS[move.type];
  // The game also paints the user's own square in circles; it hits nobody there, so it stays out of the count.
  const squares = line.tiles.filter(([f, s]) => f !== 0 || s !== 0).length;
  // A shot or a dash that does not go through stops at the first one in its way.
  const path = (move.shape === 'projectile' || move.shape === 'dash') && !move.draw.pierce;
  const count = path ? 'acerta o primeiro numa linha de ' + squares : squares + (squares === 1 ? ' quadrado' : ' quadrados');
  const aimed = line.target !== null && line.target > 1 && ['area', 'leap', 'trap', 'homing', 'projectile', 'dash', 'beam'].includes(move.shape);

  return (
    <section aria-label="Desenho do golpe" className="grid gap-2 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">No chão{squares > 0 && <span className="block font-normal text-muted-foreground tabular-nums max-sm:text-xs sm:inline"><span className="max-sm:hidden"> · </span>{count}</span>}</p>
        <div className="flex items-center gap-1.5">
          <ToggleGroup type="single" variant="outline" size="sm" value={speed} onValueChange={value => value && setSpeed(value)} aria-label="Velocidade do desenho">
            <ToggleGroupItem value="1" className="px-2.5 text-xs">Tempo real</ToggleGroupItem>
            <ToggleGroupItem value="0.25" className="px-2.5 text-xs">Lento</ToggleGroupItem>
          </ToggleGroup>
          <Button type="button" variant="outline" size="icon" className="size-8" aria-label={playing ? 'Pausar' : 'Reproduzir'} onClick={() => setPlaying(value => !value)}>
            {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
          </Button>
        </div>
      </div>
      <svg role="img" aria-label={shapeText(move) + (squares ? ', ' + count : '')}
        viewBox={`${bounds.left} ${bounds.top} ${bounds.cols} ${bounds.rows}`} className="mx-auto block h-auto w-full rounded-md bg-muted/50" style={{ maxWidth: bounds.cols * size }}>
        <path d={Array.from({ length: bounds.cols - 1 }, (_, i) => `M${bounds.left + i + 1} ${bounds.top}v${bounds.rows}`).join('') + Array.from({ length: bounds.rows - 1 }, (_, i) => `M${bounds.left} ${bounds.top + i + 1}h${bounds.cols}`).join('')}
          stroke="var(--border)" strokeWidth={0.03} fill="none" />
        {line.tiles.map(([f, s]) => <rect key={f + ',' + s} x={f} y={s} width={1} height={1} fill={color} opacity={0.18} />)}
        {fills.map(({ tile: [f, s], share }, i) => <rect key={i} x={f + (1 - share) / 2} y={s + (1 - share) / 2} width={share} height={share} fill={color} opacity={0.55} />)}
        {flashes.map(({ tile: [f, s], share }, i) => <rect key={i} x={f} y={s} width={1} height={1} fill={`color-mix(in srgb, ${color} 55%, white)`} opacity={share} />)}
        <path d={edges} stroke="var(--foreground)" strokeWidth={marked ? 0.1 : 0.06} opacity={marked ? 1 : 0.55} fill="none" strokeLinecap="square" />
        {line.target !== null && (
          <g transform={`translate(${line.target + pushed + 0.5} 0.5)`}>
            <circle r={0.3} fill={targetHit ? 'var(--destructive)' : 'var(--card)'} stroke="var(--destructive)" strokeWidth={0.1} />
            <circle r={0.09} fill={targetHit ? 'var(--card)' : 'var(--destructive)'} />
          </g>
        )}
        {shots.map(([f, s], i) => <circle key={i} cx={f + 0.5} cy={s + 0.5} r={0.22} fill={color} stroke="var(--foreground)" strokeWidth={0.07} />)}
        <g transform={`translate(${user[0] + 0.5} ${user[1] + 0.5 - lift * 0.9}) scale(${1 + lift * 0.25})`}>
          <rect x={-0.34} y={-0.34} width={0.68} height={0.68} rx={0.14} fill="var(--primary)" stroke="var(--card)" strokeWidth={0.06} />
          <path d="M-0.08 -0.16L0.1 0L-0.08 0.16" fill="none" stroke="var(--primary-foreground)" strokeWidth={0.1} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
      <TimeBar line={line} time={time} />
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <li className="inline-flex items-center gap-1.5"><span className="size-3 rounded-[3px] bg-primary" aria-hidden />Seu Pokémon</li>
        {line.target !== null && <li className="inline-flex items-center gap-1.5"><span className="size-3 rounded-full border-2 border-destructive" aria-hidden />Alvo{aimed && ' no alcance máximo (' + line.target + ' quadrados)'}</li>}
        {squares > 0 && <li className="inline-flex items-center gap-1.5"><span className="size-3 border border-foreground" style={{ background: `color-mix(in srgb, ${color} 45%, transparent)` }} aria-hidden />{path ? 'Caminho' : line.target === null ? 'Onde faz efeito' : 'Onde acerta'}</li>}
      </ul>
    </section>
  );
}

/** From the use to the last hit, one colored piece per phase, with the seconds written below. */
function TimeBar({ line, time }: { line: Timeline; time: number }) {
  const effect = line.target === null;
  if (line.end <= 0) return <p className="text-sm"><b>Sai na hora</b> <span className="text-muted-foreground">· {effect ? 'faz efeito' : 'acerta'} assim que é usado</span></p>;
  const shown = Math.min(line.end, Math.max(0, time));
  return (
    <div className="grid gap-1.5">
      <div className="relative flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {line.phases.map((phase, i) => {
          const before = line.phases.slice(0, i).reduce((sum, other) => sum + other.seconds, 0);
          return (
            <span key={phase.kind} className="relative h-full bg-muted" style={{ flex: phase.seconds / line.end }}>
              <span className="absolute inset-y-0 left-0" style={{ width: 100 * clamp((shown - before) / phase.seconds) + '%', background: PHASES[phase.kind].color }} />
            </span>
          );
        })}
      </div>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
        <b className="text-sm tabular-nums">{seconds(line.end)} até {effect ? 'fazer efeito' : line.waves.length > 1 ? 'o último acerto' : 'acertar'}</b>
        {line.phases.length > 1 || line.phases[0].kind !== 'waves' ? line.phases.map(phase => (
          <span key={phase.kind} className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
            <span className="size-2 rounded-full" style={{ background: PHASES[phase.kind].color }} aria-hidden />{PHASES[phase.kind].label} {decimal.format(phase.seconds)} s
          </span>
        )) : null}
        {line.estimated && <span className="text-muted-foreground">Ritmo entre os acertos estimado</span>}
      </p>
    </div>
  );
}
