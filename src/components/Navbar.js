'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import logo from '../../public/logo.png';
import { useAuth } from './AuthProvider';

export default function Navbar({ showAuthButtons = true, extraClass = '' }) {
  const pathname = usePathname() || '/';
  const [scrolled, setScrolled] = useState(false);
  const { session, openAuth, signOut } = useAuth();

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 24);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isHome = pathname === '/';
  const isCube = pathname.startsWith('/cube');
  const isAbout = pathname.startsWith('/about');
  const firstName = session ? (session.name || 'Player').split(/\s+/)[0] : '';

  return (
    <header className={`navbar ${scrolled ? 'scrolled' : ''} ${extraClass}`.trim()} id="navbar">
      <Link href="/" className="nav-brand" aria-label="Cubeify home">
        <img src={logo.src} alt="Cubeify" className="brand-logo-img" />
      </Link>

      <nav className="nav-center" aria-label="Primary navigation">
        <Link href="/" className={isHome ? 'nav-link active' : 'nav-link'}>
          Home
        </Link>
        <Link href="/cube/" className={isCube ? 'nav-link active' : 'nav-link'}>
          3D Cube
        </Link>
        <Link href="/about/" className={isAbout ? 'nav-link active' : 'nav-link'}>
          About
        </Link>
      </nav>

      <div className="nav-right">
        {showAuthButtons ? (
          session ? (
            <div className="user-bar">
              <span className="user-name">{firstName}</span>
              <button type="button" className="nav-auth-btn" onClick={signOut}>
                Sign Out
              </button>
            </div>
          ) : (
            <>
              <button type="button" className="nav-auth-btn" onClick={() => openAuth('signup')}>
                Sign Up
              </button>
              <button
                type="button"
                className="nav-cta-pill magnetic"
                id="openSignInBtn"
                onClick={() => openAuth('signin')}
              >
                <span>Sign In</span>
              </button>
            </>
          )
        ) : (
          <Link href="/cube/" className="nav-cta-pill magnetic">
            <span>Open Cube</span>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </Link>
        )}
      </div>
    </header>
  );
}
