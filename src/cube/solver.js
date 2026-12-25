import { invertSequence } from './notation.js';
import { OPPOSITE_FACE } from './types.js';

/**
 * Simplifies a sequence of moves by merging consecutive turns on the same face
 * and removing moves that cancel out (e.g., R R' -> empty, R R -> R2, R R2 -> R').
 */
export function simplifyMoves(moves) {
  const stack = [];

  for (const move of moves) {
    const q = move.amount === 1 ? 1 : move.amount === 2 ? 2 : 3;
    const top = stack[stack.length - 1];

    if (top && top.face === move.face) {
      const topQ = top.amount === 1 ? 1 : top.amount === 2 ? 2 : 3;
      const sum = (topQ + q) % 4;
      stack.pop();
      if (sum !== 0) {
        stack.push({ face: move.face, amount: sum === 3 ? -1 : sum });
      }
    } else if (
      stack.length >= 2 &&
      stack[stack.length - 2].face === move.face &&
      OPPOSITE_FACE[move.face] === top.face
    ) {
      // Commuting opposite faces (e.g., R L R' -> L)
      const prev2 = stack[stack.length - 2];
      const p2Q = prev2.amount === 1 ? 1 : prev2.amount === 2 ? 2 : 3;
      const sum = (p2Q + q) % 4;
      const middle = stack.pop();
      stack.pop();
      if (sum !== 0) {
        stack.push({ face: move.face, amount: sum === 3 ? -1 : sum });
      }
      stack.push(middle);
    } else {
      stack.push({ face: move.face, amount: move.amount });
    }
  }

  return stack;
}

/**
 * Produces an exact, guaranteed legal move sequence that returns the cube to
 * the solved state from its committed move history (with redundant turns simplified).
 */
export function solveFromHistory(history) {
  const simplified = simplifyMoves(history);
  return invertSequence(simplified);
}
