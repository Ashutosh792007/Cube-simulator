import { invertSequence } from './notation.js';
import { OPPOSITE_FACE } from './types.js';

// Turn amount into quarter turns (1, 2, or 3) so they are easy to add
function toTurns(amount) {
  if (amount === 1) return 1;
  if (amount === 2) return 2;
  return 3;
}

// Convert quarter turns (1, 2, or 3) back to move amount (1, 2, or -1)
function fromTurns(turns) {
  if (turns === 3) return -1;
  return turns;
}

// Combine moves that cancel out (like R then R', or R then R -> R2)
export function simplifyMoves(moves) {
  const clean = [];

  for (let i = 0; i < moves.length; i++) {
    const move = moves[i];
    const turns = toTurns(move.amount);
    const last = clean[clean.length - 1];
    const prev = clean[clean.length - 2];

    if (last && last.face === move.face) {
      // Same face right next to each other: combine them
      const total = (toTurns(last.amount) + turns) % 4;
      clean.pop();
      if (total !== 0) {
        clean.push({ face: move.face, amount: fromTurns(total) });
      }
    } else if (prev && prev.face === move.face && OPPOSITE_FACE[move.face] === last.face) {
      // Opposite face in between (like R L R'): combine the two R moves
      const total = (toTurns(prev.amount) + turns) % 4;
      const middle = clean.pop();
      clean.pop();
      if (total !== 0) {
        clean.push({ face: move.face, amount: fromTurns(total) });
      }
      clean.push(middle);
    } else {
      clean.push({ face: move.face, amount: move.amount });
    }
  }

  return clean;
}

// Solve the cube by reversing and simplifying the move history
export function solveFromHistory(history) {
  const shortMoves = simplifyMoves(history);
  return invertSequence(shortMoves);
}
