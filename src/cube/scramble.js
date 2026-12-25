import { FACES, OPPOSITE_FACE } from './types.js';

const AMOUNTS = [1, -1, 2];

// Make a random list of legal moves to scramble the cube
// Skips repeating the same face twice in a row (or patterns like R L R)
export function generateScramble(length = 22, randomFn = Math.random) {
  const moves = [];

  for (let i = 0; i < length; i++) {
    const last = moves[i - 1];
    const secondLast = moves[i - 2];
    const options = [];

    for (let j = 0; j < FACES.length; j++) {
      const face = FACES[j];
      if (last && face === last.face) continue;
      if (last && secondLast && face === secondLast.face && OPPOSITE_FACE[face] === last.face) {
        continue;
      }
      options.push(face);
    }

    const face = options[Math.floor(randomFn() * options.length)];
    const amount = AMOUNTS[Math.floor(randomFn() * AMOUNTS.length)];
    moves.push({ face: face, amount: amount });
  }

  return moves;
}
