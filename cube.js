import { CubeRenderer } from './src/renderer/CubeRenderer.js';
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

// Page transition fade handler
const curtain = document.querySelector('#pageTransition');
if (curtain) {
  window.addEventListener('pageshow', () => curtain.classList.remove('active'));
  document.querySelectorAll('a[href]').forEach((link) => {
    const href = link.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('http')) return;
    link.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      curtain.classList.add('active');
      window.setTimeout(() => {
        window.location.href = href;
      }, 240);
    });
  });
}

// DOM refs
const cubeMount = document.querySelector('#cubeMount');
const webglFallback = document.querySelector('#webglFallback');
const cubeStatus = document.querySelector('#cubeStatus');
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
const toast = document.querySelector('#toast');

// App state
let selectedMode = 1;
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
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function updateFaceLabels() {
  faceBtns.forEach((btn) => {
    btn.textContent = formatMove({ face: btn.dataset.face, amount: selectedMode });
  });
}

function updateSizeUI(size) {
  sizeBtns.forEach((btn) => {
    const active = Number(btn.dataset.size) === size;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  sliceBtns.forEach((btn) => {
    btn.hidden = size === 2;
  });
}

function updateSavedStatsUI() {
  if (!session) return;
  const totalSolves = (userData.solves3x3 || 0) + (userData.solves2x2 || 0);
  const moves = userData.totalMoves || 0;
  savedStatsText.textContent = `${totalSolves} solve${totalSolves === 1 ? '' : 's'} · ${moves} moves`;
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
    userChip.textContent = (session.name || 'Player').split(/\s+/)[0];
    updateSavedStatsUI();
  }
}

function persistProgress(size, history, reason) {
  if (!session || reason === 'restore' || reason === 'update') return;
  const patch = { cubeSize: size };
  if (size === 2) patch.history2x2 = history;
  else patch.history3x3 = history;
  if (reason === 'move') patch.totalMoves = (userData.totalMoves || 0) + 1;
  userData = saveUserData(session.email, patch) || userData;
  updateSavedStatsUI();
}

function handleCubeState({ size, solved, history, busy, reason }) {
  cubeStatus.textContent = solved ? 'Solved' : `${history.length} move${history.length === 1 ? '' : 's'}`;
  cubeStatus.classList.toggle('solved', solved);

  undoBtn.disabled = busy || history.length === 0;
  solveBtn.disabled = busy || solved || history.length === 0;
  scrambleBtn.disabled = busy;
  faceBtns.forEach((b) => (b.disabled = busy));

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
    showToast(`${size}×${size} solved!`);
  } else {
    persistProgress(size, history, reason);
  }

  const hasScramble = lastScramble.length > 0;
  const hasHistory = history.length > 0;
  notationStrip.hidden = !hasScramble && !hasHistory;
  scrambleLine.hidden = !hasScramble;
  historyLine.hidden = !hasHistory;
  if (hasScramble) scrambleText.textContent = formatSequence(lastScramble);
  if (hasHistory) historyText.textContent = formatSequence(history.slice(-24));
}

// Init fullscreen 3D cube
try {
  cubeApp = new CubeRenderer(cubeMount, { onStateChange: handleCubeState });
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
  console.error('WebGL init failed:', err);
  cubeMount.hidden = true;
  webglFallback.hidden = false;
}

updateFaceLabels();
updateAuthUI();

// Controls
function switchCubeSize(nextSize) {
  if (!cubeApp || cubeApp.isBusy()) return;
  if (nextSize === 2 && !session) {
    pendingUnlock2x2 = true;
    openModal('signin');
    showToast('Sign in to unlock 2×2 cube');
    return;
  }
  lastScramble = [];
  const savedHistory = session
    ? nextSize === 2 ? userData.history2x2 : userData.history3x3
    : [];
  cubeApp.setSize(nextSize, savedHistory);
  updateSizeUI(nextSize);
  if (session) userData = saveUserData(session.email, { cubeSize: nextSize }) || userData;
}

sizeBtns.forEach((btn) => btn.addEventListener('click', () => switchCubeSize(Number(btn.dataset.size))));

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
    cubeApp?.enqueueMove({ face: btn.dataset.face, amount: selectedMode });
  });
});

scrambleBtn.addEventListener('click', () => {
  if (!cubeApp || cubeApp.isBusy()) return;
  const moves = cubeApp.size === 2 ? generateScramble2(12) : generateScramble(22);
  lastScramble = moves;
  cubeApp.enqueueSequence(moves, { durationMs: 110 });
});

solveBtn.addEventListener('click', () => {
  if (!cubeApp || cubeApp.isBusy()) return;
  const solution = solveFromHistory(cubeApp.history);
  if (solution.length === 0) return;
  pendingSolveCredit = true;
  cubeApp.enqueueSequence(solution, { recordHistory: false, durationMs: 135 });
  cubeApp.history = [];
  if (session) {
    const historyField = cubeApp.size === 2 ? 'history2x2' : 'history3x3';
    userData = saveUserData(session.email, { [historyField]: [] }) || userData;
  }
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
});

resetViewBtn.addEventListener('click', () => cubeApp?.resetView());

// Keyboard controls
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (authModal.classList.contains('open')) closeModal();
    return;
  }
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return;
  if (authModal.classList.contains('open') || !cubeApp) return;

  const upper = e.key.toUpperCase();
  const allowed =
    cubeApp.size === 2 ? ['U', 'D', 'L', 'R', 'F', 'B'] : ['U', 'D', 'L', 'R', 'F', 'B', 'M', 'E', 'S'];
  if (allowed.includes(upper) && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    cubeApp.enqueueMove({ face: upper, amount: e.shiftKey ? -1 : selectedMode });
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

// Auth modal logic
function clearErrors() {
  document.querySelectorAll('.field-error').forEach((el) => (el.textContent = ''));
  document.querySelectorAll('.auth-error-banner').forEach((el) => el.remove());
}

function showFormError(form, message) {
  const banner = document.createElement('div');
  banner.className = 'auth-error-banner';
  banner.textContent = message;
  form.insertBefore(banner, form.querySelector('.submit-btn'));
}

function switchMode(goSignIn, playGlow = true) {
  isSignIn = goSignIn;
  if (playGlow) {
    wipeGlow.classList.remove('pop');
    void wipeGlow.offsetWidth;
    wipeGlow.classList.add('pop');
  }
  container.classList.remove('done');
  clearErrors();
  container.classList.toggle('active', isSignIn);
  toggleBtn.classList.toggle('active', isSignIn);
  toggleSignUpBtn.classList.toggle('active', !isSignIn);
}

function openModal(mode) {
  switchMode(mode === 'signin', false);
  authModal.classList.add('open');
  authModal.setAttribute('aria-hidden', 'false');
}

function closeModal() {
  authModal.classList.remove('open');
  authModal.setAttribute('aria-hidden', 'true');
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
  }
  successTitle.textContent = isRegister ? 'Account Created' : 'Welcome Back';
  successText.textContent = `2×2 Cube unlocked for ${session.name}.`;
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
  showToast('Signed out');
});

document.querySelectorAll('.eye-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = btn.parentElement.querySelector('input');
    const icon = btn.querySelector('i');
    const hidden = input.type === 'password';
    input.type = hidden ? 'text' : 'password';
    icon.className = hidden ? 'fa fa-eye-slash' : 'fa fa-eye';
  });
});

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
  strengthText.textContent = ['6+ chars recommended', 'Weak', 'Fair', 'Good', 'Strong'][score];
});

function validateInputs(form) {
  let valid = true;
  form.querySelectorAll('input').forEach((input) => {
    const err = input.closest('.input-group').querySelector('.field-error');
    const val = input.value.trim();
    if (!val) {
      valid = false;
      err.textContent = input.placeholder + ' is required.';
    } else if (input.type === 'email' && !input.checkValidity()) {
      valid = false;
      err.textContent = 'Enter a valid email.';
    } else if (input.minLength > 0 && val.length < input.minLength) {
      valid = false;
      err.textContent = `Use at least ${input.minLength} characters.`;
    }
  });
  return valid;
}

signUpForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearErrors();
  if (!validateInputs(signUpForm)) return;
  const [nameInput, emailInput, passInput] = signUpForm.querySelectorAll('input');
  const submitBtn = signUpForm.querySelector('.submit-btn');
  submitBtn.classList.add('loading');
  const res = await registerUser({ name: nameInput.value, email: emailInput.value, password: passInput.value });
  submitBtn.classList.remove('loading');
  if (!res.ok) return showFormError(signUpForm, res.error);
  signUpForm.reset();
  onAuthSuccess(res.session, true);
});

signInForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearErrors();
  if (!validateInputs(signInForm)) return;
  const [emailInput, passInput] = signInForm.querySelectorAll('input');
  const submitBtn = signInForm.querySelector('.submit-btn');
  submitBtn.classList.add('loading');
  const res = await loginUser({ email: emailInput.value, password: passInput.value });
  submitBtn.classList.remove('loading');
  if (!res.ok) return showFormError(signInForm, res.error);
  signInForm.reset();
  onAuthSuccess(res.session, false);
});
