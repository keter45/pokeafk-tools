import { useEffect, useState } from 'react';
import { Check, ChevronDown, Clock, Maximize2 } from 'lucide-react';
import { MetricBar } from '@/components/form-controls';
import { PageTitle } from '@/components/help-block';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { readStorage, writeStorage } from '@/lib/storage';
import { cn } from '@/lib/utils';
import { EVENTS, eventStatus, sortEvents, type EventRegion, type EventSpot, type EventStatus, type GameEvent } from './events';

const STORE = 'pafk-eventos';
/** Pontos já pegos: { [evento]: ['kanto-1', …] }. */
const DONE_STORE = 'pafk-eventos-pegos';
const spotKey = (region: EventRegion, spot: EventSpot) => `${region.id}-${spot.n}`;
const countDone = (region: EventRegion, done: Set<string>) => region.spots.filter(spot => done.has(spotKey(region, spot))).length;
const dates = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' });

function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

const STATUS: Record<EventStatus, { label: string; className: string }> = {
  active: { label: 'Ativo', className: 'bg-[#1d7a3a] text-white' },
  soon: { label: 'Em breve', className: 'bg-[#1958b8] text-white' },
  ended: { label: 'Encerrado', className: 'bg-[#4b5263] text-white' },
};

function StatusTag({ status }: { status: EventStatus }) {
  return (
    <Badge className={cn('gap-1.5 px-2.5 py-1 text-xs font-bold', STATUS[status].className)}>
      {status === 'active' && <span className="size-2 animate-pulse rounded-full bg-white motion-reduce:animate-none" aria-hidden />}
      {STATUS[status].label}
    </Badge>
  );
}

/** "Termina em 3 d 22:09:50"; nothing once the event is over. */
function Countdown({ event, status, now }: { event: GameEvent; status: EventStatus; now: number }) {
  if (status === 'ended') return null;
  const left = Math.max(0, Math.floor((Date.parse(status === 'soon' ? event.start : event.end) - now) / 1000));
  const two = (value: number) => String(value).padStart(2, '0');
  const days = Math.floor(left / 86400);
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
      <Clock className="size-4" aria-hidden />{status === 'soon' ? 'Começa em' : 'Termina em'}
      <b className="tabular-nums">{days > 0 && `${days} d `}{two(Math.floor(left / 3600) % 24)}:{two(Math.floor(left / 60) % 60)}:{two(left % 60)}</b>
    </span>
  );
}

/** Image that opens in full size in a new tab, where the browser's own zoom works (pinch on phones). */
function ZoomImage({ src, alt, width, height, className, label }: { src: string; alt: string; width: number; height: number; className?: string; label?: boolean }) {
  return (
    <a href={src} target="_blank" rel="noopener" className="group/zoom relative block overflow-hidden focus-visible:outline-2 focus-visible:outline-ring" title="Abrir a imagem inteira">
      <img src={src} alt={alt} width={width} height={height} loading="lazy" className={cn('h-auto w-full', className)} />
      <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-black/70 p-1.5 text-xs font-medium text-white group-hover/zoom:bg-black/90">
        <Maximize2 className="size-3.5" aria-hidden />{label && 'Ampliar'}
      </span>
    </a>
  );
}

function SpotCard({ spot, done, onToggle }: { spot: EventSpot; done: boolean; onToggle: () => void }) {
  return (
    <li className={cn('flex flex-col overflow-hidden rounded-xl border bg-card transition-colors', done && 'border-ok/60')}>
      <ZoomImage src={spot.image} width={840} height={490} alt={`Caminho da entrada até o ponto ${spot.n}, ${spot.place}`} className={cn('transition-opacity', done && 'opacity-35')} />
      <label className="flex grow cursor-pointer items-start gap-3 p-3 hover:bg-accent/50">
        <span className={cn('grid size-8 shrink-0 place-items-center rounded-full text-base font-bold text-white', done ? 'bg-[#1d7a3a]' : 'bg-[#c81e32]')}>{spot.n}</span>
        <span className="grid grow gap-0.5">
          <b className="text-sm">{spot.place}</b>
          <span className="text-sm text-muted-foreground">{spot.how}</span>
        </span>
        <span className={cn('flex shrink-0 flex-col items-center gap-1 text-xs font-semibold', done ? 'text-ok' : 'text-muted-foreground')}>
          <Checkbox checked={done} onCheckedChange={onToggle} className="size-6 border-2 border-muted-foreground data-[state=checked]:border-[#1d7a3a] data-[state=checked]:bg-[#1d7a3a] data-[state=checked]:text-white dark:data-[state=checked]:bg-[#1d7a3a] [&_svg]:size-4.5" />
          Peguei
        </span>
      </label>
    </li>
  );
}

function RegionPanel({ region, label, done, onToggle }: { region: EventRegion; label: string; done: Set<string>; onToggle: (key: string) => void }) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="overflow-hidden rounded-xl border lg:sticky lg:top-[calc(var(--head-h,0px)+1rem)]">
        <ZoomImage label src={region.map} width={region.mapSize[0]} height={region.mapSize[1]} alt={`Mapa de ${region.name} com os ${region.spots.length} ${label} numerados`}
          className="lg:max-h-[calc(100vh-var(--head-h,0px)-2rem)] lg:bg-[#1a2036] lg:object-contain" />
      </div>
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {region.spots.map(spot => { const key = spotKey(region, spot); return <SpotCard key={key} spot={spot} done={done.has(key)} onToggle={() => onToggle(key)} />; })}
      </ol>
    </div>
  );
}

function EventCard({ event, now }: { event: GameEvent; now: number }) {
  const status = eventStatus(event, now);
  // The choice is kept per status, so an event the player left open still folds when it ends.
  const key = `${event.id}:${status}`;
  const [choices, setChoices] = useState(() => readStorage<Record<string, boolean>>(STORE, {}));
  const open = choices[key] ?? status === 'active';
  const setOpen = (value: boolean) => {
    const next = { ...readStorage<Record<string, boolean>>(STORE, {}), [key]: value };
    setChoices(next);
    writeStorage(STORE, next);
  };
  const [done, setDone] = useState(() => new Set(readStorage<Record<string, string[]>>(DONE_STORE, {})[event.id] ?? []));
  const toggle = (spot: string) => {
    const next = new Set(done);
    if (!next.delete(spot)) next.add(spot);
    setDone(next);
    writeStorage(DONE_STORE, { ...readStorage<Record<string, string[]>>(DONE_STORE, {}), [event.id]: [...next] });
  };
  const total = event.regions?.reduce((sum, region) => sum + region.spots.length, 0) ?? 0;
  const found = event.regions?.reduce((sum, region) => sum + countDone(region, done), 0) ?? 0;
  const label = event.spotsLabel ?? 'pontos';
  const lastDay = new Date(Date.parse(event.end) - 1);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-2xl border bg-card">
      <h2>
        <CollapsibleTrigger className={cn('group relative isolate flex w-full cursor-pointer items-end overflow-hidden rounded-2xl text-left text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring',
          open ? 'min-h-52 rounded-b-none sm:min-h-64' : 'min-h-32')}>
          <img src={event.cover} alt="" className={cn('absolute inset-0 -z-20 size-full object-cover object-[75%_38%]', status === 'ended' && 'grayscale')} />
          <span className="absolute inset-0 -z-10 bg-linear-to-t from-[#0d1430]/95 via-[#0d1430]/60 to-[#0d1430]/10" aria-hidden />
          <span className="grid flex-1 gap-1.5 p-4 sm:p-5">
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <StatusTag status={status} />
              <Countdown event={event} status={status} now={now} />
            </span>
            <span className="text-xl leading-tight font-extrabold sm:text-2xl">{event.title}</span>
            <span className="text-sm text-white/90">{dates.formatRange(new Date(event.start), lastDay)}</span>
          </span>
          <span className="m-4 grid size-10 shrink-0 place-items-center rounded-full bg-black/50 group-hover:bg-black/80 sm:m-5">
            <ChevronDown className="size-5 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" aria-hidden />
          </span>
        </CollapsibleTrigger>
      </h2>
      <CollapsibleContent>
        <div className="grid gap-5 p-4 sm:p-5">
          <p className="text-base">{event.tagline}</p>
          {event.facts && (
            <ul className="grid gap-3 md:grid-cols-3">
              {event.facts.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-center gap-3 rounded-xl bg-muted px-4 py-3">
                  <Icon className="size-6 shrink-0 text-primary" aria-hidden />
                  <div><b className="block text-sm">{title}</b><span className="text-sm text-muted-foreground">{text}</span></div>
                </li>
              ))}
            </ul>
          )}
          {total > 0 && (
            <div className="grid gap-1.5">
              <p className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-muted-foreground">Marque os {label} que você já pegou</span>
                <b className="text-base whitespace-nowrap tabular-nums" aria-live="polite">{found} de {total}</b>
              </p>
              <MetricBar ratio={found / total} className="h-2.5" barClassName="bg-ok" />
            </div>
          )}
          {event.regions && (
            <Tabs defaultValue={event.regions[0].id} className="gap-4">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <TabsList aria-label="Região" className="w-full sm:w-fit">
                  {event.regions.map(region => {
                    const count = countDone(region, done);
                    const complete = count === region.spots.length;
                    return (
                      <TabsTrigger key={region.id} value={region.id} className="sm:px-5">
                        {region.name}
                        <span className={cn('inline-flex items-center gap-0.5 text-xs tabular-nums', complete ? 'text-ok' : 'text-muted-foreground')}>{complete && <Check className="size-3.5" aria-hidden />}{count}/{region.spots.length}</span>
                      </TabsTrigger>
                    );
                  })}
                </TabsList>
                <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5"><i className="size-3 rounded-full bg-[#28aa5a] ring-2 ring-white" aria-hidden />Entrada</span>
                  <span className="inline-flex items-center gap-1.5"><i className="h-1 w-5 rounded-full bg-[#ffe046] ring-1 ring-black/70" aria-hidden />Caminho</span>
                  <span className="inline-flex items-center gap-1.5"><i className="size-3 rounded-full border-2 border-[#e22636]" aria-hidden />Destino</span>
                </p>
              </div>
              {event.regions.map(region => (
                <TabsContent key={region.id} value={region.id}><RegionPanel region={region} label={label} done={done} onToggle={toggle} /></TabsContent>
              ))}
            </Tabs>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function EventsPage() {
  const now = useNow();
  return (
    <div className="mx-auto grid max-w-[1400px] gap-4 px-4 py-5">
      <PageTitle>Eventos</PageTitle>
      {sortEvents(EVENTS, now).map(event => <EventCard key={event.id} event={event} now={now} />)}
    </div>
  );
}
