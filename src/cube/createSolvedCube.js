import { FACE_COLOR_NAMES } from './types.js';

// Build a brand new solved 3x3 cube (26 outer pieces, skip the hidden center)
export function createSolvedCube() {
  const cubies = [];

  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        // Skip the hidden middle core at (0, 0, 0)
        if (x === 0 && y === 0 && z === 0) {
          continue;
        }

        const stickers = {
          R: x === 1 ? FACE_COLOR_NAMES.R : null,
          L: x === -1 ? FACE_COLOR_NAMES.L : null,
          U: y === 1 ? FACE_COLOR_NAMES.U : null,
          D: y === -1 ? FACE_COLOR_NAMES.D : null,
          F: z === 1 ? FACE_COLOR_NAMES.F : null,
          B: z === -1 ? FACE_COLOR_NAMES.B : null,
        };

        cubies.push({
          id: 'c_' + x + '_' + y + '_' + z,
          position: [x, y, z],
          homePosition: [x, y, z],
          basis: [
            [1, 0, 0],
            [0, 1, 0],
            [0, 0, 1],
          ],
          stickers: stickers,
        });
      }
    }
  }

  return { cubies: cubies };
}
