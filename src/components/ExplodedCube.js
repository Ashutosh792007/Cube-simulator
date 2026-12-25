'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { mountExplodedCube } from '@/renderer/MiniCubes';

export default function ExplodedCube({ triggerSelector, initialExplode = 0.25, cameraDistance = 21.5 }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cube = mountExplodedCube(el, {
      cameraDistance,
      initialExplode: reduced ? 0.85 : initialExplode,
    });

    let ctx;
    if (cube && !reduced && triggerSelector) {
      gsap.registerPlugin(ScrollTrigger);
      ctx = gsap.context(() => {
        const proxy = { explode: initialExplode };
        gsap.to(proxy, {
          explode: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: triggerSelector,
            start: 'top 80%',
            end: 'center 35%',
            scrub: 0.65,
            onUpdate: () => cube.setExplode(proxy.explode),
          },
        });
      });
    }

    return () => {
      if (ctx) ctx.revert();
      if (cube) cube.dispose();
    };
  }, [triggerSelector, initialExplode, cameraDistance]);

  return <div className="cube-visual-canvas" ref={ref} />;
}
