import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, FlaskConical } from 'lucide-react';
import { ActiveFilterChips, EmptyState, LabeledSelect, SearchInput, type FilterChip } from '@/components/form-controls';
import { HelpButton, PageTitle } from '@/components/help-block';
import { TIER_BG } from '@/components/tier-badge';
import { buttonVariants } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { decimal, integer, searchKey } from '@/lib/format';
import { ROLES, TYPE_NAMES, typeNames } from '@/lib/pokemon';
import type { ListMode } from '@/lib/router';
import { readStorage, writeStorage } from '@/lib/storage';
import { cn } from '@/lib/utils';
import { BossPicker } from '../tierlist/BossPicker';
import { LIST, MODE_NAMES, TIERS, type MoveSet } from '../tierlist/data';
import { LIST_ICONS } from '../tierlist/icons';
import { TypeMenu, type Category } from '../tierlist/Toolbar';
import { SINNOH, SINNOH_HELP, bestSinnohAgainst, pickSinnohBuild, type SinnohEntry } from './data';
import { SinnohCard } from './SinnohCard';
import { SinnohSheet } from './SinnohSheet';

const STORE = 'pafk-sinnoh-preview';
const MODES: ListMode[] = ['general', 'pve', 'boss', 'pvp'];

type Origin = 'all' | 'evos' | 'new';
interface SinnohFilters {
  query: string; types: string[]; vs: string[]; clan: string; origin: Origin; role: string;
  category: Category; moveSet: MoveSet; bossGroup: string; boss: string;
}
const DEFAULT_FILTERS: SinnohFilters = {
  query: '', types: [], vs: [], clan: 'all', origin: 'all', role: 'all',
  category: 'normal', moveSet: 'base', bossGroup: 'boss', boss: '',
};
const CATEGORY_NAMES: Record<Category, string> = { normal: 'Espécies normais', special: 'Lendários e Megas', all: 'Todas' };
const ORIGIN_NAMES: Record<Origin, string> = { all: 'Todas as origens', evos: 'Evoluções de Gen 1–3', new: 'Linhas novas de Sinnoh' };

function loadFilters(): SinnohFilters {
  return { ...DEFAULT_FILTERS, ...readStorage<Partial<SinnohFilters>>(STORE, {}), query: '', types: [], vs: [] };
}

export function SinnohPage({ mode }: { mode: ListMode }) {
  const [filters, setFilters] = useState(loadFilters);
  const [open, setOpen] = useState<SinnohEntry | null>(null);
  useEffect(() => {
    const { query: _q, types: _t, vs: _v, ...kept } = filters;
    writeStorage(STORE, kept);
  }, [filters]);

  const set = <K extends keyof SinnohFilters>(key: K, value: SinnohFilters[K]) =>
    setFilters(current => ({ ...current, [key]: value }));
  const deferred = useDeferredValue(filters);
  const bossId = mode === 'boss' && LIST.bossGroups.find(g => g.key === deferred.bossGroup)?.items.some(i => i.id === deferred.boss)
    ? deferred.boss : '';

  const score = (entry: SinnohEntry) =>
    mode === 'general' ? (deferred.moveSet === 'tm' ? entry.tm : entry).general : pickSinnohBuild(entry, mode, deferred.moveSet, bossId);

  const list = useMemo(() => {
    const query = searchKey(deferred.query.trim());
    const clanTypes = deferred.clan !== 'all' ? LIST.clans[deferred.clan]?.types : undefined;
    return SINNOH.entries.filter(entry => {
      const special = entry.mega || entry.legendary;
      if (deferred.category === 'normal' && special) return false;
      if (deferred.category === 'special' && !special) return false;
      if (deferred.origin === 'evos' && !entry.evolvesFrom) return false;
      if (deferred.origin === 'new' && entry.evolvesFrom) return false;
      if (deferred.role !== 'all' && score(entry).role !== deferred.role) return false;
      if (deferred.types.length && !entry.types.some(t => deferred.types.includes(t))) return false;
      if (clanTypes && !entry.types.some(t => clanTypes.includes(t))) return false;
      if (deferred.vs.length && bestSinnohAgainst(entry, deferred.vs, mode, deferred.moveSet, bossId) < 2) return false;
      if (query) {
        const matchSelf = searchKey(entry.name).includes(query);
        const matchPrevo = entry.evolvesFrom && searchKey(entry.evolvesFrom.name).includes(query);
        if (!matchSelf && !matchPrevo) return false;
      }
      return true;
    }).sort((a, b) => score(b).score - score(a).score || a.name.localeCompare(b.name, 'pt-BR'));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deferred, mode, bossId]);

  if (!SINNOH.active) {
    return (
      <div className="mx-auto grid max-w-[1400px] gap-4 px-4 py-8">
        <div className="grid justify-items-start gap-3 rounded-xl border bg-card p-6">
          <h1 className="text-xl font-extrabold">Sinnoh já está na tier list oficial</h1>
          <p className="text-sm text-muted-foreground">
            A prévia hipotética foi desativada porque os dados reais da Poképédia já incluem a região de Sinnoh.
          </p>
          <a href="#tier/general" className={buttonVariants({ size: 'sm' })}>
            <ArrowLeft className="size-4" aria-hidden />Ir para a Tier list oficial
          </a>
        </div>
      </div>
    );
  }

  const allThresholds = deferred.moveSet === 'tm' ? LIST.tmThresholds : LIST.thresholds;
  const thresholds = mode === 'boss' && bossId ? allThresholds.bossVs[bossId] : allThresholds[mode];

  const chips: FilterChip[] = [];
  if (filters.query.trim()) chips.push({ key: 'q', label: 'Busca: ' + filters.query.trim(), remove: () => set('query', '') });
  for (const type of filters.types) chips.push({ key: 't' + type, label: TYPE_NAMES[type], type, remove: () => set('types', filters.types.filter(o => o !== type)) });
  if (filters.vs.length) chips.push({ key: 'vs', label: 'Forte contra ' + typeNames(filters.vs), remove: () => set('vs', []) });
  if (filters.clan !== 'all') {
    const clan = LIST.clans[filters.clan];
    chips.push({ key: 'clan', label: clan.name + ' (' + clan.types.map(t => TYPE_NAMES[t] ?? t).join(', ') + ')', remove: () => set('clan', 'all') });
  }
  if (filters.origin !== 'all') chips.push({ key: 'origin', label: ORIGIN_NAMES[filters.origin], remove: () => set('origin', 'all') });
  if (filters.role !== 'all') chips.push({ key: 'role', label: ROLES[filters.role], remove: () => set('role', 'all') });
  if (filters.category !== 'normal') chips.push({ key: 'cat', label: CATEGORY_NAMES[filters.category], remove: () => set('category', 'normal') });

  const reset = () => setFilters(current => ({
    ...DEFAULT_FILTERS, moveSet: current.moveSet, bossGroup: current.bossGroup, boss: current.boss,
  }));

  return (
    <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-4 px-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle help={<HelpButton help={SINNOH_HELP} />}
          extra={
            <span className="inline-flex items-center gap-2 text-sm text-muted-foreground tabular-nums">
              <span className="rounded-md border border-amber-500/50 bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-amber-800 uppercase dark:text-amber-300">
                Hipotético
              </span>
              {integer.format(list.length)} Pokémon
            </span>
          }>
          Previsão Sinnoh
        </PageTitle>
        <nav aria-label="Listas da previsão" className="flex max-w-full overflow-x-auto rounded-lg border bg-card p-1 [scrollbar-width:none]">
          {MODES.map(key => {
            const Icon = key === 'general' ? null : LIST_ICONS[key];
            return (
              <a key={key} href={'#sinnoh/' + key} aria-current={key === mode ? 'page' : undefined}
                className={cn('inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-semibold whitespace-nowrap',
                  key === mode ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground')}>
                {Icon && <Icon className="size-4" aria-hidden />}{MODE_NAMES[key]}
              </a>
            );
          })}
        </nav>
      </div>

      {/* Persistent warning banner (NN/g Visibility of System Status + Cloudscape Preview Banner):
          clearly separates speculative Gen 4 forecasts from live Poképédia rankings. */}
      <div role="note" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/45 bg-amber-500/10 px-4 py-3 text-sm">
        <div className="flex items-start gap-2.5">
          <FlaskConical className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden />
          <p className="text-amber-950 dark:text-amber-100">
            <b>Previsão hipotética (Gen 4).</b> Stats, tipos e golpes vêm dos jogos originais (Diamond/Pearl/Platinum), simulados na mesma régua S–D da tier list atual; golpes com selo <b>Est.</b> têm forma e recarga estimadas. Quando Sinnoh sair no pokeAFK, esta aba será substituída pelos dados reais.
          </p>
        </div>
        <a href="#tier/general" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'shrink-0 border-amber-600/40 bg-background/80')}>
          <ArrowLeft className="size-3.5" aria-hidden />Ver tier list oficial
        </a>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2">
        <SearchInput label="Buscar Pokémon ou pré-evolução" value={filters.query} onChange={v => set('query', v)} className="sm:max-w-64" />
        <TypeMenu label="Tipo" title="Tipo do Pokémon" hint="Mostra quem tem algum dos tipos marcados." value={filters.types} onChange={v => set('types', v)} />
        <TypeMenu label="Forte contra" title="Forte contra" max={2} value={filters.vs} onChange={v => set('vs', v)}
          hint="Quem tem golpe de dano previsto que bate 2× ou mais." />
        <LabeledSelect label="Clã" value={filters.clan} onChange={v => set('clan', v)}
          options={[['all', 'Todos os clãs'], ...Object.entries(LIST.clans).map(([id, clan]): [string, string] => [id, clan.name])]} />
        <LabeledSelect label="Origem" value={filters.origin} onChange={v => set('origin', v as Origin)} options={Object.entries(ORIGIN_NAMES)} />
        <LabeledSelect label="Perfil" value={filters.role} onChange={v => set('role', v)} options={[['all', 'Todos os perfis'], ...Object.entries(ROLES)]} />
        <LabeledSelect label="Categoria" value={filters.category} onChange={v => set('category', v as Category)} options={Object.entries(CATEGORY_NAMES)} />
        <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
          <span className="text-xs font-medium text-muted-foreground" id="sinnoh-moveset-label">Golpes</span>
          <ToggleGroup type="single" variant="outline" value={filters.moveSet}
            onValueChange={v => v && set('moveSet', v as MoveSet)} aria-labelledby="sinnoh-moveset-label">
            <ToggleGroupItem value="base" className="px-3 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">Sem TMs</ToggleGroupItem>
            <ToggleGroupItem value="tm" className="px-3 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">Com TMs</ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      <ActiveFilterChips chips={chips} onClear={reset} />

      {mode === 'boss' && (
        <BossPicker group={filters.bossGroup} boss={filters.boss}
          onGroup={group => setFilters(current => ({
            ...current, bossGroup: group,
            boss: LIST.bossGroups.find(item => item.key === group)?.items.some(item => item.id === current.boss) ? current.boss : '',
          }))}
          onBoss={boss => set('boss', boss)} />
      )}

      {filters.moveSet === 'tm' && (
        <p className="rounded-lg border border-emerald-600/30 bg-emerald-600/10 px-3 py-2 text-sm">
          <b>Previsão com TMs.</b> Inclui também TMs raras já existentes e TMs previstas da Gen 4 (selo verde). O selo “sem TMs” mostra a tier sem TMs quando ela muda.
        </p>
      )}

      {list.length === 0 ? (
        <EmptyState message="Nenhum Pokémon de Sinnoh com esses filtros." onAction={reset} />
      ) : TIERS.map(tier => {
        const members = list.filter(entry => score(entry).tier === tier);
        if (!members.length) return null;
        return (
          <section key={tier} aria-labelledby={'sinnoh-tier-' + tier} className="grid gap-2 md:grid-cols-[76px_minmax(0,1fr)] md:gap-3">
            <div className={cn('max-md:contents md:rounded-xl', TIER_BG[tier])}>
              <h2 id={'sinnoh-tier-' + tier} className={cn('sticky top-0 z-10 flex items-baseline gap-2 rounded-lg px-3 py-1.5 text-tier-ink shadow-sm',
                'md:top-[calc(var(--head-h,0px)+0.5rem)] md:grid md:justify-items-center md:gap-0.5 md:bg-transparent md:px-1 md:py-3 md:text-center md:shadow-none', TIER_BG[tier])}>
                <span className="text-2xl leading-none font-black md:text-4xl">{tier}</span>
                <span className="text-xs font-semibold tabular-nums">
                  {tier === 'D' ? 'abaixo de ' + decimal.format(thresholds.C) : 'nota ' + decimal.format(thresholds[tier]) + '+'}
                </span>
                <span className="ml-auto text-xs tabular-nums opacity-75 md:ml-0">{integer.format(members.length)} Pokémon</span>
              </h2>
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-2">
              {members.map(entry => (
                <SinnohCard key={entry.id} entry={entry} mode={mode} moveSet={deferred.moveSet}
                  bossId={bossId} vs={deferred.vs} onOpen={() => setOpen(entry)} />
              ))}
            </div>
          </section>
        );
      })}

      <SinnohSheet entry={open} mode={mode} moveSet={deferred.moveSet} bossId={bossId} onClose={() => setOpen(null)} />
    </div>
  );
}
