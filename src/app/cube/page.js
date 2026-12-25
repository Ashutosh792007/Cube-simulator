'use client';

import Navbar from '@/components/Navbar';
import CubePlayground from '@/components/CubePlayground';
import '../cube.css';

export default function CubePage() {
  return (
    <div className="cube-only-body">
      <div className="bg-grid cube-only-grid" aria-hidden="true" />
      <Navbar showAuthButtons extraClass="cube-navbar" />
      <CubePlayground variant="fullscreen" />
    </div>
  );
}
