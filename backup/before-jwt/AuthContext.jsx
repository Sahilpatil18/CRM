import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  MOCK_ACCOUNTS,
  MOCK_USERS,
  SESSION_DURATION_HOURS,
  SESSION_DURATION_MS,
} from '../data/mockUsers';

export { MOCK_USERS };

const AuthContext = createContext(null);
const AUTH_STORAGE_KEY = 'crm_mock_session';

function isSessionExpired(session) {
  if (!session?.expiresAt) return false;
  return Date.now() >= new Date(session.expiresAt).getTime();
}

function loadSavedSession() {
  try {
    const saved = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!saved) return { user: null, expired: false };
    const parsed = JSON.parse(saved);
    if (isSessionExpired(parsed)) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return { user: null, expired: true };
    }
    return { user: parsed, expired: false };
  } catch {
    return { user: null, expired: false };
  }
}

export function AuthProvider({ children }) {
  const [initialState] = useState(loadSavedSession);
  const [user, setUser] = useState(initialState.user);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(initialState.expired);

  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [user]);

  // Periodically check 12-hour session expiration
  useEffect(() => {
    if (!user?.expiresAt) return undefined;
    const timer = setInterval(() => {
      if (isSessionExpired(user)) {
        setUser(null);
        setSessionExpiredNotice(true);
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [user]);

  const login = useCallback(({ email, password, rememberMe = true }) => {
    const normalizedEmail = (email || '').trim().toLowerCase();
    const matched = MOCK_ACCOUNTS.find(
      (cred) => cred.email.toLowerCase() === normalizedEmail && cred.password === password
    );

    if (!matched) {
      return {
        ok: false,
        code: 'INVALID_CREDENTIALS',
        error: 'Invalid email or password. Please check your credentials and try again.',
      };
    }

    if (matched.status === 'deactivated') {
      return {
        ok: false,
        code: 'DEACTIVATED_USER',
        error:
          'This user account has been deactivated. Please contact your CRM Administrator to restore access.',
      };
    }

    const now = Date.now();
    const { password: _omit, ...safeProfile } = matched;
    const sessionUser = {
      ...safeProfile,
      rememberMe,
      loggedInAt: new Date(now).toISOString(),
      expiresAt: new Date(now + SESSION_DURATION_MS).toISOString(),
      sessionDurationHours: SESSION_DURATION_HOURS,
      token: `mock-session-${matched.id}`,
    };

    setSessionExpiredNotice(false);
    setUser(sessionUser);
    return { ok: true, user: sessionUser };
  }, []);

  const switchRole = useCallback((nextRole) => {
    const template = MOCK_USERS[nextRole];
    if (!template) return;
    const now = Date.now();
    setUser((prev) => ({
      ...template,
      rememberMe: prev?.rememberMe ?? true,
      loggedInAt: new Date(now).toISOString(),
      expiresAt: new Date(now + SESSION_DURATION_MS).toISOString(),
      sessionDurationHours: SESSION_DURATION_HOURS,
      token: `mock-session-${template.id}`,
    }));
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setSessionExpiredNotice(false);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const clearSessionNotice = useCallback(() => {
    setSessionExpiredNotice(false);
  }, []);

  const isAuthenticated = Boolean(user);
  const isAdmin = user?.role === 'Admin';
  const isSales = user?.role === 'Sales';

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isAdmin,
        isSales,
        sessionExpiredNotice,
        clearSessionNotice,
        login,
        logout,
        switchRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
