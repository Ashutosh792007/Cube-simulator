'use client';

import { useRef } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import MotionSetup from '@/components/MotionSetup';
import CubePlayground from '@/components/CubePlayground';
import ShowcaseCube from '@/components/ShowcaseCube';
import ExplodedCube from '@/components/ExplodedCube';
import './home.css';

export default function HomePage() {
  const playgroundRef = useRef(null);

  function handleWatchDemo() {
    const el = document.querySelector('#cube-app');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => {
      playgroundRef.current?.runDemo();
    }, 520);
  }

  return (
    <>
      <MotionSetup enableLenis />
      <div className="bg-grid" aria-hidden="true" />
      <Navbar showAuthButtons />

      <main id="top">
        <section className="product-hero">
          <div className="shell hero-grid">
            <div className="hero-copy">
              <h1 className="product-h1">
                <span className="mask-line">
                  <span className="hero-reveal">A Little Twist.</span>
                </span>
                <span className="mask-line">
                  <span className="hero-reveal accent-blue">A Whole New</span>
                </span>
                <span className="mask-line">
                  <span className="hero-reveal">Dimension.</span>
                </span>
              </h1>

              <p className="body-copy hero-fade hero-sub">
                Explore, solve, and play with 3&times;3 and 2&times;2 3D Rubik&rsquo;s Cubes right in your browser.
              </p>

              <div className="hero-actions hero-fade">
                <Link href="/cube/" className="btn-primary-pill magnetic">
                  <span>Open the Cube</span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </Link>
                <button type="button" className="btn-secondary-pill" onClick={handleWatchDemo}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
                    <polygon points="8 5 19 12 8 19 8 5" />
                  </svg>
                  <span>Watch Demo</span>
                </button>
              </div>
            </div>

            <div className="hero-stage hero-fade">
              <div className="cube-visual hero-cube-wrap">
                <ShowcaseCube
                  className="cube-visual-canvas"
                  rotX={0.54}
                  rotY={-0.72}
                  cameraDistance={15.8}
                  enableAutoTwist
                />
                <span className="cube-shadow" aria-hidden="true" />
              </div>
            </div>
          </div>
        </section>

        <section className="playground-section" id="cube-app">
          <div className="shell">
            <CubePlayground ref={playgroundRef} variant="card" />
          </div>
        </section>

        <section className="how-section" id="how-it-works">
          <div className="shell how-grid">
            <div className="how-intro reveal">
              <h2 className="product-h2">
                Simple Controls.
                <br />
                Endless Possibilities.
              </h2>
              <p className="body-copy">
                Whether you&rsquo;re a beginner or a speedcuber, Cubeify makes it easy to play, learn, and improve.
              </p>
            </div>

            <div className="how-steps reveal-group">
              <div className="how-step reveal-item">
                <span className="how-step-num">01. Rotate</span>
                <div className="how-art" aria-hidden="true">
                  <svg viewBox="0 0 140 120" fill="none">
                    <ellipse cx="70" cy="64" rx="54" ry="20" stroke="#1769F5" strokeWidth="1.6" strokeDasharray="4 4" opacity="0.6" />
                    <g transform="translate(70,58)">
                      <polygon points="0,-30 28,-14 0,2 -28,-14" fill="#FFE000" stroke="#0B0B0D" strokeWidth="2.2" strokeLinejoin="round" />
                      <polygon points="-28,-14 0,2 0,34 -28,18" fill="#0058F0" stroke="#0B0B0D" strokeWidth="2.2" strokeLinejoin="round" />
                      <polygon points="0,2 28,-14 28,18 0,34" fill="#E51A2E" stroke="#0B0B0D" strokeWidth="2.2" strokeLinejoin="round" />
                      <path d="M-9,-25 L19,-9 M9,-25 L-19,-9" stroke="#0B0B0D" strokeWidth="1.6" />
                      <path d="M-19,-9 V23 M-9.5,-3.5 V28.5 M-28,-3.3 L0,12.7 M-28,7.3 L0,23.3" stroke="#0B0B0D" strokeWidth="1.4" />
                      <path d="M9.5,-3.5 V28.5 M19,-9 V23 M28,-3.3 L0,12.7 M28,7.3 L0,23.3" stroke="#0B0B0D" strokeWidth="1.4" />
                    </g>
                    <path d="M22 86 C36 98, 92 104, 118 82" stroke="#1769F5" strokeWidth="2" strokeLinecap="round" />
                    <path d="M111 81 L120 81 L117 90" stroke="#1769F5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <p className="how-step-desc">Drag freely in 360&deg;<br />bottom to top.</p>
              </div>

              <span className="how-arrow" aria-hidden="true">&rarr;</span>

              <div className="how-step reveal-item">
                <span className="how-step-num">02. Turn</span>
                <div className="how-art" aria-hidden="true">
                  <svg viewBox="0 0 140 120" fill="none">
                    <g transform="translate(66,58)">
                      <polygon points="0,-30 28,-14 0,2 -28,-14" fill="#FFE000" stroke="#0B0B0D" strokeWidth="2.2" strokeLinejoin="round" />
                      <polygon points="-28,-14 0,2 0,34 -28,18" fill="#0058F0" stroke="#0B0B0D" strokeWidth="2.2" strokeLinejoin="round" />
                      <g transform="translate(5,-3)">
                        <polygon points="0,2 28,-14 28,18 0,34" fill="#E51A2E" stroke="#0B0B0D" strokeWidth="2.2" strokeLinejoin="round" />
                        <path d="M9.5,-3.5 V28.5 M19,-9 V23 M28,-3.3 L0,12.7 M28,7.3 L0,23.3" stroke="#0B0B0D" strokeWidth="1.4" />
                      </g>
                      <path d="M-9,-25 L19,-9 M9,-25 L-19,-9" stroke="#0B0B0D" strokeWidth="1.6" />
                      <path d="M-19,-9 V23 M-9.5,-3.5 V28.5 M-28,-3.3 L0,12.7 M-28,7.3 L0,23.3" stroke="#0B0B0D" strokeWidth="1.4" />
                    </g>
                    <path d="M108 32 V72" stroke="#1769F5" strokeWidth="4" strokeLinecap="round" />
                    <path d="M100 63 L108 74 L116 63" stroke="#1769F5" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <p className="how-step-desc">Click a face or drag<br />a layer to turn it.</p>
              </div>

              <span className="how-arrow" aria-hidden="true">&rarr;</span>

              <div className="how-step reveal-item">
                <span className="how-step-num">03. Explore</span>
                <div className="how-art" aria-hidden="true">
                  <svg viewBox="0 0 140 120" fill="none">
                    <g transform="translate(70,60)">
                      <polygon points="0,-32 10,-26 0,-20 -10,-26" fill="#00BA4E" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="10,-26 20,-20 10,-14 0,-20" fill="#FFE000" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="20,-20 30,-14 20,-8 10,-14" fill="#E51A2E" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="-10,-26 0,-20 -10,-14 -20,-20" fill="#0058F0" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="0,-20 10,-14 0,-8 -10,-14" fill="#FFFFFF" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="10,-14 20,-8 10,-2 0,-8" fill="#FF5900" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="-20,-20 -10,-14 -20,-8 -30,-14" fill="#FFE000" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="-10,-14 0,-8 -10,-2 -20,-8" fill="#00BA4E" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="0,-8 10,-2 0,4 -10,-2" fill="#0058F0" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="-30,-14 -20,-8 -20,4 -30,-2" fill="#E51A2E" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="-20,-8 -10,-2 -10,10 -20,4" fill="#FFFFFF" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="-10,-2 0,4 0,16 -10,10" fill="#FF5900" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="-30,-2 -20,4 -20,16 -30,10" fill="#00BA4E" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="-20,4 -10,10 -10,22 -20,16" fill="#0058F0" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="-10,10 0,16 0,28 -10,22" fill="#FFE000" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="0,4 10,-2 10,10 0,16" fill="#FFE000" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="10,-2 20,-8 20,4 10,10" fill="#00BA4E" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="20,-8 30,-14 30,-2 20,4" fill="#0058F0" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="0,16 10,10 10,22 0,28" fill="#E51A2E" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="10,10 20,4 20,16 10,22" fill="#FFFFFF" stroke="#0B0B0D" strokeWidth="1.6" />
                      <polygon points="20,4 30,-2 30,10 20,16" fill="#FF5900" stroke="#0B0B0D" strokeWidth="1.6" />
                    </g>
                  </svg>
                </div>
                <p className="how-step-desc">Try a scramble<br />and solve it!</p>
              </div>
            </div>
          </div>
        </section>

        <section className="features-section" id="features">
          <div className="shell features-split">
            <div className="exploded-col">
              <div className="cube-visual exploded-visual">
                <ExplodedCube triggerSelector="#features" initialExplode={0.25} cameraDistance={21.5} />
                <span className="cube-shadow" aria-hidden="true" />
              </div>
              <p className="exploded-hint">Drag to spin &middot; Scroll to separate all 26 cubies</p>
            </div>

            <div className="features-col reveal">
              <h2 className="product-h2">
                Beautifully Simple.
                <br />
                Mathematically Precise.
              </h2>

              <div className="feat-card-grid reveal-group">
                <div className="feat-card reveal-item">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 2.5L21 7.7v8.6L12 21.5 3 16.3V7.7L12 2.5z" />
                    <path d="M12 2.5V12m0 0l9-4.3M12 12L3 7.7M12 12v9.5" />
                  </svg>
                  <span>Realistic 3D<br />Rendering</span>
                </div>

                <div className="feat-card reveal-item">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z" />
                  </svg>
                  <span>Smooth<br />Animations</span>
                </div>

                <div className="feat-card reveal-item">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 11V5.5a1.5 1.5 0 1 1 3 0V10" />
                    <path d="M15 9.5a1.5 1.5 0 0 1 3 0V12" />
                    <path d="M18 10.5a1.5 1.5 0 0 1 3 .5v4.5a6 6 0 0 1-6 6h-2a6 6 0 0 1-4.6-2.1L6 16.6a1.7 1.7 0 0 1 2.4-2.3l2.6 2" />
                  </svg>
                  <span>Mouse &amp;<br />Touch Controls</span>
                </div>

                <div className="feat-card reveal-item">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="12" rx="2" />
                    <path d="M8 20h8M12 16v4" />
                  </svg>
                  <span>Fully<br />Responsive</span>
                </div>

                <div className="feat-card reveal-item">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 14L4 9l5-5" />
                    <path d="M4 9h10.5a5.5 5.5 0 1 1 0 11H11" />
                  </svg>
                  <span>Undo &amp;<br />Reset</span>
                </div>

                <div className="feat-card reveal-item">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 9H4a2 2 0 0 1 0-4h2M18 9h2a2 2 0 0 0 0-4h-2" />
                    <path d="M6 4h12v5a6 6 0 0 1-12 0V4z" />
                    <path d="M12 15v4M8 20h8" />
                  </svg>
                  <span>Scramble &amp;<br />2&times;2 Unlock</span>
                </div>
              </div>

              <Link href="/about/" className="btn-text-link eng-story-link">
                <span>Read the engineering story</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
            </div>
          </div>
        </section>

        <section className="banner-cta-section">
          <div className="shell">
            <div className="blue-banner reveal">
              <div className="banner-copy">
                <h2 className="banner-title">Your Move.</h2>
                <p className="banner-sub">Dive in and experience the art of turning things around.</p>
              </div>

              <div className="banner-action">
                <Link href="/cube/" className="btn-white-pill magnetic">
                  <span>Open the Cube</span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </Link>
              </div>

              <div className="banner-cube-wrap">
                <ShowcaseCube
                  className="banner-cube-canvas"
                  rotX={-2.58}
                  rotY={0.72}
                  cameraDistance={14.5}
                  floatAmp={0.1}
                  entrance={false}
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer showShare bottomNote="Cubeify · Toggle." />
    </>
  );
}
