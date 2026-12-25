/**
 * Renderer-independent constants and coordinate convention for the 3x3x3 cube.
 *
 * Right-handed coordinate system (matches Three.js directly):
 *   +X = Right (R)    -X = Left  (L)
 *   +Y = Up    (U)    -Y = Down  (D)
 *   +Z = Front (F)    -Z = Back  (B)
 *
 * Clockwise (amount = 1) is defined looking directly at the face from outside
 * the cube, which corresponds to a -90 deg right-hand rotation about that
 * face's outward unit normal.
 */

export const FACES = ['U', 'D', 'L', 'R', 'F', 'B'];
export const SLICES = ['M', 'E', 'S'];
export const ALL_TURNS = [...FACES, ...SLICES];

export const FACE_NORMALS = {
  R: [1, 0, 0],
  L: [-1, 0, 0],
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
};

export const FACE_COLORS = {
  U: '#ffffff', // Crisp White
  D: '#ffe000', // Bright Yellow
  F: '#00ba4e', // Vivid Green
  B: '#0058f0', // Pure Royal Blue
  R: '#e51a2e', // Punchy Red
  L: '#ff5900', // Electric Orange
};

export const FACE_COLOR_NAMES = {
  U: 'white',
  D: 'yellow',
  F: 'green',
  B: 'blue',
  R: 'red',
  L: 'orange',
};

export const OPPOSITE_FACE = {
  U: 'D',
  D: 'U',
  L: 'R',
  R: 'L',
  F: 'B',
  B: 'F',
};

/**
 * Axis metadata for each face turn.
 * `coordIndex`: 0=x, 1=y, 2=z
 * `layerValue`: +1 or -1 for outer layer membership
 * `cwAngleRad`: signed right-hand rotation angle around the positive world axis
 *               for a clockwise (+1) quarter turn when viewed from outside the face.
 */
export const FACE_AXES = {
  R: { axis: 'x', coordIndex: 0, layerValue: 1, cwAngleRad: -Math.PI / 2 },
  L: { axis: 'x', coordIndex: 0, layerValue: -1, cwAngleRad: Math.PI / 2 },
  U: { axis: 'y', coordIndex: 1, layerValue: 1, cwAngleRad: -Math.PI / 2 },
  D: { axis: 'y', coordIndex: 1, layerValue: -1, cwAngleRad: Math.PI / 2 },
  F: { axis: 'z', coordIndex: 2, layerValue: 1, cwAngleRad: -Math.PI / 2 },
  B: { axis: 'z', coordIndex: 2, layerValue: -1, cwAngleRad: Math.PI / 2 },
  // Standard WCA middle slices:
  //   M (x=0) follows L (+90° around +X)
  //   E (y=0) follows D (+90° around +Y)
  //   S (z=0) follows F (-90° around +Z)
  M: { axis: 'x', coordIndex: 0, layerValue: 0, cwAngleRad: Math.PI / 2 },
  E: { axis: 'y', coordIndex: 1, layerValue: 0, cwAngleRad: Math.PI / 2 },
  S: { axis: 'z', coordIndex: 2, layerValue: 0, cwAngleRad: -Math.PI / 2 },
};

export function normalToFace(vec) {
  const [x, y, z] = vec;
  if (x === 1 && y === 0 && z === 0) return 'R';
  if (x === -1 && y === 0 && z === 0) return 'L';
  if (x === 0 && y === 1 && z === 0) return 'U';
  if (x === 0 && y === -1 && z === 0) return 'D';
  if (x === 0 && y === 0 && z === 1) return 'F';
  if (x === 0 && y === 0 && z === -1) return 'B';
  throw new Error(`Invalid face normal: [${x}, ${y}, ${z}]`);
}
