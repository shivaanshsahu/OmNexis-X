import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { ApiUser, AuthSession } from '../types/ui';
import { apiClient, CivixApiError } from '../services/api';
import { useDataSource } from './DataSourceContext';
import {
  AUTH_EMAIL_STORAGE_KEY,
  AUTH_TOKEN_STORAGE_KEY,
  AUTH_USER_STORAGE_KEY,
} from '../services/config';

export interface ProfilePatchInput {
  full_name?: string | null;
  phone?: string | null;
  state?: string | null;
  district?: string | null;
  city?: string | null;
  municipal_authority?: string | null;
  ward_number?: string | null;
  ward_name?: string | null;
  ward?: string | null;
  residential_address?: string | null;
  pin_code?: string | null;
}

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
    state: u.state ?? null,
    district: u.district ?? null,
    city: u.city ?? null,
    municipal_authority: u.municipal_authority ?? null,
    ward_number: u.ward_number ?? null,
    ward_name: u.ward_name ?? null,
    residential_address: u.residential_address ?? null,
    pin_code: u.pin_code ?? null,
    auth_provider: u.auth_provider ?? 'test_email',
    email_verified: Boolean(u.email_verified),
  };
}

interface AuthContextValue {
  session: AuthSession | null;
  loadingAuth: boolean;
  login: (email: string, role?: ApiUser['role'], displayName?: string) => Promise<AuthSession>;
  saveProfile: (patch: ProfilePatchInput) => Promise<AuthSession>;
  updateProfile: (patch: Partial<AuthSession>) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { refreshHealth, bumpDataVersion } = useDataSource();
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
      if (next) {
        window.localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(next));
        if (next.email) window.localStorage.setItem(AUTH_EMAIL_STORAGE_KEY, next.email);
      } else {
        window.localStorage.removeItem(AUTH_USER_STORAGE_KEY);
        window.localStorage.removeItem(AUTH_EMAIL_STORAGE_KEY);
      }
    } catch {
      // ignore storage quota errors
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
      .catch((err) => {
        if (err instanceof CivixApiError && (err.status === 401 || err.status === 403)) {
          persist(null, null);
        }
      })
      .finally(() => setLoadingAuth(false));
  }, [persist]);

  const login = useCallback(
    async (email: string, role?: ApiUser['role'], displayName?: string) => {
      const res = await apiClient.login(email.trim().toLowerCase(), role, displayName);
      const s = toSession(res.user);
      persist(res.access_token, s);
      bumpDataVersion();
      void refreshHealth();
      return s;
    },
    [persist, refreshHealth, bumpDataVersion],
  );

  const saveProfile = useCallback(
    async (patch: ProfilePatchInput) => {
      const res = await apiClient.updateMe({
        full_name: patch.full_name ?? undefined,
        phone: patch.phone ?? undefined,
        ward: patch.ward ?? undefined,
        state: patch.state ?? undefined,
        district: patch.district ?? undefined,
        city: patch.city ?? undefined,
        municipal_authority: patch.municipal_authority ?? undefined,
        ward_number: patch.ward_number ?? undefined,
        ward_name: patch.ward_name ?? undefined,
        residential_address: patch.residential_address ?? undefined,
        pin_code: patch.pin_code ?? undefined,
      });
      const s = toSession(res.user);
      persist(null, s);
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
    void apiClient.logout().catch(() => {
      // Ignore network errors while clearing client session
    });
    persist(null, null);
    bumpDataVersion();
    void refreshHealth();
  }, [persist, refreshHealth, bumpDataVersion]);

  return (
    <AuthContext.Provider
      value={{
        session,
        loadingAuth,
        login,
        saveProfile,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
