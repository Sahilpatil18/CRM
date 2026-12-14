
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  MOCK_USERS,
  SESSION_DURATION_HOURS,
  SESSION_DURATION_MS,
} from '../data/mockUsers';
import { authApi, getApiErrorMessage } from '../services/api';

export { MOCK_USERS };

const AuthContext = createContext(null);
const AUTH_STORAGE_KEY = 'crm_mock_session';

// Read JWT expiry for frontend session display.
// Backend remains responsible for verifying the token.
function getTokenExpiry(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const payload = JSON.parse(
      atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))
    );

    return payload.exp ? new Date(payload.exp * 1000).toISOString() : null;
  } catch {
    return null;
  }
}

function isSessionExpired(session) {
  if (!session?.expiresAt) return true;
  return Date.now() >= new Date(session.expiresAt).getTime();
}

function loadSavedSession() {
  try {
    const saved = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!saved) return { user: null, expired: false };

    const parsed = JSON.parse(saved);

    // Never accept old mock tokens as real authentication.
    if (
      !parsed?.token ||
      parsed.token.startsWith('mock-session-') ||
      isSessionExpired(parsed)
    ) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return { user: null, expired: Boolean(parsed?.token) };
    }

    return { user: parsed, expired: false };
  } catch {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    return { user: null, expired: false };
  }
}

export function AuthProvider({ children }) {
  const [initialState] = useState(loadSavedSession);
  const [user, setUser] = useState(initialState.user);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(initialState.expired);

  useEffect(() => {
    try {
      if (user?.token) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [user]);

  // Check actual backend JWT expiry.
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

  // Actual backend authentication.
  const login = useCallback(async ({ email, password, rememberMe = true }) => {
    try {
      const response = await authApi.login({
        email: (email || '').trim().toLowerCase(),
        password,
      });

      const data = response.data;
      const backendUser = data?.user;
      const accessToken = data?.access_token;

      if (!accessToken || !backendUser?.id) {
        return {
          ok: false,
          code: 'INVALID_RESPONSE',
          error: 'Backend returned an incomplete login response.',
        };
      }

      const now = Date.now();
      const expiresAt =
        getTokenExpiry(accessToken) ||
        new Date(now + SESSION_DURATION_MS).toISOString();

      const initials = (backendUser.name || '')
        .split(' ')
        .filter(Boolean)
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();

      const sessionUser = {
        id: backendUser.id,
        name: backendUser.name,
        email: backendUser.email,
        role: backendUser.role,
        title: backendUser.role,
        avatarInitials: initials,
        status: 'active',
        rememberMe,
        loggedInAt: new Date(now).toISOString(),
        expiresAt,
        sessionDurationHours: SESSION_DURATION_HOURS,
        token: accessToken,
        tokenType: data.token_type || 'bearer',
        createdAt: backendUser.created_at,
      };

      setSessionExpiredNotice(false);
      setUser(sessionUser);

      return { ok: true, user: sessionUser };
    } catch (error) {
      return {
        ok: false,
        code: error?.response?.status === 401
          ? 'INVALID_CREDENTIALS'
          : 'LOGIN_FAILED',
        error: getApiErrorMessage(
          error,
          'Login failed. Please check your credentials and try again.'
        ),
      };
    }
  }, []);

  // Demo-only role simulator.
  // It changes the frontend display role, NOT the backend JWT.
  const switchRole = useCallback((nextRole) => {
    const template = MOCK_USERS[nextRole];
    if (!template) return;

    setUser((prev) => {
      if (!prev?.token) return prev;

      return {
        ...prev,
        role: template.role,
        title: template.title,
        avatarInitials: template.avatarInitials,
        demoRoleSimulation: true,
      };
    });
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setSessionExpiredNotice(false);

    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const clearSessionNotice = useCallback(() => {
    setSessionExpiredNotice(false);
  }, []);

  const isAuthenticated = Boolean(user?.token) && !isSessionExpired(user);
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
