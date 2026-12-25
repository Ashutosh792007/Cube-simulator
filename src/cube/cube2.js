import { FACE_AXES, FACE_COLOR_NAMES, FACES, OPPOSITE_FACE } from './types.js';
import { rotateBasis, rotateStickers, rotateVec } from './rotations.js';

// Copy one corner piece for the 2x2 cube
function copyPiece(piece) {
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

// Create a solved 2x2 cube (only the 8 corner pieces)
export function createSolvedCube2() {
  const cubies = [];
  const coords = [-1, 1];

  for (let a = 0; a < coords.length; a++) {
    for (let b = 0; b < coords.length; b++) {
      for (let c = 0; c < coords.length; c++) {
        const x = coords[a];
        const y = coords[b];
        const z = coords[c];

        cubies.push({
          id: 'c2_' + x + '_' + y + '_' + z,
          position: [x, y, z],
          homePosition: [x, y, z],
          basis: [
            [1, 0, 0],
            [0, 1, 0],
            [0, 0, 1],
          ],
          stickers: {
            R: x === 1 ? FACE_COLOR_NAMES.R : null,
            L: x === -1 ? FACE_COLOR_NAMES.L : null,
            U: y === 1 ? FACE_COLOR_NAMES.U : null,
            D: y === -1 ? FACE_COLOR_NAMES.D : null,
            F: z === 1 ? FACE_COLOR_NAMES.F : null,
            B: z === -1 ? FACE_COLOR_NAMES.B : null,
          },
        });
      }
    }
  }

  return { cubies: cubies };
}

// Get the 4 corner pieces in a 2x2 face layer
export function getLayerCubies2(state, face) {
  if (!FACES.includes(face)) {
    throw new Error('2x2 only supports U, D, L, R, F, B. Got: ' + face);
  }
  const info = FACE_AXES[face];
  const list = [];

  for (let i = 0; i < state.cubies.length; i++) {
    const piece = state.cubies[i];
    if (piece.position[info.coordIndex] === info.layerValue) {
      list.push(piece);
    }
  }
  return list;
}

// Apply one turn to the 2x2 cube
export function applyMove2(state, move) {
  const face = move.face;
  const amount = move.amount;

  if (!FACES.includes(face)) {
    throw new Error('2x2 only supports U, D, L, R, F, B. Got: ' + face);
  }

  const info = FACE_AXES[face];
  const nextCubies = [];

  for (let i = 0; i < state.cubies.length; i++) {
    const piece = state.cubies[i];
    const inLayer = piece.position[info.coordIndex] === info.layerValue;

    if (!inLayer) {
      nextCubies.push(copyPiece(piece));
    } else {
      nextCubies.push({
        id: piece.id,
        position: rotateVec(piece.position, face, amount),
        homePosition: [piece.homePosition[0], piece.homePosition[1], piece.homePosition[2]],
        basis: rotateBasis(piece.basis, face, amount),
        stickers: rotateStickers(piece.stickers, face, amount),
      });
    }
  }

  return { cubies: nextCubies };
}

// Apply a list of moves to the 2x2 cube
export function applyMoves2(state, moves) {
  let current = state;
  for (let i = 0; i < moves.length; i++) {
    current = applyMove2(current, moves[i]);
  }
  return current;
}

// Check if each face of the 2x2 cube has all 4 stickers the same color
export function isSolved2(state) {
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

// Check the 2x2 cube has 8 unique corners and 4 stickers of each color
export function validateCube2State(state) {
  if (!state || !Array.isArray(state.cubies) || state.cubies.length !== 8) {
    return { valid: false, reason: '2x2 cube must have 8 pieces.' };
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
    if (Math.abs(x) !== 1 || Math.abs(y) !== 1 || Math.abs(z) !== 1) {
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
    if (colorCount[color] !== 4) {
      return { valid: false, reason: 'Wrong count for ' + color + ': ' + colorCount[color] };
    }
  }

  return { valid: true, reason: null };
}

// Make a random list of moves to scramble the 2x2 cube
export function generateScramble2(length = 12, randomFn = Math.random) {
  const moves = [];
  const amounts = [1, -1, 2];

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
    const amount = amounts[Math.floor(randomFn() * amounts.length)];
    moves.push({ face: face, amount: amount });
  }

  return moves;
}
