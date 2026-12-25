import test from 'node:test';
import assert from 'node:assert/strict';

import { FACES } from '../src/cube/types.js';
import {
  applyMove2,
  applyMoves2,
  createSolvedCube2,
  generateScramble2,
  getLayerCubies2,
  isSolved2,
  validateCube2State,
} from '../src/cube/cube2.js';
import { invertMove, invertSequence } from '../src/cube/notation.js';
import { solveFromHistory } from '../src/cube/solver.js';

function statesEqual(a, b) {
  const mapA = new Map(a.cubies.map((c) => [c.id, c]));
  for (const cb of b.cubies) {
    const ca = mapA.get(cb.id);
    if (!ca) return false;
    if (ca.position.join(',') !== cb.position.join(',')) return false;
    if (JSON.stringify(ca.stickers) !== JSON.stringify(cb.stickers)) return false;
  }
  return true;
}

test('2x2 cube starts solved with 8 cubies and 4 stickers per color', () => {
  const cube = createSolvedCube2();
  assert.equal(cube.cubies.length, 8);
  assert.equal(isSolved2(cube), true);
  assert.deepEqual(validateCube2State(cube), { valid: true, reason: null });
});

test('2x2 each face turn moves only 4 cubies and preserves invariants', () => {
  const solved = createSolvedCube2();
  for (const face of FACES) {
    const layer = getLayerCubies2(solved, face);
    assert.equal(layer.length, 4);
    const next = applyMove2(solved, { face, amount: 1 });
    assert.equal(isSolved2(next), false);
    assert.deepEqual(validateCube2State(next), { valid: true, reason: null });
  }
});

test('2x2 inverse, 4x quarter turn, and 2x double turn restore exact state', () => {
  const solved = createSolvedCube2();
  for (const face of FACES) {
    for (const amount of [1, -1, 2]) {
      const m = { face, amount };
      assert.equal(statesEqual(applyMoves2(solved, [m, invertMove(m)]), solved), true);
    }
    assert.equal(
      statesEqual(
        applyMoves2(solved, [
          { face, amount: 1 },
          { face, amount: 1 },
          { face, amount: 1 },
          { face, amount: 1 },
        ]),
        solved
      ),
      true
    );
    assert.equal(
      statesEqual(
        applyMoves2(solved, [
          { face, amount: 2 },
          { face, amount: 2 },
        ]),
        solved
      ),
      true
    );
  }
});

test('2x2 scramble and solver restore solved state across 150 random moves', () => {
  const solved = createSolvedCube2();
  const seq = generateScramble2(150);
  const scrambled = applyMoves2(solved, seq);
  assert.deepEqual(validateCube2State(scrambled), { valid: true, reason: null });
  const restored = applyMoves2(scrambled, invertSequence(seq));
  assert.equal(statesEqual(restored, solved), true);
  assert.equal(isSolved2(restored), true);

  const solvedViaHelper = applyMoves2(scrambled, solveFromHistory(seq));
  assert.equal(isSolved2(solvedViaHelper), true);
});
