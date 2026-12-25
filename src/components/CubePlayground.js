'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import Link from 'next/link';
import { CubeRenderer } from '@/renderer/CubeRenderer';
import { formatMove } from '@/cube/notation';
import { generateScramble } from '@/cube/scramble';
import { generateScramble2 } from '@/cube/cube2';
import { solveFromHistory } from '@/cube/solver';
import { useAuth } from './AuthProvider';

const OUTER_FACES = ['U', 'D', 'L', 'R', 'F', 'B'];
const SLICES = ['M', 'E', 'S'];

const CubePlayground = forwardRef(function CubePlayground({ variant = 'card' }, ref) {
  const mountRef = useRef(null);
  const cubeRef = useRef(null);
  const solveCreditRef = useRef(false);
  const sessionRef = useRef(null);
  const userDataRef = useRef(null);

  const { session, userData, openAuth, updateProgress, showToast } = useAuth();
  sessionRef.current = session;
  userDataRef.current = userData;

  const [mode, setMode] = useState('3x3');
  const [turnMode, setTurnMode] = useState(1);
  const [solved, setSolved] = useState(true);
  const [moveCount, setMoveCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [webglError, setWebglError] = useState(false);

  useImperativeHandle(ref, () => ({
    runDemo() {
      const cube = cubeRef.current;
      if (!cube || cube.isBusy()) return;
      const demoMoves = [
        { face: 'R', amount: 1 },
        { face: 'U', amount: 1 },
        { face: 'F', amount: 1 },
        { face: 'L', amount: -1 },
        { face: 'L', amount: 1 },
        { face: 'F', amount: -1 },
        { face: 'U', amount: -1 },
        { face: 'R', amount: -1 },
      ];
      cube.enqueueSequence(demoMoves, { recordHistory: false, durationMs: 220 });
      showToast('Playing live demo turns...');
    },
  }));

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    function handleState(info) {
      setSolved(info.solved);
      setMoveCount(info.history.length);
      setBusy(info.busy);

      const curSession = sessionRef.current;
      const curData = userDataRef.current;
      if (!curSession) return;

      if (info.reason === 'solve-step' && !info.busy && info.solved && solveCreditRef.current) {
        solveCreditRef.current = false;
        const field = info.mode === '2x2' ? 'solves2x2' : 'solves3x3';
        const historyField = info.mode === '2x2' ? 'history2x2' : 'history3x3';
        updateProgress({
          [field]: (curData[field] || 0) + 1,
          [historyField]: [],
        });
        showToast(`${info.mode === '2x2' ? '2×2' : '3×3'} solved!`);
      } else if (info.reason !== 'restore' && info.reason !== 'update') {
        const patch = { cubeSize: info.size };
        if (info.mode === '2x2') patch.history2x2 = info.history;
        else patch.history3x3 = info.history;
        if (info.reason === 'move') patch.totalMoves = (curData.totalMoves || 0) + 1;
        updateProgress(patch);
      }
    }

    let instance;
    try {
      instance = new CubeRenderer(el, { onStateChange: handleState });
      cubeRef.current = instance;
    } catch {
      setWebglError(true);
    }

    return () => {
      if (instance) instance.dispose();
      cubeRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!session && mode === '2x2' && cubeRef.current) {
      cubeRef.current.setMode('3x3', []);
      setMode('3x3');
    }
  }, [session, mode]);

  useEffect(() => {
    function onKeyDown(e) {
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return;
      if (document.body.classList.contains('modal-open')) return;
      const cube = cubeRef.current;
      if (!cube) return;

      const upper = e.key.toUpperCase();
      const allowed = mode === '2x2' ? OUTER_FACES : [...OUTER_FACES, ...SLICES];
      if (allowed.includes(upper) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        cube.enqueueMove({ face: upper, amount: e.shiftKey ? -1 : turnMode });
      } else if (e.key === '2') {
        setTurnMode((prev) => (prev === 2 ? 1 : 2));
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, turnMode]);

  function switchMode(nextMode) {
    const cube = cubeRef.current;
    if (!cube || cube.isBusy()) return;

    if (nextMode === '2x2' && !session) {
      openAuth('signin', (_sess, data) => {
        cube.setMode('2x2', data.history2x2 || []);
        setMode('2x2');
      });
      showToast('Sign in to unlock 2×2 cube');
      return;
    }

    const savedHistory = session
      ? nextMode === '2x2' ? userData.history2x2 : userData.history3x3
      : [];
    cube.setMode(nextMode, savedHistory);
    setMode(nextMode);
    if (session) {
      updateProgress({ cubeSize: nextMode === '2x2' ? 2 : 3 });
    }
  }

  function handleScramble() {
    const cube = cubeRef.current;
    if (!cube || cube.isBusy()) return;
    const moves = mode === '2x2' ? generateScramble2(12) : generateScramble(22);
    cube.enqueueSequence(moves, { durationMs: 110 });
  }

  function handleSolve() {
    const cube = cubeRef.current;
    if (!cube || cube.isBusy()) return;
    const solution = solveFromHistory(cube.history);
    if (solution.length === 0) return;
    solveCreditRef.current = true;
    cube.enqueueSequence(solution, { recordHistory: false, durationMs: 135 });
    cube.history = [];
    if (session) {
      updateProgress({ [mode === '2x2' ? 'history2x2' : 'history3x3']: [] });
    }
  }

  function handleReset() {
    solveCreditRef.current = false;
    cubeRef.current?.reset();
    if (session) {
      updateProgress({ [mode === '2x2' ? 'history2x2' : 'history3x3']: [] });
    }
  }

  const totalSolves = (userData.solves3x3 || 0) + (userData.solves2x2 || 0);
  const titleText = mode === '2x2' ? '2×2 Cube.' : 'Your Move.';
  const statusText = solved ? 'Solved' : `${moveCount} move${moveCount === 1 ? '' : 's'}`;

  const controlsUI = (
    <>
      <div className={variant === 'fullscreen' ? 'dock-row' : 'controls-row'}>
        <div className="mode-group" role="group" aria-label="Turn direction">
          <button
            type="button"
            className={turnMode === 1 ? 'mode-btn active' : 'mode-btn'}
            onClick={() => setTurnMode(1)}
          >
            CW
          </button>
          <button
            type="button"
            className={turnMode === -1 ? 'mode-btn active' : 'mode-btn'}
            onClick={() => setTurnMode(-1)}
          >
            &prime;
          </button>
          <button
            type="button"
            className={turnMode === 2 ? 'mode-btn active' : 'mode-btn'}
            onClick={() => setTurnMode(2)}
          >
            2
          </button>
        </div>

        <div className="face-group" role="group" aria-label="Face and slice turns">
          {OUTER_FACES.map((face) => (
            <button
              key={face}
              type="button"
              className={`face-btn f-${face.toLowerCase()}`}
              disabled={busy}
              onClick={() => cubeRef.current?.enqueueMove({ face, amount: turnMode })}
            >
              {formatMove({ face, amount: turnMode })}
            </button>
          ))}
          {mode !== '2x2' &&
            SLICES.map((slice) => (
              <button
                key={slice}
                type="button"
                className="face-btn f-slice"
                disabled={busy}
                onClick={() => cubeRef.current?.enqueueMove({ face: slice, amount: turnMode })}
              >
                {formatMove({ face: slice, amount: turnMode })}
              </button>
            ))}
        </div>
      </div>

      <div className={variant === 'fullscreen' ? 'dock-row' : 'actions-row'}>
        <button type="button" className="action-btn" disabled={busy} onClick={handleScramble}>
          Scramble
        </button>
        <button
          type="button"
          className="action-btn primary"
          disabled={busy || solved || moveCount === 0}
          onClick={handleSolve}
        >
          Solve
        </button>
        <button
          type="button"
          className="action-btn"
          disabled={busy || moveCount === 0}
          onClick={() => cubeRef.current?.undo()}
        >
          Undo
        </button>
        <button type="button" className="action-btn" onClick={handleReset}>
          Reset
        </button>
        <button type="button" className="action-btn" onClick={() => cubeRef.current?.resetView()}>
          Reset View
        </button>
      </div>
    </>
  );

  const modeSwitchUI = (
    <div className="size-switch" role="group" aria-label="Cube type">
      <button
        type="button"
        className={mode === '3x3' ? 'size-btn active' : 'size-btn'}
        onClick={() => switchMode('3x3')}
      >
        3&times;3
      </button>
      <button
        type="button"
        className={mode === '2x2' ? 'size-btn active' : 'size-btn'}
        onClick={() => switchMode('2x2')}
        title={session ? 'Switch to 2x2 cube' : 'Sign in to unlock 2x2 cube'}
      >
        {!session && <i className="fa fa-lock lock-icon" aria-hidden="true" />}
        <span>2&times;2</span>
      </button>
    </div>
  );

  if (variant === 'fullscreen') {
    return (
      <main className="cube-only-main">
        <div className="cube-corner-hud">
          {modeSwitchUI}
          <span className={solved ? 'hud-status solved' : 'hud-status'}>{statusText}</span>
        </div>

        <div className="fullscreen-stage">
          {!webglError ? (
            <div className="cube-canvas-full" ref={mountRef} aria-label="Interactive 3D Cube" />
          ) : (
            <div className="webgl-fallback">
              <h2>3D view unavailable</h2>
              <p>Enable WebGL / hardware acceleration or try a recent browser.</p>
            </div>
          )}
        </div>

        <section className="cube-dock" aria-label="Cube controls">
          {controlsUI}
          {session && (
            <p className="saved-mini">
              {totalSolves} solve{totalSolves === 1 ? '' : 's'} &middot; {userData.totalMoves || 0} moves
            </p>
          )}
        </section>
      </main>
    );
  }

  return (
    <div className="playground-card reveal">
      <div className="pg-cube-col" data-lenis-prevent>
        <div className="pg-size-bar">{modeSwitchUI}</div>

        {!webglError ? (
          <div className="cube-canvas-host" ref={mountRef} aria-label="Interactive 3D Cube" />
        ) : (
          <div className="webgl-fallback">
            <h3>3D view unavailable</h3>
            <p>Enable WebGL / hardware acceleration or try a recent browser.</p>
          </div>
        )}

        <p className="pg-drag-hint">
          <span>Drag a sticker to turn &middot; Drag outside to orbit 360&deg;</span>
        </p>
      </div>

      <div className="pg-controls-col">
        <div className="pg-head-row">
          <h2 className="pg-title">{titleText}</h2>
          <span className={solved ? 'pg-status solved' : 'pg-status'}>{statusText}</span>
          <Link href="/cube/" className="btn-text-link" style={{ fontSize: 12, padding: '4px 2px', marginLeft: 'auto' }}>
            Full screen &rarr;
          </Link>
        </div>

        <p className="pg-desc">
          Switch between 3&times;3 and 2&times;2 cubes. Use buttons, direct dragging, or keyboard keys.
        </p>

        <div className="controls-dock">
          {controlsUI}
          <p className="controls-keys">
            Keys: U D L R F B M E S &middot; Shift reverses &middot; 2 toggles double turn
          </p>
          {session && (
            <p className="saved-note">
              <span>{totalSolves} solve{totalSolves === 1 ? '' : 's'} &middot; {userData.totalMoves || 0} moves</span> &middot; saved in this browser
            </p>
          )}
        </div>
      </div>
    </div>
  );
});

export default CubePlayground;
