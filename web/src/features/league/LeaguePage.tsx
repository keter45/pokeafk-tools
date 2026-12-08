import { useEffect, useRef, type ReactNode } from 'react';
import { ChevronDown, Download, Plus, Settings2, Unlink } from 'lucide-react';
import { HelpButton, PageTitle } from '@/components/help-block';
import { MoveList } from '@/components/move-text';
import { TypeBadge } from '@/components/type-badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { decimal, integer } from '@/lib/format';
import { cn } from '@/lib/utils';
import { REGIONS } from '../farms/data';
import { HUNT, type HuntSpot } from '../hunt/data';
import { NATURE_NAMES } from '../hunt/state';
import { LIST } from '../tierlist/data';
import {
  LEAGUE, ago, chanceLevel, duration, effectiveness, money, monName, moveName, pct, titleCase, type Evaluation, type Region, type Stage,
} from './data';
import { EXPORT_HELP, LeagueDialogs } from './dialogs';
import { Art, BadgeIcon, EmptySlot, LEVEL_TEXT, Meter, MonCard, Portrait, STEP_COLOR, StatusPill, StepIcon, WarnIcon, stageTitle } from './parts';
import {
  STEP_TEXT, badgeCount, commit, currentRegion, defaultRegion, highest, isStepWon, nextStage, openDialog, pickStarter, profileNow, reached,
  readHash, stagesOf, startSync, stepState, store, sync, ui, useLeague, type Mon, type Profile,
} from './store';
import { captureTarget, useCaptures, useChances, type CaptureResult, type Chances } from './useSimulation';

// Guia da Liga (phase 5 of the new page). The same model and profiles as the old page; the layout follows
// the old guide: what to do next first, the selected fight beside it, the journey as a progress stepper
// (PatternFly: icon and text on every state), then the team, the chances and the captures.

/* eslint-disable @typescript-eslint/no-explicit-any */
const PARTIAL = 'Parcial: faltam IVs ou golpes de algum Pokémon, e o guia usou valores médios.';

function Panel({ title, aside, children, className, id }: { title: ReactNode; aside?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cn('grid min-w-0 content-start gap-3 rounded-xl border bg-card p-4 scroll-mt-20', className)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="grid min-w-0 gap-0.5">{title}</div>
        {aside && <div className="flex flex-wrap items-center gap-2">{aside}</div>}
      </div>
      {children}
    </section>
  );
}
const Heading = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => (
  <><h2 className="text-base font-bold">{children}</h2>{sub && <small className="text-xs text-muted-foreground">{sub}</small>}</>
);
const Folder = ({ label, children, open }: { label: string; children: ReactNode; open?: boolean }) => (
  <Collapsible defaultOpen={open}>
    <CollapsibleTrigger className="group inline-flex items-center gap-1 text-sm font-medium text-primary">
      <ChevronDown className="size-4 transition-transform group-data-[state=open]:rotate-180" aria-hidden />{label}
    </CollapsibleTrigger>
    <CollapsibleContent><div className="mt-2 grid gap-1.5">{children}</div></CollapsibleContent>
  </Collapsible>
);
const Line = ({ title, sub }: { title: ReactNode; sub: ReactNode }) => (
  <div className="grid gap-0.5 rounded-lg bg-muted/50 px-3 py-2"><b className="text-sm">{title}</b><small className="text-xs text-muted-foreground">{sub}</small></div>
);

function huntHref(pokemon: any, profile: Profile, hunt?: HuntSpot) {
  const mon: Mon = pokemon.share?.dex ? pokemon.share : pokemon;
  const params = new URLSearchParams({ dex: String(mon.dex), lv: String(mon.level), trainer: String(profile.trainer),
    shiny: mon.shiny ? '1' : '0', nat: NATURE_NAMES[mon.nature ?? 0], bonus: String(profile.bonus), src: 'liga' });
  if (hunt) { params.set('region', hunt.region); params.set('local', hunt.id); }
  if (mon.ivs) params.set('ivs', mon.ivs.join(','));
  if (mon.stats) params.set('stats', mon.stats.join(','));
  if (mon.moves) params.set('moves', mon.moves.map(moveName).filter(Boolean).join('|'));
  return '#hunt?' + params.toString();
}
const HuntLink = ({ href }: { href: string }) => <a href={href} className={buttonVariants({ size: 'sm' })}>Ver hunt</a>;

// ---- Toolbar and sync ----
function Toolbar() {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="grid min-w-0 flex-1 basis-48 gap-1 sm:flex-none">
        <span className="text-xs text-muted-foreground">Treinador</span>
        <Select value={store.current} onValueChange={id => { if (Object.hasOwn(store.profiles, id)) { store.current = id; commit(); } }}>
          <SelectTrigger className="h-9 w-full bg-card sm:w-56" aria-label="Treinador"><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(store.profiles).map(([id, profile]) => <SelectItem key={id} value={id}>{profile.name}</SelectItem>)}</SelectContent>
        </Select>
      </label>
      <Button variant="outline" onClick={() => openDialog({ kind: 'new-profile' })}><Plus aria-hidden />Novo perfil</Button>
      <Button variant="outline" onClick={() => openDialog({ kind: 'settings' })}><Settings2 aria-hidden />Ajustes</Button>
      <Button onClick={() => openDialog({ kind: 'import' })}><Download aria-hidden />Importar do jogo</Button>
    </div>
  );
}

function SyncBar({ profile }: { profile: Profile }) {
  const linked = profile.account ? sync.accounts.get(profile.account) : undefined;
  const others = [...sync.accounts.values()].filter(data => !Object.values(store.profiles).some(other => other.account === data.account));
  if (!profile.account && !others.length) return null;
  return (
    <div className="grid gap-1.5">
      {profile.account && (
        <div className={cn('flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm', linked ? 'border-ok/40 bg-ok/10' : 'border-mid/40 bg-mid/10')}>
          {linked ? <StepIcon state="won" /> : <WarnIcon />}
          <span className="min-w-0 flex-1">
            {linked ? 'Conta ' + profile.account + ' · dados do jogo ' + ago(linked.at!)
              : 'Vinculado à conta ' + profile.account + (sync.installed ? ' · sem dados salvos: abra o PC no jogo'
                : sync.settled ? ' · os dados novos chegam com o PokeAFK Tools 2.10 neste navegador' : '')}
          </span>
          <Button size="sm" variant="ghost" onClick={() => { delete profile.account; delete profile.syncedAt; commit(); }}><Unlink aria-hidden />Desvincular</Button>
        </div>
      )}
      {others.map(data => (
        <div key={data.account} className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
          <span className="min-w-0 flex-1">Conta do jogo encontrada: <b>{data.account}</b> · {ago(data.at!)}</span>
          <Button size="sm" variant="outline" onClick={() => openDialog({ kind: 'preview', data })}>Usar dados</Button>
        </div>
      ))}
    </div>
  );
}

// ---- Start ----
function StartScreen() {
  return (
    <Panel title={<Heading sub="Os dados ficam só neste navegador.">Como você quer começar?</Heading>}>
      <div className="grid gap-3 md:grid-cols-2">
        <article className="grid content-start justify-items-start gap-2 rounded-xl border border-primary/40 bg-primary/5 p-4">
          <span className="rounded bg-primary px-1.5 text-[10px] font-bold text-primary-foreground uppercase">Recomendado</span>
          <h3 className="font-semibold">Importar do jogo</h3>
          <p className="text-sm text-muted-foreground">{EXPORT_HELP}</p>
          <Button onClick={() => openDialog({ kind: 'import' })}>Colar dados do jogo</Button>
        </article>
        <article className="grid content-start justify-items-start gap-2 rounded-xl border p-4">
          <h3 className="font-semibold">Preencher à mão</h3>
          <p className="text-sm text-muted-foreground">Informe o nível do treinador, o time e as insígnias que você já tem.</p>
          <Button variant="outline" onClick={() => { profileNow().starter = -1; commit(); openDialog({ kind: 'edit', zone: 'party', index: 0 }); }}>Montar meu time</Button>
        </article>
      </div>
      <div className="grid gap-0.5 pt-2"><h3 className="font-semibold">Começar do zero</h3><small className="text-xs text-muted-foreground">Escolha o inicial de Kanto</small></div>
      <div className="grid grid-cols-3 gap-2">
        {LEAGUE.starters.map(dex => (
          <button key={dex} type="button" onClick={() => pickStarter(dex)}
            className="grid justify-items-center gap-1.5 rounded-xl border bg-card p-3 transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            <Art dex={dex} size={64} />
            <b className="text-sm sm:text-base">{monName(dex)}</b>
            <span className="flex flex-wrap justify-center gap-1">{HUNT.species[dex].types.map(type => <TypeBadge key={type} type={type} />)}</span>
          </button>
        ))}
      </div>
    </Panel>
  );
}

// ---- Next step ----
function actionTitle(action: any, stage: Stage | undefined) {
  const name = monName(action.pokemon?.dex);
  switch (action.kind) {
    case 'fight': return 'Desafiar ' + titleCase(stage?.name ?? '');
    case 'moves': return 'Ajustar os golpes de ' + name;
    case 'lead': return 'Liderar com ' + name;
    case 'box': return 'Usar ' + name + ' do PC';
    case 'buy': return 'Comprar ' + name;
    case 'catch': return 'Capturar ' + name;
    case 'trainer': return 'Upar o treinador até Nv. ' + action.to;
    case 'candy': return 'Dar Doce Dourado a ' + name;
    default: return 'Upar ' + name + ' até Nv. ' + action.to;
  }
}

function Alternatives({ plan, next, open, label }: { plan: any; next: Stage | undefined; open?: boolean; label: string }) {
  if (!plan?.alternatives?.length) return null;
  return (
    <Folder label={label} open={open}>
      {plan.alternatives.map((action: any, index: number) => (
        <Line key={index} title={actionTitle(action, next)} sub={[duration(action.hours), pct(action.result.chance), action.price ? money(action.price) : '',
          action.kind === 'trainer' ? 'libera capturas de nível maior' : ''].filter(Boolean).join(' · ')} />
      ))}
    </Folder>
  );
}

function Metric({ value, label, level }: { value: ReactNode; label: string; level?: string }) {
  return (
    <div className="grid gap-0.5 rounded-lg bg-card/70 px-3 py-2">
      <strong className={cn('text-base font-bold tabular-nums sm:text-lg', level)}>{value}</strong>
      <small className="text-xs text-muted-foreground">{label}</small>
    </div>
  );
}

function NextStep({ profile, region, stages, sim, onStage }: { profile: Profile; region: Region; stages: Stage[]; sim: { out: Chances | null; pending: boolean }; onStage: (index: number) => void }) {
  const plan = sim.out?.plan;
  const next = nextStage(profile, region, stages);
  const result = plan?.best;
  const title = <Heading sub={next ? titleCase(next.name) : region.name}>Próximo passo</Heading>;
  const frame = 'border-primary/40 bg-primary/5';
  if (next && reached(profile, region) && plan?.stuck && plan.current && profile.party.length) {
    return (
      <Panel title={title} className={frame}>
        <p role="status" className="text-sm"><b>Nenhum passo curto aumenta a chance contra {titleCase(next.name)}.</b><br />
          <span className="text-muted-foreground">Chance atual: {pct(plan.current?.chance)}. Confira se o nível do treinador, os níveis e os golpes do time estão atualizados. O Time-alvo, em Seu time, mostra as capturas para a Liga.</span></p>
        <Alternatives plan={plan} next={next} open label="Opções mais próximas" />
      </Panel>
    );
  }
  if (!next || !reached(profile, region) || !result) {
    const message = !next ? 'Liga vencida ✓' : !reached(profile, region) ? 'Obtenha o Passe de ' + region.name + '.'
      : sim.pending && profile.party.length ? 'Calculando a rota…' : profile.party.length ? 'Confira o nível do treinador, os golpes e as hunts disponíveis.' : 'Adicione seu time para simular.';
    return <Panel title={title} className={frame}><p role="status" className="py-4 text-center text-sm text-muted-foreground">{message}</p></Panel>;
  }
  const mon = result.pokemon ?? { dex: next.ace.dex };
  const spot: HuntSpot | undefined = result.legs?.[0]?.hunt ?? result.capture?.hunt;
  const steps: any[] = [];
  for (const leg of result.legs ?? result.afterCapture ?? []) {
    const previous = steps.at(-1);
    if (previous?.hunt.id === leg.hunt.id) previous.to = leg.to;
    else steps.push({ ...leg });
  }
  const hint: ReactNode = spot ? spot.name + ' · ' + (REGIONS[spot.region] ?? spot.region) + (result.legs?.[0]?.share ? ' · Exp. Share' : '')
    : result.kind === 'moves' ? <MoveList names={result.pokemon.moves.map(moveName).filter(Boolean)} /> : '';
  const improves = result.result.chance !== plan.current?.chance;
  const progress = !improves && result.result.remaining < (plan.current?.remaining ?? 0);
  const winValue = improves ? pct(plan.current?.chance) + ' → ' + pct(result.result.chance)
    : progress ? decimal.format(plan.current.remaining) + ' → ' + decimal.format(result.result.remaining) : pct(result.result.chance);
  const notes = [
    result.legs?.some((leg: any) => leg.fallback) ? 'Treino inicial lento · mais de 2 golpes por abate' : '',
    result.newMoves ? 'Golpes no nível-alvo · ' + result.newMoves.map(moveName).join(' · ') : '',
    result.capture ? 'Captura Nv. ' + result.capture.level + ' · ≈ ' + integer.format(result.capture.throws) + ' bolas' + (result.to ? ' · depois treine até Nv. ' + result.to : '') : '',
    result.trainer > profile.trainer && result.kind !== 'trainer' ? 'Treinador previsto · Nv. ' + result.trainer : '',
  ].filter(Boolean);
  return (
    <Panel title={title} className={frame}>
      <div className="flex items-center gap-3">
        <Art dex={mon.dex} shiny={mon.shiny} size={56} />
        <div className="grid min-w-0 gap-0.5"><strong className="text-lg leading-tight">{actionTitle(result, next)}</strong><small className="text-sm text-muted-foreground">{hint}</small></div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Metric value={duration(result.hours)} label="Preparo" />
        <Metric value={winValue} label={progress ? 'Rivais de pé no fim' : next.index >= 8 ? 'Chance na Liga' : 'Chance contra o líder'}
          level={progress ? 'text-mid' : LEVEL_TEXT[chanceLevel(result.result.chance, profile.goal)]} />
        <Metric value={result.price ? money(result.price) : '—'} label="Custo estimado" />
      </div>
      {notes.length > 0 && <ul className="grid gap-0.5 text-xs text-muted-foreground">{notes.map(note => <li key={note}>{note}</li>)}</ul>}
      <div className="flex flex-wrap gap-2">
        {spot && (result.kind !== 'catch' || profile.party.length > 0) && <HuntLink href={huntHref(result.legs?.[0]?.share ?? (result.kind === 'catch' ? profile.party[0] : mon), profile, spot)} />}
        {(result.kind === 'catch' || result.kind === 'buy') && <Button size="sm" variant="outline" onClick={() => {
          if (!profile.wanted.some(entry => entry.dex === result.pokemon.dex && entry.kind === result.kind)) profile.wanted.push({ ...result.pokemon, kind: result.kind, price: result.price });
          commit();
          openDialog({ kind: 'collection', zone: 'wanted' });
        }}>Guardar plano</Button>}
        {result.kind === 'fight' && <Button size="sm" onClick={() => onStage(next.index)}>Ver confronto</Button>}
      </div>
      {(steps.length > 1 || result.afterCapture?.length > 0) && (
        <Folder label="Etapas de treino">{steps.map((leg, index) => <Line key={index} title={leg.hunt.name} sub={'Até Nv. ' + leg.to} />)}</Folder>
      )}
      <Alternatives plan={plan} next={next} label="Alternativas" />
    </Panel>
  );
}

// ---- Selected fight ----
function Detail({ profile, region, stages, stage, result, pending, detailRef }: {
  profile: Profile; region: Region; stages: Stage[]; stage: Stage; result: Evaluation | null | undefined; pending: boolean; detailRef: React.RefObject<HTMLElement | null>;
}) {
  const next = nextStage(profile, region, stages);
  const state = stepState(profile, region, stage, next);
  const squad = LEAGUE.teams[stage.variants[0]];
  const level = chanceLevel(result?.chance, profile.goal);
  const range = result?.spread && result.spread[0] !== result.spread[1] ? ' · ' + result.spread.map(pct).join('–') + ' entre variantes' : '';
  const rivals = stage.variants.length > 1 && stage.kind === 'champion' ? ' · ' + stage.variants.length + ' times possíveis' : '';
  const status = result ? (result.partial ? PARTIAL : 'Estimativa com o seu time') + range : pending && profile.party.length ? 'Calculando…' : 'Adicione um Pokémon apto';
  return (
    <section ref={detailRef} tabIndex={-1} aria-label="Confronto selecionado" className="grid min-w-0 scroll-mt-20 content-start gap-3 rounded-xl border bg-card p-4 outline-none">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Portrait stage={stage} size={56} />
          <div className="grid min-w-0 gap-0.5">
            <small className="text-xs text-muted-foreground">{stageTitle(stage) + (stage.city ? ' · ' + stage.city : '') + rivals}</small>
            <h2 className="text-lg font-bold">{titleCase(stage.name)}</h2>
          </div>
        </div>
        <div className="grid shrink-0 justify-items-end gap-1 text-right">
          <b className={cn('text-3xl leading-none font-extrabold tracking-tight tabular-nums', LEVEL_TEXT[level])}>{pct(result?.chance)}</b>
          <small className="text-xs text-muted-foreground">chance de vencer</small>
          <StatusPill state={state} />
          {!reached(profile, region) && <small className="text-xs text-muted-foreground">Passe necessário</small>}
        </div>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
        {squad.map((mon, index) => <MonCard key={index} dex={mon.dex} status={'Nv. ' + mon.lv} />)}
      </div>
      <small className="text-xs text-muted-foreground">{status}</small>
      <div className="flex flex-wrap gap-2">
        {state === 'next' && <Button size="sm" className="bg-ok text-white hover:bg-ok/90 dark:text-black" onClick={() => openDialog({ kind: 'win', stage })}><StepIcon state="won" className="text-current" />Marcar vitória</Button>}
        {(stage.kind === 'champion' || (state === 'next' && result && result.chance < profile.goal / 100)) && (
          <Button size="sm" variant="outline" onClick={() => showCaptures(stage)}>Ver capturas recomendadas</Button>
        )}
        {region.id === 'kanto' && stage.kind === 'champion' && <Button size="sm" variant="outline" onClick={() => openDialog({ kind: 'progress' })}>Escolher time do Blue</Button>}
      </div>
      <Folder label="Golpes do adversário">
        {squad.map((mon, index) => <Line key={index} title={monName(mon.dex) + ' · Nv. ' + mon.lv} sub={<MoveList names={mon.moves.map(moveName).filter(Boolean)} className="mt-0.5" />} />)}
      </Folder>
    </section>
  );
}

// From the Champion's card, show the captures for the Champion unless it is already the next hard fight.
let showCaptures = (_stage?: Stage) => { /* set by the page */ };

// ---- Journey (progress stepper) ----
function Journey({ profile, region, stages, selected, onStage }: { profile: Profile; region: Region; stages: Stage[]; selected: number; onStage: (index: number) => void }) {
  const next = nextStage(profile, region, stages);
  const summary = region.name + ' · ' + (profile.progress[region.id]?.won ? 'Liga vencida'
    : badgeCount(profile, region.id) + '/8 insígnias' + (next && reached(profile, region) ? ' · próximo: ' + titleCase(next.name) : ''));
  const step = (stage: Stage) => {
    const state = stepState(profile, region, stage, next);
    const label = titleCase(stage.name) + ' · ' + STEP_TEXT[state];
    return (
      <li key={stage.index} className="min-w-0">
        <button type="button" aria-pressed={stage.index === selected} aria-label={label} title={label} onClick={() => onStage(stage.index)}
          className={cn('relative grid w-full justify-items-center gap-1 rounded-lg border px-1 pt-2 pb-1.5 transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
            stage.index === selected ? 'border-primary bg-primary/10' : 'border-transparent', state === 'locked' && 'opacity-70')}>
          <span className="absolute top-1 right-1"><StepIcon state={state} /></span>
          <span className={cn(state === 'locked' && 'grayscale')}>{stage.kind === 'gym' ? <BadgeIcon region={region} stage={stage} size={28} /> : <Portrait stage={stage} size={28} />}</span>
          <span className={cn('max-w-full truncate text-[11px] font-semibold', STEP_COLOR[state] === 'text-muted-foreground' ? 'text-muted-foreground' : '')}>{titleCase(stage.name)}</span>
        </button>
      </li>
    );
  };
  return (
    <Panel title={<Heading sub={summary}>Jornada</Heading>} aside={(
      <>
        <div role="group" aria-label="Região" className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
          {LEAGUE.regions.map(item => {
            const open = reached(profile, item);
            const won = !!profile.progress[item.id]?.won;
            const state = won ? 'won' : open ? 'next' : 'locked';
            return (
              <button key={item.id} type="button" aria-pressed={item.id === region.id} onClick={() => { ui.region = item.id; ui.stage = null; commit(); }}
                aria-label={item.name + ' · ' + (won ? 'Liga vencida' : open ? badgeCount(profile, item.id) + '/8 insígnias' : 'bloqueada')}
                className={cn('inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold transition-colors',
                  item.id === region.id ? 'bg-card shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                {state !== 'next' && <StepIcon state={state} />}{item.name}
                {state === 'next' && <small className="text-xs font-normal text-muted-foreground tabular-nums">{badgeCount(profile, item.id)}/8</small>}
              </button>
            );
          })}
        </div>
        <Button size="sm" variant="ghost" onClick={() => openDialog({ kind: 'progress' })}>Editar progresso</Button>
      </>
    )}>
      <div className="grid gap-2 lg:grid-cols-[8fr_5fr]">
        <ol aria-label="Insígnias" className="grid grid-cols-4 gap-1 sm:grid-cols-8">{stages.slice(0, 8).map(step)}</ol>
        <ol aria-label="Elite dos Quatro e Campeão" className="grid grid-cols-5 gap-1 border-t pt-2 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-2">{stages.slice(8).map(step)}</ol>
      </div>
    </Panel>
  );
}

// ---- Team and chances ----
function Team({ profile, sim }: { profile: Profile; sim: { out: Chances | null } }) {
  const top = highest(profile);
  const plan = sim.out?.plan;
  const target: Mon[] = sim.out?.target ?? plan?.target ?? profile.party;
  const starter = profile.starter > 0 ? monName(profile.starter) : 'Inicial não informado';
  return (
    <Panel title={<Heading sub={'Treinador Nv. ' + profile.trainer + ' · ' + starter}>Seu time</Heading>} aside={(
      <>
        <Button size="sm" variant="outline" onClick={() => openDialog({ kind: 'collection', zone: 'box' })}>PC · {profile.box.length}</Button>
        <Button size="sm" variant="outline" onClick={() => openDialog({ kind: 'collection', zone: 'wanted' })}>Capturar ou comprar</Button>
      </>
    )}>
      {top > profile.trainer && (
        <div role="status" className="flex flex-wrap items-center gap-2 rounded-lg border border-mid/40 bg-mid/10 px-3 py-2 text-sm">
          <WarnIcon /><span className="min-w-0 flex-1">Há Pokémon acima do nível do treinador (Nv. {profile.trainer}). O guia deixa esses Pokémon fora das lutas.</span>
          <Button size="sm" variant="outline" onClick={() => { profile.trainer = Math.max(profile.trainer, top); commit(); }}>Subir treinador para Nv. {top}</Button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => {
          const mon = profile.party[index];
          // On a phone only the first free slot shows: five empty boxes would fill the screen.
          if (!mon) return <EmptySlot key={index} className={index > profile.party.length ? 'hidden sm:grid' : ''} onClick={() => openDialog({ kind: 'edit', zone: 'party', index: profile.party.length })} />;
          const above = mon.level > profile.trainer;
          return <MonCard key={index} dex={mon.dex} shiny={mon.shiny} lead={index === 0} warn={above} onClick={() => openDialog({ kind: 'edit', zone: 'party', index })}
            status={'Nv. ' + mon.level + (above ? ' · acima do treinador' : '')} />;
        })}
      </div>
      <Folder label="Time-alvo">
        {target.length ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {target.map((mon: any, index) => {
              const owned = mon.fromParty ?? profile.party.some(part => part.dex === mon.dex);
              const boxed = mon.fromBox ?? profile.box.some(part => part.dex === mon.dex);
              const when = mon.acquire?.badge && !profile.progress[mon.acquire.region]?.badges?.includes(mon.acquire.badge) ? 'Após ' + mon.acquire.badge + 'ª insígnia'
                : owned ? 'No time' : boxed ? 'No PC' : (mon.kind ?? mon.acquire?.kind) === 'buy' ? 'Comprar' : 'Capturar';
              return <MonCard key={index} dex={mon.dex} shiny={mon.shiny} status={'Nv. ' + mon.level + ' · ' + when} />;
            })}
          </div>
        ) : <p className="text-sm text-muted-foreground">Adicione Pokémon para planejar o time.</p>}
        {sim.out?.target && target.filter((mon: any) => mon.acquire?.kind === 'catch').map((mon: any, index) =>
          <Line key={index} title={monName(mon.plannedDex)} sub={mon.acquire.hunt} />)}
      </Folder>
    </Panel>
  );
}

function ChanceList({ profile, region, stages, sim, selected, onStage }: {
  profile: Profile; region: Region; stages: Stage[]; sim: { out: Chances | null; pending: boolean }; selected: number; onStage: (index: number) => void;
}) {
  const next = nextStage(profile, region, stages);
  const results = sim.out?.results ?? [];
  const row = (stage: Stage) => {
    const chance = results[stage.index]?.chance;
    const level = chanceLevel(chance, profile.goal);
    return (
      <button key={stage.index} type="button" aria-pressed={stage.index === selected} onClick={() => onStage(stage.index)}
        aria-label={titleCase(stage.name) + ' · ' + (chance == null ? 'sem estimativa' : pct(chance))}
        className={cn('grid grid-cols-[auto_minmax(0,7rem)_minmax(0,1fr)_3rem] items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-accent',
          stage.index === selected && 'bg-primary/10 ring-1 ring-primary/40')}>
        <Portrait stage={stage} size={26} />
        <b className="flex min-w-0 items-center gap-1 text-sm">{isStepWon(profile, region, stage) && <StepIcon state="won" />}<span className="truncate">{titleCase(stage.name)}</span></b>
        <Meter chance={chance} goal={profile.goal} level={level} />
        <b className={cn('text-right text-sm tabular-nums', LEVEL_TEXT[level])}>{pct(chance)}</b>
      </button>
    );
  };
  // Show the fights up to the next one; later ones stay one click away.
  const cut = next ? Math.max(next.index, selected) + 1 : stages.length;
  const later = stages.slice(cut);
  const series = sim.out?.series;
  return (
    <Panel title={<Heading sub={'AUTO · meta ' + profile.goal + '%'}>Chances por batalha</Heading>}>
      {(series || (sim.pending && profile.party.length > 0)) && (
        <p className="text-xs text-muted-foreground">{series ? <>Liga completa (Elite e Campeão em sequência) · <b className={LEVEL_TEXT[chanceLevel(series.chance, profile.goal)]}>{pct(series.chance)}</b>{series.partial ? '. ' + PARTIAL : ''}</> : 'Calculando a sequência da Liga…'}</p>
      )}
      <div className="grid gap-0.5">{stages.slice(0, cut).map(row)}</div>
      {later.length > 0 && <Folder label={later.length === 1 ? 'Ver a próxima luta' : 'Ver as próximas ' + later.length + ' lutas'}><div className="grid gap-0.5">{later.map(row)}</div></Folder>}
    </Panel>
  );
}

// ---- Captures ----
function advantage(trained: Mon, final: Stage) {
  const rivals = [...new Set(final.variants.flatMap(id => LEAGUE.teams[id].map(mon => mon.dex)))];
  let best: { move: { name: string; type: string }; dex: number; effect: number; score: number } | null = null;
  for (const key of trained.moves ?? []) {
    const move = LEAGUE.moves[key];
    if (!move?.power) continue;
    for (const dex of rivals) {
      const effect = effectiveness(move.type, HUNT.species[dex].types);
      if (effect < 2) continue;
      const score = effect * move.power * (move.accuracy ?? 100) / Math.max(1.2, move.cooldown ?? 0);
      if (!best || score > best.score) best = { move, dex, effect, score };
    }
  }
  return best;
}

function CaptureCard({ idea, data, profile, final, goal }: { idea: any; data: CaptureResult; profile: Profile; final: Stage; goal: string }) {
  const { caught, trained, capture, open, result, solo } = idea;
  const hunt: HuntSpot = capture.hunt;
  const place = hunt.name.split(' · ').slice(1).join(' · ') || hunt.name;
  const saved = profile.wanted.some(mon => mon.kind === 'catch' && mon.dex === caught.dex);
  const range = (before: Evaluation | null | undefined, after: Evaluation) => (before ? pct(before.chance) + ' → ' + pct(after.chance) : pct(after.chance));
  const label = goal === 'series' ? 'Liga inteira' : 'Contra ' + titleCase(final.name);
  const rivalCount = Math.max(...final.variants.map(id => LEAGUE.teams[id].length));
  const base = data.baselineChampion;
  const rivalProgress = base && idea.champion && idea.champion.chance === base.chance && (base.remaining - idea.champion.remaining) >= 0.05
    ? decimal.format(rivalCount - base.remaining) + ' → ' + decimal.format(rivalCount - idea.champion.remaining) : '';
  // Lead with the number that changes: the chance, else the knockouts, else what it does alone.
  const metrics: [string, string, string?][] = [];
  const chanceMoves = result && (!data.baseline || result.chance !== data.baseline.chance);
  if (chanceMoves) metrics.push([label, range(data.baseline, result), LEVEL_TEXT[chanceLevel(result.chance, profile.goal)]]);
  if (goal === 'series' && idea.champion && base?.chance !== idea.champion.chance) metrics.push(['Campeão', range(base, idea.champion)]);
  if (rivalProgress) metrics.push(['Nocautes contra ' + titleCase(final.name), rivalProgress]);
  if (!metrics.length) metrics.push(['Sozinho contra ' + titleCase(final.name), decimal.format(rivalCount - solo.remaining) + ' nocautes']);
  const steady = result && !chanceMoves ? label + ': chance continua em ' + pct(result.chance) : '';
  const ballEstimate = capture.minutes == null && LEAGUE.ballValues['ultra-ball']
    ? integer.format(Math.ceil(capture.price / LEAGUE.ballValues['ultra-ball'])) + ' Ultra Balls (ref.)' : integer.format(capture.throws) + ' bolas';
  const details = ['Captura · Nv. ' + caught.level, capture.minutes == null ? '' : duration(capture.minutes / 60) + ' de caça', '≈ ' + ballEstimate,
    trained.candy && trained.level > LEAGUE.maxLevel ? 'Requer 1 Doce Dourado' : ''].filter(Boolean);
  const edge = advantage(trained, final);
  return (
    <article className="grid content-start gap-2.5 rounded-xl border bg-card p-3">
      <div className="flex items-center gap-3">
        <Art dex={caught.dex} size={52} />
        <div className="grid min-w-0 gap-0.5">
          <h4 className="font-semibold">{monName(caught.dex)}</h4>
          <small className="text-xs text-muted-foreground">{(trained.dex !== caught.dex ? monName(trained.dex) + ' · ' : '') + 'Alvo Nv. ' + trained.level}</small>
        </div>
      </div>
      <div className="grid gap-0.5">
        <b className="text-sm">{place}</b>
        <small className={cn('inline-flex items-center gap-1 text-xs', open ? 'text-ok' : 'text-muted-foreground')}>
          <StepIcon state={open ? 'won' : 'locked'} className="text-current" />
          {(open ? 'Hunt aberta' : 'Após a ' + hunt.badge + 'ª insígnia de ' + (REGIONS[hunt.region] ?? hunt.region)) + (caught.level > profile.trainer ? ' · Usável no Nv. ' + caught.level : '')}
        </small>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2">
        {metrics.map(([name, value, level]) => (
          <div key={name} className="grid gap-0.5 rounded-lg bg-muted/60 px-2.5 py-1.5">
            <small className="text-xs text-muted-foreground">{name}</small><strong className={cn('tabular-nums', level)}>{value}</strong>
          </div>
        ))}
      </div>
      <small className="text-xs text-muted-foreground">{details.join(' · ')}</small>
      {(steady || idea.replaces) && <small className="text-xs text-muted-foreground">{[steady, idea.replaces ? 'Entra no lugar de ' + monName(idea.replaces) : ''].filter(Boolean).join(' · ')}</small>}
      {edge && <small className="flex flex-wrap items-center gap-1.5 text-xs"><TypeBadge type={edge.move.type} />{edge.move.name + ' · ' + edge.effect + '× contra ' + monName(edge.dex)}</small>}
      <div className="flex flex-wrap gap-2">
        {open && profile.party[0] && <HuntLink href={huntHref(profile.party[0], profile, hunt)} />}
        <Button size="sm" variant="outline" disabled={saved} onClick={() => {
          profile.wanted.push({ ...caught, kind: 'catch', price: capture.price, huntId: hunt.id });
          commit();
        }}>{saved ? 'Salvo ✓' : 'Guardar captura'}</Button>
      </div>
    </article>
  );
}

function Captures({ profile, region, stages, sim }: { profile: Profile; region: Region; stages: Stage[]; sim: { out: Chances | null } }) {
  const goal = ui.goal;
  const now = goal === 'next';
  const target = now ? captureTarget(profile, region, stages, sim.out?.results) : stages.at(-1);
  const captures = useCaptures(profile, region, stages, goal, ui.nowOnly, now ? target : null);
  const data = captures.out?.value ?? null;
  let message = '';
  if (!reached(profile, region)) message = 'As capturas de ' + region.name + ' aparecem após obter o passe.';
  else if (now && !nextStage(profile, region, stages)) message = 'Liga de ' + region.name + ' vencida. Escolha Campeão ou Liga inteira para reforçar o time.';
  else if (now && target === undefined) message = 'Calculando as chances do seu time…';
  else if (now && !target) message = 'Seu time já chega à meta de ' + profile.goal + '% em todas as lutas que faltam em ' + region.name + '. Para reforçar o time, escolha Campeão ou Liga inteira.';
  else if (!data) message = 'Comparando espécies, evoluções e locais de captura…';
  else if (!data.ideas.length) message = now ? 'Nenhuma captura nas hunts abertas melhora a luta contra ' + titleCase(target!.name) + '. Veja o próximo passo acima ou escolha Campeão para ver as hunts até a Liga.'
    : 'Nenhuma captura nova nas hunts deste filtro. Confira os acessos ou veja as opções até a Liga.';
  else if (now) message = 'Cada captura entra no seu time atual, treinada até o Nv. ' + data.trainer + ' do treinador. Só hunts que você já pode visitar.'
    + (data.ideas.some(idea => (idea.result?.chance ?? 0) >= profile.goal / 100) ? '' : ' Nenhuma chega sozinha à meta de ' + profile.goal + '%: combine com o próximo passo acima, e cada insígnia nova abre outras hunts.');
  else message = 'Cada captura é comparada com o seu time projetado para a Liga, com o treinador no Nv. ' + data.trainer + ' (projeção do guia, não o seu nível atual).';
  const select = (label: string, value: string, items: [string, string][], change: (value: string) => void) => (
    <label className="grid gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <Select value={value} onValueChange={change}>
        <SelectTrigger className="h-9 w-44" aria-label={label}><SelectValue /></SelectTrigger>
        <SelectContent>{items.map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}</SelectContent>
      </Select>
    </label>
  );
  return (
    <Panel id="league-captures" title={<Heading>Capturas recomendadas</Heading>} aside={target ? (
      <span className="flex items-center gap-2 text-sm"><small className="text-xs text-muted-foreground">{now ? 'Para vencer' : 'Objetivo'}</small>
        <Portrait stage={target} size={28} /><b>{titleCase(target.name)}</b></span>
    ) : null}>
      <div className="flex flex-wrap gap-3">
        {select('Objetivo', goal, [['next', 'Próxima luta difícil'], ['champion', 'Campeão'], ['series', 'Liga inteira']], value => { ui.goal = value as typeof ui.goal; commit(); })}
        {!now && select('Hunts', String(ui.nowOnly), [['false', 'Até a Liga'], ['true', 'Disponíveis agora']], value => { ui.nowOnly = value === 'true'; commit(); })}
      </div>
      <p role="status" className="text-sm text-muted-foreground">{message}</p>
      {target && data && data.ideas.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.ideas.map((idea, index) => <CaptureCard key={index} idea={idea} data={data} profile={profile} final={target} goal={goal} />)}
        </div>
      )}
    </Panel>
  );
}

// ---- Page ----
function Main({ profile }: { profile: Profile }) {
  if (!ui.region) ui.region = defaultRegion(profile);
  const region = currentRegion();
  const stages = stagesOf(profile, region);
  const next = nextStage(profile, region, stages);
  if (ui.stage === null) ui.stage = next?.index ?? 12;
  const selected = ui.stage;
  const sim = useChances(profile, region, stages);
  const detail = useRef<HTMLElement>(null);
  // Selecting a fight from far away (the trail, the list, "Ver confronto") brings its panel into view.
  const pick = (index: number) => {
    ui.stage = index;
    commit();
    requestAnimationFrame(() => {
      const element = detail.current;
      if (!element) return;
      const box = element.getBoundingClientRect();
      const head = document.querySelector('header');
      const top = head && /sticky|fixed/.test(getComputedStyle(head).position) ? head.offsetHeight : 0;
      if (box.top < top || box.top >= innerHeight - 120) {
        scrollTo({ top: scrollY + box.top - top - 12, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      }
      element.focus({ preventScroll: true });
    });
  };
  showCaptures = stage => {
    if (stage?.kind === 'champion' && ui.goal === 'next' && captureTarget(profile, region, stages, sim.out?.results)?.index !== stage.index) { ui.goal = 'champion'; commit(); }
    requestAnimationFrame(() => document.getElementById('league-captures')?.scrollIntoView({ block: 'start' }));
  };
  const stage = stages[selected];
  return (
    <>
      {!reached(profile, region) && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-mid/40 bg-mid/10 px-3 py-2 text-sm">
          <StepIcon state="locked" />Você ainda não tem o Passe de {region.name}. Veja os confrontos; o plano de treino aparece quando a região estiver disponível.
        </p>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div aria-live="polite"><NextStep profile={profile} region={region} stages={stages} sim={sim} onStage={pick} /></div>
        {stage && <Detail profile={profile} region={region} stages={stages} stage={stage} result={sim.out?.results[selected]} pending={sim.pending} detailRef={detail} />}
      </div>
      <Journey profile={profile} region={region} stages={stages} selected={selected} onStage={pick} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Team profile={profile} sim={sim} />
        <ChanceList profile={profile} region={region} stages={stages} sim={sim} selected={selected} onStage={pick} />
      </div>
      <Captures profile={profile} region={region} stages={stages} sim={sim} />
      <LeagueDialogs dialog={ui.dialog} planned={ui.dialog?.kind === 'win' && next?.index === ui.dialog.stage.index ? sim.out?.plan?.best ?? null : null} />
    </>
  );
}

export function LeaguePage({ query }: { query: string }) {
  useLeague();
  useEffect(startSync, []);
  const lastQuery = useRef('');
  useEffect(() => {
    if (query && query !== lastQuery.current) readHash(query);
    lastQuery.current = query;
  }, [query]);
  const profile = profileNow();
  const fresh = !profile.starter && !profile.party.length && !Object.keys(profile.progress).length;
  return (
    <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-4 px-4 py-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageTitle help={<HelpButton help={LIST.help.league} />}>Guia da Liga</PageTitle>
        <Toolbar />
      </div>
      <SyncBar profile={profile} />
      {fresh ? <><StartScreen /><LeagueDialogs dialog={ui.dialog} planned={null} /></> : <Main profile={profile} />}
    </div>
  );
}
