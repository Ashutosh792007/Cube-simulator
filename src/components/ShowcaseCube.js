'use client';

import { useEffect, useRef } from 'react';
import { mountShowcaseCube } from '@/renderer/MiniCubes';

export default function ShowcaseCube({
  className = '',
  rotX = 0.54,
  rotY = -0.72,
  cameraDistance = 15.8,
  floatAmp = 0.13,
  entrance = true,
  enableAutoTwist = false,
  onReady,
}) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const cube = mountShowcaseCube(el, {
      rotX,
      rotY,
      cameraDistance,
      floatAmp,
      entrance,
      enableAutoTwist,
    });
    if (onReady && cube) onReady(cube);
    return () => {
      if (cube) cube.dispose();
    };
  }, [rotX, rotY, cameraDistance, floatAmp, entrance, enableAutoTwist]);

  return <div className={className} ref={ref} />;
}
