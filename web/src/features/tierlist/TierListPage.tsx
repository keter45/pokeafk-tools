import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { HelpButton, PageTitle } from '@/components/help-block';
import { EmptyState } from '@/components/form-controls';
import { NewTag } from '@/components/move-chip';
import { TIER_BG } from '@/components/tier-badge';
import { decimal, integer, searchKey } from '@/lib/format';
import type { ListMode } from '@/lib/router';
import { readStorage, writeStorage } from '@/lib/storage';
import { cn } from '@/lib/utils';
import { BossPicker } from './BossPicker';
import { DetailSheet } from './DetailSheet';
import { EntryCard } from './EntryCard';
import { AppliedFilters, DEFAULT_LIST_FILTERS, ListToolbar, type ListFilters } from './Toolbar';
import { LIST, MODE_NAMES, NEW_DAYS, TIERS, bestAgainst, newMovesOf, pickBuild, type Entry } from './data';
import { LIST_ICONS } from './icons';

const STORE = 'pafk-beta-tier';
const MODES: ListMode[] = ['general', 'pve', 'boss', 'pvp'];

function loadFilters(): ListFilters {
  return { ...DEFAULT_LIST_FILTERS, ...readStorage<Partial<ListFilters>>(STORE, {}), query: '', types: [], vs: [] };
}

export function TierListPage({ mode }: { mode: ListMode }) {
  const [filters, setFilters] = useState(loadFilters);
  const [open, setOpen] = useState<Entry | null>(null);
  useEffect(() => {
    const { query: _q, types: _t, vs: _v, ...kept } = filters;
    writeStorage(STORE, kept);
  }, [filters]);
  const set = <K extends keyof ListFilters>(key: K, value: ListFilters[K]) => setFilters(current => ({ ...current, [key]: value }));
  const deferred = useDeferredValue(filters);
  const bossId = mode === 'boss' && LIST.bossGroups.find(group => group.key === deferred.bossGroup)?.items.some(item => item.id === deferred.boss) ? deferred.boss : '';

  const score = (entry: Entry) => (mode === 'general' ? (deferred.moveSet === 'tm' ? entry.tm : entry).general : pickBuild(entry, mode, deferred.moveSet, bossId));
  const list = useMemo(() => {
    const query = searchKey(deferred.query.trim());
    const clanTypes = deferred.clan !== 'all' ? LIST.clans[deferred.clan]?.types : undefined;
    return LIST.entries.filter(entry => {
      const special = entry.mega || entry.legendary;
      if (deferred.category === 'normal' && special) return false;
      if (deferred.category === 'special' && !special) return false;
      if (deferred.role !== 'all' && score(entry).role !== deferred.role) return false;
      if (deferred.types.length && !entry.types.some(type => deferred.types.includes(type))) return false;
      if (clanTypes && !entry.types.some(type => clanTypes.includes(type))) return false;
      if (deferred.region !== 'all' && !entry.regions.includes(deferred.region)) return false;
      if (deferred.vs.length && bestAgainst(entry, deferred.vs, mode, deferred.moveSet, bossId) < 2) return false;
      return !query || searchKey(entry.name).includes(query);
    }).sort((a, b) => score(b).score - score(a).score || a.name.localeCompare(b.name, 'pt-BR'));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deferred, mode, bossId]);
  const hasNew = list.some(entry => (mode === 'general' ? (['pve', 'boss', 'pvp'] as const) : [mode])
    .some(key => Object.keys(newMovesOf(entry, key, deferred.moveSet, bossId)).length > 0));
  const all = deferred.moveSet === 'tm' ? LIST.tmThresholds : LIST.thresholds;
  const thresholds = mode === 'boss' && bossId ? all.bossVs[bossId] : all[mode];

  return (
    <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-4 px-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle help={<HelpButton help={LIST.help[mode]} />}
          extra={<span className="text-sm text-muted-foreground tabular-nums">{integer.format(list.length)} Pokémon</span>}>Tier list</PageTitle>
        <nav aria-label="Listas" className="flex max-w-full overflow-x-auto rounded-lg border bg-card p-1 [scrollbar-width:none]">
          {MODES.map(key => {
            const Icon = key === 'general' ? null : LIST_ICONS[key];
            return (
              <a key={key} href={'#tier/' + key} aria-current={key === mode ? 'page' : undefined}
                className={cn('inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-semibold whitespace-nowrap',
                  key === mode ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground')}>
                {Icon && <Icon className="size-4" aria-hidden />}{MODE_NAMES[key]}
              </a>
            );
          })}
        </nav>
      </div>
      <ListToolbar filters={filters} set={set} />
      <AppliedFilters filters={filters} set={set} reset={() => setFilters(current => ({ ...DEFAULT_LIST_FILTERS, moveSet: current.moveSet, bossGroup: current.bossGroup, boss: current.boss }))} />
      {mode === 'boss' && (
        <BossPicker group={filters.bossGroup} boss={filters.boss}
          onGroup={group => setFilters(current => ({ ...current, bossGroup: group,
            boss: LIST.bossGroups.find(item => item.key === group)?.items.some(item => item.id === current.boss) ? current.boss : '' }))}
          onBoss={boss => set('boss', boss)} />
      )}
      {filters.moveSet === 'tm' && (
        <p className="rounded-lg border border-emerald-600/30 bg-emerald-600/10 px-3 py-2 text-sm">
          <b>Lista com TMs.</b> Inclui também as TMs raras da TM Box e da Sinnoh TM Box (selo verde). HMs (azul) e Mini TMs da Mini TM Box (verde-azulado) já entram na lista “Sem TMs”. O selo “sem TMs” mostra a tier original quando ela muda.
        </p>
      )}
      {hasNew && (
        <p className="text-sm text-muted-foreground">
          <NewTag className="mr-1.5 inline-block align-[0.1em]" />{mode === 'general' ? 'Lista com golpe novo no moveset' : 'Golpe que entrou no moveset'} nos últimos {NEW_DAYS} dias, nas tiers S e A.
        </p>
      )}
      {list.length === 0 ? (
        <EmptyState message="Nenhum Pokémon com esses filtros." onAction={() => setFilters(current => ({ ...DEFAULT_LIST_FILTERS, moveSet: current.moveSet }))} />
      ) : TIERS.map(tier => {
        const members = list.filter(entry => score(entry).tier === tier);
        if (!members.length) return null;
        return (
          <section key={tier} aria-labelledby={'tier-' + tier} className="grid gap-2 md:grid-cols-[76px_minmax(0,1fr)] md:gap-3">
            {/* The tier bar (DESIGN.md "Letra da tier sempre visível"): a column on the tier color beside the cards, with
                the letter held at the top while the row scrolls; on phones a colored band that sticks above them. */}
            <div className={cn('max-md:contents md:rounded-xl', TIER_BG[tier])}>
              <h2 id={'tier-' + tier} className={cn('sticky top-0 z-10 flex items-baseline gap-2 rounded-lg px-3 py-1.5 text-tier-ink shadow-sm',
                'md:top-[calc(var(--head-h,0px)+0.5rem)] md:grid md:justify-items-center md:gap-0.5 md:bg-transparent md:px-1 md:py-3 md:text-center md:shadow-none', TIER_BG[tier])}>
                <span className="text-2xl leading-none font-black md:text-4xl">{tier}</span>
                <span className="text-xs font-semibold tabular-nums">{tier === 'D' ? 'abaixo de ' + decimal.format(thresholds.C) : 'nota ' + decimal.format(thresholds[tier]) + '+'}</span>
                <span className="ml-auto text-xs tabular-nums opacity-75 md:ml-0">{integer.format(members.length)} Pokémon</span>
              </h2>
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-2">
              {members.map(entry => (
                <EntryCard key={entry.id} entry={entry} mode={mode} moveSet={deferred.moveSet} bossId={bossId} vs={deferred.vs} onOpen={() => setOpen(entry)} />
              ))}
            </div>
          </section>
        );
      })}
      <DetailSheet entry={open} mode={mode} moveSet={deferred.moveSet} bossId={bossId} onClose={() => setOpen(null)} />
    </div>
  );
}
