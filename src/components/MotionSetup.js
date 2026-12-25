'use client';

import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

export default function MotionSetup({ enableLenis = true }) {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    gsap.registerPlugin(ScrollTrigger);

    let lenis = null;
    function tick(time) {
      if (lenis) lenis.raf(time * 1000);
    }

    if (enableLenis) {
      lenis = new Lenis({
        duration: 1.05,
        smoothWheel: true,
        touchMultiplier: 1.4,
      });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
    }

    const ctx = gsap.context(() => {
      const grid = document.querySelector('.bg-grid');
      if (grid && enableLenis) {
        gsap.to(grid, {
          y: -90,
          ease: 'none',
          scrollTrigger: {
            trigger: document.body,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.6,
          },
        });
      }

      const heroLines = document.querySelectorAll('.hero-reveal');
      if (heroLines.length > 0) {
        gsap.from(heroLines, {
          yPercent: 108,
          duration: 0.9,
          ease: 'power4.out',
          stagger: 0.08,
          delay: 0.08,
        });
      }

      const heroFade = document.querySelectorAll('.hero-fade');
      if (heroFade.length > 0) {
        gsap.from(heroFade, {
          y: 22,
          opacity: 0,
          duration: 0.78,
          ease: 'power3.out',
          stagger: 0.09,
          delay: 0.25,
        });
      }

      document.querySelectorAll('.reveal').forEach((el) => {
        gsap.from(el, {
          y: 30,
          opacity: 0,
          duration: 0.75,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 86%',
            once: true,
          },
        });
      });

      document.querySelectorAll('.reveal-group').forEach((group) => {
        const items = group.querySelectorAll('.reveal-item');
        if (items.length === 0) return;
        gsap.from(items, {
          y: 28,
          opacity: 0,
          duration: 0.7,
          ease: 'power3.out',
          stagger: 0.09,
          scrollTrigger: {
            trigger: group,
            start: 'top 85%',
            once: true,
          },
        });
      });
    });

    const timer = setTimeout(() => ScrollTrigger.refresh(), 250);

    return () => {
      clearTimeout(timer);
      ctx.revert();
      if (lenis) {
        gsap.ticker.remove(tick);
        lenis.destroy();
      }
    };
  }, [enableLenis]);

  return null;
}
