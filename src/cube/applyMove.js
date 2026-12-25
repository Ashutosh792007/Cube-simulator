import { FACE_AXES, FACE_COLOR_NAMES, FACES } from './types.js';
import { rotateBasis, rotateStickers, rotateVec } from './rotations.js';

/**
 * Returns the IDs (or objects) of the 9 cubies currently in a face's outer layer.
 */
export function getLayerCubies(state, face) {
  const spec = FACE_AXES[face];
  if (!spec) throw new Error(`Unknown face: ${face}`);
  return state.cubies.filter((c) => c.position[spec.coordIndex] === spec.layerValue);
}

/**
 * Pure, immutable move application using exact integer coordinates & orientations.
 */
export function applyMove(state, move) {
  const { face, amount } = move;
  const spec = FACE_AXES[face];
  if (!spec) throw new Error(`Unknown face: ${face}`);

  const cubies = state.cubies.map((cubie) => {
    const inLayer = cubie.position[spec.coordIndex] === spec.layerValue;
    if (!inLayer) {
      return {
        ...cubie,
        position: [...cubie.position],
        homePosition: [...cubie.homePosition],
        basis: cubie.basis.map((v) => [...v]),
        stickers: { ...cubie.stickers },
      };
    }

    return {
      ...cubie,
      position: rotateVec(cubie.position, face, amount),
      homePosition: [...cubie.homePosition],
      basis: rotateBasis(cubie.basis, face, amount),
      stickers: rotateStickers(cubie.stickers, face, amount),
    };
  });

  return { cubies };
}

export function applyMoves(state, moves) {
  return moves.reduce((acc, move) => applyMove(acc, move), state);
}

/**
 * True when all 9 outward stickers on each of the 6 faces share one solid color
 * (supports solved cubes rotated by middle-slice turns M, E, S).
 */
export function isSolved(state) {
  const faceColor = { U: null, D: null, F: null, B: null, R: null, L: null };
  for (const cubie of state.cubies) {
    const [x, y, z] = cubie.position;
    const checks = [];
    if (x === 1) checks.push(['R', cubie.stickers.R]);
    if (x === -1) checks.push(['L', cubie.stickers.L]);
    if (y === 1) checks.push(['U', cubie.stickers.U]);
    if (y === -1) checks.push(['D', cubie.stickers.D]);
    if (z === 1) checks.push(['F', cubie.stickers.F]);
    if (z === -1) checks.push(['B', cubie.stickers.B]);

    for (const [f, color] of checks) {
      if (faceColor[f] === null) faceColor[f] = color;
      else if (faceColor[f] !== color) return false;
    }
  }
  return true;
}

/**
 * Validates invariants: 26 cubies, unique positions, valid coordinates,
 * and exactly 9 stickers per color.
 */
export function validateCubeState(state) {
  if (!state || !Array.isArray(state.cubies) || state.cubies.length !== 26) {
    return { valid: false, reason: 'Cube must contain exactly 26 cubies.' };
  }

  const posSet = new Set();
  const idSet = new Set();
  const colorCounts = { white: 0, yellow: 0, green: 0, blue: 0, red: 0, orange: 0 };

  for (const c of state.cubies) {
    if (idSet.has(c.id)) {
      return { valid: false, reason: `Duplicate cubie id: ${c.id}` };
    }
    idSet.add(c.id);

    const [x, y, z] = c.position;
    if (
      !Number.isInteger(x) ||
      !Number.isInteger(y) ||
      !Number.isInteger(z) ||
      Math.abs(x) > 1 ||
      Math.abs(y) > 1 ||
      Math.abs(z) > 1 ||
      (x === 0 && y === 0 && z === 0)
    ) {
      return { valid: false, reason: `Invalid cubie position: [${x}, ${y}, ${z}]` };
    }

    const key = `${x},${y},${z}`;
    if (posSet.has(key)) {
      return { valid: false, reason: `Overlapping cubies at: ${key}` };
    }
    posSet.add(key);

    for (const face of FACES) {
      const col = c.stickers[face];
      if (col !== null) {
        if (!(col in colorCounts)) {
          return { valid: false, reason: `Invalid sticker color: ${col}` };
        }
        colorCounts[col] += 1;
      }
    }
  }

  for (const [color, count] of Object.entries(colorCounts)) {
    if (count !== 9) {
      return { valid: false, reason: `Expected 9 ${color} stickers, found ${count}.` };
    }
  }

  return { valid: true, reason: null };
}
