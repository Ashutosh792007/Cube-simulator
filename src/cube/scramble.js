import { FACES, OPPOSITE_FACE } from './types.js';

const AMOUNTS = [1, -1, 2];

/**
 * Generates a legal random scramble sequence.
 * Avoids consecutive turns on the same face and redundant opposite-face repeats
 * (such as R L R).
 */
export function generateScramble(length = 22, rng = Math.random) {
  const moves = [];

  for (let i = 0; i < length; i += 1) {
    const prev = moves[i - 1];
    const prev2 = moves[i - 2];

    const candidates = FACES.filter((face) => {
      if (prev && face === prev.face) return false;
      if (prev && prev2 && face === prev2.face && OPPOSITE_FACE[face] === prev.face) {
        return false;
      }
      return true;
    });

    const face = candidates[Math.floor(rng() * candidates.length)];
    const amount = AMOUNTS[Math.floor(rng() * AMOUNTS.length)];
    moves.push({ face, amount });
  }

  return moves;
}
