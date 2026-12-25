// Save accounts and cube progress in the browser's localStorage

const USERS_KEY = 'toggle_cube_users_v1';
const SESSION_KEY = 'toggle_cube_session_v1';
const DATA_KEY = 'toggle_cube_data_v1';

// Read JSON safely from localStorage
function readData(key, fallback) {
  try {
    const saved = window.localStorage.getItem(key);
    if (!saved) return fallback;
    return JSON.parse(saved);
  } catch {
    return fallback;
  }
}

// Save JSON safely to localStorage
function saveData(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore if storage is full or blocked
  }
}

// Hash password so we don't save plain text
async function hashPassword(password) {
  if (window.crypto && window.crypto.subtle && window.TextEncoder) {
    const bytes = new TextEncoder().encode(password);
    const buffer = await window.crypto.subtle.digest('SHA-256', bytes);
    const list = new Uint8Array(buffer);
    let hex = '';
    for (let i = 0; i < list.length; i++) {
      hex += list[i].toString(16).padStart(2, '0');
    }
    return hex;
  }

  // Simple fallback if browser crypto is not available
  let total = 0;
  for (let i = 0; i < password.length; i++) {
    total = (total * 31 + password.charCodeAt(i)) % 1000000007;
  }
  return 'p_' + total;
}

export function getSession() {
  return readData(SESSION_KEY, null);
}

export function clearSession() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}

export async function registerUser({ name, email, password }) {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = name.trim();
  const users = readData(USERS_KEY, {});

  if (users[cleanEmail]) {
    return { ok: false, error: 'Email already registered. Try signing in.' };
  }

  const passwordHash = await hashPassword(password);
  const now = new Date().toISOString();

  users[cleanEmail] = {
    name: cleanName,
    email: cleanEmail,
    passwordHash: passwordHash,
    createdAt: now,
  };
  saveData(USERS_KEY, users);

  const session = { name: cleanName, email: cleanEmail, loggedInAt: now };
  saveData(SESSION_KEY, session);
  return { ok: true, session: session };
}

export async function loginUser({ email, password }) {
  const cleanEmail = email.trim().toLowerCase();
  const users = readData(USERS_KEY, {});
  const user = users[cleanEmail];

  if (!user) {
    return { ok: false, error: 'No account found for this email.' };
  }

  const passwordHash = await hashPassword(password);
  if (user.passwordHash !== passwordHash) {
    return { ok: false, error: 'Wrong password. Please try again.' };
  }

  const session = {
    name: user.name,
    email: user.email,
    loggedInAt: new Date().toISOString(),
  };
  saveData(SESSION_KEY, session);
  return { ok: true, session: session };
}

export function getDefaultUserData() {
  return {
    cubeSize: 3,
    history3x3: [],
    history2x2: [],
    solves3x3: 0,
    solves2x2: 0,
    totalMoves: 0,
    lastUpdated: null,
  };
}

export function loadUserData(email) {
  if (!email) return getDefaultUserData();
  const allData = readData(DATA_KEY, {});
  const saved = allData[email.toLowerCase()] || {};
  return { ...getDefaultUserData(), ...saved };
}

export function saveUserData(email, partial) {
  if (!email) return null;
  const key = email.toLowerCase();
  const allData = readData(DATA_KEY, {});
  const old = allData[key] || {};

  const updated = {
    ...getDefaultUserData(),
    ...old,
    ...partial,
    lastUpdated: new Date().toISOString(),
  };
  allData[key] = updated;
  saveData(DATA_KEY, allData);
  return updated;
}
