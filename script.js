import { CubeRenderer } from './src/renderer/CubeRenderer.js';
import { mountExplodedCube, mountShowcaseCube } from './src/renderer/MiniCubes.js';
import { initSiteMotion } from './src/motion/siteMotion.js';
import { formatMove, formatSequence } from './src/cube/notation.js';
import { generateScramble } from './src/cube/scramble.js';
import { generateScramble2 } from './src/cube/cube2.js';
import { solveFromHistory } from './src/cube/solver.js';
import {
  clearSession,
  getDefaultUserData,
  getSession,
  loadUserData,
  loginUser,
  registerUser,
  saveUserData,
} from './src/auth/storage.js';

// Grab all HTML elements we need
const cubeMount = document.querySelector('#cubeMount');
const webglFallback = document.querySelector('#webglFallback');
const cubeStatus = document.querySelector('#cubeStatus');
const cubeTitle = document.querySelector('#cubeTitle');
const sizeBtns = document.querySelectorAll('.size-btn');
const size2Btn = document.querySelector('#size2Btn');
const size2Lock = document.querySelector('#size2Lock');
const scrambleBtn = document.querySelector('#scrambleBtn');
const solveBtn = document.querySelector('#solveBtn');
const undoBtn = document.querySelector('#undoBtn');
const resetBtn = document.querySelector('#resetBtn');
const resetViewBtn = document.querySelector('#resetViewBtn');
const modeBtns = document.querySelectorAll('.mode-btn');
const faceBtns = document.querySelectorAll('.face-btn');
const sliceBtns = document.querySelectorAll('.f-slice');
const notationStrip = document.querySelector('#notationStrip');
const scrambleLine = document.querySelector('#scrambleLine');
const scrambleText = document.querySelector('#scrambleText');
const historyLine = document.querySelector('#historyLine');
const historyText = document.querySelector('#historyText');
const savedStrip = document.querySelector('#savedStrip');
const savedStatsText = document.querySelector('#savedStatsText');

const authModal = document.querySelector('#authModal');
const authBackdrop = document.querySelector('#authBackdrop');
const closeModalBtn = document.querySelector('#closeModalBtn');
const openSignInBtn = document.querySelector('#openSignInBtn');
const openSignUpBtn = document.querySelector('#openSignUpBtn');
const userBar = document.querySelector('#userBar');
const userChip = document.querySelector('#userChip');
const signOutBtn = document.querySelector('#signOutBtn');

const container = document.querySelector('#container');
const toggleBtn = document.querySelector('#toggleBtn');
const toggleSignUpBtn = document.querySelector('#toggleSignUpBtn');
const wipeGlow = document.querySelector('#wipeGlow');

const signUpForm = document.querySelector('#signUpForm');
const signInForm = document.querySelector('#signInForm');
const signUpPass = document.querySelector('#signUpPass');
const strengthText = document.querySelector('#strengthText');
const strengthBars = document.querySelectorAll('.strength-bars .bar');
const successTitle = document.querySelector('#successTitle');
const successText = document.querySelector('#successText');
const successBackBtn = document.querySelector('#successBackBtn');

const shareBtn = document.querySelector('#shareBtn');
const toast = document.querySelector('#toast');

// Basic app state
let selectedMode = 1; // 1 = CW, -1 = prime, 2 = double
let lastScramble = [];
let cubeApp = null;
let session = getSession();
let userData = session ? loadUserData(session.email) : getDefaultUserData();
let pendingUnlock2x2 = false;
let pendingSolveCredit = false;
let isSignIn = false;
let toastTimer;

function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}

// Helpers to keep buttons and text updated
function updateFaceLabels() {
  faceBtns.forEach((btn) => {
    const face = btn.dataset.face;
    btn.textContent = formatMove({ face, amount: selectedMode });
  });
}

function updateSizeUI(size) {
  cubeTitle.textContent = size === 2 ? '2×2 Cube.' : 'Your Move.';
  sizeBtns.forEach((btn) => {
    const active = Number(btn.dataset.size) === size;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  // Hide M, E, S middle slices on 2x2 cube
  sliceBtns.forEach((btn) => {
    btn.hidden = size === 2;
  });
}

function updateAuthUI() {
  const loggedIn = Boolean(session);
  openSignInBtn.hidden = loggedIn;
  openSignUpBtn.hidden = loggedIn;
  userBar.hidden = !loggedIn;
  size2Lock.hidden = loggedIn;
  size2Btn.title = loggedIn ? 'Switch to 2×2 Cube' : 'Sign in to unlock 2×2 Cube';
  savedStrip.hidden = !loggedIn;

  if (loggedIn) {
    const firstName = (session.name || 'Player').split(/\s+/)[0];
    userChip.textContent = firstName;
    updateSavedStatsUI();
  }
}

function updateSavedStatsUI() {
  if (!session) return;
  const totalSolves = (userData.solves3x3 || 0) + (userData.solves2x2 || 0);
  const moves = userData.totalMoves || 0;
  savedStatsText.textContent =
    `${totalSolves} solve${totalSolves === 1 ? '' : 's'} (3×3: ${userData.solves3x3 || 0}, 2×2: ${userData.solves2x2 || 0}) • ${moves} moves`;
}

function persistCubeProgress(size, history, reason) {
  if (!session || reason === 'restore' || reason === 'update') return;

  const patch = {};
  if (size === 2) patch.history2x2 = history;
  else patch.history3x3 = history;
  patch.cubeSize = size;

  if (reason === 'move') {
    patch.totalMoves = (userData.totalMoves || 0) + 1;
  }

  userData = saveUserData(session.email, patch) || userData;
  updateSavedStatsUI();
}

function updateNotationDisplay(history) {
  const hasScramble = lastScramble.length > 0;
  const hasHistory = history.length > 0;

  notationStrip.hidden = !hasScramble && !hasHistory;
  scrambleLine.hidden = !hasScramble;
  historyLine.hidden = !hasHistory;

  if (hasScramble) scrambleText.textContent = formatSequence(lastScramble);
  if (hasHistory) historyText.textContent = formatSequence(history.slice(-28));
}

function handleCubeState({ size, solved, history, busy, reason }) {
  cubeStatus.textContent = solved ? 'Solved' : `${history.length} move${history.length === 1 ? '' : 's'}`;
  cubeStatus.classList.toggle('solved', solved);

  undoBtn.disabled = busy || history.length === 0;
  solveBtn.disabled = busy || solved || history.length === 0;
  scrambleBtn.disabled = busy;
  faceBtns.forEach((btn) => {
    btn.disabled = busy;
  });

  if (reason === 'solve-step' && !busy && solved && pendingSolveCredit && session) {
    pendingSolveCredit = false;
    const field = size === 2 ? 'solves2x2' : 'solves3x3';
    const historyField = size === 2 ? 'history2x2' : 'history3x3';
    userData =
      saveUserData(session.email, {
        [field]: (userData[field] || 0) + 1,
        [historyField]: [],
      }) || userData;
    updateSavedStatsUI();
    showToast(`${size}×${size} solve saved!`);
  } else {
    persistCubeProgress(size, history, reason);
  }

  updateNotationDisplay(history);
}

// Start the 3D cube
try {
  cubeApp = new CubeRenderer(cubeMount, { onStateChange: handleCubeState });

  // Restore logged-in user's last cube size & history immediately
  if (session) {
    const startSize = userData.cubeSize === 2 ? 2 : 3;
    const savedHistory = startSize === 2 ? userData.history2x2 : userData.history3x3;
    if (startSize !== 3 || savedHistory.length > 0) {
      cubeApp.setSize(startSize, savedHistory);
    }
    updateSizeUI(startSize);
  } else {
    updateSizeUI(3);
  }
} catch (err) {
  console.error('WebGL initialization failed:', err);
  cubeMount.hidden = true;
  webglFallback.hidden = false;
  [scrambleBtn, solveBtn, undoBtn, resetBtn, resetViewBtn, ...faceBtns, ...modeBtns, ...sizeBtns].forEach(
    (el) => {
      el.disabled = true;
    }
  );
}

updateFaceLabels();
updateAuthUI();

// Cube button events
function switchCubeSize(nextSize) {
  if (!cubeApp || cubeApp.isBusy()) return;

  if (nextSize === 2 && !session) {
    pendingUnlock2x2 = true;
    openModal('signin');
    showToast('Sign in to unlock the 2×2 cube');
    return;
  }

  lastScramble = [];
  const savedHistory = session
    ? nextSize === 2
      ? userData.history2x2
      : userData.history3x3
    : [];

  cubeApp.setSize(nextSize, savedHistory);
  updateSizeUI(nextSize);

  if (session) {
    userData = saveUserData(session.email, { cubeSize: nextSize }) || userData;
  }
  showToast(`Switched to ${nextSize}×${nextSize} cube`);
}

sizeBtns.forEach((btn) => {
  btn.addEventListener('click', () => switchCubeSize(Number(btn.dataset.size)));
});

modeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedMode = Number(btn.dataset.turnMode);
    modeBtns.forEach((b) => {
      const active = b === btn;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    updateFaceLabels();
  });
});

faceBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!cubeApp) return;
    cubeApp.enqueueMove({ face: btn.dataset.face, amount: selectedMode });
  });
});

scrambleBtn.addEventListener('click', () => {
  if (!cubeApp || cubeApp.isBusy()) return;
  const moves = cubeApp.size === 2 ? generateScramble2(12) : generateScramble(22);
  lastScramble = moves;
  cubeApp.enqueueSequence(moves, { durationMs: 115 });
  showToast(`Scrambling (${moves.length} moves)...`);
});

solveBtn.addEventListener('click', () => {
  if (!cubeApp || cubeApp.isBusy()) return;
  const solution = solveFromHistory(cubeApp.history);
  if (solution.length === 0) {
    showToast('Already solved!');
    return;
  }
  pendingSolveCredit = true;
  cubeApp.enqueueSequence(solution, { recordHistory: false, durationMs: 140 });
  cubeApp.history = [];
  if (session) {
    const historyField = cubeApp.size === 2 ? 'history2x2' : 'history3x3';
    userData = saveUserData(session.email, { [historyField]: [] }) || userData;
  }
  showToast(`Solving in ${solution.length} moves...`);
});

undoBtn.addEventListener('click', () => cubeApp?.undo());

resetBtn.addEventListener('click', () => {
  lastScramble = [];
  pendingSolveCredit = false;
  cubeApp?.reset();
  if (session && cubeApp) {
    const historyField = cubeApp.size === 2 ? 'history2x2' : 'history3x3';
    userData = saveUserData(session.email, { [historyField]: [] }) || userData;
    updateSavedStatsUI();
  }
  showToast('Cube reset to solved state');
});

resetViewBtn.addEventListener('click', () => cubeApp?.resetView());

// Sign in / sign up popup and local saving
function clearErrors() {
  document.querySelectorAll('.input-group').forEach((g) => {
    g.classList.remove('error');
    const msg = g.querySelector('.field-error');
    if (msg) msg.textContent = '';
  });
  document.querySelectorAll('.auth-error-banner').forEach((el) => el.remove());
}

function showFormError(form, message) {
  const existing = form.querySelector('.auth-error-banner');
  if (existing) existing.remove();
  const banner = document.createElement('div');
  banner.className = 'auth-error-banner';
  banner.textContent = message;
  const submit = form.querySelector('.submit-btn');
  form.insertBefore(banner, submit);
}

function switchMode(goSignIn, playGlow = true) {
  if (playGlow && isSignIn === goSignIn) return;
  isSignIn = goSignIn;

  if (playGlow) {
    wipeGlow.classList.remove('pop');
    void wipeGlow.offsetWidth;
    wipeGlow.classList.add('pop');
  }

  container.classList.remove('done');
  clearErrors();

  if (isSignIn) {
    container.classList.add('active');
    toggleBtn.classList.add('active');
    toggleSignUpBtn.classList.remove('active');
  } else {
    container.classList.remove('active');
    toggleSignUpBtn.classList.add('active');
    toggleBtn.classList.remove('active');
  }
}

function openModal(mode) {
  switchMode(mode === 'signin', false);
  authModal.classList.add('open');
  authModal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
}

function closeModal() {
  authModal.classList.remove('open');
  authModal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
  container.classList.remove('done');
}

function onAuthSuccess(newSession, isRegister) {
  session = newSession;
  userData = loadUserData(session.email);
  updateAuthUI();

  if (pendingUnlock2x2 && cubeApp) {
    pendingUnlock2x2 = false;
    cubeApp.setSize(2, userData.history2x2 || []);
    updateSizeUI(2);
    userData = saveUserData(session.email, { cubeSize: 2 }) || userData;
    updateSavedStatsUI();
  } else if (cubeApp) {
    const targetSize = userData.cubeSize === 2 ? 2 : 3;
    const savedHistory = targetSize === 2 ? userData.history2x2 : userData.history3x3;
    if (savedHistory.length > 0 || targetSize !== cubeApp.size) {
      cubeApp.setSize(targetSize, savedHistory);
      updateSizeUI(targetSize);
    }
  }

  successTitle.textContent = isRegister ? 'Account Created' : 'Welcome Back';
  successText.textContent = `2×2 Cube unlocked & progress saved locally for ${session.name}.`;
  container.classList.add('done');
}

openSignInBtn.addEventListener('click', () => openModal('signin'));
openSignUpBtn.addEventListener('click', () => openModal('signup'));
closeModalBtn.addEventListener('click', closeModal);
authBackdrop.addEventListener('click', closeModal);
toggleBtn.addEventListener('click', () => switchMode(true));
toggleSignUpBtn.addEventListener('click', () => switchMode(false));
successBackBtn.addEventListener('click', closeModal);

signOutBtn.addEventListener('click', () => {
  clearSession();
  session = null;
  userData = getDefaultUserData();
  pendingUnlock2x2 = false;
  pendingSolveCredit = false;
  updateAuthUI();

  if (cubeApp && cubeApp.size === 2) {
    cubeApp.setSize(3, []);
    updateSizeUI(3);
  }
  showToast('Signed out — 2×2 cube locked');
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (authModal.classList.contains('open')) closeModal();
    return;
  }

  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return;
  if (authModal.classList.contains('open')) return;
  if (!cubeApp) return;

  const upper = e.key.toUpperCase();
  const allowed =
    cubeApp.size === 2
      ? ['U', 'D', 'L', 'R', 'F', 'B']
      : ['U', 'D', 'L', 'R', 'F', 'B', 'M', 'E', 'S'];

  if (allowed.includes(upper)) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const amount = e.shiftKey ? -1 : selectedMode;
    cubeApp.enqueueMove({ face: upper, amount });
  } else if (e.key === '2') {
    selectedMode = selectedMode === 2 ? 1 : 2;
    modeBtns.forEach((b) => {
      const active = Number(b.dataset.turnMode) === selectedMode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    updateFaceLabels();
  }
});

// Password eye toggle
document.querySelectorAll('.eye-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = btn.parentElement.querySelector('input');
    const icon = btn.querySelector('i');
    const hidden = input.type === 'password';
    input.type = hidden ? 'text' : 'password';
    icon.className = hidden ? 'fa fa-eye-slash' : 'fa fa-eye';
    btn.setAttribute('aria-label', hidden ? 'Hide password' : 'Show password');
  });
});

// Password strength meter
signUpPass.addEventListener('input', () => {
  const val = signUpPass.value;
  let score = 0;
  if (val.length >= 6) score++;
  if (val.length >= 10) score++;
  if (/[A-Z]/.test(val) && /[0-9]/.test(val)) score++;
  if (/[^A-Za-z0-9]/.test(val)) score++;

  strengthBars.forEach((bar, i) => {
    bar.className = 'bar';
    if (i < score) bar.classList.add('lvl-' + score);
  });

  const labels = ['6+ chars recommended', 'Weak password', 'Fair password', 'Good password', 'Strong password'];
  strengthText.textContent = labels[score];
});

function validateInputs(form) {
  const inputs = form.querySelectorAll('input:not([type="checkbox"])');
  let valid = true;

  inputs.forEach((input) => {
    const group = input.closest('.input-group');
    const errorEl = group.querySelector('.field-error');
    const val = input.value.trim();

    if (!val) {
      valid = false;
      group.classList.add('error');
      errorEl.textContent = input.placeholder + ' is required.';
    } else if (input.type === 'email' && !input.checkValidity()) {
      valid = false;
      group.classList.add('error');
      errorEl.textContent = 'Please enter a valid email address.';
    } else if (input.minLength > 0 && val.length < input.minLength) {
      valid = false;
      group.classList.add('error');
      errorEl.textContent = 'Use at least ' + input.minLength + ' characters.';
    }
  });

  if (!valid) {
    container.classList.remove('shake');
    void container.offsetWidth;
    container.classList.add('shake');
  }
  return valid;
}

signUpForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearErrors();
  if (!validateInputs(signUpForm)) return;

  const [nameInput, emailInput, passInput] = signUpForm.querySelectorAll('input');
  const submitBtn = signUpForm.querySelector('.submit-btn');
  submitBtn.classList.add('loading');

  const res = await registerUser({
    name: nameInput.value,
    email: emailInput.value,
    password: passInput.value,
  });

  submitBtn.classList.remove('loading');
  if (!res.ok) {
    showFormError(signUpForm, res.error);
    return;
  }

  signUpForm.reset();
  strengthBars.forEach((bar) => (bar.className = 'bar'));
  strengthText.textContent = '6+ chars recommended';
  onAuthSuccess(res.session, true);
});

signInForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearErrors();
  if (!validateInputs(signInForm)) return;

  const [emailInput, passInput] = signInForm.querySelectorAll('input[type="email"], input[type="password"]');
  const submitBtn = signInForm.querySelector('.submit-btn');
  submitBtn.classList.add('loading');

  const res = await loginUser({
    email: emailInput.value,
    password: passInput.value,
  });

  submitBtn.classList.remove('loading');
  if (!res.ok) {
    showFormError(signInForm, res.error);
    return;
  }

  signInForm.reset();
  onAuthSuccess(res.session, false);
});

document.querySelectorAll('.input-group input').forEach((input) => {
  input.addEventListener('input', () => {
    const group = input.closest('.input-group');
    group.classList.remove('error');
    const msg = group.querySelector('.field-error');
    if (msg) msg.textContent = '';
  });
});

// Share pill + social links
shareBtn.addEventListener('click', (e) => {
  if (e.target.closest('a')) {
    e.preventDefault();
    showToast('Page link copied');
    if (navigator.clipboard) navigator.clipboard.writeText(window.location.href).catch(() => {});
    return;
  }
  shareBtn.classList.toggle('open');
});

shareBtn.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    shareBtn.classList.toggle('open');
  }
});

document.querySelectorAll('.social-link').forEach((link) => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    showToast((link.getAttribute('aria-label') || 'Social login') + ' (use email form to save data)');
  });
});

// Page animations, Watch Demo button, and extra 3D cubes
const { gsap, ScrollTrigger, reduced, scrollTo } = initSiteMotion();

// Hero cube: White (top) / Green (left) / Red (right) — unbounded canvas distance
const heroShowcase = mountShowcaseCube(document.querySelector('#heroCubeMount'), {
  rotX: 0.54,
  rotY: -0.72,
  cameraDistance: 15.8,
  enableAutoTwist: true,
});

// Features exploded cube: dark mechanical core + 26 cubies separating freely across open space
const homeExploded = mountExplodedCube(document.querySelector('#homeExplodedMount'), {
  cameraDistance: 21.5,
  initialExplode: reduced ? 0.85 : 0.25,
});

// Blue banner close-up cube: Yellow (top) / Blue (left) / Red (right) — unclipped
const ctaShowcase = mountShowcaseCube(document.querySelector('#ctaCubeMount'), {
  rotX: -2.58,
  rotY: 0.72,
  cameraDistance: 14.5,
  floatAmp: 0.1,
  entrance: false,
});

// "Watch Demo" scrolls smoothly to playground and runs a short live turn + auto-solve demo
const watchDemoBtn = document.querySelector('#watchDemoBtn');
if (watchDemoBtn) {
  watchDemoBtn.addEventListener('click', () => {
    scrollTo('#cube-app');
    if (!cubeApp || cubeApp.isBusy()) return;
    const demoMoves = [
      { face: 'R', amount: 1 },
      { face: 'U', amount: 1 },
      { face: 'F', amount: 1 },
      { face: 'L', amount: -1 },
      { face: 'L', amount: 1 },
      { face: 'F', amount: -1 },
      { face: 'U', amount: -1 },
      { face: 'R', amount: -1 },
    ];
    window.setTimeout(() => {
      if (!cubeApp.isBusy()) {
        cubeApp.enqueueSequence(demoMoves, { recordHistory: false, durationMs: 220 });
        showToast('Playing live demo turns...');
      }
    }, 520);
  });
}

if (!reduced && gsap && ScrollTrigger) {
  if (heroShowcase) {
    gsap.to({}, {
      scrollTrigger: {
        trigger: '.product-hero',
        start: 'top top',
        end: 'bottom top',
        scrub: 0.5,
        onUpdate: (self) => heroShowcase.setScrollRotation(self.progress * 0.85),
      },
    });
  }

  if (homeExploded) {
    const proxy = { explode: 0.25 };
    gsap.to(proxy, {
      explode: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: '#features',
        start: 'top 80%',
        end: 'center 38%',
        scrub: 0.65,
        onUpdate: () => homeExploded.setExplode(proxy.explode),
      },
    });
  }

  if (ctaShowcase) {
    gsap.to({}, {
      scrollTrigger: {
        trigger: '.banner-cta-section',
        start: 'top bottom',
        end: 'bottom top',
        scrub: 0.5,
        onUpdate: (self) => ctaShowcase.setScrollRotation((self.progress - 0.5) * 0.6),
      },
    });
  }
}

window.addEventListener('beforeunload', () => {
  heroShowcase?.dispose();
  homeExploded?.dispose();
  ctaShowcase?.dispose();
});

document.querySelector('.forgot-link').addEventListener('click', (e) => {
  e.preventDefault();
  showToast('Accounts are stored locally in this browser.');
});
