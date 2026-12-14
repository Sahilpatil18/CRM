import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { MOCK_USERS, SESSION_DURATION_HOURS, SESSION_DURATION_MS } from '../data/mockUsers';
import { AUTH_STORAGE_KEY, authApi, getApiErrorMessage } from '../services/api';

export { MOCK_USERS };

const AuthContext = createContext(null);

function computeAvatarInitials(name) {
  const parts = String(name || 'User')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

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

    if (!parsed?.token || isSessionExpired(parsed)) {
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

  // Verify stored JWT and hydrate current user via GET /api/auth/me
  useEffect(() => {
    if (!initialState.user?.token) return undefined;

    let active = true;

    authApi
      .me()
      .then((res) => {
        if (!active) return;

        const me = res.data;

        setUser((prev) =>
          prev
            ? {
                ...prev,
                id: me.id,
                name: me.name,
                email: me.email,
                role: me.role,
                is_active: me.is_active,
                avatarInitials: computeAvatarInitials(me.name),
              }
            : null
        );
      })
      .catch((err) => {
        if (!active) return;

        const status = err?.response?.status;

        if (status === 401 || status === 403) {
          setUser(null);
          setSessionExpiredNotice(true);
        }
      });

    return () => {
      active = false;
    };
  }, [initialState.user?.token]);

  // Listen for unauthorized/expired token events from Axios interceptor
  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setSessionExpiredNotice(true);
    };

    window.addEventListener('crm:unauthorized', handleUnauthorized);

    return () => {
      window.removeEventListener('crm:unauthorized', handleUnauthorized);
    };
  }, []);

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

  const login = useCallback(async ({ email, password, rememberMe = true }) => {
    const normalizedEmail = (email || '').trim().toLowerCase();

    try {
      const response = await authApi.login({
        email: normalizedEmail,
        password,
      });

      const data = response.data;
      const now = Date.now();
      const ttlMs = data.expires_in
        ? Number(data.expires_in) * 1000
        : SESSION_DURATION_MS;

      const sessionUser = {
        id: data.user.id,
        name: data.user.name,
        email: data.user.email,
        role: data.user.role,
        is_active: true,
        avatarInitials: computeAvatarInitials(data.user.name),
        rememberMe,
        loggedInAt: new Date(now).toISOString(),
        expiresAt: new Date(now + ttlMs).toISOString(),
        sessionDurationHours: SESSION_DURATION_HOURS,
        token: data.access_token,
      };

      setSessionExpiredNotice(false);
      setUser(sessionUser);

      return { ok: true, user: sessionUser };
    } catch (error) {
      const status = error?.response?.status;
      const message = getApiErrorMessage(
        error,
        'Unable to sign in right now. Please ensure the backend server is running.'
      );

      if (status === 403) {
        return {
          ok: false,
          code: 'DEACTIVATED_USER',
          error: message,
        };
      }

      return {
        ok: false,
        code: status === 401 ? 'INVALID_CREDENTIALS' : 'SERVER_ERROR',
        error: message,
      };
    }
  }, []);

  const switchRole = useCallback(() => {
    return {
      ok: false,
      message: 'Role is determined by your authenticated backend account.',
    };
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

  const normalizedRole = String(user?.role || '').toLowerCase();
  const isAuthenticated = Boolean(user?.token);
  const isAdmin = normalizedRole === 'admin';
  const isSales = normalizedRole === 'sales';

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