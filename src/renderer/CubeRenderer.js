import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { FACE_AXES, FACE_COLORS, FACES } from '../cube/types.js';
import { createSolvedCube } from '../cube/createSolvedCube.js';
import { applyMove, getLayerCubies, isSolved } from '../cube/applyMove.js';
import {
  applyMove2,
  applyMoves2,
  createSolvedCube2,
  getLayerCubies2,
  isSolved2,
} from '../cube/cube2.js';
import { invertMove } from '../cube/notation.js';

const CAMERA_POS_3 = new THREE.Vector3(4.55, 4.15, 7.5);
const CAMERA_POS_2 = new THREE.Vector3(3.4, 3.1, 5.6);
const MIN_DIST = 5.4;
const MAX_DIST = 15.5;

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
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

export class CubeRenderer {
  constructor(mountEl, callbacks = {}) {
    this.mountEl = mountEl;
    this.callbacks = callbacks;

    this.mode = '3x3';
    this.size = 3;
    this.state = createSolvedCube();
    this.history = [];
    this.queue = [];
    this.activeTurn = null;
    this.liveDrag = null;
    this.orbitDrag = null;
    this.activePointers = new Map();
    this.pinchDist = null;
    this.cameraResetAnim = null;
    this.disposed = false;
    this.rafId = null;

    this.velH = 0;
    this.velV = 0;
    this.targetDistance = CAMERA_POS_3.length();
    this.currentDistance = this.targetDistance;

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
    this.camUp = new THREE.Vector3(0, 1, 0);
    this._setCameraView(
      CAMERA_POS_3,
      this._computeOrthogonalUp(CAMERA_POS_3, new THREE.Vector3(0, 1, 0))
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.mountEl.appendChild(this.renderer.domElement);

    // Keep cubeGroup unrotated while the camera orbits so layer picking stays exact at any angle
    this.cubeGroup = new THREE.Group();
    this.pivotGroup = new THREE.Group();
    this.scene.add(this.cubeGroup);
    this.scene.add(this.pivotGroup);

    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();

    if (width / height < 0.85) {
      this.targetDistance = 12.0;
      this.currentDistance = 12.0;
      this.camera.position.setLength(12.0);
      this.camera.lookAt(0, 0, 0);
    }
  }

  _computeOrthogonalUp(camPos, refUp) {
    const viewDir = camPos.clone().normalize();
    const up = refUp.clone();
    up.sub(viewDir.clone().multiplyScalar(up.dot(viewDir)));
    if (up.lengthSq() < 1e-6) {
      up.set(0, 0, -1).sub(viewDir.clone().multiplyScalar(-viewDir.z));
    }
    return up.normalize();
  }

  _setCameraView(pos, up) {
    this.camera.position.copy(pos);
    this.camUp.copy(up).normalize();
    this.camera.up.copy(this.camUp);
    this.camera.lookAt(0, 0, 0);
  }

  // Quaternion trackball orbit has no polar clamp so users can flip smoothly bottom-to-top
  _applyTrackballDelta(angleH, angleV) {
    if (Math.abs(angleH) < 1e-6 && Math.abs(angleV) < 1e-6) return;

    const pos = this.camera.position.clone();
    const up = this.camUp.clone().normalize();

    if (Math.abs(angleH) >= 1e-6) {
      const qH = new THREE.Quaternion().setFromAxisAngle(up, angleH);
      pos.applyQuaternion(qH);
      up.applyQuaternion(qH);
    }

    if (Math.abs(angleV) >= 1e-6) {
      const right = new THREE.Vector3().crossVectors(up, pos).normalize();
      if (right.lengthSq() > 1e-6) {
        const qV = new THREE.Quaternion().setFromAxisAngle(right, angleV);
        pos.applyQuaternion(qV);
        up.applyQuaternion(qV);
      }
    }

    pos.setLength(this.currentDistance);
    this._setCameraView(pos, this._computeOrthogonalUp(pos, up));
  }

  _posScale() {
    return this.mode === '2x2' ? 0.5 : 1;
  }

  _clearCubeMeshes() {
    if (this.liveDrag && this.liveDrag.locked) {
      for (let i = 0; i < this.liveDrag.layerMeshes.length; i++) {
        this.cubeGroup.add(this.liveDrag.layerMeshes[i]);
      }
    }
    this.liveDrag = null;
    this.orbitDrag = null;

    if (this.activeTurn) {
      for (let i = 0; i < this.activeTurn.layerMeshes.length; i++) {
        this.cubeGroup.add(this.activeTurn.layerMeshes[i]);
      }
    }
    this.activeTurn = null;
    this.pivotGroup.rotation.set(0, 0, 0);

    this.cubieMeshes.forEach((mesh) => this.cubeGroup.remove(mesh));
    this.cubieMeshes.clear();
    this.pickableMeshes = [];
  }

  _buildCube() {
    if (!this.bodyGeo) {
      this.bodyGeo = new RoundedBoxGeometry(0.996, 0.996, 0.996, 2, 0.045);
      this.stickerGeo = createRoundedStickerGeometry(0.87, 0.085);
      this.bodyMat = new THREE.MeshBasicMaterial({ color: 0x0b0b0d });

      this.stickerMats = {};
      for (let i = 0; i < FACES.length; i++) {
        const face = FACES[i];
        this.stickerMats[face] = new THREE.MeshBasicMaterial({
          color: new THREE.Color(FACE_COLORS[face]),
        });
      }
    }

    for (let i = 0; i < this.state.cubies.length; i++) {
      const cubie = this.state.cubies[i];
      const hx = cubie.homePosition[0];
      const hy = cubie.homePosition[1];
      const hz = cubie.homePosition[2];

      const group = new THREE.Group();
      group.userData.cubieId = cubie.id;

      const body = new THREE.Mesh(this.bodyGeo, this.bodyMat);
      body.userData.cubieId = cubie.id;
      group.add(body);
      this.pickableMeshes.push(body);

      // Attach stickers to local home faces so rotating by cubie.basis never double-rotates colors
      const homeFaces = {
        R: hx === 1,
        L: hx === -1,
        U: hy === 1,
        D: hy === -1,
        F: hz === 1,
        B: hz === -1,
      };

      for (let j = 0; j < FACES.length; j++) {
        const face = FACES[j];
        if (!homeFaces[face]) continue;
        const placement = getStickerPlacement(face);
        const sticker = new THREE.Mesh(this.stickerGeo, this.stickerMats[face]);
        sticker.position.set(placement.pos[0], placement.pos[1], placement.pos[2]);
        sticker.rotation.set(placement.rot[0], placement.rot[1], placement.rot[2]);
        sticker.userData.cubieId = cubie.id;
        sticker.userData.homeFace = face;
        group.add(sticker);
        this.pickableMeshes.push(sticker);
      }

      this.cubieMeshes.set(cubie.id, group);
      this.cubeGroup.add(group);
    }

    this._syncMeshesToState();
  }

  setMode(nextMode, restoreHistory = []) {
    const validMode = nextMode === '2x2' || nextMode === 2 ? '2x2' : '3x3';

    this._clearCubeMeshes();
    this.queue = [];
    this.mode = validMode;
    this.size = validMode === '2x2' ? 2 : 3;

    const validHistory = Array.isArray(restoreHistory) ? [...restoreHistory] : [];
    if (this.mode === '2x2') {
      const cleanMoves = validHistory.filter((m) => FACES.includes(m.face));
      this.state = applyMoves2(createSolvedCube2(), cleanMoves);
      this.history = cleanMoves;
    } else {
      let nextState = createSolvedCube();
      for (let i = 0; i < validHistory.length; i++) {
        nextState = applyMove(nextState, validHistory[i]);
      }
      this.state = nextState;
      this.history = validHistory;
    }

    this._buildCube();
    this.resetView();
    this._emitChange('restore');
  }

  setSize(nextSize, restoreHistory = []) {
    this.setMode(nextSize === 2 ? '2x2' : '3x3', restoreHistory);
  }

  _getLayer(face) {
    return this.mode === '2x2'
      ? getLayerCubies2(this.state, face)
      : getLayerCubies(this.state, face);
  }

  _apply(move) {
    return this.mode === '2x2'
      ? applyMove2(this.state, move)
      : applyMove(this.state, move);
  }

  _isSolved() {
    return this.mode === '2x2' ? isSolved2(this.state) : isSolved(this.state);
  }

  _syncMeshesToState() {
    const mat = new THREE.Matrix4();
    const xVec = new THREE.Vector3();
    const yVec = new THREE.Vector3();
    const zVec = new THREE.Vector3();
    const s = this._posScale();

    for (let i = 0; i < this.state.cubies.length; i++) {
      const cubie = this.state.cubies[i];
      const mesh = this.cubieMeshes.get(cubie.id);
      if (!mesh) continue;
      mesh.position.set(cubie.position[0] * s, cubie.position[1] * s, cubie.position[2] * s);
      xVec.set(cubie.basis[0][0], cubie.basis[0][1], cubie.basis[0][2]);
      yVec.set(cubie.basis[1][0], cubie.basis[1][1], cubie.basis[1][2]);
      zVec.set(cubie.basis[2][0], cubie.basis[2][1], cubie.basis[2][2]);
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

    this._onContextMenu = (e) => e.preventDefault();

    this._onWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.cameraResetAnim = null;
      this.targetDistance = THREE.MathUtils.clamp(
        this.targetDistance * (1 + e.deltaY * 0.0012),
        MIN_DIST,
        MAX_DIST
      );
    };

    this._onPointerDown = (e) => {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 2) {
        if (this.liveDrag && this.liveDrag.locked) {
          for (let i = 0; i < this.liveDrag.layerMeshes.length; i++) {
            this.cubeGroup.add(this.liveDrag.layerMeshes[i]);
          }
          this.pivotGroup.rotation.set(0, 0, 0);
        }
        this.liveDrag = null;
        this.orbitDrag = null;
        const pts = Array.from(this.activePointers.values());
        this.pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        return;
      }

      if (e.button !== 0 && e.button !== 2 && e.pointerType === 'mouse') return;

      e.stopPropagation();
      e.preventDefault();
      try {
        dom.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if unsupported
      }

      this.cameraResetAnim = null;
      const forceOrbit = e.button === 2 || e.shiftKey;
      const hit = forceOrbit ? null : this._pickCube(e);

      if (!hit || this.activeTurn || this.queue.length > 0) {
        if (!hit || forceOrbit) {
          this.velH = 0;
          this.velV = 0;
          this.orbitDrag = {
            pointerId: e.pointerId,
            lastX: e.clientX,
            lastY: e.clientY,
          };
        }
        return;
      }

      const worldNormal = new THREE.Vector3();
      worldNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).normalize();
      const dragNormal = this._snapToAxisNormal(worldNormal);

      this.liveDrag = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        cubieId: hit.object.userData.cubieId,
        normal: dragNormal,
        locked: false,
        face: null,
        spec: null,
        screenDir: null,
        cwSign: 1,
        currentAngle: 0,
        layerMeshes: [],
      };
    };

    this._onPointerMove = (e) => {
      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (this.activePointers.size === 2 && this.pinchDist !== null) {
        const pts = Array.from(this.activePointers.values());
        const nextDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (nextDist > 10) {
          this.targetDistance = THREE.MathUtils.clamp(
            this.targetDistance * (this.pinchDist / nextDist),
            MIN_DIST,
            MAX_DIST
          );
          this.pinchDist = nextDist;
        }
        return;
      }

      if (this.orbitDrag && e.pointerId === this.orbitDrag.pointerId) {
        e.preventDefault();
        const dx = e.clientX - this.orbitDrag.lastX;
        const dy = e.clientY - this.orbitDrag.lastY;
        this.orbitDrag.lastX = e.clientX;
        this.orbitDrag.lastY = e.clientY;

        const sens = 0.0085;
        const angleH = -dx * sens;
        const angleV = -dy * sens;
        this._applyTrackballDelta(angleH, angleV);
        this.velH = angleH;
        this.velV = angleV;
        return;
      }

      if (!this.liveDrag || e.pointerId !== this.liveDrag.pointerId) return;
      e.preventDefault();

      const dx = e.clientX - this.liveDrag.startX;
      const dy = e.clientY - this.liveDrag.startY;
      if (!this.liveDrag.locked) {
        if (Math.hypot(dx, dy) < 9) return;
        const axisPick = this._pickDragAxis(dx, dy, this.liveDrag.cubieId, this.liveDrag.normal);
        if (!axisPick) return;

        const layerCubies = this._getLayer(axisPick.face);
        const layerMeshes = [];
        for (let i = 0; i < layerCubies.length; i++) {
          const mesh = this.cubieMeshes.get(layerCubies[i].id);
          if (mesh) layerMeshes.push(mesh);
        }

        this.pivotGroup.rotation.set(0, 0, 0);
        for (let i = 0; i < layerMeshes.length; i++) {
          this.pivotGroup.add(layerMeshes[i]);
        }

        this.liveDrag.locked = true;
        this.liveDrag.face = axisPick.face;
        this.liveDrag.spec = axisPick.spec;
        this.liveDrag.screenDir = axisPick.screenDir;
        this.liveDrag.cwSign = axisPick.cwSign;
        this.liveDrag.layerMeshes = layerMeshes;
      }

      const projPx = dx * this.liveDrag.screenDir.x + (-dy) * this.liveDrag.screenDir.y;
      const angle = THREE.MathUtils.clamp((projPx / 130) * (Math.PI / 2), -Math.PI, Math.PI);
      this.liveDrag.currentAngle = angle;
      this.pivotGroup.rotation[this.liveDrag.spec.axis] = angle;
    };

    this._onPointerUp = (e) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) this.pinchDist = null;

      try {
        dom.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }

      if (this.orbitDrag && e.pointerId === this.orbitDrag.pointerId) {
        this.orbitDrag = null;
        return;
      }

      if (!this.liveDrag || e.pointerId !== this.liveDrag.pointerId) return;

      const drag = this.liveDrag;
      this.liveDrag = null;
      if (!drag.locked) return;

      const angle = drag.currentAngle;
      const quarter = Math.PI / 2;
      let steps = 0;

      if (Math.abs(angle) > 0.34) {
        steps = Math.round(angle / quarter);
        if (steps === 0) steps = angle > 0 ? 1 : -1;
      }
      steps = Math.max(-2, Math.min(2, steps));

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
        durationMs: this.reducedMotion ? 0 : 145,
        startAngle: angle,
        targetAngle: steps * quarter,
      };
    };

    window.addEventListener('resize', this._onResize);
    dom.addEventListener('contextmenu', this._onContextMenu);
    dom.addEventListener('wheel', this._onWheel, { passive: false });
    dom.addEventListener('pointerdown', this._onPointerDown, { passive: false });
    dom.addEventListener('pointermove', this._onPointerMove, { passive: false });
    dom.addEventListener('pointerup', this._onPointerUp);
    dom.addEventListener('pointercancel', this._onPointerUp);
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

    const normal = new THREE.Vector3(normalArr[0], normalArr[1], normalArr[2]);
    const dragScreen = new THREE.Vector2(dx, -dy).normalize();
    const allAxes = [
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, 0, 1),
    ];
    const candidates = allAxes.filter((axis) => Math.abs(axis.dot(normal)) < 0.1);

    const rect = this.renderer.domElement.getBoundingClientRect();
    const s = this._posScale();
    const cubiePos = new THREE.Vector3(
      cubie.position[0] * s,
      cubie.position[1] * s,
      cubie.position[2] * s
    );

    let best = null;
    for (let i = 0; i < candidates.length; i++) {
      const axis = candidates[i];
      const tangent = new THREE.Vector3().crossVectors(axis, normal);
      if (tangent.lengthSq() < 1e-4) continue;
      tangent.normalize();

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
        best = { axis: axis, screenDir: screenDir, score: score };
      }
    }

    if (!best || best.score < 0.38) return null;

    const coordIndex = best.axis.x !== 0 ? 0 : best.axis.y !== 0 ? 1 : 2;
    const layer = cubie.position[coordIndex];
    let face = 'R';
    if (coordIndex === 0) face = layer === 1 ? 'R' : layer === -1 ? 'L' : 'M';
    else if (coordIndex === 1) face = layer === 1 ? 'U' : layer === -1 ? 'D' : 'E';
    else face = layer === 1 ? 'F' : layer === -1 ? 'B' : 'S';

    const spec = FACE_AXES[face];
    return {
      face: face,
      spec: spec,
      screenDir: best.screenDir,
      cwSign: spec.cwAngleRad >= 0 ? 1 : -1,
    };
  }

  enqueueMove(move, options = {}) {
    if (this.disposed) return;
    this.queue.push({
      move: move,
      recordHistory: options.recordHistory !== false,
      durationMs: options.durationMs ?? (move.amount === 2 ? 260 : 185),
    });
    this._emitChange();
  }

  enqueueSequence(moves, options = {}) {
    if (this.disposed) return;
    for (let i = 0; i < moves.length; i++) {
      const move = moves[i];
      this.queue.push({
        move: move,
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
    if (this.liveDrag && this.liveDrag.locked) {
      for (let i = 0; i < this.liveDrag.layerMeshes.length; i++) {
        this.cubeGroup.add(this.liveDrag.layerMeshes[i]);
      }
    }
    this.liveDrag = null;
    this.orbitDrag = null;

    if (this.activeTurn) {
      for (let i = 0; i < this.activeTurn.layerMeshes.length; i++) {
        this.cubeGroup.add(this.activeTurn.layerMeshes[i]);
      }
      this.activeTurn = null;
    }
    this.pivotGroup.rotation.set(0, 0, 0);
    this.queue = [];
    this.history = [];
    this.state = this.mode === '2x2' ? createSolvedCube2() : createSolvedCube();
    this._syncMeshesToState();
    this._emitChange('reset');
  }

  resetView() {
    const startPos = this.camera.position.clone();
    const startUp = this.camUp.clone();
    const base = this.mode === '2x2' ? CAMERA_POS_2 : CAMERA_POS_3;
    const targetPos = base.clone();
    if (this.camera.aspect < 0.85) {
      targetPos.setLength(this.mode === '2x2' ? 9.0 : 12.0);
    }
    const targetUp = this._computeOrthogonalUp(targetPos, new THREE.Vector3(0, 1, 0));

    this.velH = 0;
    this.velV = 0;
    this.targetDistance = targetPos.length();

    if (this.reducedMotion) {
      this.currentDistance = this.targetDistance;
      this._setCameraView(targetPos, targetUp);
      return;
    }

    this.cameraResetAnim = {
      startTime: performance.now(),
      duration: 460,
      startPos: startPos,
      startUp: startUp,
      targetPos: targetPos,
      targetUp: targetUp,
    };
  }

  isBusy() {
    return Boolean(this.activeTurn) || Boolean(this.liveDrag && this.liveDrag.locked) || this.queue.length > 0;
  }

  _startNextTurn(now) {
    if (this.activeTurn || this.liveDrag || this.queue.length === 0) return;

    const item = this.queue.shift();
    const spec = FACE_AXES[item.move.face];
    const layerCubies = this._getLayer(item.move.face);
    const layerMeshes = [];
    for (let i = 0; i < layerCubies.length; i++) {
      const mesh = this.cubieMeshes.get(layerCubies[i].id);
      if (mesh) layerMeshes.push(mesh);
    }

    this.pivotGroup.rotation.set(0, 0, 0);
    for (let i = 0; i < layerMeshes.length; i++) {
      this.pivotGroup.add(layerMeshes[i]);
    }

    const mult = item.move.amount === 1 ? 1 : item.move.amount === -1 ? -1 : 2;
    this.activeTurn = {
      move: item.move,
      spec: spec,
      layerMeshes: layerMeshes,
      recordHistory: item.recordHistory,
      startTime: now,
      durationMs: this.reducedMotion ? 0 : item.durationMs,
      startAngle: 0,
      targetAngle: spec.cwAngleRad * mult,
    };

    if (this.reducedMotion) this._finishTurn();
  }

  _finishTurn() {
    if (!this.activeTurn) return;
    const active = this.activeTurn;

    for (let i = 0; i < active.layerMeshes.length; i++) {
      this.cubeGroup.add(active.layerMeshes[i]);
    }
    this.pivotGroup.rotation.set(0, 0, 0);

    let reason = 'idle';
    if (active.move) {
      this.state = this._apply(active.move);
      if (active.recordHistory) {
        this.history.push(active.move);
        reason = 'move';
      } else {
        reason = 'solve-step';
      }
    }

    this._syncMeshesToState();
    this.activeTurn = null;
    this._emitChange(reason);
  }

  _emitChange(reason = 'update') {
    if (typeof this.callbacks.onStateChange === 'function') {
      this.callbacks.onStateChange({
        mode: this.mode,
        size: this.size,
        solved: this._isSolved(),
        history: [...this.history],
        busy: this.isBusy(),
        pendingCount: this.queue.length,
        reason: reason,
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
      const angle =
        this.activeTurn.startAngle +
        (this.activeTurn.targetAngle - this.activeTurn.startAngle) * easeOutCubic(t);
      this.pivotGroup.rotation[this.activeTurn.spec.axis] = angle;
      if (t >= 1) this._finishTurn();
    }

    if (this.cameraResetAnim) {
      const t = Math.min(
        1,
        (now - this.cameraResetAnim.startTime) / this.cameraResetAnim.duration
      );
      const eased = easeOutCubic(t);
      const qStart = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        this.cameraResetAnim.startPos.clone().normalize()
      );
      const qEnd = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        this.cameraResetAnim.targetPos.clone().normalize()
      );
      const qCur = qStart.slerp(qEnd, eased);
      const nextLen = THREE.MathUtils.lerp(
        this.cameraResetAnim.startPos.length(),
        this.cameraResetAnim.targetPos.length(),
        eased
      );
      const nextPos = new THREE.Vector3(0, 0, 1).applyQuaternion(qCur).multiplyScalar(nextLen);
      const nextUp = this.cameraResetAnim.startUp
        .clone()
        .lerp(this.cameraResetAnim.targetUp, eased)
        .normalize();
      this.currentDistance = nextLen;
      this._setCameraView(nextPos, this._computeOrthogonalUp(nextPos, nextUp));
      if (t >= 1) this.cameraResetAnim = null;
    } else {
      this.currentDistance += (this.targetDistance - this.currentDistance) * 0.14;
      if (!this.orbitDrag && (Math.abs(this.velH) > 1e-4 || Math.abs(this.velV) > 1e-4)) {
        this._applyTrackballDelta(this.velH, this.velV);
        this.velH *= 0.91;
        this.velV *= 0.91;
      } else if (Math.abs(this.camera.position.length() - this.currentDistance) > 0.002) {
        const pos = this.camera.position.clone().setLength(this.currentDistance);
        this._setCameraView(pos, this.camUp);
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.rafId = window.requestAnimationFrame((ts) => this._loop(ts));
  }

  dispose() {
    this.disposed = true;
    if (this.rafId) window.cancelAnimationFrame(this.rafId);

    const dom = this.renderer.domElement;
    window.removeEventListener('resize', this._onResize);
    dom.removeEventListener('contextmenu', this._onContextMenu);
    dom.removeEventListener('wheel', this._onWheel);
    dom.removeEventListener('pointerdown', this._onPointerDown);
    dom.removeEventListener('pointermove', this._onPointerMove);
    dom.removeEventListener('pointerup', this._onPointerUp);
    dom.removeEventListener('pointercancel', this._onPointerUp);

    this._clearCubeMeshes();
    if (this.bodyGeo) this.bodyGeo.dispose();
    if (this.stickerGeo) this.stickerGeo.dispose();
    if (this.bodyMat) this.bodyMat.dispose();
    if (this.stickerMats) {
      Object.values(this.stickerMats).forEach((mat) => mat.dispose());
    }
    this.renderer.dispose();
    dom.remove();
  }
}
