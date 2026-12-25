import { FACE_AXES, FACES } from './types.js';
import { rotateBasis, rotateStickers, rotateVec } from './rotations.js';

// Copy one cube piece so we don't accidentally change old state
function copyCubie(piece) {
  return {
    id: piece.id,
    position: [piece.position[0], piece.position[1], piece.position[2]],
    homePosition: [piece.homePosition[0], piece.homePosition[1], piece.homePosition[2]],
    basis: [
      [piece.basis[0][0], piece.basis[0][1], piece.basis[0][2]],
      [piece.basis[1][0], piece.basis[1][1], piece.basis[1][2]],
      [piece.basis[2][0], piece.basis[2][1], piece.basis[2][2]],
    ],
    stickers: {
      R: piece.stickers.R,
      L: piece.stickers.L,
      U: piece.stickers.U,
      D: piece.stickers.D,
      F: piece.stickers.F,
      B: piece.stickers.B,
    },
  };
}

// Get all 9 pieces that belong to the given face or slice
export function getLayerCubies(state, face) {
  const info = FACE_AXES[face];
  if (!info) {
    throw new Error('Unknown face: ' + face);
  }

  const list = [];
  for (let i = 0; i < state.cubies.length; i++) {
    const piece = state.cubies[i];
    if (piece.position[info.coordIndex] === info.layerValue) {
      list.push(piece);
    }
  }
  return list;
}

// Apply one move and return the new cube state
export function applyMove(state, move) {
  const face = move.face;
  const amount = move.amount;
  const info = FACE_AXES[face];

  if (!info) {
    throw new Error('Unknown face: ' + face);
  }

  const newCubies = [];

  for (let i = 0; i < state.cubies.length; i++) {
    const piece = state.cubies[i];
    const inLayer = piece.position[info.coordIndex] === info.layerValue;

    if (!inLayer) {
      // Piece is not in this layer, just keep a copy
      newCubies.push(copyCubie(piece));
    } else {
      // Rotate this piece's position, orientation, and sticker colors
      newCubies.push({
        id: piece.id,
        position: rotateVec(piece.position, face, amount),
        homePosition: [piece.homePosition[0], piece.homePosition[1], piece.homePosition[2]],
        basis: rotateBasis(piece.basis, face, amount),
        stickers: rotateStickers(piece.stickers, face, amount),
      });
    }
  }

  return { cubies: newCubies };
}

// Run a whole list of moves one by one
export function applyMoves(state, moves) {
  let current = state;
  for (let i = 0; i < moves.length; i++) {
    current = applyMove(current, moves[i]);
  }
  return current;
}

// Check if all 6 faces have one solid color each
export function isSolved(state) {
  const faceColor = { U: null, D: null, F: null, B: null, R: null, L: null };

  function checkFace(face, color) {
    if (faceColor[face] === null) {
      faceColor[face] = color;
      return true;
    }
    return faceColor[face] === color;
  }

  for (let i = 0; i < state.cubies.length; i++) {
    const piece = state.cubies[i];
    const x = piece.position[0];
    const y = piece.position[1];
    const z = piece.position[2];

    if (x === 1 && !checkFace('R', piece.stickers.R)) return false;
    if (x === -1 && !checkFace('L', piece.stickers.L)) return false;
    if (y === 1 && !checkFace('U', piece.stickers.U)) return false;
    if (y === -1 && !checkFace('D', piece.stickers.D)) return false;
    if (z === 1 && !checkFace('F', piece.stickers.F)) return false;
    if (z === -1 && !checkFace('B', piece.stickers.B)) return false;
  }

  return true;
}

// Double-check the cube has no bugs: 26 pieces, no overlaps, 9 stickers per color
export function validateCubeState(state) {
  if (!state || !Array.isArray(state.cubies) || state.cubies.length !== 26) {
    return { valid: false, reason: 'Cube must have 26 pieces.' };
  }

  const usedIds = new Set();
  const usedPositions = new Set();
  const colorCount = { white: 0, yellow: 0, green: 0, blue: 0, red: 0, orange: 0 };

  for (let i = 0; i < state.cubies.length; i++) {
    const piece = state.cubies[i];

    if (usedIds.has(piece.id)) {
      return { valid: false, reason: 'Duplicate id: ' + piece.id };
    }
    usedIds.add(piece.id);

    const x = piece.position[0];
    const y = piece.position[1];
    const z = piece.position[2];

    const badCoord =
      !Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z) ||
      Math.abs(x) > 1 || Math.abs(y) > 1 || Math.abs(z) > 1 ||
      (x === 0 && y === 0 && z === 0);

    if (badCoord) {
      return { valid: false, reason: 'Bad position: ' + x + ',' + y + ',' + z };
    }

    const key = x + ',' + y + ',' + z;
    if (usedPositions.has(key)) {
      return { valid: false, reason: 'Two pieces at: ' + key };
    }
    usedPositions.add(key);

    for (let j = 0; j < FACES.length; j++) {
      const color = piece.stickers[FACES[j]];
      if (color !== null) {
        if (colorCount[color] === undefined) {
          return { valid: false, reason: 'Unknown color: ' + color };
        }
        colorCount[color]++;
      }
    }
  }

  const colors = Object.keys(colorCount);
  for (let i = 0; i < colors.length; i++) {
    const color = colors[i];
    if (colorCount[color] !== 9) {
      return { valid: false, reason: 'Wrong count for ' + color + ': ' + colorCount[color] };
    }
  }

  return { valid: true, reason: null };
}
