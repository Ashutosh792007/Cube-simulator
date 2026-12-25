import { ALL_TURNS } from './types.js';

// Turn text like "R", "U'", or "F2" into an object like { face: 'R', amount: 1 }
export function parseMove(text) {
  const clean = String(text).trim();
  const face = clean[0];
  const extra = clean.slice(1);

  if (!ALL_TURNS.includes(face)) {
    throw new Error('Invalid move: ' + text);
  }

  if (extra === '') return { face: face, amount: 1 };
  if (extra === "'") return { face: face, amount: -1 };
  if (extra === '2') return { face: face, amount: 2 };

  throw new Error('Invalid move: ' + text);
}

// Turn a string like "R U R' F2" into an array of move objects
export function parseSequence(text) {
  const clean = String(text).trim();
  if (clean === '') return [];

  const parts = clean.split(/\s+/);
  const moves = [];
  for (let i = 0; i < parts.length; i++) {
    moves.push(parseMove(parts[i]));
  }
  return moves;
}

// Turn a move object back into text like "R'" or "U2"
export function formatMove(move) {
  if (!ALL_TURNS.includes(move.face)) {
    throw new Error('Invalid face: ' + move.face);
  }
  if (move.amount === 1) return move.face;
  if (move.amount === -1) return move.face + "'";
  if (move.amount === 2) return move.face + '2';

  throw new Error('Invalid amount: ' + move.amount);
}

// Turn a list of move objects into readable text
export function formatSequence(moves) {
  const labels = [];
  for (let i = 0; i < moves.length; i++) {
    labels.push(formatMove(moves[i]));
  }
  return labels.join(' ');
}

// Return the opposite of one move (double turn stays double)
export function invertMove(move) {
  if (move.amount === 2) {
    return { face: move.face, amount: 2 };
  }
  return { face: move.face, amount: -move.amount };
}

// Return the moves needed to undo a whole sequence
export function invertSequence(moves) {
  const result = [];
  for (let i = moves.length - 1; i >= 0; i--) {
    result.push(invertMove(moves[i]));
  }
  return result;
}
