'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { mountMechanicsCube } from '@/renderer/MiniCubes';

const MechanicsCube = forwardRef(function MechanicsCube({ onMove }, ref) {
  const elRef = useRef(null);
  const cubeRef = useRef(null);

  useImperativeHandle(ref, () => ({
    triggerMove(face, amount = 1) {
      cubeRef.current?.triggerMove(face, amount);
    },
  }));

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const cube = mountMechanicsCube(el, { onMove });
    cubeRef.current = cube;
    return () => {
      if (cube) cube.dispose();
      cubeRef.current = null;
    };
  }, []);

  return <div className="cube-visual-canvas mech-canvas" ref={elRef} />;
});

export default MechanicsCube;
