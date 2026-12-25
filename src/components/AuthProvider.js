'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  clearSession,
  getDefaultUserData,
  getSession,
  loadUserData,
  saveUserData,
} from '@/auth/storage';
import AuthModal from './AuthModal';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [userData, setUserData] = useState(getDefaultUserData());
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('signup');
  const [unlockCallback, setUnlockCallback] = useState(null);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimer = useRef(null);

  useEffect(() => {
    const saved = getSession();
    if (saved) {
      setSession(saved);
      setUserData(loadUserData(saved.email));
    }
  }, []);

  function showToast(msg) {
    setToastMsg(msg);
    setToastVisible(true);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      setToastVisible(false);
    }, 2300);
  }

  function openAuth(mode = 'signin', onUnlock = null) {
    setModalMode(mode);
    setUnlockCallback(() => onUnlock);
    setModalOpen(true);
    document.body.classList.add('modal-open');
  }

  function closeAuth() {
    setModalOpen(false);
    document.body.classList.remove('modal-open');
  }

  function handleAuthSuccess(newSession) {
    const data = loadUserData(newSession.email);
    setSession(newSession);
    setUserData(data);

    if (typeof unlockCallback === 'function') {
      unlockCallback(newSession, data);
      setUnlockCallback(null);
    }
  }

  function signOut() {
    clearSession();
    setSession(null);
    setUserData(getDefaultUserData());
    showToast('Signed out');
  }

  function updateProgress(partial) {
    if (!session) return null;
    const next = saveUserData(session.email, partial);
    if (next) setUserData(next);
    return next;
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        userData,
        openAuth,
        closeAuth,
        signOut,
        updateProgress,
        showToast,
      }}
    >
      {children}
      <AuthModal
        open={modalOpen}
        initialMode={modalMode}
        onClose={closeAuth}
        onSuccess={handleAuthSuccess}
      />
      <div className={toastVisible ? 'toast show' : 'toast'} role="status" aria-live="polite">
        {toastMsg}
      </div>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
