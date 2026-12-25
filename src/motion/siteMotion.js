// Simple scroll animations and page transitions using local GSAP, ScrollTrigger, and Lenis

export function initSiteMotion() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  const Lenis = window.Lenis;

  // Add a border to the navbar after scrolling down
  const navbar = document.querySelector('#navbar');
  function updateNavbar() {
    if (!navbar) return;
    if (window.scrollY > 24) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }
  }
  updateNavbar();
  window.addEventListener('scroll', updateNavbar, { passive: true });

  // Smooth fade when moving between Home, Cube, and About pages
  const curtain = document.querySelector('#pageTransition');
  if (curtain && !reduced) {
    window.addEventListener('pageshow', () => {
      curtain.classList.remove('active');
    });

    const links = document.querySelectorAll('a[href]');
    for (let i = 0; i < links.length; i++) {
      const link = links[i];
      const href = link.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto:')) {
        continue;
      }
      if (link.target === '_blank') continue;

      link.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        curtain.classList.add('active');
        setTimeout(() => {
          window.location.href = href;
        }, 240);
      });
    }
  }

  let lenis = null;

  if (!reduced && gsap && ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);

    // Smooth page scrolling
    if (typeof Lenis === 'function') {
      lenis = new Lenis({
        duration: 1.05,
        smoothWheel: true,
        touchMultiplier: 1.4,
      });

      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0);
    }

    // Smooth jump for #hash links on the same page
    const anchors = document.querySelectorAll('a[href^="#"]');
    for (let i = 0; i < anchors.length; i++) {
      const anchor = anchors[i];
      const id = anchor.getAttribute('href');
      if (!id || id === '#') continue;

      anchor.addEventListener('click', (e) => {
        const target = document.querySelector(id);
        if (!target) return;
        e.preventDefault();
        if (lenis) {
          lenis.scrollTo(target, { offset: -64, duration: 1.0 });
        } else {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }

    // Subtle parallax move on the dotted background grid
    const grid = document.querySelector('.bg-grid');
    if (grid) {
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

    // Hero text slide-up entrance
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

    // Fade in sections as they scroll into view
    const revealEls = document.querySelectorAll('.reveal');
    for (let i = 0; i < revealEls.length; i++) {
      gsap.from(revealEls[i], {
        y: 30,
        opacity: 0,
        duration: 0.75,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: revealEls[i],
          start: 'top 86%',
          once: true,
        },
      });
    }

    // Stagger cards/items inside a group
    const groups = document.querySelectorAll('.reveal-group');
    for (let i = 0; i < groups.length; i++) {
      const items = groups[i].querySelectorAll('.reveal-item');
      if (items.length === 0) continue;

      gsap.from(items, {
        y: 28,
        opacity: 0,
        duration: 0.7,
        ease: 'power3.out',
        stagger: 0.09,
        scrollTrigger: {
          trigger: groups[i],
          start: 'top 85%',
          once: true,
        },
      });
    }

    // Refresh positions after images and fonts finish loading
    window.addEventListener('load', () => {
      ScrollTrigger.refresh();
    });
  }

  function scrollTo(target) {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;
    if (lenis) {
      lenis.scrollTo(el, { offset: -64, duration: 1.0 });
    } else {
      el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    }
  }

  return {
    lenis: lenis,
    gsap: gsap,
    ScrollTrigger: ScrollTrigger,
    reduced: reduced,
    scrollTo: scrollTo,
  };
}
