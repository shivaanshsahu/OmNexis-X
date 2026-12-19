import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { ApiUser, AuthSession } from '../types/ui';
import { apiClient } from '../services/api';
import { AUTH_TOKEN_STORAGE_KEY, AUTH_USER_STORAGE_KEY } from '../services/config';

function toSession(u: ApiUser): AuthSession {
  return {
    userId: u.id,
    username: u.username,
    name: u.full_name,
    email: u.email,
    role: u.role,
    department: u.department,
    ward: u.ward,
    phone: u.phone,
  };
}

interface AuthContextValue {
  session: AuthSession | null;
  loadingAuth: boolean;
  login: (identifier: string, password: string) => Promise<AuthSession>;
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    username?: string;
    phone?: string;
    ward?: string;
  }) => Promise<AuthSession>;
  updateProfile: (patch: Partial<AuthSession>) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => {
    try {
      const raw = window.localStorage.getItem(AUTH_USER_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as AuthSession;
    } catch {
      return null;
    }
  });
  const [loadingAuth, setLoadingAuth] = useState(true);

  const persist = useCallback((token: string | null, next: AuthSession | null) => {
    setSession(next);
    try {
      if (token) window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
      else if (next === null) window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      if (next) window.localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(next));
      else window.localStorage.removeItem(AUTH_USER_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const token = (() => {
      try {
        return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
      } catch {
        return null;
      }
    })();
    if (!token) {
      setSession(null);
      setLoadingAuth(false);
      return;
    }
    apiClient
      .me()
      .then((res) => {
        const s = toSession(res.user);
        persist(token, s);
      })
      .catch(() => {
        persist(null, null);
      })
      .finally(() => setLoadingAuth(false));
  }, [persist]);

  const login = useCallback(
    async (identifier: string, password: string) => {
      const res = await apiClient.login(identifier, password);
      const s = toSession(res.user);
      persist(res.access_token, s);
      return s;
    },
    [persist],
  );

  const register = useCallback(
    async (payload: {
      full_name: string;
      email: string;
      password: string;
      username?: string;
      phone?: string;
      ward?: string;
    }) => {
      const res = await apiClient.register(payload);
      const s = toSession(res.user);
      persist(res.access_token, s);
      return s;
    },
    [persist],
  );

  const updateProfile = useCallback(
    (patch: Partial<AuthSession>) => {
      if (!session) return;
      const next = { ...session, ...patch };
      setSession(next);
      try {
        window.localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    },
    [session],
  );

  const logout = useCallback(() => {
    persist(null, null);
  }, [persist]);

  return (
    <AuthContext.Provider value={{ session, loadingAuth, login, register, updateProfile, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
