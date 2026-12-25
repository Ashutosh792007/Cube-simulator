import { FACE_NORMALS, FACES, normalToFace } from './types.js';

/**
 * Exact integer 90-degree rotation of a 3D vector for a clockwise (+1) turn
 * of the given face when viewed from outside that face.
 *
 * All formulas verified via right-hand rule:
 *   R (-90° around +X): (x, y, z) -> ( x,  z, -y)
 *   L (+90° around +X): (x, y, z) -> ( x, -z,  y)
 *   U (-90° around +Y): (x, y, z) -> (-z,  y,  x)
 *   D (+90° around +Y): (x, y, z) -> ( z,  y, -x)
 *   F (-90° around +Z): (x, y, z) -> ( y, -x,  z)
 *   B (+90° around +Z): (x, y, z) -> (-y,  x,  z)
 */
export function rotateVecOnceCW(vec, face) {
  const [x, y, z] = vec;
  switch (face) {
    case 'R':
      return [x, z, -y];
    case 'L':
      return [x, -z, y];
    case 'U':
      return [-z, y, x];
    case 'D':
      return [z, y, -x];
    case 'F':
      return [y, -x, z];
    case 'B':
      return [-y, x, z];
    case 'M':
      return [x, -z, y]; // follows L
    case 'E':
      return [z, y, -x]; // follows D
    case 'S':
      return [y, -x, z]; // follows F
    default:
      throw new Error(`Unknown face: ${face}`);
  }
}

/**
 * Normalizes a move amount (1, -1, or 2) into the number of clockwise quarter turns (1, 3, or 2).
 */
export function amountToQuarterTurns(amount) {
  if (amount === 1) return 1;
  if (amount === 2) return 2;
  if (amount === -1) return 3;
  throw new Error(`Invalid turn amount: ${amount}. Expected 1, -1, or 2.`);
}

export function rotateVec(vec, face, amount) {
  const turns = amountToQuarterTurns(amount);
  let current = [vec[0], vec[1], vec[2]];
  for (let i = 0; i < turns; i += 1) {
    current = rotateVecOnceCW(current, face);
  }
  return current.map((n) => (Object.is(n, -0) ? 0 : n));
}

/**
 * Rotates a cubie's discrete sticker map (keyed by current world face normal)
 * by mapping each old outward face to its exact rotated outward face.
 */
export function rotateStickers(stickers, face, amount) {
  const next = { R: null, L: null, U: null, D: null, F: null, B: null };
  for (const oldFace of FACES) {
    const color = stickers[oldFace];
    if (color !== null && color !== undefined) {
      const nextNormal = rotateVec(FACE_NORMALS[oldFace], face, amount);
      const nextFace = normalToFace(nextNormal);
      next[nextFace] = color;
    }
  }
  return next;
}

/**
 * Rotates a discrete orthogonal 3x3 basis [right, up, front] stored as integer unit vectors.
 */
export function rotateBasis(basis, face, amount) {
  return [
    rotateVec(basis[0], face, amount),
    rotateVec(basis[1], face, amount),
    rotateVec(basis[2], face, amount),
  ];
}
