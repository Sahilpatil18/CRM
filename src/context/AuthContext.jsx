import React, { createContext, useContext, useEffect, useState } from 'react';

const AuthContext = createContext(null);

const AUTH_STORAGE_KEY = 'crm_mock_session';

export const MOCK_USERS = {
  Admin: {
    id: 'usr-admin-1',
    name: 'Shara',
    email: 'shara@gmail.com',
    role: 'Admin',
    title: 'Sales Director',
    avatarInitials: 'SH',
  },
  Sales: {
    id: 'usr-sales-1',
    name: 'Sharayu',
    email: 'sharayu@gmail.com',
    role: 'Sales',
    title: 'Senior Sales Executive',
    avatarInitials: 'SY',
  },
};

const MOCK_CREDENTIALS = [
  { email: 'shara@gmail.com', password: '123456789', role: 'Admin' },
  { email: 'sharayu@gmail.com', password: '123456789', role: 'Sales' },
];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(AUTH_STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // Ignore storage errors
    }
    return null;
  });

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

  const login = ({ email, password, rememberMe = true }) => {
    const normalizedEmail = (email || '').trim().toLowerCase();
    const matched = MOCK_CREDENTIALS.find(
      (cred) => cred.email === normalizedEmail && cred.password === password
    );

    if (!matched) {
      return {
        ok: false,
        error: 'Invalid email or password. Please check your credentials and try again.',
      };
    }

    const template = MOCK_USERS[matched.role];
    const sessionUser = {
      ...template,
      rememberMe,
      loggedInAt: new Date().toISOString(),
    };
    setUser(sessionUser);
    return { ok: true, user: sessionUser };
  };

  const switchRole = (nextRole) => {
    const template = MOCK_USERS[nextRole];
    if (!template) return;
    setUser((prev) => ({
      ...template,
      rememberMe: prev?.rememberMe ?? true,
      loggedInAt: new Date().toISOString(),
    }));
  };

  const logout = () => {
    setUser(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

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
