import { Fragment } from 'react';
import { MoveChip } from '@/components/move-chip';
import { LIST } from '@/features/tierlist/data';
import { cn } from '@/lib/utils';

// Every move of the game by name (any case), for the chips inside running text.
const BY_NAME = new Map(LIST.moves.map(move => [move.name.toLowerCase(), move]));
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Longest names first, so "Hi Jump Kick" wins over "Jump Kick". The match keeps the case of the game (Surf,
// not "surf"), so Portuguese words never turn into chips.
const NAMES = [...BY_NAME.values()].map(move => move.name).sort((a, b) => b.length - a.length).map(escape).join('|');
// A move name, or a value worth the bold weight: a level, a number with its unit.
const TOKENS = new RegExp(`(?<![\\w-])(${NAMES})(?![\\w-])|(Nv\\. \\d+|₽?\\d+(?:[.,]\\d+)*(?: ?%| s\\b| h\\b|×)?)`, 'g');

/** A move on its type color, small enough to sit in a line of text (DESIGN.md "Golpe sempre como chip"). */
export function InlineMove({ name, onOpen }: { name: string; onOpen?: (name: string) => void }) {
  const move = BY_NAME.get(name.toLowerCase());
  const chip = <MoveChip name={move?.name ?? name} type={move?.type} className="inline-flex h-5 max-w-full px-1.5 align-[-0.3em] text-[11px]" />;
  if (!onOpen) return chip;
  return (
    <button type="button" onClick={() => onOpen(move?.name ?? name)} aria-label={'Detalhes de ' + (move?.name ?? name)}
      className="inline rounded-md align-baseline outline-none hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring">{chip}</button>
  );
}

/**
 * Text of the model with every move name as a chip and the numbers in bold (pedido do usuário, 2026-12-08:
 * "sempre que usarmos o nome de um golpe, vamos colocar o chip"). The rest keeps the color of the parent.
 */
export function MoveText({ text, onOpen, strong = 'font-semibold text-foreground' }: {
  text: string; onOpen?: (name: string) => void; strong?: string;
}) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(TOKENS)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(match[1]
      ? <InlineMove key={match.index} name={match[1]} onOpen={onOpen} />
      : <b key={match.index} className={cn('tabular-nums', strong)}>{match[2]}</b>);
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts.map((part, index) => <Fragment key={index}>{part}</Fragment>)}</>;
}

/** A list of moves as chips, for places that used to join the names with commas. */
export function MoveList({ names, onOpen, className }: { names: string[]; onOpen?: (name: string) => void; className?: string }) {
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-1 align-middle', className)}>
      {names.map(name => <InlineMove key={name} name={name} onOpen={onOpen} />)}
    </span>
  );
}
