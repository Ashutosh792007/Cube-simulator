'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import MotionSetup from '@/components/MotionSetup';
import ExplodedCube from '@/components/ExplodedCube';
import MechanicsCube from '@/components/MechanicsCube';
import '../about.css';

const AXIS_INFO = { R: '+X', L: '-X', U: '+Y', D: '-Y', F: '+Z', B: '-Z' };

export default function AboutPage() {
  const mechRef = useRef(null);
  const [activeFace, setActiveFace] = useState('R');
  const [readout, setReadout] = useState('AXIS: +X | TURN: R (90 deg clockwise)');

  function handleMove(move) {
    setActiveFace(move.face);
    const dir = move.amount === -1 ? 'counter-clockwise' : 'clockwise';
    const label = move.amount === -1 ? `${move.face}'` : move.face;
    setReadout(`AXIS: ${AXIS_INFO[move.face]} | TURN: ${label} (90 deg ${dir})`);
  }

  return (
    <div className="editorial-body">
      <MotionSetup enableLenis />
      <div className="bg-grid ed-grid" aria-hidden="true" />
      <Navbar showAuthButtons={false} />

      <main id="top">
        <section className="ed-intro">
          <div className="shell">
            <div className="masthead-meta hero-fade">
              <span>01 &mdash; Introduction</span>
              <span>Toggle / Engineering Monograph</span>
              <span>3&times;3 &amp; 2&times;2 Simulator</span>
            </div>

            <h1 className="masthead-title">
              <span className="mask-line">
                <span className="hero-reveal">A Rubik&rsquo;s Cube.</span>
              </span>
              <span className="mask-line">
                <span className="hero-reveal accent-blue">Reimagined From</span>
              </span>
              <span className="mask-line">
                <span className="hero-reveal">The Inside Out.</span>
              </span>
            </h1>

            <div className="masthead-lead hero-fade">
              <p className="lead-quote">
                A study in discrete geometry, tactile browser interaction, and keeping complex state simple.
              </p>

              <div className="lead-essay">
                <p className="body-copy">
                  Most web demos paint a cube onto a screen and hope the visual angles line up with the math. Toggle takes the opposite route: it starts with a strict integer model and lets Three.js act purely as the glass window looking in.
                </p>
                <dl className="spec-ledger">
                  <div>
                    <dt>Puzzles</dt>
                    <dd>3&times;3 &amp; 2&times;2 Cube</dd>
                  </div>
                  <div>
                    <dt>Turn Axes</dt>
                    <dd>U D L R F B M E S</dd>
                  </div>
                  <div>
                    <dt>Framework</dt>
                    <dd>Next.js + React</dd>
                  </div>
                  <div>
                    <dt>Renderer</dt>
                    <dd>Three.js (WebGL)</dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </section>

        <section className="ed-band" id="idea">
          <div className="shell idea-spread">
            <span className="giant-num" aria-hidden="true">02</span>

            <div className="idea-pull reveal">
              <p className="mono-index">02 &mdash; The Idea</p>
              <blockquote className="pull-quote">
                It began as a simple toggle page while learning HTML, CSS, and JavaScript&mdash;and grew into a full 3D puzzle engine.
              </blockquote>
            </div>

            <div className="idea-essay reveal">
              <p className="body-copy">
                The goal was straightforward: understand how a physical object with 43 quintillion permutations can feel effortless inside a browser tab. Every decision favors clear geometry, responsive interaction, and zero clutter.
              </p>

              <figure className="axis-diagram">
                <svg viewBox="0 0 320 175" fill="none" aria-label="Right-handed cube coordinate diagram">
                  <path d="M160 40 L225 74 L225 130 L160 164 L95 130 L95 74 Z" stroke="rgba(16,24,43,0.16)" strokeDasharray="4 4" strokeWidth="1.2" />
                  <line x1="160" y1="102" x2="160" y2="18" stroke="#1769F5" strokeWidth="2" />
                  <polygon points="160,12 155,22 165,22" fill="#1769F5" />
                  <text x="172" y="24" fill="#10182B" fontFamily="monospace" fontSize="11" fontWeight="600">+Y · U (White)</text>
                  <line x1="160" y1="102" x2="246" y2="58" stroke="#10182B" strokeWidth="2" />
                  <polygon points="252,55 241,56 246,64" fill="#10182B" />
                  <text x="206" y="106" fill="#10182B" fontFamily="monospace" fontSize="11" fontWeight="600">+X · R (Red)</text>
                  <line x1="160" y1="102" x2="76" y2="146" stroke="#10182B" strokeWidth="2" />
                  <polygon points="70,149 81,148 76,140" fill="#10182B" />
                  <text x="12" y="128" fill="#10182B" fontFamily="monospace" fontSize="11" fontWeight="600">+Z · F (Green)</text>
                  <circle cx="160" cy="102" r="4" fill="#1769F5" />
                </svg>
                <figcaption>Fig. 01 &mdash; Right-handed coordinate frame shared by the engine and renderer.</figcaption>
              </figure>
            </div>
          </div>
        </section>

        <section className="ed-band scratch-band" id="scratch">
          <div className="shell">
            <div className="spread-header reveal">
              <p className="mono-index">03 &mdash; Built From Scratch</p>
              <h2 className="ed-h2">
                Anatomy of a
                <br />
                <span className="accent-blue">3&times;3&times;3 Mechanism.</span>
              </h2>
            </div>

            <div className="architect-frame">
              <span className="callout c-tl"><strong>Core Spider</strong><br />6 orthogonal axes</span>
              <span className="callout c-tr"><strong>8 Corner Cubies</strong><br />3 stickers each</span>
              <span className="callout c-bl"><strong>12 Edge Cubies</strong><br />2 stickers each</span>
              <span className="callout c-br"><strong>6 Fixed Centers</strong><br />Orientation tracked</span>

              <div className="exploded-stage-ed">
                <ExplodedCube triggerSelector="#scratch" initialExplode={0.22} cameraDistance={21.5} />
              </div>
              <p className="frame-caption">Drag to spin &middot; Scroll to explode all 26 cubies</p>
            </div>
          </div>
        </section>

        <section className="ed-band" id="engineering">
          <div className="shell eng-editorial-grid">
            <aside className="eng-sticky">
              <p className="mono-index">04 &mdash; The Engineering</p>
              <h2 className="ed-h2">
                Discrete
                <br />
                Integer
                <br />
                <span className="accent-blue">State Math.</span>
              </h2>
              <p className="body-copy eng-aside-note">
                The 3D scene never decides where a piece is. It only renders the latest state computed by pure JavaScript functions in <code>src/cube/</code>.
              </p>
            </aside>

            <div className="eng-articles">
              <article className="eng-block reveal">
                <span className="block-kicker">04.1 / Single Source of Truth</span>
                <h3>Zero Three.js inside the model</h3>
                <p>
                  Every cubie stores a stable ID, integer grid coordinates <code>(x, y, z) &isin; {'{-1, 0, 1}'}</code>, and an exact integer orientation basis. No rendered pixels or floating-point angles are ever read back to infer game state.
                </p>
              </article>

              <article className="eng-block reveal">
                <span className="block-kicker">04.2 / Quarter-Turn Algebra</span>
                <h3>Exact 90&deg; matrix transforms</h3>
                <p>
                  Floating-point angles are used only during the smooth turn animation. When a turn ends, every mesh snaps back to its exact integer basis.
                </p>
                <div className="formula-sheet">
                  <div><span>R (around +X)</span><code>(x, y, z) &rarr; (x, z, -y)</code></div>
                  <div><span>U (around +Y)</span><code>(x, y, z) &rarr; (-z, y, x)</code></div>
                  <div><span>F (around +Z)</span><code>(x, y, z) &rarr; (y, -x, z)</code></div>
                </div>
              </article>

              <article className="eng-block reveal">
                <span className="block-kicker">04.3 / Sticker Attachment</span>
                <h3>Permanent local face binding</h3>
                <p>
                  Stickers are attached strictly to each cubie&rsquo;s permanent home faces so colors never double-rotate when switching between 3&times;3 and 2&times;2 or restoring saved progress.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className="ed-band mechanics-band" id="mechanics">
          <div className="shell mech-lab-grid">
            <div className="mech-control-col reveal">
              <p className="mono-index">05 &mdash; The Mechanics</p>
              <h2 className="ed-h2">
                Real Engine.
                <br />
                <span className="accent-blue">Live 90&deg; Turns.</span>
              </h2>
              <p className="body-copy mech-copy">
                Tap any face below to trigger a real quarter-turn through the live engine, or drag the cube freely in any direction.
              </p>

              <div className="mech-notation-list">
                {Object.entries(AXIS_INFO).map(([face, axis]) => (
                  <button
                    key={face}
                    type="button"
                    className={activeFace === face ? 'mech-btn active' : 'mech-btn'}
                    onClick={() => mechRef.current?.triggerMove(face, 1)}
                  >
                    <strong>{face}</strong>
                    <span>{axis}</span>
                  </button>
                ))}
              </div>
              <p className="mech-readout">{readout}</p>
            </div>

            <div className="mech-draft-col reveal">
              <div className="drafting-box">
                <MechanicsCube ref={mechRef} onMove={handleMove} />
              </div>
            </div>
          </div>
        </section>

        <section className="ed-band" id="technology">
          <div className="shell">
            <div className="spread-header reveal">
              <p className="mono-index">06 &mdash; The Technology</p>
              <h2 className="ed-h2">
                Built with only what
                <br />
                the browser needs.
              </h2>
            </div>

            <div className="tech-table reveal-group">
              <div className="tech-row reveal-item">
                <span className="tech-idx">01</span>
                <strong className="tech-label">Next.js &amp; React</strong>
                <p className="tech-role">App Router pages, reusable components, and static export for GitHub Pages.</p>
              </div>
              <div className="tech-row reveal-item">
                <span className="tech-idx">02</span>
                <strong className="tech-label">CSS</strong>
                <p className="tech-role">Swiss typography, responsive grids, clean transitions, and reduced-motion support.</p>
              </div>
              <div className="tech-row reveal-item">
                <span className="tech-idx">03</span>
                <strong className="tech-label">JavaScript</strong>
                <p className="tech-role">Pure 3&times;3 and 2&times;2 cube engines, scramble/solver logic, and local storage accounts.</p>
              </div>
              <div className="tech-row reveal-item">
                <span className="tech-idx">04</span>
                <strong className="tech-label">Three.js</strong>
                <p className="tech-role">WebGL rendering, rounded-box geometry, and custom 360&deg; trackball controls.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="ed-band" id="details">
          <div className="shell">
            <p className="mono-index reveal">07 &mdash; The Details</p>

            <div className="details-stagger reveal-group">
              <article className="detail-pillar reveal-item">
                <span className="pillar-num">01</span>
                <h3>Precision</h3>
                <p>Accurate cube logic keeps every outer face and middle slice synchronized.</p>
              </article>

              <article className="detail-pillar offset-1 reveal-item">
                <span className="pillar-num">02</span>
                <h3>Movement</h3>
                <p>Smooth, queued 90-degree layer rotations prevent overlapping turns from corrupting state.</p>
              </article>

              <article className="detail-pillar offset-2 reveal-item">
                <span className="pillar-num">03</span>
                <h3>Touch</h3>
                <p>Pointer handling separates direct sticker swipes from 360&deg; camera orbiting on desktop and mobile.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="philosophy-band" id="philosophy">
          <div className="shell philosophy-inner">
            <div className="philosophy-copy reveal">
              <p className="mono-index light">08 &mdash; The Philosophy</p>
              <h2 className="philosophy-headline">
                Every Turn
                <br />
                Has a Purpose.
              </h2>
            </div>

            <svg className="philosophy-cube" viewBox="0 0 240 240" fill="none" aria-hidden="true">
              <path d="M120 18L212 71V177L120 230L28 177V71L120 18Z" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.18)" strokeWidth="1.8" />
              <path d="M120 18V124M120 124L212 71M120 124L28 71M120 124V230" stroke="rgba(255,255,255,0.22)" strokeWidth="1.8" />
              <path d="M74 44.5L166 97.5M166 44.5L74 97.5" stroke="rgba(255,255,255,0.15)" strokeWidth="1.6" />
              <path d="M28 106L120 159L212 106M28 142L120 195L212 142" stroke="rgba(255,255,255,0.15)" strokeWidth="1.6" />
              <path d="M59 89V195M89 106V212M151 106V212M181 89V195" stroke="rgba(255,255,255,0.12)" strokeWidth="1.6" />
            </svg>
          </div>
        </section>

        <section className="ed-closing">
          <div className="shell closing-inner reveal">
            <p className="mono-index center">09 &mdash; Closing</p>
            <h2 className="closing-headline">
              Now You Know How It Turns.
              <br />
              <span className="accent-blue">Time to Make Your Move.</span>
            </h2>
            <Link href="/cube/" className="btn-primary-pill magnetic">
              <span>Open the Simulator</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>
          </div>
        </section>
      </main>

      <Footer showShare={false} bottomNote="Cubeify · Toggle — built from scratch." />
    </div>
  );
}
