import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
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
  if (face === 'R') return { pos: [offset, 0, 0], rot: [0, Math.PI / 2, 0] };
  if (face === 'L') return { pos: [-offset, 0, 0], rot: [0, -Math.PI / 2, 0] };
  if (face === 'U') return { pos: [0, offset, 0], rot: [-Math.PI / 2, 0, 0] };
  if (face === 'D') return { pos: [0, -offset, 0], rot: [Math.PI / 2, 0, 0] };
  if (face === 'F') return { pos: [0, 0, offset], rot: [0, 0, 0] };
  if (face === 'B') return { pos: [0, 0, -offset], rot: [0, Math.PI, 0] };
  throw new Error('Unknown face: ' + face);
}

function createCubeMaterials() {
  const bodyMat = new THREE.MeshBasicMaterial({ color: 0x0b0b0d });
  const stickerMats = {};
  for (let i = 0; i < FACES.length; i++) {
    const face = FACES[i];
    stickerMats[face] = new THREE.MeshBasicMaterial({
      color: new THREE.Color(FACE_COLORS[face]),
    });
  }
  return { bodyMat: bodyMat, stickerMats: stickerMats };
}

function createCubieMesh(cubie, bodyGeo, stickerGeo, bodyMat, stickerMats, pickables) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(body);
  pickables.push(body);

  const hx = cubie.homePosition[0];
  const hy = cubie.homePosition[1];
  const hz = cubie.homePosition[2];
  const homeFaces = {
    R: hx === 1,
    L: hx === -1,
    U: hy === 1,
    D: hy === -1,
    F: hz === 1,
    B: hz === -1,
  };

  for (let i = 0; i < FACES.length; i++) {
    const face = FACES[i];
    if (!homeFaces[face]) continue;
    const p = getStickerPlacement(face);
    const sticker = new THREE.Mesh(stickerGeo, stickerMats[face]);
    sticker.position.set(p.pos[0], p.pos[1], p.pos[2]);
    sticker.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
    group.add(sticker);
    pickables.push(sticker);
  }

  return group;
}

function syncCubieToState(group, cubie) {
  group.position.set(cubie.position[0], cubie.position[1], cubie.position[2]);
  // cubie.basis is [right, up, front]
  const right = cubie.basis[0];
  const up = cubie.basis[1];
  const front = cubie.basis[2];
  const m = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(right[0], right[1], right[2]),
    new THREE.Vector3(up[0], up[1], up[2]),
    new THREE.Vector3(front[0], front[1], front[2])
  );
  group.quaternion.setFromRotationMatrix(m);
}

function createStageRenderer(mountEl, cameraDistance, fov) {
  const width = Math.max(1, mountEl.clientWidth);
  const height = Math.max(1, mountEl.clientHeight);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 80);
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

  return { scene: scene, camera: camera, renderer: renderer, ro: ro };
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

// Lets the user grab and spin any showcase cube with mouse or touch
// without blocking clicks on buttons or text in empty space around the canvas
function attachCubeDrag(renderer, camera, pickables, targetGroup) {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const dragQ = new THREE.Quaternion();
  const worldX = new THREE.Vector3(1, 0, 0);
  const worldY = new THREE.Vector3(0, 1, 0);

  let dragging = false;
  let hovering = false;
  let activeId = null;
  let lastX = 0;
  let lastY = 0;
  let velX = 0;
  let velY = 0;

  function hitTest(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return false;
    }
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObjects(pickables, false).length > 0;
  }

  function isInteractiveTarget(el) {
    return Boolean(el && el.closest && el.closest('a, button, input, textarea, select, .auth-modal'));
  }

  function onPointerDown(e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (isInteractiveTarget(e.target)) return;
    if (!hitTest(e.clientX, e.clientY)) return;

    dragging = true;
    activeId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    velX = 0;
    velY = 0;
    document.body.style.cursor = 'grabbing';
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (dragging && e.pointerId === activeId) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      const rx = dy * 0.011;
      const ry = dx * 0.011;
      dragQ.setFromAxisAngle(worldY, ry);
      targetGroup.quaternion.premultiply(dragQ);
      dragQ.setFromAxisAngle(worldX, rx);
      targetGroup.quaternion.premultiply(dragQ);

      velX = rx;
      velY = ry;
      return;
    }

    if (e.pointerType === 'mouse' && !isInteractiveTarget(e.target)) {
      const over = hitTest(e.clientX, e.clientY);
      if (over !== hovering) {
        hovering = over;
        document.body.style.cursor = hovering ? 'grab' : '';
      }
    }
  }

  function onPointerUp(e) {
    if (dragging && e.pointerId === activeId) {
      dragging = false;
      activeId = null;
      document.body.style.cursor = hovering ? 'grab' : '';
    }
  }

  window.addEventListener('pointerdown', onPointerDown, { passive: false });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  return {
    isDragging() {
      return dragging;
    },
    stepInertia() {
      if (dragging) return false;
      if (Math.abs(velX) < 1e-4 && Math.abs(velY) < 1e-4) return false;
      dragQ.setFromAxisAngle(worldY, velY);
      targetGroup.quaternion.premultiply(dragQ);
      dragQ.setFromAxisAngle(worldX, velX);
      targetGroup.quaternion.premultiply(dragQ);
      velX *= 0.92;
      velY *= 0.92;
      return true;
    },
    dispose() {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      if (hovering || dragging) document.body.style.cursor = '';
    },
  };
}

export function mountShowcaseCube(mountEl, options = {}) {
  if (!mountEl) return null;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const rotX = options.rotX ?? 0.54;
  const rotY = options.rotY ?? -0.72;
  const rotZ = options.rotZ ?? 0;
  const cameraDistance = options.cameraDistance ?? 15.8;
  const floatAmp = options.floatAmp ?? 0.13;
  const floatSpeed = options.floatSpeed ?? 1.25;
  const parallax = options.parallax !== false;
  const entrance = options.entrance !== false;
  const autoSpin = options.autoSpin ?? 0.22;
  const enableAutoTwist = Boolean(options.enableAutoTwist);

  let stage;
  try {
    stage = createStageRenderer(mountEl, cameraDistance, 34);
  } catch {
    return null;
  }

  const bodyGeo = new RoundedBoxGeometry(0.996, 0.996, 0.996, 2, 0.045);
  const stickerGeo = createRoundedStickerGeometry(0.87, 0.085);
  const mats = createCubeMaterials();

  const root = new THREE.Group();
  const dragSpinGroup = new THREE.Group();
  const cubeGroup = new THREE.Group();
  const pivotGroup = new THREE.Group();
  dragSpinGroup.add(cubeGroup, pivotGroup);
  root.add(dragSpinGroup);
  root.rotation.set(rotX, rotY, rotZ);
  stage.scene.add(root);

  let state = createSolvedCube();
  const cubieMeshes = new Map();
  const pickables = [];

  for (let i = 0; i < state.cubies.length; i++) {
    const cubie = state.cubies[i];
    const mesh = createCubieMesh(cubie, bodyGeo, stickerGeo, mats.bodyMat, mats.stickerMats, pickables);
    syncCubieToState(mesh, cubie);
    cubieMeshes.set(cubie.id, mesh);
    cubeGroup.add(mesh);
  }

  const drag = attachCubeDrag(stage.renderer, stage.camera, pickables, dragSpinGroup);

  function syncAll() {
    for (let i = 0; i < state.cubies.length; i++) {
      const cubie = state.cubies[i];
      const mesh = cubieMeshes.get(cubie.id);
      if (mesh) {
        cubeGroup.add(mesh);
        syncCubieToState(mesh, cubie);
      }
    }
    pivotGroup.rotation.set(0, 0, 0);
  }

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

  function onPointerMove(e) {
    if (!parallax || reduced) return;
    pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  }
  if (parallax) {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
  }

  function renderFrame(now) {
    if (disposed) return;
    const elapsed = (now - startTime) * 0.001;

    if (entryProgress < 1) entryProgress = Math.min(1, elapsed / 1.1);
    const easedEntry = easeOutCubic(entryProgress);

    drag.stepInertia();

    root.position.y = reduced ? 0 : Math.sin(elapsed * floatSpeed) * floatAmp;
    root.scale.setScalar(0.84 + 0.16 * easedEntry);

    if (!drag.isDragging()) {
      const wobble = reduced ? 0 : Math.sin(elapsed * autoSpin) * 0.12;
      const entryAngle = (1 - easedEntry) * 1.15;
      const targetRotX = rotX + pointerY * 0.16;
      const targetRotY = rotY + pointerX * 0.22 + wobble + scrollRot + entryAngle;
      const targetRotZ = rotZ - (1 - easedEntry) * 0.2;

      root.rotation.x += (targetRotX - root.rotation.x) * 0.08;
      root.rotation.y += (targetRotY - root.rotation.y) * 0.08;
      root.rotation.z += (targetRotZ - root.rotation.z) * 0.08;
    }

    if (enableAutoTwist && !reduced && entryProgress >= 1 && !drag.isDragging()) {
      if (!activeTwist && now >= nextTwistAt) {
        const move = twistCycle[twistIdx % twistCycle.length];
        const spec = FACE_AXES[move.face];
        const layer = getLayerCubies(state, move.face);
        pivotGroup.rotation.set(0, 0, 0);
        for (let i = 0; i < layer.length; i++) {
          const m = cubieMeshes.get(layer[i].id);
          if (m) pivotGroup.add(m);
        }
        activeTwist = {
          move: move,
          spec: spec,
          startTime: now,
          durationMs: 620,
          targetAngle: spec.cwAngleRad * move.amount,
        };
        twistIdx++;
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

    stage.renderer.render(stage.scene, stage.camera);
    if (visible && !reduced) {
      rafId = window.requestAnimationFrame(renderFrame);
    } else {
      rafId = null;
    }
  }

  const stopVis = observeVisibility(mountEl, (isVis) => {
    visible = isVis;
    if (visible && !disposed && !rafId && !reduced) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  });

  stage.renderer.render(stage.scene, stage.camera);
  if (!reduced) rafId = window.requestAnimationFrame(renderFrame);

  return {
    setScrollRotation(rad) {
      scrollRot = rad;
      if (reduced || !visible) {
        root.rotation.y = rotY + scrollRot;
        stage.renderer.render(stage.scene, stage.camera);
      }
    },
    dispose() {
      disposed = true;
      stopVis();
      drag.dispose();
      stage.ro.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      if (parallax) window.removeEventListener('pointermove', onPointerMove);
      bodyGeo.dispose();
      stickerGeo.dispose();
      mats.bodyMat.dispose();
      Object.values(mats.stickerMats).forEach((m) => m.dispose());
      stage.renderer.dispose();
      stage.renderer.domElement.remove();
    },
  };
}

export function mountExplodedCube(mountEl, options = {}) {
  if (!mountEl) return null;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cameraDistance = options.cameraDistance ?? 21.5;
  const initialExplode = options.initialExplode ?? (reduced ? 0.72 : 0.25);

  let stage;
  try {
    stage = createStageRenderer(mountEl, cameraDistance, 36);
  } catch {
    return null;
  }

  const amb = new THREE.AmbientLight(0xffffff, 1.25);
  const key = new THREE.DirectionalLight(0xffffff, 1.45);
  key.position.set(5, 7, 8);
  const rim = new THREE.DirectionalLight(0x88b4ff, 0.95);
  rim.position.set(-6, -3, -5);
  stage.scene.add(amb, key, rim);

  const bodyGeo = new RoundedBoxGeometry(0.96, 0.96, 0.96, 2, 0.065);
  const stickerGeo = createRoundedStickerGeometry(0.83, 0.085);
  const mats = createCubeMaterials();

  const root = new THREE.Group();
  const dragSpinGroup = new THREE.Group();
  root.add(dragSpinGroup);
  root.rotation.set(-2.6, 0.74, 0.03);
  stage.scene.add(root);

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
  coreGroup.add(new THREE.Mesh(coreCenterGeo, coreMat));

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
  for (let i = 0; i < axesConfigs.length; i++) {
    const cfg = axesConfigs[i];
    const shaft = new THREE.Mesh(shaftGeo, coreMat);
    shaft.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
    coreGroup.add(shaft);

    const cap = new THREE.Mesh(capGeo, capMat);
    cap.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
    cap.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    coreGroup.add(cap);
  }
  dragSpinGroup.add(coreGroup);

  const state = createSolvedCube();
  const cubieEntries = [];
  const pickables = [];

  for (let i = 0; i < state.cubies.length; i++) {
    const cubie = state.cubies[i];
    const mesh = createCubieMesh(cubie, bodyGeo, stickerGeo, mats.bodyMat, mats.stickerMats, pickables);
    syncCubieToState(mesh, cubie);
    dragSpinGroup.add(mesh);

    const hx = cubie.homePosition[0];
    const hy = cubie.homePosition[1];
    const hz = cubie.homePosition[2];
    const sum = Math.abs(hx) + Math.abs(hy) + Math.abs(hz);
    cubieEntries.push({
      mesh: mesh,
      base: new THREE.Vector3(hx, hy, hz),
      mult: sum === 1 ? 0.85 : sum === 2 ? 1.12 : 1.38,
    });
  }

  const drag = attachCubeDrag(stage.renderer, stage.camera, pickables, dragSpinGroup);

  let explode = initialExplode;
  let targetExplode = initialExplode;
  let visible = true;
  let disposed = false;
  let rafId = null;
  const startTime = performance.now();

  function applyPositions(t, elapsed) {
    const breath = reduced ? 0 : Math.sin(elapsed * 1.15) * 0.05;
    const eased = easeInOutCubic(Math.max(0, Math.min(1, t + breath)));

    for (let i = 0; i < cubieEntries.length; i++) {
      const entry = cubieEntries[i];
      const spread = 1 + eased * 0.94 * entry.mult;
      entry.mesh.position.set(
        entry.base.x * spread,
        entry.base.y * spread,
        entry.base.z * spread
      );
      entry.mesh.rotation.set(eased * entry.base.y * 0.09, eased * entry.base.x * 0.09, 0);
    }

    coreGroup.scale.setScalar(0.65 + eased * 0.45);
    coreGroup.visible = eased > 0.04;
    root.position.y = reduced ? 0 : Math.sin(elapsed * 1.1) * 0.12;

    if (!drag.isDragging()) {
      root.rotation.y = 0.74 + eased * 0.42 + (reduced ? 0 : Math.sin(elapsed * 0.5) * 0.1);
      root.rotation.x = -2.6 + eased * 0.08;
    }
  }

  function renderFrame(now) {
    if (disposed) return;
    const elapsed = (now - startTime) * 0.001;
    drag.stepInertia();
    explode += (targetExplode - explode) * 0.12;
    applyPositions(explode, elapsed);
    stage.renderer.render(stage.scene, stage.camera);

    if (visible && !reduced) {
      rafId = window.requestAnimationFrame(renderFrame);
    } else {
      rafId = null;
    }
  }

  const stopVis = observeVisibility(mountEl, (isVis) => {
    visible = isVis;
    if (visible && !disposed && !rafId && !reduced) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  });

  applyPositions(explode, 0);
  stage.renderer.render(stage.scene, stage.camera);
  if (!reduced) rafId = window.requestAnimationFrame(renderFrame);

  return {
    setExplode(value) {
      targetExplode = Math.max(0, Math.min(1, value));
      if (reduced || !visible) {
        explode = targetExplode;
        applyPositions(explode, 0);
        stage.renderer.render(stage.scene, stage.camera);
      }
    },
    dispose() {
      disposed = true;
      stopVis();
      drag.dispose();
      stage.ro.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      bodyGeo.dispose();
      stickerGeo.dispose();
      coreCenterGeo.dispose();
      shaftGeo.dispose();
      capGeo.dispose();
      coreMat.dispose();
      capMat.dispose();
      mats.bodyMat.dispose();
      Object.values(mats.stickerMats).forEach((m) => m.dispose());
      stage.renderer.dispose();
      stage.renderer.domElement.remove();
    },
  };
}

export function mountMechanicsCube(mountEl, options = {}) {
  if (!mountEl) return null;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const onMove = options.onMove;

  let stage;
  try {
    stage = createStageRenderer(mountEl, 15.8, 34);
  } catch {
    return null;
  }

  const bodyGeo = new RoundedBoxGeometry(0.996, 0.996, 0.996, 2, 0.045);
  const stickerGeo = createRoundedStickerGeometry(0.87, 0.085);
  const mats = createCubeMaterials();

  const root = new THREE.Group();
  const dragSpinGroup = new THREE.Group();
  const cubeGroup = new THREE.Group();
  const pivotGroup = new THREE.Group();
  dragSpinGroup.add(cubeGroup, pivotGroup);
  root.add(dragSpinGroup);
  root.rotation.set(-2.58, 0.76, 0.05);
  stage.scene.add(root);

  let state = createSolvedCube();
  const cubieMeshes = new Map();
  const pickables = [];

  for (let i = 0; i < state.cubies.length; i++) {
    const cubie = state.cubies[i];
    const mesh = createCubieMesh(cubie, bodyGeo, stickerGeo, mats.bodyMat, mats.stickerMats, pickables);
    syncCubieToState(mesh, cubie);
    cubieMeshes.set(cubie.id, mesh);
    cubeGroup.add(mesh);
  }

  const drag = attachCubeDrag(stage.renderer, stage.camera, pickables, dragSpinGroup);

  function syncAll() {
    for (let i = 0; i < state.cubies.length; i++) {
      const cubie = state.cubies[i];
      const mesh = cubieMeshes.get(cubie.id);
      if (mesh) {
        cubeGroup.add(mesh);
        syncCubieToState(mesh, cubie);
      }
    }
    pivotGroup.rotation.set(0, 0, 0);
  }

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
  const queue = [];
  let activeTurn = null;
  let nextAutoAt = performance.now() + 700;
  let lastUserAt = 0;
  let visible = true;
  let disposed = false;
  let rafId = null;

  function beginMove(move, now) {
    const spec = FACE_AXES[move.face];
    if (!spec) return;
    const layer = getLayerCubies(state, move.face);
    pivotGroup.rotation.set(0, 0, 0);
    for (let i = 0; i < layer.length; i++) {
      const m = cubieMeshes.get(layer[i].id);
      if (m) pivotGroup.add(m);
    }

    activeTurn = {
      move: move,
      spec: spec,
      startTime: now,
      durationMs: reduced ? 1 : 560,
      targetAngle: spec.cwAngleRad * move.amount,
    };
    if (typeof onMove === 'function') onMove(move);
  }

  function finishMove() {
    state = applyMove(state, activeTurn.move);
    syncAll();
    activeTurn = null;
    nextAutoAt = performance.now() + 780;
  }

  function renderFrame(now) {
    if (disposed) return;

    const elapsed = now * 0.001;
    drag.stepInertia();
    root.position.y = reduced ? 0 : Math.sin(elapsed * 1.1) * 0.1;
    if (!drag.isDragging()) {
      root.rotation.y = 0.76 + (reduced ? 0 : Math.sin(elapsed * 0.45) * 0.14);
    }

    if (!activeTurn && !drag.isDragging()) {
      if (queue.length > 0) {
        beginMove(queue.shift(), now);
      } else if (!reduced && now >= nextAutoAt && now - lastUserAt > 3400) {
        beginMove(demoCycle[cycleIdx % demoCycle.length], now);
        cycleIdx++;
      }
    }

    if (activeTurn) {
      const t = Math.min(1, (now - activeTurn.startTime) / activeTurn.durationMs);
      pivotGroup.rotation[activeTurn.spec.axis] =
        activeTurn.targetAngle * easeInOutCubic(t);
      if (t >= 1) finishMove();
    }

    stage.renderer.render(stage.scene, stage.camera);
    if (visible && !disposed) {
      rafId = window.requestAnimationFrame(renderFrame);
    } else {
      rafId = null;
    }
  }

  const stopVis = observeVisibility(mountEl, (isVis) => {
    visible = isVis;
    if (visible && !disposed && !rafId) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  });

  stage.renderer.render(stage.scene, stage.camera);
  rafId = window.requestAnimationFrame(renderFrame);

  return {
    triggerMove(face, amount = 1) {
      if (!FACE_AXES[face]) return;
      lastUserAt = performance.now();
      if (queue.length < 6) queue.push({ face: face, amount: amount });
      if (!rafId && !disposed) rafId = window.requestAnimationFrame(renderFrame);
    },
    dispose() {
      disposed = true;
      stopVis();
      drag.dispose();
      stage.ro.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      bodyGeo.dispose();
      stickerGeo.dispose();
      mats.bodyMat.dispose();
      Object.values(mats.stickerMats).forEach((m) => m.dispose());
      stage.renderer.dispose();
      stage.renderer.domElement.remove();
    },
  };
}
