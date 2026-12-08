import { TypeBadge } from '@/components/type-badge';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { integer } from '@/lib/format';
import { TYPES, TYPE_NAMES } from '@/lib/pokemon';
import { iconUrl } from '@/lib/sprites';
import { cn } from '@/lib/utils';
import { BOSSES, LIST, typeMultiplier } from './data';

/** "Contra qual chefe?": three groups (BOSS, Invasão, Gigantamax) and one button per boss; "Todos" = neutral target. */
export function BossPicker({ group, boss, onGroup, onBoss }: { group: string; boss: string; onGroup: (group: string) => void; onBoss: (boss: string) => void }) {
  const current = LIST.bossGroups.find(item => item.key === group) ?? LIST.bossGroups[0];
  const picked = BOSSES.get(boss);
  const item = picked && current.items.find(entry => entry.id === picked.id);
  const weak = picked ? TYPES.map(type => [type, typeMultiplier(type, picked.types)] as const).filter(([, mult]) => mult >= 2).sort((a, b) => b[1] - a[1]) : [];
  return (
    <section className="grid gap-3 rounded-xl border bg-card p-3" aria-labelledby="boss-title">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id="boss-title" className="font-semibold">Contra qual chefe?</h2>
        <ToggleGroup type="single" variant="outline" size="sm" value={current.key} onValueChange={value => value && onGroup(value)} aria-label="Tipo de luta">
          {LIST.bossGroups.map(entry => (
            <ToggleGroupItem key={entry.key} value={entry.key} className="px-3 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">{entry.name}</ToggleGroupItem>
          ))}
        </ToggleGroup>
        <span className="text-xs text-muted-foreground">{current.lead}</span>
      </div>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Chefe">
        <BossButton on={!item} onClick={() => onBoss('')} title="Todos" small="alvo neutro" />
        {current.items.map(entry => {
          const data = BOSSES.get(entry.id)!;
          return (
            <BossButton key={entry.id} on={item?.id === entry.id} onClick={() => onBoss(entry.id)} icon={iconUrl(data.dex)} title={data.name}
              small={entry.level ? 'Nv. ' + integer.format(entry.level) : data.types.map(type => TYPE_NAMES[type]).join('/')} />
          );
        })}
      </div>
      {picked && item && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-3 text-sm">
          <span className="flex items-center gap-1.5 font-semibold">
            <img src={iconUrl(picked.dex)} alt="" width={40} height={30} className="pixel" />
            {picked.name}{current.key === 'gmax' ? ' Gigantamax' : ''}{item.level ? ' · Nv. ' + integer.format(item.level) : ''}
            {picked.types.map(type => <TypeBadge key={type} type={type} />)}
          </span>
          {item.hp ? <span><span className="text-muted-foreground">Vida </span><b className="tabular-nums">{integer.format(item.hp)}</b></span> : null}
          <span className="flex flex-wrap items-center gap-1"><span className="text-muted-foreground">Fraco a</span>
            {weak.length ? weak.map(([type, mult]) => <TypeBadge key={type} type={type}>{TYPE_NAMES[type]}{mult > 2 ? ' ' + mult + '×' : ''}</TypeBadge>) : 'nada'}</span>
          <span><span className="text-muted-foreground">Def </span><b>{picked.def}</b><span className="text-muted-foreground"> · Def. Esp. </span><b>{picked.spd}</b>
            <span className="text-muted-foreground"> → {picked.def === picked.spd ? 'iguais' : picked.def < picked.spd ? 'golpes físicos rendem mais' : 'golpes especiais rendem mais'}</span></span>
        </div>
      )}
    </section>
  );
}

function BossButton({ on, onClick, icon, title, small }: { on: boolean; onClick: () => void; icon?: string; title: string; small: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={cn('flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-left transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring',
        on && 'border-primary bg-primary/10')}>
      {icon && <img src={icon} alt="" width={40} height={30} className="pixel" loading="lazy" />}
      <span className="grid leading-tight"><b className="text-xs">{title}</b><small className="text-[11px] text-muted-foreground">{small}</small></span>
    </button>
  );
}
