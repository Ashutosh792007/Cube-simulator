// All basic settings for the 3x3 cube
// +X is Right (R), +Y is Up (U), +Z is Front (F)

export const FACES = ['U', 'D', 'L', 'R', 'F', 'B'];
export const SLICES = ['M', 'E', 'S'];
export const ALL_TURNS = ['U', 'D', 'L', 'R', 'F', 'B', 'M', 'E', 'S'];

export const FACE_NORMALS = {
  R: [1, 0, 0],
  L: [-1, 0, 0],
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
};

// Sticker colors
export const FACE_COLORS = {
  U: '#ffffff',
  D: '#ffe000',
  F: '#00ba4e',
  B: '#0058f0',
  R: '#e51a2e',
  L: '#ff5900',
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

// Axis, layer number (-1, 0, or 1), and clockwise 90 deg angle for each turn
export const FACE_AXES = {
  R: { axis: 'x', coordIndex: 0, layerValue: 1, cwAngleRad: -Math.PI / 2 },
  L: { axis: 'x', coordIndex: 0, layerValue: -1, cwAngleRad: Math.PI / 2 },
  U: { axis: 'y', coordIndex: 1, layerValue: 1, cwAngleRad: -Math.PI / 2 },
  D: { axis: 'y', coordIndex: 1, layerValue: -1, cwAngleRad: Math.PI / 2 },
  F: { axis: 'z', coordIndex: 2, layerValue: 1, cwAngleRad: -Math.PI / 2 },
  B: { axis: 'z', coordIndex: 2, layerValue: -1, cwAngleRad: Math.PI / 2 },
  // Middle slices
  M: { axis: 'x', coordIndex: 0, layerValue: 0, cwAngleRad: Math.PI / 2 },
  E: { axis: 'y', coordIndex: 1, layerValue: 0, cwAngleRad: Math.PI / 2 },
  S: { axis: 'z', coordIndex: 2, layerValue: 0, cwAngleRad: -Math.PI / 2 },
};

// Convert a direction like [1, 0, 0] to its face letter like 'R'
export function normalToFace(vec) {
  const x = vec[0];
  const y = vec[1];
  const z = vec[2];

  if (x === 1 && y === 0 && z === 0) return 'R';
  if (x === -1 && y === 0 && z === 0) return 'L';
  if (x === 0 && y === 1 && z === 0) return 'U';
  if (x === 0 && y === -1 && z === 0) return 'D';
  if (x === 0 && y === 0 && z === 1) return 'F';
  if (x === 0 && y === 0 && z === -1) return 'B';

  throw new Error('Invalid face normal: ' + x + ', ' + y + ', ' + z);
}
