'use client';

import { useEffect, useState } from 'react';
import { loginUser, registerUser } from '@/auth/storage';

export default function AuthModal({ open, initialMode, onClose, onSuccess }) {
  const [isSignIn, setIsSignIn] = useState(initialMode === 'signin');
  const [done, setDone] = useState(false);
  const [doneTitle, setDoneTitle] = useState('Account Ready');
  const [doneText, setDoneText] = useState('2x2 Cube unlocked.');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [glowKey, setGlowKey] = useState(0);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  useEffect(() => {
    if (open) {
      setIsSignIn(initialMode === 'signin');
      setDone(false);
      setErrorMsg('');
    }
  }, [open, initialMode]);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape' && open) onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  function switchTab(goSignIn) {
    if (isSignIn === goSignIn) return;
    setIsSignIn(goSignIn);
    setDone(false);
    setErrorMsg('');
    setGlowKey((k) => k + 1);
  }

  function getStrength(val) {
    let score = 0;
    if (val.length >= 6) score++;
    if (val.length >= 10) score++;
    if (/[A-Z]/.test(val) && /[0-9]/.test(val)) score++;
    if (/[^A-Za-z0-9]/.test(val)) score++;
    return score;
  }

  const strength = getStrength(password);
  const strengthLabels = ['6+ chars recommended', 'Weak', 'Fair', 'Good', 'Strong'];

  async function handleSignUp(e) {
    e.preventDefault();
    setErrorMsg('');
    if (!name.trim() || !email.trim() || password.trim().length < 6) {
      setErrorMsg('Enter your name, a valid email, and a 6+ character password.');
      return;
    }
    setLoading(true);
    const res = await registerUser({ name, email, password });
    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setName('');
    setEmail('');
    setPassword('');
    setDoneTitle('Account Created');
    setDoneText(`2x2 Cube unlocked for ${res.session.name}.`);
    setDone(true);
    onSuccess(res.session);
  }

  async function handleSignIn(e) {
    e.preventDefault();
    setErrorMsg('');
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Enter your email and password.');
      return;
    }
    setLoading(true);
    const res = await loginUser({ email, password });
    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setEmail('');
    setPassword('');
    setDoneTitle('Welcome Back');
    setDoneText(`2x2 Cube unlocked for ${res.session.name}.`);
    setDone(true);
    onSuccess(res.session);
  }

  return (
    <div className={open ? 'auth-modal open' : 'auth-modal'} aria-hidden={!open}>
      <div className="auth-backdrop" onClick={onClose} />

      <div className="modal-shell">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close login modal">
          <i className="fa fa-times" aria-hidden="true" />
        </button>

        <div className={`container ${isSignIn ? 'active' : ''} ${done ? 'done' : ''}`}>
          {glowKey > 0 && <div key={glowKey} className="wipe-glow pop" />}

          <div className="top-toggle">
            <div className="toggle-track">
              <span className="toggle-slider" />
              <button
                type="button"
                className={!isSignIn ? 'toggle-tab active' : 'toggle-tab'}
                onClick={() => switchTab(false)}
              >
                Sign Up
              </button>
              <button
                type="button"
                className={isSignIn ? 'toggle-tab active' : 'toggle-tab'}
                onClick={() => switchTab(true)}
              >
                Sign In
              </button>
            </div>
          </div>

          <div className="form-box signUp-form">
            <form onSubmit={handleSignUp} noValidate>
              <div className="form-head anim-item" style={{ '--d': 1 }}>
                <h1>Create Account</h1>
                <p>Unlock 2&times;2 and save progress in this browser.</p>
              </div>

              <div className="input-group anim-item" style={{ '--d': 2 }}>
                <div className="field-wrap">
                  <i className="fa fa-user input-icon" aria-hidden="true" />
                  <input
                    type="text"
                    placeholder="Full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="input-group anim-item" style={{ '--d': 3 }}>
                <div className="field-wrap">
                  <i className="fa fa-envelope input-icon" aria-hidden="true" />
                  <input
                    type="email"
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="input-group anim-item" style={{ '--d': 4 }}>
                <div className="field-wrap">
                  <i className="fa fa-lock input-icon" aria-hidden="true" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    placeholder="Create password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    className="eye-btn"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label="Toggle password"
                  >
                    <i className={showPass ? 'fa fa-eye-slash' : 'fa fa-eye'} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="strength-box anim-item" style={{ '--d': 4 }}>
                <div className="strength-bars">
                  {[0, 1, 2, 3].map((i) => (
                    <span key={i} className={i < strength ? `bar lvl-${strength}` : 'bar'} />
                  ))}
                </div>
                <span className="strength-text">{strengthLabels[strength]}</span>
              </div>

              {!isSignIn && errorMsg && <div className="auth-error-banner">{errorMsg}</div>}

              <button type="submit" className={loading ? 'submit-btn loading' : 'submit-btn anim-item'} style={{ '--d': 5 }}>
                <span className="btn-text">Create Account</span>
                <i className="fa fa-arrow-right btn-icon" aria-hidden="true" />
                <span className="btn-spinner" aria-hidden="true" />
              </button>
            </form>
          </div>

          <div className="form-box signIn-form">
            <form onSubmit={handleSignIn} noValidate>
              <div className="form-head anim-item" style={{ '--d': 1 }}>
                <h1>Welcome Back</h1>
                <p>Sign in with your email and password.</p>
              </div>

              <div className="input-group anim-item" style={{ '--d': 2 }}>
                <div className="field-wrap">
                  <i className="fa fa-envelope input-icon" aria-hidden="true" />
                  <input
                    type="email"
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="input-group anim-item" style={{ '--d': 3 }}>
                <div className="field-wrap">
                  <i className="fa fa-lock input-icon" aria-hidden="true" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="eye-btn"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label="Toggle password"
                  >
                    <i className={showPass ? 'fa fa-eye-slash' : 'fa fa-eye'} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {isSignIn && errorMsg && <div className="auth-error-banner">{errorMsg}</div>}

              <button type="submit" className={loading ? 'submit-btn loading' : 'submit-btn anim-item'} style={{ '--d': 4 }}>
                <span className="btn-text">Sign In</span>
                <i className="fa fa-arrow-right btn-icon" aria-hidden="true" />
                <span className="btn-spinner" aria-hidden="true" />
              </button>
            </form>
          </div>

          <div className="success-box">
            <div className="success-check">
              <svg viewBox="0 0 52 52" aria-hidden="true">
                <circle cx="26" cy="26" r="24" fill="none" />
                <path fill="none" d="M15 27 l7 7 l15 -16" />
              </svg>
            </div>
            <h2>{doneTitle}</h2>
            <p>{doneText}</p>
            <button type="button" className="submit-btn" onClick={onClose}>
              <span className="btn-text">Back to cube</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
