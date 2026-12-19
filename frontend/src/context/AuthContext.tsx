import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { ApiUser, AuthSession } from '../types/ui';
import { apiClient } from '../services/api';
import { AUTH_TOKEN_STORAGE_KEY, AUTH_USER_STORAGE_KEY } from '../services/config';
import { isFirebaseConfigured } from '../services/firebase';
import {
  firebaseRegisterCitizen,
  firebaseResendVerificationEmail,
  firebaseSendPasswordReset,
  firebaseSignInEmail,
  firebaseSignInGoogle,
  firebaseSignOutUser,
  mapFirebaseAuthError,
  saveCitizenProfileToFirestore,
  type CitizenProfileInput,
} from '../services/firebaseAuth';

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
    firebase_uid: u.firebase_uid ?? null,
    auth_provider: u.auth_provider ?? 'local',
    email_verified: Boolean(u.email_verified),
  };
}

export interface RegisterCitizenPayload extends CitizenProfileInput {
  password: string;
  username?: string;
}

export interface RegisterCitizenResult {
  session: AuthSession;
  verificationEmailSent: boolean;
  firebaseSynced: boolean;
}

interface AuthContextValue {
  session: AuthSession | null;
  loadingAuth: boolean;
  login: (identifier: string, password: string) => Promise<AuthSession>;
  loginWithGoogle: () => Promise<AuthSession>;
  register: (payload: RegisterCitizenPayload) => Promise<RegisterCitizenResult>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  saveProfile: (patch: Partial<CitizenProfileInput>) => Promise<AuthSession>;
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
      .catch(() => {
        persist(null, null);
      })
      .finally(() => setLoadingAuth(false));
  }, [persist]);

  const login = useCallback(
    async (identifier: string, password: string) => {
      const trimmed = identifier.trim();
      const looksLikeEmail = trimmed.includes('@');

      if (looksLikeEmail && isFirebaseConfigured) {
        try {
          const { idToken } = await firebaseSignInEmail(trimmed, password);
          const res = await apiClient.firebaseSync({ id_token: idToken });
          const s = toSession(res.user);
          persist(res.access_token, s);
          return s;
        } catch (fbErr) {
          const code =
            typeof fbErr === 'object' && fbErr !== null && 'code' in fbErr
              ? String((fbErr as { code: unknown }).code)
              : '';
          // Only fall back to local backend auth if account is not in Firebase or sign-in method isn't toggled yet
          if (
            code === 'auth/user-not-found' ||
            code === 'auth/invalid-credential' ||
            code === 'auth/wrong-password' ||
            code === 'auth/operation-not-allowed'
          ) {
            try {
              const res = await apiClient.login(trimmed, password);
              const s = toSession(res.user);
              persist(res.access_token, s);
              return s;
            } catch {
              throw new Error(mapFirebaseAuthError(fbErr));
            }
          }
          throw new Error(mapFirebaseAuthError(fbErr));
        }
      }

      const res = await apiClient.login(trimmed, password);
      const s = toSession(res.user);
      persist(res.access_token, s);
      return s;
    },
    [persist],
  );

  const loginWithGoogle = useCallback(async () => {
    try {
      const { idToken, user } = await firebaseSignInGoogle();
      const res = await apiClient.firebaseSync({
        id_token: idToken,
        full_name: user.displayName || undefined,
        phone: user.phoneNumber || undefined,
      });
      const s = toSession(res.user);
      persist(res.access_token, s);
      return s;
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, [persist]);

  const register = useCallback(
    async (payload: RegisterCitizenPayload): Promise<RegisterCitizenResult> => {
      if (isFirebaseConfigured) {
        let fbResult: Awaited<ReturnType<typeof firebaseRegisterCitizen>>;
        try {
          fbResult = await firebaseRegisterCitizen(payload.email, payload.password, {
            full_name: payload.full_name,
            email: payload.email,
            phone: payload.phone,
            state: payload.state,
            district: payload.district,
            city: payload.city,
            municipal_authority: payload.municipal_authority,
            ward_number: payload.ward_number,
            ward_name: payload.ward_name,
            ward: payload.ward,
            residential_address: payload.residential_address,
            pin_code: payload.pin_code,
          });
        } catch (err) {
          throw new Error(mapFirebaseAuthError(err));
        }

        const res = await apiClient.firebaseSync({
          id_token: fbResult.idToken,
          full_name: payload.full_name,
          phone: payload.phone || undefined,
          state: payload.state || undefined,
          district: payload.district || undefined,
          city: payload.city || undefined,
          municipal_authority: payload.municipal_authority || undefined,
          ward_number: payload.ward_number || undefined,
          ward_name: payload.ward_name || undefined,
          ward: payload.ward || undefined,
          residential_address: payload.residential_address || undefined,
          pin_code: payload.pin_code || undefined,
        });
        const s = toSession(res.user);
        persist(res.access_token, s);
        return {
          session: s,
          verificationEmailSent: fbResult.verificationEmailSent,
          firebaseSynced: true,
        };
      }

      const res = await apiClient.register({
        full_name: payload.full_name,
        email: payload.email,
        password: payload.password,
        username: payload.username,
        phone: payload.phone || undefined,
        state: payload.state || undefined,
        district: payload.district || undefined,
        city: payload.city || undefined,
        municipal_authority: payload.municipal_authority || undefined,
        ward_number: payload.ward_number || undefined,
        ward_name: payload.ward_name || undefined,
        ward: payload.ward || undefined,
        residential_address: payload.residential_address || undefined,
        pin_code: payload.pin_code || undefined,
      });
      const s = toSession(res.user);
      persist(res.access_token, s);
      return {
        session: s,
        verificationEmailSent: false,
        firebaseSynced: false,
      };
    },
    [persist],
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    try {
      await firebaseSendPasswordReset(email);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    try {
      await firebaseResendVerificationEmail();
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const saveProfile = useCallback(
    async (patch: Partial<CitizenProfileInput>) => {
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

      if (s.firebase_uid && s.email) {
        await saveCitizenProfileToFirestore(
          s.firebase_uid,
          {
            full_name: s.name,
            email: s.email,
            phone: s.phone,
            state: s.state,
            district: s.district,
            city: s.city,
            municipal_authority: s.municipal_authority,
            ward_number: s.ward_number,
            ward_name: s.ward_name,
            ward: s.ward,
            residential_address: s.residential_address,
            pin_code: s.pin_code,
          },
          s.auth_provider || 'password',
          Boolean(s.email_verified),
        ).catch(() => {
          // Non-blocking Firestore profile sync
        });
      }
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
    void firebaseSignOutUser();
    persist(null, null);
  }, [persist]);

  return (
    <AuthContext.Provider
      value={{
        session,
        loadingAuth,
        login,
        loginWithGoogle,
        register,
        sendPasswordReset,
        resendVerificationEmail,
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
