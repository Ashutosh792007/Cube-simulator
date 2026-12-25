import * as THREE from 'three';
import { RoundedBoxGeometry } from '../../vendor/RoundedBoxGeometry.js';
import { FACE_AXES, FACE_COLORS, FACES } from '../cube/types.js';
import { createSolvedCube } from '../cube/createSolvedCube.js';
import { applyMove, getLayerCubies } from '../cube/applyMove.js';

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function createRoundedStickerGeometry(size = 0.87, radius = 0.085) {
  const half = size / 2;
  const r = Math.min(radius, half - 0.01);
  const shape = new THREE.Shape();

  shape.moveTo(-half + r, -half);
  shape.lineTo(half - r, -half);
  shape.quadraticCurveTo(half, -half, half, -half + r);
  shape.lineTo(half, half - r);
  shape.quadraticCurveTo(half, half, half - r, half);
  shape.lineTo(-half + r, half);
  shape.quadraticCurveTo(-half, half, -half, half - r);
  shape.lineTo(-half, -half + r);
  shape.quadraticCurveTo(-half, -half, -half + r, -half);

  return new THREE.ShapeGeometry(shape, 12);
}

function getStickerPlacement(face) {
  const offset = 0.502;
  switch (face) {
    case 'R':
      return { pos: [offset, 0, 0], rot: [0, Math.PI / 2, 0] };
    case 'L':
      return { pos: [-offset, 0, 0], rot: [0, -Math.PI / 2, 0] };
    case 'U':
      return { pos: [0, offset, 0], rot: [-Math.PI / 2, 0, 0] };
    case 'D':
      return { pos: [0, -offset, 0], rot: [Math.PI / 2, 0, 0] };
    case 'F':
      return { pos: [0, 0, offset], rot: [0, 0, 0] };
    case 'B':
      return { pos: [0, 0, -offset], rot: [0, Math.PI, 0] };
    default:
      throw new Error(`Unknown face: ${face}`);
  }
}

function createCubeMaterials() {
  const bodyMat = new THREE.MeshBasicMaterial({ color: 0x0b0b0d });
  const stickerMats = {};
  for (const face of FACES) {
    stickerMats[face] = new THREE.MeshBasicMaterial({
      color: new THREE.Color(FACE_COLORS[face]),
    });
  }
  return { bodyMat, stickerMats };
}

function createCubieMesh(cubie, bodyGeo, stickerGeo, bodyMat, stickerMats) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(body);

  const [hx, hy, hz] = cubie.homePosition;
  const homeFaces = {
    R: hx === 1,
    L: hx === -1,
    U: hy === 1,
    D: hy === -1,
    F: hz === 1,
    B: hz === -1,
  };

  for (const face of FACES) {
    if (homeFaces[face]) {
      const p = getStickerPlacement(face);
      const sticker = new THREE.Mesh(stickerGeo, stickerMats[face]);
      sticker.position.set(...p.pos);
      sticker.rotation.set(...p.rot);
      group.add(sticker);
    }
  }

  group.userData.cubieId = cubie.id;
  group.userData.homePosition = [...cubie.homePosition];
  return group;
}

/**
 * Syncs a cubie mesh to its exact discrete integer state.
 * Note: `cubie.basis` is a 3-element tuple array [right, up, front].
 */
function syncCubieToState(group, cubie) {
  group.position.set(cubie.position[0], cubie.position[1], cubie.position[2]);
  const [right, up, front] = cubie.basis;
  const m = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(right[0], right[1], right[2]),
    new THREE.Vector3(up[0], up[1], up[2]),
    new THREE.Vector3(front[0], front[1], front[2])
  );
  group.quaternion.setFromRotationMatrix(m);
}

function createStageRenderer(mountEl, cameraDistance = 7.4, fov = 34) {
  const width = Math.max(1, mountEl.clientWidth);
  const height = Math.max(1, mountEl.clientHeight);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 60);
  camera.position.set(0, 0, cameraDistance);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  mountEl.appendChild(renderer.domElement);

  const ro = new ResizeObserver(() => {
    const w = Math.max(1, mountEl.clientWidth);
    const h = Math.max(1, mountEl.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  ro.observe(mountEl);

  return { scene, camera, renderer, ro };
}

function observeVisibility(el, onChange) {
  if (!('IntersectionObserver' in window)) {
    onChange(true);
    return () => {};
  }
  const io = new IntersectionObserver(
    (entries) => {
      onChange(entries.some((entry) => entry.isIntersecting));
    },
    { rootMargin: '200px 0px' }
  );
  io.observe(el);
  return () => io.disconnect();
}

/**
 * Floating showcase 3D cube with smooth entrance rotation, gentle float,
 * mouse parallax, scroll-linked spin, and optional real engine auto-twists.
 */
export function mountShowcaseCube(mountEl, options = {}) {
  if (!mountEl) return null;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const {
    rotX = 0.54,
    rotY = -0.72,
    rotZ = 0,
    cameraDistance = 7.4,
    floatAmp = 0.13,
    floatSpeed = 1.25,
    parallax = true,
    entrance = true,
    autoSpin = 0.22,
    enableAutoTwist = false,
  } = options;

  let stage;
  try {
    stage = createStageRenderer(mountEl, cameraDistance, 34);
  } catch {
    return null;
  }

  const { scene, camera, renderer, ro } = stage;
  const bodyGeo = new RoundedBoxGeometry(0.996, 0.996, 0.996, 2, 0.045);
  const stickerGeo = createRoundedStickerGeometry(0.87, 0.085);
  const { bodyMat, stickerMats } = createCubeMaterials();

  const root = new THREE.Group();
  const cubeGroup = new THREE.Group();
  const pivotGroup = new THREE.Group();
  root.add(cubeGroup, pivotGroup);
  root.rotation.set(rotX, rotY, rotZ);
  scene.add(root);

  let state = createSolvedCube();
  const cubieMeshes = new Map();
  for (const cubie of state.cubies) {
    const mesh = createCubieMesh(cubie, bodyGeo, stickerGeo, bodyMat, stickerMats);
    syncCubieToState(mesh, cubie);
    cubieMeshes.set(cubie.id, mesh);
    cubeGroup.add(mesh);
  }

  const syncAll = () => {
    for (const cubie of state.cubies) {
      const mesh = cubieMeshes.get(cubie.id);
      if (mesh) {
        cubeGroup.add(mesh);
        syncCubieToState(mesh, cubie);
      }
    }
    pivotGroup.rotation.set(0, 0, 0);
  };

  // Reversible showcase twist sequence (always cleanly returns to solved!)
  const twistCycle = [
    { face: 'R', amount: 1 },
    { face: 'U', amount: 1 },
    { face: 'U', amount: -1 },
    { face: 'R', amount: -1 },
    { face: 'F', amount: 1 },
    { face: 'F', amount: -1 },
  ];
  let twistIdx = 0;
  let activeTwist = null;
  let nextTwistAt = performance.now() + 1400;

  let pointerX = 0;
  let pointerY = 0;
  let scrollRot = 0;
  let entryProgress = entrance && !reduced ? 0 : 1;
  let visible = true;
  let disposed = false;
  let rafId = null;
  const startTime = performance.now();

  const onPointerMove = (e) => {
    if (!parallax || reduced) return;
    pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  };
  if (parallax) {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
  }

  const renderFrame = (now) => {
    if (disposed) return;
    const elapsed = (now - startTime) * 0.001;

    if (entryProgress < 1) {
      entryProgress = Math.min(1, elapsed / 1.1);
    }
    const easedEntry = easeOutCubic(entryProgress);
    const floatY = reduced ? 0 : Math.sin(elapsed * floatSpeed) * floatAmp;
    const wobble = reduced ? 0 : Math.sin(elapsed * autoSpin) * 0.14;
    const entryAngle = (1 - easedEntry) * 1.15;

    root.position.y = floatY;
    root.scale.setScalar(0.84 + 0.16 * easedEntry);

    const targetRotX = rotX + pointerY * 0.22 + Math.cos(elapsed * 0.85) * (reduced ? 0 : 0.05);
    const targetRotY = rotY + pointerX * 0.3 + wobble + scrollRot + entryAngle;
    const targetRotZ = rotZ - (1 - easedEntry) * 0.24;

    root.rotation.x += (targetRotX - root.rotation.x) * 0.09;
    root.rotation.y += (targetRotY - root.rotation.y) * 0.09;
    root.rotation.z += (targetRotZ - root.rotation.z) * 0.09;

    // Optional live teaser layer twists driven by the real cube engine
    if (enableAutoTwist && !reduced && entryProgress >= 1) {
      if (!activeTwist && now >= nextTwistAt) {
        const move = twistCycle[twistIdx % twistCycle.length];
        const spec = FACE_AXES[move.face];
        const layer = getLayerCubies(state, move.face);
        const meshes = layer.map((c) => cubieMeshes.get(c.id)).filter(Boolean);
        pivotGroup.rotation.set(0, 0, 0);
        for (const m of meshes) pivotGroup.add(m);
        activeTwist = {
          move,
          spec,
          startTime: now,
          durationMs: 620,
          targetAngle: spec.cwAngleRad * move.amount,
        };
        twistIdx += 1;
      }

      if (activeTwist) {
        const t = Math.min(1, (now - activeTwist.startTime) / activeTwist.durationMs);
        pivotGroup.rotation[activeTwist.spec.axis] =
          activeTwist.targetAngle * easeInOutCubic(t);
        if (t >= 1) {
          state = applyMove(state, activeTwist.move);
          syncAll();
          activeTwist = null;
          nextTwistAt = now + 950;
        }
      }
    }

    renderer.render(scene, camera);

    if (visible && !reduced) {
      rafId = window.requestAnimationFrame(renderFrame);
    } else {
      rafId = null;
    }
  };

  const stopVis = observeVisibility(mountEl, (isVis) => {
    visible = isVis;
    if (visible && !disposed && !rafId && !reduced) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  });

  renderer.render(scene, camera);
  if (!reduced) {
    rafId = window.requestAnimationFrame(renderFrame);
  }

  return {
    setScrollRotation(rad) {
      scrollRot = rad;
      if (reduced || !visible) {
        root.rotation.y = rotY + scrollRot;
        renderer.render(scene, camera);
      }
    },
    dispose() {
      disposed = true;
      stopVis();
      ro.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      if (parallax) window.removeEventListener('pointermove', onPointerMove);
      bodyGeo.dispose();
      stickerGeo.dispose();
      bodyMat.dispose();
      for (const m of Object.values(stickerMats)) m.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

/**
 * Scroll-driven exploded 3D cube with a dark mechanical internal core & 6 spindles.
 * Progress 0 = flush assembled cube, progress 1 = exploded radially outward.
 */
export function mountExplodedCube(mountEl, options = {}) {
  if (!mountEl) return null;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { cameraDistance = 10.6, initialExplode = reduced ? 0.72 : 0.25 } = options;

  let stage;
  try {
    stage = createStageRenderer(mountEl, cameraDistance, 36);
  } catch {
    return null;
  }

  const { scene, camera, renderer, ro } = stage;

  const amb = new THREE.AmbientLight(0xffffff, 1.25);
  const key = new THREE.DirectionalLight(0xffffff, 1.45);
  key.position.set(5, 7, 8);
  const rim = new THREE.DirectionalLight(0x88b4ff, 0.95);
  rim.position.set(-6, -3, -5);
  scene.add(amb, key, rim);

  const bodyGeo = new RoundedBoxGeometry(0.96, 0.96, 0.96, 2, 0.065);
  const stickerGeo = createRoundedStickerGeometry(0.83, 0.085);
  const { bodyMat, stickerMats } = createCubeMaterials();

  const root = new THREE.Group();
  root.rotation.set(-2.6, 0.74, 0.03);
  scene.add(root);

  // Dark metallic spider core inside the cube
  const coreGroup = new THREE.Group();
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x454f63,
    metalness: 0.45,
    roughness: 0.42,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x161922,
    metalness: 0.3,
    roughness: 0.55,
  });

  const coreCenterGeo = new THREE.BoxGeometry(0.76, 0.76, 0.76);
  const coreCenter = new THREE.Mesh(coreCenterGeo, coreMat);
  coreGroup.add(coreCenter);

  const shaftGeo = new THREE.CylinderGeometry(0.16, 0.16, 1.9, 16);
  const capGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.16, 16);
  const axesConfigs = [
    { rot: [0, 0, Math.PI / 2], pos: [0.95, 0, 0] },
    { rot: [0, 0, Math.PI / 2], pos: [-0.95, 0, 0] },
    { rot: [0, 0, 0], pos: [0, 0.95, 0] },
    { rot: [0, 0, 0], pos: [0, -0.95, 0] },
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0, 0.95] },
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0, -0.95] },
  ];
  for (const cfg of axesConfigs) {
    const shaft = new THREE.Mesh(shaftGeo, coreMat);
    shaft.rotation.set(...cfg.rot);
    coreGroup.add(shaft);

    const cap = new THREE.Mesh(capGeo, capMat);
    cap.rotation.set(...cfg.rot);
    cap.position.set(...cfg.pos);
    coreGroup.add(cap);
  }
  root.add(coreGroup);

  const state = createSolvedCube();
  const cubieEntries = [];
  for (const cubie of state.cubies) {
    const mesh = createCubieMesh(cubie, bodyGeo, stickerGeo, bodyMat, stickerMats);
    syncCubieToState(mesh, cubie);
    root.add(mesh);

    const [hx, hy, hz] = cubie.homePosition;
    const isCenter = Math.abs(hx) + Math.abs(hy) + Math.abs(hz) === 1;
    const isEdge = Math.abs(hx) + Math.abs(hy) + Math.abs(hz) === 2;
    cubieEntries.push({
      mesh,
      base: new THREE.Vector3(hx, hy, hz),
      mult: isCenter ? 0.85 : isEdge ? 1.12 : 1.38,
    });
  }

  let explode = initialExplode;
  let targetExplode = initialExplode;
  let visible = true;
  let disposed = false;
  let rafId = null;
  const startTime = performance.now();

  const applyPositions = (t, elapsed) => {
    const breath = reduced ? 0 : Math.sin(elapsed * 1.15) * 0.06;
    const eased = easeInOutCubic(Math.max(0, Math.min(1, t + breath)));
    for (const entry of cubieEntries) {
      const spread = 1 + eased * 0.94 * entry.mult;
      entry.mesh.position.set(
        entry.base.x * spread,
        entry.base.y * spread,
        entry.base.z * spread
      );
      entry.mesh.rotation.set(
        eased * entry.base.y * 0.09,
        eased * entry.base.x * 0.09,
        0
      );
    }
    const coreScale = 0.65 + eased * 0.45;
    coreGroup.scale.setScalar(coreScale);
    coreGroup.visible = eased > 0.04;

    const floatY = reduced ? 0 : Math.sin(elapsed * 1.1) * 0.12;
    root.position.y = floatY;
    root.rotation.y = 0.74 + eased * 0.48 + (reduced ? 0 : Math.sin(elapsed * 0.5) * 0.12);
    root.rotation.x = -2.6 + eased * 0.08 + (reduced ? 0 : Math.cos(elapsed * 0.4) * 0.04);
  };

  const renderFrame = (now) => {
    if (disposed) return;
    const elapsed = (now - startTime) * 0.001;
    explode += (targetExplode - explode) * 0.12;
    applyPositions(explode, elapsed);
    renderer.render(scene, camera);

    if (visible && !reduced) {
      rafId = window.requestAnimationFrame(renderFrame);
    } else {
      rafId = null;
    }
  };

  const stopVis = observeVisibility(mountEl, (isVis) => {
    visible = isVis;
    if (visible && !disposed && !rafId && !reduced) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  });

  applyPositions(explode, 0);
  renderer.render(scene, camera);
  if (!reduced) {
    rafId = window.requestAnimationFrame(renderFrame);
  }

  return {
    setExplode(value) {
      targetExplode = Math.max(0, Math.min(1, value));
      if (reduced || !visible) {
        explode = targetExplode;
        applyPositions(explode, 0);
        renderer.render(scene, camera);
      }
    },
    dispose() {
      disposed = true;
      stopVis();
      ro.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      bodyGeo.dispose();
      stickerGeo.dispose();
      coreCenterGeo.dispose();
      shaftGeo.dispose();
      capGeo.dispose();
      coreMat.dispose();
      capMat.dispose();
      bodyMat.dispose();
      for (const m of Object.values(stickerMats)) m.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

/**
 * Live 3D cube mechanics demo driven by the REAL pure cube engine (src/cube/).
 * Performs smooth 90-degree layer rotations automatically and on demand.
 */
export function mountMechanicsCube(mountEl, options = {}) {
  if (!mountEl) return null;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { onMove } = options;

  let stage;
  try {
    stage = createStageRenderer(mountEl, 15.8, 34);
  } catch {
    return null;
  }

  const { scene, camera, renderer, ro } = stage;
  const bodyGeo = new RoundedBoxGeometry(0.996, 0.996, 0.996, 2, 0.045);
  const stickerGeo = createRoundedStickerGeometry(0.87, 0.085);
  const { bodyMat, stickerMats } = createCubeMaterials();

  const root = new THREE.Group();
  root.rotation.set(-2.58, 0.76, 0.05);
  const cubeGroup = new THREE.Group();
  const pivotGroup = new THREE.Group();
  root.add(cubeGroup, pivotGroup);
  scene.add(root);

  let state = createSolvedCube();
  const cubieMeshes = new Map();
  for (const cubie of state.cubies) {
    const mesh = createCubieMesh(cubie, bodyGeo, stickerGeo, bodyMat, stickerMats);
    syncCubieToState(mesh, cubie);
    cubieMeshes.set(cubie.id, mesh);
    cubeGroup.add(mesh);
  }

  const syncAll = () => {
    for (const cubie of state.cubies) {
      const mesh = cubieMeshes.get(cubie.id);
      if (mesh) {
        cubeGroup.add(mesh);
        syncCubieToState(mesh, cubie);
      }
    }
    pivotGroup.rotation.set(0, 0, 0);
  };

  // Smooth repeating showcase sequence (always returns to solved!)
  const demoCycle = [
    { face: 'R', amount: 1 },
    { face: 'U', amount: 1 },
    { face: 'F', amount: 1 },
    { face: 'F', amount: -1 },
    { face: 'U', amount: -1 },
    { face: 'R', amount: -1 },
    { face: 'L', amount: -1 },
    { face: 'D', amount: 1 },
    { face: 'D', amount: -1 },
    { face: 'L', amount: 1 },
    { face: 'B', amount: 1 },
    { face: 'B', amount: -1 },
  ];

  let cycleIdx = 0;
  let queue = [];
  let activeTurn = null;
  let nextAutoAt = performance.now() + 700;
  let lastUserAt = 0;
  let visible = true;
  let disposed = false;
  let rafId = null;

  const beginMove = (move, now) => {
    const spec = FACE_AXES[move.face];
    if (!spec) return;
    const layer = getLayerCubies(state, move.face);
    const meshes = layer.map((c) => cubieMeshes.get(c.id)).filter(Boolean);
    pivotGroup.rotation.set(0, 0, 0);
    for (const m of meshes) pivotGroup.add(m);

    activeTurn = {
      move,
      spec,
      meshes,
      startTime: now,
      durationMs: reduced ? 1 : 560,
      targetAngle: spec.cwAngleRad * move.amount,
    };
    if (typeof onMove === 'function') onMove(move);
  };

  const finishMove = () => {
    state = applyMove(state, activeTurn.move);
    syncAll();
    activeTurn = null;
    nextAutoAt = performance.now() + 780;
  };

  const renderFrame = (now) => {
    if (disposed) return;

    const elapsed = now * 0.001;
    root.position.y = reduced ? 0 : Math.sin(elapsed * 1.1) * 0.1;
    root.rotation.y = 0.76 + (reduced ? 0 : Math.sin(elapsed * 0.45) * 0.16);

    if (!activeTurn) {
      if (queue.length > 0) {
        beginMove(queue.shift(), now);
      } else if (!reduced && now >= nextAutoAt && now - lastUserAt > 3400) {
        beginMove(demoCycle[cycleIdx % demoCycle.length], now);
        cycleIdx += 1;
      }
    }

    if (activeTurn) {
      const t = Math.min(1, (now - activeTurn.startTime) / activeTurn.durationMs);
      const eased = easeInOutCubic(t);
      pivotGroup.rotation[activeTurn.spec.axis] = activeTurn.targetAngle * eased;
      if (t >= 1) finishMove();
    }

    renderer.render(scene, camera);

    if (visible && !disposed) {
      rafId = window.requestAnimationFrame(renderFrame);
    } else {
      rafId = null;
    }
  };

  const stopVis = observeVisibility(mountEl, (isVis) => {
    visible = isVis;
    if (visible && !disposed && !rafId) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  });

  renderer.render(scene, camera);
  rafId = window.requestAnimationFrame(renderFrame);

  return {
    triggerMove(face, amount = 1) {
      if (!FACE_AXES[face]) return;
      lastUserAt = performance.now();
      if (queue.length < 6) {
        queue.push({ face, amount });
      }
      if (!rafId && !disposed) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    },
    dispose() {
      disposed = true;
      stopVis();
      ro.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      bodyGeo.dispose();
      stickerGeo.dispose();
      bodyMat.dispose();
      for (const m of Object.values(stickerMats)) m.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
