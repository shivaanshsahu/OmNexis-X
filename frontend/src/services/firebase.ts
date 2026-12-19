import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

const PLACEHOLDER_RE = /^(your[_-]?|replace[_-]?|changeme|placeholder|todo|xxx|<|\.{3})/i;

function readEnv(key: string): string {
  const raw = (import.meta.env as Record<string, string | undefined>)[key];
  return typeof raw === 'string' ? raw.trim() : '';
}

function isRealValue(val: string): boolean {
  if (!val || val.length < 4) return false;
  if (PLACEHOLDER_RE.test(val)) return false;
  const lower = val.toLowerCase();
  if (lower.includes('your-') || lower.includes('your_') || lower.includes('example.com')) {
    return false;
  }
  return true;
}

const rawConfig = {
  apiKey: readEnv('VITE_FIREBASE_API_KEY'),
  authDomain: readEnv('VITE_FIREBASE_AUTH_DOMAIN'),
  databaseURL: readEnv('VITE_FIREBASE_DATABASE_URL') || undefined,
  projectId: readEnv('VITE_FIREBASE_PROJECT_ID'),
  storageBucket: readEnv('VITE_FIREBASE_STORAGE_BUCKET'),
  messagingSenderId: readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID'),
  appId: readEnv('VITE_FIREBASE_APP_ID'),
};

const requiredEntries: Array<[string, string]> = [
  ['VITE_FIREBASE_API_KEY', rawConfig.apiKey],
  ['VITE_FIREBASE_AUTH_DOMAIN', rawConfig.authDomain],
  ['VITE_FIREBASE_PROJECT_ID', rawConfig.projectId],
  ['VITE_FIREBASE_STORAGE_BUCKET', rawConfig.storageBucket],
  ['VITE_FIREBASE_APP_ID', rawConfig.appId],
];

const missingKeys = requiredEntries.filter(([, val]) => !isRealValue(val)).map(([key]) => key);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;
let initError: string | null = null;

if (missingKeys.length > 0) {
  initError = `Firebase is not configured (missing or placeholder env vars: ${missingKeys.join(', ')}).`;
} else {
  try {
    app = getApps().length > 0 ? getApps()[0] : initializeApp(rawConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    storage = getStorage(app);
  } catch (err) {
    initError =
      err instanceof Error ? err.message : 'Failed to initialize Firebase client SDK.';
    app = null;
    auth = null;
    db = null;
    storage = null;
  }
}

export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export const firebaseApp: FirebaseApp | null = app;
export const firebaseAuth: Auth | null = auth;
export const firestoreDb: Firestore | null = db;
export const firebaseStorage: FirebaseStorage | null = storage;
export const isFirebaseConfigured: boolean = Boolean(app && auth && db && storage && !initError);
export const firebaseInitError: string | null = initError;
export const firebaseProjectId: string | null = isRealValue(rawConfig.projectId)
  ? rawConfig.projectId
  : null;
