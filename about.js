import { mountExplodedCube, mountMechanicsCube } from './src/renderer/MiniCubes.js';
import { initSiteMotion } from './src/motion/siteMotion.js';

const motion = initSiteMotion();
const gsap = motion.gsap;
const ScrollTrigger = motion.ScrollTrigger;
const reduced = motion.reduced;

// Exploded 3D cube in the Built From Scratch section
const explodedCube = mountExplodedCube(document.querySelector('#aboutExplodedMount'), {
  cameraDistance: 21.5,
  initialExplode: reduced ? 0.92 : 0.22,
});

// Live 90-degree rotating cube in The Mechanics section
const readout = document.querySelector('#mechanicsReadout');
const demoButtons = document.querySelectorAll('.mech-btn');
const axisNames = {
  R: '+X',
  L: '-X',
  U: '+Y',
  D: '-Y',
  F: '+Z',
  B: '-Z',
};

const mechanicsCube = mountMechanicsCube(document.querySelector('#mechanicsCubeMount'), {
  onMove(move) {
    for (let i = 0; i < demoButtons.length; i++) {
      const btn = demoButtons[i];
      btn.classList.toggle('active', btn.dataset.demoFace === move.face);
    }
    if (readout) {
      const dir = move.amount === -1 ? 'counter-clockwise' : 'clockwise';
      const label = move.amount === -1 ? move.face + "'" : move.face;
      readout.textContent = 'AXIS: ' + axisNames[move.face] + ' | TURN: ' + label + ' (90 deg ' + dir + ')';
    }
  },
});

for (let i = 0; i < demoButtons.length; i++) {
  const btn = demoButtons[i];
  btn.addEventListener('click', () => {
    if (mechanicsCube) {
      mechanicsCube.triggerMove(btn.dataset.demoFace, 1);
    }
  });
}

// Scroll animations for the exploded cube, labels, and philosophy cube
if (!reduced && gsap && ScrollTrigger) {
  if (explodedCube) {
    const progress = { explode: 0.22 };
    gsap.to(progress, {
      explode: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: '#scratch',
        start: 'top 78%',
        end: 'center 35%',
        scrub: 0.7,
        onUpdate() {
          explodedCube.setExplode(progress.explode);
        },
      },
    });
  }

  const callouts = document.querySelectorAll('.callout');
  if (callouts.length > 0) {
    gsap.from(callouts, {
      opacity: 0,
      y: 12,
      duration: 0.7,
      stagger: 0.12,
      ease: 'power2.out',
      scrollTrigger: {
        trigger: '.architect-frame',
        start: 'top 72%',
        once: true,
      },
    });
  }

  const philCube = document.querySelector('#philosophyCube');
  if (philCube) {
    gsap.to(philCube, {
      rotation: 32,
      yPercent: -8,
      ease: 'none',
      scrollTrigger: {
        trigger: '#philosophy',
        start: 'top bottom',
        end: 'bottom top',
        scrub: 0.8,
      },
    });
  }
}

window.addEventListener('beforeunload', () => {
  if (explodedCube) explodedCube.dispose();
  if (mechanicsCube) mechanicsCube.dispose();
});
