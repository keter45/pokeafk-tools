import { FlaskConical } from 'lucide-react';
import type { ReactNode } from 'react';
import { TierBadge } from '@/components/tier-badge';
import { TypeBadge } from '@/components/type-badge';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { decimal, integer } from '@/lib/format';
import { CATEGORIES, KINDS, machineBadgeClass } from '@/lib/pokemon';
import { iconUrl } from '@/lib/sprites';
import type { MoveSet } from '../tierlist/data';
import { LIST, MOVES, type MoveRow } from '../tierlist/data';
import { damageText, originText, percent, seconds, shapeText } from './text';

const MODES = [['pve', 'Hunt'], ['boss', 'Boss'], ['pvp', 'Competitivo']] as const;

/** Letter and note of a move (100 = the best move of the game for that use). */
export function MoveScore({ tier, value }: { tier: MoveRow['huntTier']; value: number | null }) {
  if (!tier || value === null) return <span className="text-muted-foreground">—</span>;
  return <span className="inline-flex items-center gap-1.5 tabular-nums"><TierBadge tier={tier} />{decimal.format(value)}</span>;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-3 sm:grid-cols-[8.5rem_1fr] border-b py-2 text-sm last:border-b-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

/** Which recommended movesets use it, best score first (the list without or with TMs). */
function Users({ move, moveSet }: { move: MoveRow; moveSet: MoveSet }) {
  return (
    <div className="grid gap-3">
      {MODES.map(([mode, label]) => {
        const lists = (entry: (typeof LIST.entries)[number]) => (moveSet === 'tm' ? entry.tm : entry)[mode];
        const users = LIST.entries.filter(entry => lists(entry).moves.includes(move.name)).sort((a, b) => lists(b).score - lists(a).score);
        return (
          <section key={mode} className="grid gap-1.5">
            <h3 className="text-sm font-semibold">{label} <span className="font-normal text-muted-foreground tabular-nums">· {integer.format(users.length)} {users.length === 1 ? 'moveset' : 'movesets'}</span></h3>
            {users.length ? (
              <ul className="flex flex-wrap gap-1">
                {users.slice(0, 16).map(entry => (
                  <li key={entry.id} className="inline-flex items-center gap-1 rounded-full bg-muted py-0.5 pr-2 pl-0.5 text-xs font-medium">
                    <img src={iconUrl(entry.id)} alt="" width={28} height={21} loading="lazy" className="pixel -my-0.5" />
                    {entry.name}
                    <TierBadge tier={lists(entry).tier} className="h-4 min-w-4 px-1 text-[10px]" />
                  </li>
                ))}
                {users.length > 16 && <li className="self-center px-1 text-xs text-muted-foreground">e mais {users.length - 16}</li>}
              </ul>
            ) : <p className="text-xs text-muted-foreground">Nenhum moveset recomendado usa.</p>}
          </section>
        );
      })}
    </div>
  );
}

export function MoveDialog({ name, moveSet, onClose, extraMoves }: {
  name: string | null; moveSet: MoveSet; onClose: () => void; extraMoves?: Map<string, MoveRow & { estimated?: boolean }>;
}) {
  const move = name ? (MOVES.get(name) ?? extraMoves?.get(name)) : undefined;
  const isEstimated = Boolean((move as (MoveRow & { estimated?: boolean }) | undefined)?.estimated);
  return (
    <Dialog open={!!move} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        {move && (
          <>
            <DialogHeader className="text-left">
              <DialogTitle className="flex flex-wrap items-center gap-2 text-xl">
                {move.name}
                {isEstimated && (
                  <Badge variant="outline" className="gap-1 border-amber-500/50 bg-amber-500/10 text-xs font-semibold text-amber-700 dark:text-amber-300">
                    <FlaskConical className="size-3" aria-hidden />Previsto (Gen 4)
                  </Badge>
                )}
              </DialogTitle>
              <div className="flex flex-wrap gap-1">
                <TypeBadge type={move.type} />
                <Badge variant="secondary">{CATEGORIES[move.category] ?? move.category}</Badge>
                {move.kind !== 'damage' && <Badge variant="outline">{KINDS[move.kind] ?? move.kind}</Badge>}
                {move.machine && <Badge className={machineBadgeClass(move.machine)}>{move.machine}</Badge>}
              </div>
              <DialogDescription className="text-left text-foreground">
                {move.desc || (move.category === 'status' ? shapeText(move) + '.' : 'Só causa dano, sem efeito extra.')}
              </DialogDescription>
            </DialogHeader>
            {isEstimated && (
              <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                <b>Golpe ainda não existe no pokeAFK.</b> Poder, tipo e categoria vêm da Gen 4; recarga, forma, preparo e alcance foram estimados a partir de golpes equivalentes já presentes no jogo.
              </p>
            )}
            {move.category !== 'status' && !isEstimated && (
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Para caçar</p><p className="text-lg font-bold"><MoveScore tier={move.huntTier} value={move.hunt} /></p></div>
                <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">No PvP</p><p className="text-lg font-bold"><MoveScore tier={move.pvpTier} value={move.pvp} /></p></div>
              </div>
            )}
            <dl>
              <Fact label="Poder">{damageText(move)}</Fact>
              <Fact label="Precisão">{move.accuracy ? move.accuracy + '%' : 'sempre acerta'}</Fact>
              {move.cooldown ? <Fact label="Recarga">{seconds(move.cooldown)}</Fact> : null}
              <Fact label="Preparo">{move.cast ? seconds(move.cast) : 'sai na hora'}</Fact>
              <Fact label="Forma">{shapeText(move)}</Fact>
              {move.category !== 'status' && (
                <>
                  <Fact label="Área">{move.tiles} {move.tiles === 1 ? 'quadrado' : 'quadrados'} · na caça acerta {decimal.format(move.targets)} do bando de 3 (dano total {percent(move.huntMult)})</Fact>
                  <Fact label="Desvio no PvP">{move.dodge ? percent(move.dodge) + ' de chance de o alvo sair a tempo' : 'não dá para desviar'}</Fact>
                  {move.dps ? <Fact label="Poder por segundo">{decimal.format(move.dps)}</Fact> : null}
                </>
              )}
              <Fact label="Origem">{isEstimated ? 'Gen 4 (previsão de Sinnoh)' : (originText(move) || '—')}</Fact>
            </dl>
            {!isEstimated && (
              <div className="grid gap-2 rounded-lg bg-muted/40 p-3">
                <p className="text-sm font-semibold">Nos movesets recomendados {moveSet === 'tm' ? '(com TMs)' : '(sem TMs)'}</p>
                <Users move={move} moveSet={moveSet} />
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
