import { decimal, integer } from '@/lib/format';
import type { MoveRow } from '../tierlist/data';

// Texts of a move, the same as tierlist.html (shapeText, damageText, originText in build-tierlist-page.mjs).
export const seconds = (value: number) => decimal.format(value) + ' s';
export const percent = (value: number) => Math.round(value * 100) + '%';
const steps = (value: number) => value + (value === 1 ? ' passo' : ' passos');

/** Shape and size in words: "Cone de 4 passos à frente", "Área de raio 1 a até 6 passos". */
export function shapeText(move: MoveRow) {
  switch (move.shape) {
    case 'cone': return 'Cone de ' + steps(move.radius || move.range || 1) + ' à frente';
    case 'circle': case 'field': return (move.shape === 'field' ? 'Campo' : 'Círculo') + ' de raio ' + (move.radius || 1) + ' em volta do usuário';
    case 'area': return 'Área de raio ' + (move.radius || 1) + ' a até ' + steps(move.range || 1);
    case 'leap': return 'Salto de até ' + steps(move.range || 1) + ', área de raio ' + (move.radius || 1) + ' onde cai';
    case 'beam': return 'Feixe de ' + steps(move.range || 1) + ' em linha reta';
    case 'projectile': return 'Projétil até ' + steps(move.range || 1);
    case 'dash': return 'Investida de até ' + steps(move.range || 1);
    case 'homing': return 'Segue o alvo até ' + steps(move.range || 1);
    case 'melee': return 'Corpo a corpo';
    case 'rampage': return 'Fúria: vários golpes corpo a corpo seguidos';
    case 'self': return 'No próprio Pokémon';
    default: return move.shape;
  }
}
/** "90", "25×3", "fixo", "varia" or "—" for status moves. */
export function damageText(move: MoveRow) {
  if (move.category === 'status') return '—';
  if (move.fixed) return 'fixo';
  if (move.variable || !move.power) return 'varia';
  return move.hits > 1 ? move.power + '×' + decimal.format(move.hits) : String(move.power);
}
/** "nível (12 espécies) + HM". */
export function originText(move: MoveRow) {
  return [move.learn ? 'nível (' + integer.format(move.learn) + (move.learn === 1 ? ' espécie' : ' espécies') + ')' : '', move.machine || ''].filter(Boolean).join(' + ');
}
