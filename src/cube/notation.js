import { ALL_TURNS } from './types.js';

export function parseMove(token) {
  const clean = String(token).trim();
  const match = clean.match(/^([UDLRFBMES])('|2)?$/);
  if (!match) {
    throw new Error(`Invalid move notation: "${token}"`);
  }
  const face = match[1];
  const suffix = match[2];
  const amount = suffix === "'" ? -1 : suffix === '2' ? 2 : 1;
  return { face, amount };
}

export function parseSequence(text) {
  const trimmed = String(text).trim();
  if (!trimmed) return [];
  return trimmed.split(/\s+/).map(parseMove);
}

export function formatMove(move) {
  if (!ALL_TURNS.includes(move.face)) {
    throw new Error(`Invalid face in move: ${move.face}`);
  }
  if (move.amount === 1) return move.face;
  if (move.amount === -1) return `${move.face}'`;
  if (move.amount === 2) return `${move.face}2`;
  throw new Error(`Invalid move amount: ${move.amount}`);
}

export function formatSequence(moves) {
  return moves.map(formatMove).join(' ');
}

export function invertMove(move) {
  return {
    face: move.face,
    amount: move.amount === 2 ? 2 : -move.amount,
  };
}

export function invertSequence(moves) {
  return [...moves].reverse().map(invertMove);
}
