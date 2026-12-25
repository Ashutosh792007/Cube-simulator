'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import logo from '../../public/logo.png';
import { useAuth } from './AuthProvider';

export default function Footer({ showShare = false, bottomNote = 'Cubeify · Toggle.' }) {
  const pathname = usePathname() || '/';
  const [shareOpen, setShareOpen] = useState(false);
  const { showToast } = useAuth();

  function handleShareClick(e) {
    if (e.target.closest('a')) {
      e.preventDefault();
      if (navigator.clipboard) {
        navigator.clipboard.writeText(window.location.href).catch(() => {});
      }
      showToast('Page link copied');
      return;
    }
    setShareOpen((prev) => !prev);
  }

  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="footer-inner">
          <Link href="/" className="nav-brand">
            <img src={logo.src} alt="Cubeify" className="footer-logo-img" />
          </Link>

          <nav className="footer-nav" aria-label="Footer navigation">
            <Link href="/" className={pathname === '/' ? 'active' : ''}>
              Home
            </Link>
            <Link href="/cube/" className={pathname.startsWith('/cube') ? 'active' : ''}>
              3D Cube
            </Link>
            <Link href="/about/" className={pathname.startsWith('/about') ? 'active' : ''}>
              About
            </Link>
          </nav>

          <div className="footer-meta">
            <span className="footer-triad">Play &middot; Explore &middot; Solve</span>
            {showShare && (
              <div
                className={shareOpen ? 'btn open' : 'btn'}
                role="button"
                tabIndex={0}
                aria-label="Share this page"
                onClick={handleShareClick}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setShareOpen((prev) => !prev);
                  }
                }}
              >
                <div className="media">
                  <a href="#" className="fa fa-instagram" aria-label="Share on Instagram" />
                  <a href="#" className="fa fa-twitter" aria-label="Share on Twitter" />
                  <a href="#" className="fa fa-facebook" aria-label="Share on Facebook" />
                  <a href="#" className="fa fa-youtube" aria-label="Share on YouTube" />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="footer-bottom">
          <span>&copy; 2026 {bottomNote}</span>
        </div>
      </div>
    </footer>
  );
}
