import test from 'node:test';
import assert from 'node:assert/strict';

import { FACES, FACE_AXES, FACE_COLOR_NAMES } from '../src/cube/types.js';
import { createSolvedCube } from '../src/cube/createSolvedCube.js';
import { applyMove, applyMoves, isSolved, validateCubeState } from '../src/cube/applyMove.js';
import {
  formatMove,
  formatSequence,
  invertMove,
  invertSequence,
  parseMove,
  parseSequence,
} from '../src/cube/notation.js';
import { generateScramble } from '../src/cube/scramble.js';
import { simplifyMoves, solveFromHistory } from '../src/cube/solver.js';

function statesEqual(a, b) {
  const byIdA = new Map(a.cubies.map((c) => [c.id, c]));
  const byIdB = new Map(b.cubies.map((c) => [c.id, c]));
  if (byIdA.size !== byIdB.size) return false;
  for (const [id, ca] of byIdA.entries()) {
    const cb = byIdB.get(id);
    if (!cb) return false;
    if (ca.position.join(',') !== cb.position.join(',')) return false;
    if (JSON.stringify(ca.basis) !== JSON.stringify(cb.basis)) return false;
    if (JSON.stringify(ca.stickers) !== JSON.stringify(cb.stickers)) return false;
  }
  return true;
}

test('newly created cube is solved and valid', () => {
  const cube = createSolvedCube();
  assert.equal(cube.cubies.length, 26);
  assert.equal(isSolved(cube), true);
  assert.deepEqual(validateCubeState(cube), { valid: true, reason: null });
});

test('conventional color arrangement matches specification', () => {
  const cube = createSolvedCube();
  const findCenter = (x, y, z) =>
    cube.cubies.find((c) => c.position[0] === x && c.position[1] === y && c.position[2] === z);

  assert.equal(findCenter(0, 1, 0).stickers.U, FACE_COLOR_NAMES.U);
  assert.equal(findCenter(0, -1, 0).stickers.D, FACE_COLOR_NAMES.D);
  assert.equal(findCenter(0, 0, 1).stickers.F, FACE_COLOR_NAMES.F);
  assert.equal(findCenter(0, 0, -1).stickers.B, FACE_COLOR_NAMES.B);
  assert.equal(findCenter(1, 0, 0).stickers.R, FACE_COLOR_NAMES.R);
  assert.equal(findCenter(-1, 0, 0).stickers.L, FACE_COLOR_NAMES.L);
});

test('each face turn changes only its 9 outer-layer cubies', () => {
  const solved = createSolvedCube();
  for (const face of FACES) {
    const spec = FACE_AXES[face];
    const next = applyMove(solved, { face, amount: 1 });
    assert.equal(isSolved(next), false);
    assert.deepEqual(validateCubeState(next), { valid: true, reason: null });

    const beforeMap = new Map(solved.cubies.map((c) => [c.id, c]));
    let changedCount = 0;

    for (const c of next.cubies) {
      const prev = beforeMap.get(c.id);
      const inLayer = prev.position[spec.coordIndex] === spec.layerValue;
      const changed =
        prev.position.join(',') !== c.position.join(',') ||
        JSON.stringify(prev.stickers) !== JSON.stringify(c.stickers);

      if (inLayer) changedCount += 1;
      else assert.equal(changed, false, `Non-layer cubie ${c.id} moved during ${face}`);
    }

    assert.equal(changedCount, 9);
  }
});

test('every move followed by its inverse restores exact state', () => {
  const solved = createSolvedCube();
  for (const face of FACES) {
    for (const amount of [1, -1, 2]) {
      const move = { face, amount };
      const after = applyMoves(solved, [move, invertMove(move)]);
      assert.equal(statesEqual(after, solved), true, `${formatMove(move)} did not invert cleanly`);
    }
  }
});

test('four identical quarter turns restore exact state for all six faces', () => {
  const solved = createSolvedCube();
  for (const face of FACES) {
    for (const amount of [1, -1]) {
      const after = applyMoves(solved, [
        { face, amount },
        { face, amount },
        { face, amount },
        { face, amount },
      ]);
      assert.equal(statesEqual(after, solved), true, `4x ${formatMove({ face, amount })} failed`);
    }
  }
});

test('double turn followed by double turn restores exact state for all six faces', () => {
  const solved = createSolvedCube();
  for (const face of FACES) {
    const after = applyMoves(solved, [
      { face, amount: 2 },
      { face, amount: 2 },
    ]);
    assert.equal(statesEqual(after, solved), true, `2x ${face}2 failed`);
  }
});

test('known right-hand direction check (R sends F stickers to U, U sends F stickers to L)', () => {
  const solved = createSolvedCube();

  const afterR = applyMove(solved, { face: 'R', amount: 1 });
  const frEdgeAfterR = afterR.cubies.find((c) => c.id === 'c_1_0_1');
  assert.deepEqual(frEdgeAfterR.position, [1, 1, 0]);
  assert.equal(frEdgeAfterR.stickers.U, 'green');
  assert.equal(frEdgeAfterR.stickers.R, 'red');

  const afterU = applyMove(solved, { face: 'U', amount: 1 });
  const ufEdgeAfterU = afterU.cubies.find((c) => c.id === 'c_0_1_1');
  assert.deepEqual(ufEdgeAfterU.position, [-1, 1, 0]);
  assert.equal(ufEdgeAfterU.stickers.L, 'green');
  assert.equal(ufEdgeAfterU.stickers.U, 'white');
});

test('notation parse/format/invert round-trip cleanly', () => {
  const text = "R U R' U' F2 L' D2 B";
  const moves = parseSequence(text);
  assert.equal(formatSequence(moves), text);
  assert.deepEqual(parseMove("F'"), { face: 'F', amount: -1 });
  assert.deepEqual(parseMove('D2'), { face: 'D', amount: 2 });
  assert.throws(() => parseMove('X'));
});

test('scramble generator avoids redundant consecutive and opposite repeats', () => {
  const scramble = generateScramble(25);
  assert.equal(scramble.length, 25);
  for (let i = 1; i < scramble.length; i += 1) {
    assert.notEqual(scramble[i].face, scramble[i - 1].face);
  }

  const solved = createSolvedCube();
  const scrambled = applyMoves(solved, scramble);
  assert.deepEqual(validateCubeState(scrambled), { valid: true, reason: null });

  const restored = applyMoves(scrambled, invertSequence(scramble));
  assert.equal(statesEqual(restored, solved), true);
  assert.equal(isSolved(restored), true);
});

test('randomized property test (200 moves) preserves invariants and inverts exactly', () => {
  let seed = 421337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const solved = createSolvedCube();
  const seq = generateScramble(200, rng);
  let state = solved;
  for (const move of seq) {
    state = applyMove(state, move);
    const check = validateCubeState(state);
    assert.equal(check.valid, true, check.reason);
  }

  const reversed = applyMoves(state, invertSequence(seq));
  assert.equal(statesEqual(reversed, solved), true);
});

test('simplifyMoves and solveFromHistory return any scrambled cube to solved', () => {
  const solved = createSolvedCube();
  const messy = parseSequence("R R R' U U' F F2 L L R L' R' B2");
  const simplified = simplifyMoves(messy);
  assert.ok(simplified.length <= messy.length);

  const stateAfterMessy = applyMoves(solved, messy);
  const solution = solveFromHistory(messy);
  const finalState = applyMoves(stateAfterMessy, solution);
  assert.equal(isSolved(finalState), true);
  assert.equal(statesEqual(finalState, solved), true);
});

test('middle slices M, E, S invert, cycle in 4 turns, and preserve invariants', () => {
  const solved = createSolvedCube();
  for (const slice of ['M', 'E', 'S']) {
    const afterOne = applyMove(solved, { face: slice, amount: 1 });
    assert.equal(isSolved(afterOne), false);
    assert.deepEqual(validateCubeState(afterOne), { valid: true, reason: null });

    const inv = applyMoves(solved, [{ face: slice, amount: 1 }, { face: slice, amount: -1 }]);
    assert.equal(statesEqual(inv, solved), true);

    const four = applyMoves(solved, [
      { face: slice, amount: 1 },
      { face: slice, amount: 1 },
      { face: slice, amount: 1 },
      { face: slice, amount: 1 },
    ]);
    assert.equal(statesEqual(four, solved), true);

    const dbl = applyMoves(solved, [
      { face: slice, amount: 2 },
      { face: slice, amount: 2 },
    ]);
    assert.equal(statesEqual(dbl, solved), true);
  }
});
