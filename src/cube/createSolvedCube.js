import { FACE_COLOR_NAMES } from './types.js';

/**
 * Creates a solved 3x3x3 cube containing exactly 26 visible cubies
 * (all integer positions in {-1, 0, 1}^3 except the hidden core [0, 0, 0]).
 */
export function createSolvedCube() {
  const cubies = [];

  for (let x = -1; x <= 1; x += 1) {
    for (let y = -1; y <= 1; y += 1) {
      for (let z = -1; z <= 1; z += 1) {
        if (x === 0 && y === 0 && z === 0) continue;

        const stickers = {
          R: x === 1 ? FACE_COLOR_NAMES.R : null,
          L: x === -1 ? FACE_COLOR_NAMES.L : null,
          U: y === 1 ? FACE_COLOR_NAMES.U : null,
          D: y === -1 ? FACE_COLOR_NAMES.D : null,
          F: z === 1 ? FACE_COLOR_NAMES.F : null,
          B: z === -1 ? FACE_COLOR_NAMES.B : null,
        };

        // Stable identity derived from solved home position
        const id = `c_${x}_${y}_${z}`;

        cubies.push({
          id,
          position: [x, y, z],
          homePosition: [x, y, z],
          basis: [
            [1, 0, 0],
            [0, 1, 0],
            [0, 0, 1],
          ],
          stickers,
        });
      }
    }
  }

  return { cubies };
}
