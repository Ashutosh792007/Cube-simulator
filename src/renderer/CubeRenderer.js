import * as THREE from 'three';
import { OrbitControls } from '../../vendor/OrbitControls.js';
import { RoundedBoxGeometry } from '../../vendor/RoundedBoxGeometry.js';
import { FACE_AXES, FACE_COLORS, FACES } from '../cube/types.js';
import { createSolvedCube } from '../cube/createSolvedCube.js';
import { applyMove, getLayerCubies, isSolved } from '../cube/applyMove.js';
import { invertMove } from '../cube/notation.js';

const DEFAULT_CAMERA_POS = new THREE.Vector3(3.9, 3.6, 6.4);

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Creates a crisp flat rounded-corner sticker tile matching the reference cube.
 */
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

export class CubeRenderer {
  constructor(mountEl, callbacks = {}) {
    this.mountEl = mountEl;
    this.callbacks = callbacks;

    this.state = createSolvedCube();
    this.history = [];
    this.queue = [];
    this.activeTurn = null;
    this.liveDrag = null;
    this.cameraResetAnim = null;
    this.disposed = false;
    this.rafId = null;

    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.cubieMeshes = new Map();
    this.pickableMeshes = [];

    this._initScene();
    this._buildCube();
    this._bindEvents();
    this._emitChange();
    this._loop(performance.now());
  }

  _initScene() {
    this.scene = new THREE.Scene();

    const width = Math.max(1, this.mountEl.clientWidth);
    const height = Math.max(1, this.mountEl.clientHeight);

    this.camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 60);
    this.camera.position.copy(DEFAULT_CAMERA_POS);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.mountEl.appendChild(this.renderer.domElement);

    // Crisp flat unlit studio scene — matches clean vector cube colors directly
    this.cubeGroup = new THREE.Group();
    this.pivotGroup = new THREE.Group();
    this.scene.add(this.cubeGroup);
    this.scene.add(this.pivotGroup);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minDistance = 5.0;
    this.controls.maxDistance = 13.0;
    this.controls.minPolarAngle = 0.22;
    this.controls.maxPolarAngle = Math.PI - 0.22;
    this.controls.target.set(0, 0, 0);
    this.controls.update();

    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    if (width / height < 0.85) this.camera.position.setLength(10.6);
  }

  _buildCube() {
    // Solid flush jet-black frame with subtle edge rounding
    this.bodyGeo = new RoundedBoxGeometry(0.996, 0.996, 0.996, 2, 0.045);
    this.stickerGeo = createRoundedStickerGeometry(0.87, 0.085);

    this.bodyMat = new THREE.MeshBasicMaterial({
      color: 0x0b0b0d,
    });

    this.stickerMats = {};
    for (const face of FACES) {
      this.stickerMats[face] = new THREE.MeshBasicMaterial({
        color: new THREE.Color(FACE_COLORS[face]),
      });
    }

    for (const cubie of this.state.cubies) {
      const group = new THREE.Group();
      group.userData.cubieId = cubie.id;

      const body = new THREE.Mesh(this.bodyGeo, this.bodyMat);
      body.userData.cubieId = cubie.id;
      group.add(body);
      this.pickableMeshes.push(body);

      for (const face of FACES) {
        if (cubie.stickers[face] !== null) {
          const placement = getStickerPlacement(face);
          const sticker = new THREE.Mesh(this.stickerGeo, this.stickerMats[face]);
          sticker.position.set(...placement.pos);
          sticker.rotation.set(...placement.rot);
          sticker.userData.cubieId = cubie.id;
          sticker.userData.homeFace = face;
          group.add(sticker);
          this.pickableMeshes.push(sticker);
        }
      }

      this.cubieMeshes.set(cubie.id, group);
      this.cubeGroup.add(group);
    }

    this._syncMeshesToState();
  }

  _syncMeshesToState() {
    const mat = new THREE.Matrix4();
    const xVec = new THREE.Vector3();
    const yVec = new THREE.Vector3();
    const zVec = new THREE.Vector3();

    for (const cubie of this.state.cubies) {
      const mesh = this.cubieMeshes.get(cubie.id);
      if (!mesh) continue;
      mesh.position.set(cubie.position[0], cubie.position[1], cubie.position[2]);
      xVec.set(...cubie.basis[0]);
      yVec.set(...cubie.basis[1]);
      zVec.set(...cubie.basis[2]);
      mat.makeBasis(xVec, yVec, zVec);
      mesh.quaternion.setFromRotationMatrix(mat);
    }
  }

  _bindEvents() {
    const dom = this.renderer.domElement;

    this._onResize = () => {
      if (this.disposed) return;
      const w = Math.max(1, this.mountEl.clientWidth);
      const h = Math.max(1, this.mountEl.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    // CAPTURE phase listener intercepts clicks on the cube BEFORE OrbitControls!
    this._onPointerDown = (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (this.activeTurn || this.queue.length > 0) {
        // Don't let orbit grab mid-turn either
        const hit = this._pickCube(e);
        if (hit) {
          e.stopImmediatePropagation();
          e.preventDefault();
        }
        return;
      }

      const hit = this._pickCube(e);
      if (!hit) {
        // Clicked background -> let OrbitControls orbit smoothly
        return;
      }

      // Clicked directly on the cube -> LOCK OrbitControls until pointerup!
      e.stopImmediatePropagation();
      e.preventDefault();
      try {
        dom.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if unsupported
      }
      this.controls.enabled = false;
      this.cameraResetAnim = null;

      // Determine closest world face normal from the hit point's outward normal
      const worldNormal = new THREE.Vector3();
      worldNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      const snapped = this._snapToAxisNormal(worldNormal);

      this.liveDrag = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        cubieId: hit.object.userData.cubieId,
        normal: snapped,
        locked: false, // Becomes true once drag direction & layer are chosen
        face: null,
        spec: null,
        screenDir: null,
        cwSign: 1,
        currentAngle: 0,
        layerMeshes: [],
      };
    };

    this._onPointerMove = (e) => {
      if (!this.liveDrag || e.pointerId !== this.liveDrag.pointerId) return;
      e.stopImmediatePropagation();
      e.preventDefault();

      const dx = e.clientX - this.liveDrag.startX;
      const dy = e.clientY - this.liveDrag.startY;
      const dist = Math.hypot(dx, dy);

      if (!this.liveDrag.locked) {
        if (dist < 10) return;
        const axisPick = this._pickDragAxis(dx, dy, this.liveDrag.cubieId, this.liveDrag.normal);
        if (!axisPick) return;

        // Attach the 9 cubies of that face to the temporary pivot for LIVE rotation!
        const layerCubies = getLayerCubies(this.state, axisPick.face);
        const layerMeshes = layerCubies
          .map((c) => this.cubieMeshes.get(c.id))
          .filter(Boolean);

        this.pivotGroup.rotation.set(0, 0, 0);
        for (const m of layerMeshes) this.pivotGroup.add(m);

        this.liveDrag.locked = true;
        this.liveDrag.face = axisPick.face;
        this.liveDrag.spec = axisPick.spec;
        this.liveDrag.screenDir = axisPick.screenDir;
        this.liveDrag.cwSign = axisPick.cwSign;
        this.liveDrag.layerMeshes = layerMeshes;
      }

      // Project total drag delta onto the chosen screen tangent for live speedcube feel
      const projPx = dx * this.liveDrag.screenDir.x + (-dy) * this.liveDrag.screenDir.y;
      const angle = THREE.MathUtils.clamp((projPx / 135) * (Math.PI / 2), -Math.PI, Math.PI);
      this.liveDrag.currentAngle = angle;
      this.pivotGroup.rotation[this.liveDrag.spec.axis] = angle;
    };

    this._onPointerUp = (e) => {
      if (!this.liveDrag || e.pointerId !== this.liveDrag.pointerId) return;
      e.stopImmediatePropagation();

      try {
        dom.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }

      const drag = this.liveDrag;
      this.liveDrag = null;
      this.controls.enabled = true;

      if (!drag.locked) return;

      // Snap to nearest quarter turn (threshold ~22 deg for snappy speedcube feel)
      const angle = drag.currentAngle;
      const quarter = Math.PI / 2;
      let steps = 0;

      if (Math.abs(angle) > 0.36) {
        steps = Math.round(angle / quarter);
        if (steps === 0) steps = angle > 0 ? 1 : -1;
      }

      // Clamp to -2..2
      steps = Math.max(-2, Math.min(2, steps));
      const targetAngle = steps * quarter;

      let commitMove = null;
      if (steps !== 0) {
        if (Math.abs(steps) === 2) {
          commitMove = { face: drag.face, amount: 2 };
        } else {
          const sign = steps > 0 ? 1 : -1;
          commitMove = { face: drag.face, amount: sign === drag.cwSign ? 1 : -1 };
        }
      }

      this.activeTurn = {
        move: commitMove,
        spec: drag.spec,
        layerMeshes: drag.layerMeshes,
        recordHistory: commitMove !== null,
        startTime: performance.now(),
        durationMs: this.reducedMotion ? 0 : 140,
        startAngle: angle,
        targetAngle,
      };
    };

    window.addEventListener('resize', this._onResize);
    dom.addEventListener('pointerdown', this._onPointerDown, { capture: true, passive: false });
    dom.addEventListener('pointermove', this._onPointerMove, { capture: true, passive: false });
    dom.addEventListener('pointerup', this._onPointerUp, { capture: true });
    dom.addEventListener('pointercancel', this._onPointerUp, { capture: true });
  }

  _snapToAxisNormal(v) {
    const ax = Math.abs(v.x);
    const ay = Math.abs(v.y);
    const az = Math.abs(v.z);
    if (ax >= ay && ax >= az) return [v.x >= 0 ? 1 : -1, 0, 0];
    if (ay >= ax && ay >= az) return [0, v.y >= 0 ? 1 : -1, 0];
    return [0, 0, v.z >= 0 ? 1 : -1];
  }

  _pickCube(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickableMeshes, false);
    return hits[0] || null;
  }

  _pickDragAxis(dx, dy, cubieId, normalArr) {
    const cubie = this.state.cubies.find((c) => c.id === cubieId);
    if (!cubie) return null;

    const normal = new THREE.Vector3(...normalArr);
    const dragScreen = new THREE.Vector2(dx, -dy).normalize();

    const candidates = [
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, 0, 1),
    ].filter((axis) => Math.abs(axis.dot(normal)) < 0.1);

    const rect = this.renderer.domElement.getBoundingClientRect();
    const cubiePos = new THREE.Vector3(...cubie.position);

    let best = null;
    for (const axis of candidates) {
      const tangent = new THREE.Vector3().crossVectors(axis, normal).normalize();
      const p0 = cubiePos.clone().project(this.camera);
      const p1 = cubiePos.clone().add(tangent).project(this.camera);
      const screenDir = new THREE.Vector2(
        (p1.x - p0.x) * rect.width,
        (p1.y - p0.y) * rect.height
      );

      if (screenDir.lengthSq() < 1e-4) continue;
      screenDir.normalize();

      const score = Math.abs(dragScreen.dot(screenDir));
      if (!best || score > best.score) {
        best = { axis, screenDir, score };
      }
    }

    if (!best || best.score < 0.45) return null;

    const coordIndex = best.axis.x !== 0 ? 0 : best.axis.y !== 0 ? 1 : 2;
    const layer = cubie.position[coordIndex];

    const face =
      coordIndex === 0
        ? layer === 1 ? 'R' : layer === -1 ? 'L' : 'M'
        : coordIndex === 1
          ? layer === 1 ? 'U' : layer === -1 ? 'D' : 'E'
          : layer === 1 ? 'F' : layer === -1 ? 'B' : 'S';

    const spec = FACE_AXES[face];
    return {
      face,
      spec,
      screenDir: best.screenDir,
      cwSign: spec.cwAngleRad >= 0 ? 1 : -1,
    };
  }

  enqueueMove(move, options = {}) {
    if (this.disposed) return;
    this.queue.push({
      move,
      recordHistory: options.recordHistory !== false,
      durationMs: options.durationMs ?? (move.amount === 2 ? 260 : 185),
    });
    this._emitChange();
  }

  enqueueSequence(moves, options = {}) {
    if (this.disposed) return;
    for (const move of moves) {
      this.queue.push({
        move,
        recordHistory: options.recordHistory !== false,
        durationMs: options.durationMs ?? (move.amount === 2 ? 185 : 130),
      });
    }
    this._emitChange();
  }

  undo() {
    if (this.activeTurn || this.liveDrag || this.queue.length > 0 || this.history.length === 0) {
      return false;
    }
    const last = this.history.pop();
    this.enqueueMove(invertMove(last), { recordHistory: false, durationMs: 180 });
    return true;
  }

  reset() {
    if (this.liveDrag?.locked) {
      for (const m of this.liveDrag.layerMeshes) this.cubeGroup.add(m);
    }
    this.liveDrag = null;
    this.controls.enabled = true;

    if (this.activeTurn) {
      for (const mesh of this.activeTurn.layerMeshes) this.cubeGroup.add(mesh);
      this.activeTurn = null;
    }
    this.pivotGroup.rotation.set(0, 0, 0);
    this.queue = [];
    this.history = [];
    this.state = createSolvedCube();
    this._syncMeshesToState();
    this._emitChange();
  }

  resetView() {
    const startPos = this.camera.position.clone();
    const targetPos = DEFAULT_CAMERA_POS.clone();
    if (this.camera.aspect < 0.85) targetPos.setLength(10.6);

    if (this.reducedMotion) {
      this.camera.position.copy(targetPos);
      this.controls.target.set(0, 0, 0);
      this.controls.update();
      return;
    }

    this.cameraResetAnim = {
      startTime: performance.now(),
      duration: 420,
      startPos,
      targetPos,
    };
  }

  isBusy() {
    return Boolean(this.activeTurn) || Boolean(this.liveDrag?.locked) || this.queue.length > 0;
  }

  _startNextTurn(now) {
    if (this.activeTurn || this.liveDrag || this.queue.length === 0) return;

    const item = this.queue.shift();
    const { move, recordHistory, durationMs } = item;
    const spec = FACE_AXES[move.face];

    const layerCubies = getLayerCubies(this.state, move.face);
    const layerMeshes = layerCubies
      .map((c) => this.cubieMeshes.get(c.id))
      .filter(Boolean);

    this.pivotGroup.rotation.set(0, 0, 0);
    for (const mesh of layerMeshes) this.pivotGroup.add(mesh);

    const angleMultiplier = move.amount === 1 ? 1 : move.amount === -1 ? -1 : 2;
    const targetAngle = spec.cwAngleRad * angleMultiplier;

    this.activeTurn = {
      move,
      spec,
      layerMeshes,
      recordHistory,
      startTime: now,
      durationMs: this.reducedMotion ? 0 : durationMs,
      startAngle: 0,
      targetAngle,
    };

    if (this.reducedMotion) this._finishTurn();
  }

  _finishTurn() {
    if (!this.activeTurn) return;
    const { move, layerMeshes, recordHistory } = this.activeTurn;

    for (const mesh of layerMeshes) this.cubeGroup.add(mesh);
    this.pivotGroup.rotation.set(0, 0, 0);

    if (move) {
      this.state = applyMove(this.state, move);
      if (recordHistory) this.history.push(move);
    }

    this._syncMeshesToState();
    this.activeTurn = null;
    this._emitChange();
  }

  _emitChange() {
    if (typeof this.callbacks.onStateChange === 'function') {
      this.callbacks.onStateChange({
        solved: isSolved(this.state),
        history: [...this.history],
        busy: this.isBusy(),
        pendingCount: this.queue.length,
      });
    }
  }

  _loop(now) {
    if (this.disposed) return;

    if (!this.activeTurn && !this.liveDrag && this.queue.length > 0) {
      this._startNextTurn(now);
    }

    if (this.activeTurn) {
      const elapsed = now - this.activeTurn.startTime;
      const t = Math.min(1, elapsed / Math.max(1, this.activeTurn.durationMs));
      const eased = easeOutCubic(t);
      const angle =
        this.activeTurn.startAngle +
        (this.activeTurn.targetAngle - this.activeTurn.startAngle) * eased;
      this.pivotGroup.rotation[this.activeTurn.spec.axis] = angle;

      if (t >= 1) this._finishTurn();
    }

    if (this.cameraResetAnim) {
      const t = Math.min(
        1,
        (now - this.cameraResetAnim.startTime) / this.cameraResetAnim.duration
      );
      const eased = easeOutCubic(t);
      this.camera.position.lerpVectors(
        this.cameraResetAnim.startPos,
        this.cameraResetAnim.targetPos,
        eased
      );
      this.controls.target.set(0, 0, 0);
      if (t >= 1) this.cameraResetAnim = null;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.rafId = window.requestAnimationFrame((ts) => this._loop(ts));
  }

  dispose() {
    this.disposed = true;
    if (this.rafId) window.cancelAnimationFrame(this.rafId);

    const dom = this.renderer.domElement;
    window.removeEventListener('resize', this._onResize);
    dom.removeEventListener('pointerdown', this._onPointerDown, { capture: true });
    dom.removeEventListener('pointermove', this._onPointerMove, { capture: true });
    dom.removeEventListener('pointerup', this._onPointerUp, { capture: true });
    dom.removeEventListener('pointercancel', this._onPointerUp, { capture: true });

    this.controls.dispose();
    this.bodyGeo?.dispose();
    this.stickerGeo?.dispose();
    this.bodyMat?.dispose();
    for (const mat of Object.values(this.stickerMats || {})) mat.dispose();
    this.renderer.dispose();
    dom.remove();
  }
}
