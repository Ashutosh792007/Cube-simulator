import { FACE_NORMALS, FACES, normalToFace } from './types.js';

// Rotate one [x, y, z] point by 90 degrees clockwise for the given face
export function rotateVecOnceCW(vec, face) {
  const x = vec[0];
  const y = vec[1];
  const z = vec[2];

  if (face === 'R') return [x, z, -y];
  if (face === 'L') return [x, -z, y];
  if (face === 'U') return [-z, y, x];
  if (face === 'D') return [z, y, -x];
  if (face === 'F') return [y, -x, z];
  if (face === 'B') return [-y, x, z];

  // Middle slices move with their matching outer face
  if (face === 'M') return [x, -z, y]; // same as L
  if (face === 'E') return [z, y, -x]; // same as D
  if (face === 'S') return [y, -x, z]; // same as F

  throw new Error('Unknown face: ' + face);
}

// Convert move amount: 1 = 1 CW turn, 2 = 2 turns, -1 = 3 CW turns (same as reverse)
export function amountToQuarterTurns(amount) {
  if (amount === 1) return 1;
  if (amount === 2) return 2;
  if (amount === -1) return 3;

  throw new Error('Invalid turn amount: ' + amount);
}

// Rotate a [x, y, z] point for a full move (CW, reverse, or double)
export function rotateVec(vec, face, amount) {
  const turns = amountToQuarterTurns(amount);
  let point = [vec[0], vec[1], vec[2]];

  for (let i = 0; i < turns; i++) {
    point = rotateVecOnceCW(point, face);
  }

  // Turn -0 into normal 0
  if (point[0] === 0) point[0] = 0;
  if (point[1] === 0) point[1] = 0;
  if (point[2] === 0) point[2] = 0;

  return point;
}

// Move each sticker color to its new face direction after a turn
export function rotateStickers(stickers, face, amount) {
  const next = { R: null, L: null, U: null, D: null, F: null, B: null };

  for (let i = 0; i < FACES.length; i++) {
    const oldFace = FACES[i];
    const color = stickers[oldFace];

    if (color !== null && color !== undefined) {
      const newDir = rotateVec(FACE_NORMALS[oldFace], face, amount);
      const newFace = normalToFace(newDir);
      next[newFace] = color;
    }
  }

  return next;
}

// Rotate a piece's local [right, up, front] axes
export function rotateBasis(basis, face, amount) {
  return [
    rotateVec(basis[0], face, amount),
    rotateVec(basis[1], face, amount),
    rotateVec(basis[2], face, amount),
  ];
}
