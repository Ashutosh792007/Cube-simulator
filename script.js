import { CubeRenderer } from './src/renderer/CubeRenderer.js';
import { formatMove, formatSequence } from './src/cube/notation.js';
import { generateScramble } from './src/cube/scramble.js';
import { solveFromHistory } from './src/cube/solver.js';

// ================= 1. 3D CUBE CONTROLLER =================
const cubeMount = document.querySelector('#cubeMount');
const webglFallback = document.querySelector('#webglFallback');
const cubeStatus = document.querySelector('#cubeStatus');
const scrambleBtn = document.querySelector('#scrambleBtn');
const solveBtn = document.querySelector('#solveBtn');
const undoBtn = document.querySelector('#undoBtn');
const resetBtn = document.querySelector('#resetBtn');
const resetViewBtn = document.querySelector('#resetViewBtn');
const modeBtns = document.querySelectorAll('.mode-btn');
const faceBtns = document.querySelectorAll('.face-btn');
const notationStrip = document.querySelector('#notationStrip');
const scrambleLine = document.querySelector('#scrambleLine');
const scrambleText = document.querySelector('#scrambleText');
const historyLine = document.querySelector('#historyLine');
const historyText = document.querySelector('#historyText');

let selectedMode = 1; // 1 = CW, -1 = prime, 2 = double
let lastScramble = [];
let cubeApp = null;

function updateFaceLabels() {
  faceBtns.forEach((btn) => {
    const face = btn.dataset.face;
    btn.textContent = formatMove({ face, amount: selectedMode });
  });
}

function updateNotationDisplay(history) {
  const hasScramble = lastScramble.length > 0;
  const hasHistory = history.length > 0;

  notationStrip.hidden = !hasScramble && !hasHistory;
  scrambleLine.hidden = !hasScramble;
  historyLine.hidden = !hasHistory;

  if (hasScramble) scrambleText.textContent = formatSequence(lastScramble);
  if (hasHistory) {
    const recent = history.slice(-28);
    historyText.textContent = formatSequence(recent);
  }
}

function handleCubeState({ solved, history, busy }) {
  cubeStatus.textContent = solved ? 'Solved' : 'Active';
  cubeStatus.classList.toggle('solved', solved);

  undoBtn.disabled = busy || history.length === 0;
  solveBtn.disabled = busy || solved || history.length === 0;
  scrambleBtn.disabled = busy;
  faceBtns.forEach((btn) => {
    btn.disabled = busy;
  });

  updateNotationDisplay(history);
}

try {
  cubeApp = new CubeRenderer(cubeMount, {
    onStateChange: handleCubeState,
  });
} catch (err) {
  console.error('WebGL initialization failed:', err);
  cubeMount.hidden = true;
  webglFallback.hidden = false;
  [scrambleBtn, solveBtn, undoBtn, resetBtn, resetViewBtn, ...faceBtns, ...modeBtns].forEach(
    (el) => {
      el.disabled = true;
    }
  );
}

updateFaceLabels();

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
  const moves = generateScramble(22);
  lastScramble = moves;
  cubeApp.enqueueSequence(moves, { durationMs: 115 });
  showToast('Scrambling (22 moves)...');
});

solveBtn.addEventListener('click', () => {
  if (!cubeApp || cubeApp.isBusy()) return;
  const solution = solveFromHistory(cubeApp.history);
  if (solution.length === 0) {
    showToast('Already solved!');
    return;
  }
  cubeApp.enqueueSequence(solution, { recordHistory: false, durationMs: 140 });
  // Clear recorded history once queued so Reset/Undo reflect the solved target cleanly
  cubeApp.history = [];
  showToast(`Solving in ${solution.length} moves...`);
});

undoBtn.addEventListener('click', () => {
  cubeApp?.undo();
});

resetBtn.addEventListener('click', () => {
  lastScramble = [];
  cubeApp?.reset();
  showToast('Cube reset to solved state');
});

resetViewBtn.addEventListener('click', () => {
  cubeApp?.resetView();
});

// ================= 2. RESTORED TOGGLE LOGIN MODAL =================
const authModal = document.querySelector('#authModal');
const authBackdrop = document.querySelector('#authBackdrop');
const closeModalBtn = document.querySelector('#closeModalBtn');
const openSignInBtn = document.querySelector('#openSignInBtn');
const openSignUpBtn = document.querySelector('#openSignUpBtn');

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

let isSignIn = false;
let toastTimer;

function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function clearErrors() {
  document.querySelectorAll('.input-group').forEach((g) => {
    g.classList.remove('error');
    const msg = g.querySelector('.field-error');
    if (msg) msg.textContent = '';
  });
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

openSignInBtn.addEventListener('click', () => openModal('signin'));
openSignUpBtn.addEventListener('click', () => openModal('signup'));
closeModalBtn.addEventListener('click', closeModal);
authBackdrop.addEventListener('click', closeModal);
toggleBtn.addEventListener('click', () => switchMode(true));
toggleSignUpBtn.addEventListener('click', () => switchMode(false));
successBackBtn.addEventListener('click', closeModal);

// Keyboard controls (cube notation + Escape — skipped inside editable elements & open modal)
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
  if (['U', 'D', 'L', 'R', 'F', 'B', 'M', 'E', 'S'].includes(upper)) {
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

// Form validation + simulated submit
function handleFormSubmit(form, title, message) {
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearErrors();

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
      return;
    }

    const submitBtn = form.querySelector('.submit-btn');
    submitBtn.classList.add('loading');

    setTimeout(() => {
      submitBtn.classList.remove('loading');
      successTitle.textContent = title;
      successText.textContent = message;
      container.classList.add('done');
      form.reset();

      if (form === signUpForm) {
        strengthBars.forEach((bar) => (bar.className = 'bar'));
        strengthText.textContent = '6+ chars recommended';
      }
    }, 650);
  });
}

handleFormSubmit(signUpForm, 'Account Created', 'Your demo account is ready.');
handleFormSubmit(signInForm, 'Signed In', 'Welcome back! Demo login complete.');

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
    showToast((link.getAttribute('aria-label') || 'Social login') + ' (demo)');
  });
});

document.querySelector('.forgot-link').addEventListener('click', (e) => {
  e.preventDefault();
  showToast('Password reset flow (demo)');
});
