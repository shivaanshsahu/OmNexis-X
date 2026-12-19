import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile as firebaseUpdateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  firebaseAuth,
  firebaseInitError,
  firestoreDb,
  googleAuthProvider,
  isFirebaseConfigured,
} from './firebase';

export interface CitizenProfileInput {
  full_name: string;
  email: string;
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

function requireFirebaseAuth() {
  if (!isFirebaseConfigured || !firebaseAuth) {
    throw new Error(
      firebaseInitError || 'Firebase Authentication is not configured. Check frontend/.env.local.',
    );
  }
  return firebaseAuth;
}

export function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 6 characters with letters and numbers.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google Sign-In popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Browser blocked the Google Sign-In popup. Please allow popups for this site.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Authentication settings yet.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled in Firebase Console -> Authentication -> Sign-in method.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Authentication.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

export async function saveCitizenProfileToFirestore(
  uid: string,
  profile: CitizenProfileInput,
  authProvider: string,
  emailVerified: boolean,
): Promise<void> {
  if (!firestoreDb) return;
  const citizenRef = doc(firestoreDb, 'citizens', uid);
  const existing = await getDoc(citizenRef).catch(() => null);
  const wardLabel =
    profile.ward ||
    (profile.ward_number && profile.ward_name
      ? `Ward ${profile.ward_number} — ${profile.ward_name}`
      : profile.ward_number
        ? `Ward ${profile.ward_number}`
        : profile.ward_name || null);

  const payload: Record<string, unknown> = {
    citizen_id: uid,
    full_name: profile.full_name,
    email: profile.email,
    mobile_number: profile.phone ?? '',
    state: profile.state ?? '',
    district: profile.district ?? '',
    city: profile.city ?? '',
    municipal_authority: profile.municipal_authority ?? '',
    ward_number: profile.ward_number ?? '',
    ward_name: profile.ward_name ?? '',
    ward: wardLabel ?? '',
    residential_address: profile.residential_address ?? '',
    pin_code: profile.pin_code ?? '',
    role: 'CITIZEN',
    auth_provider: authProvider,
    email_verified: emailVerified,
    updated_at: new Date().toISOString(),
  };

  if (!existing?.exists()) {
    payload.created_at = new Date().toISOString();
    payload.created_at_server = serverTimestamp();
  }

  await setDoc(citizenRef, payload, { merge: true });
}

export async function firebaseRegisterCitizen(
  email: string,
  password: string,
  profile: CitizenProfileInput,
): Promise<{ user: FirebaseUser; idToken: string; verificationEmailSent: boolean }> {
  const auth = requireFirebaseAuth();
  await setPersistence(auth, browserLocalPersistence);
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await firebaseUpdateProfile(cred.user, { displayName: profile.full_name.trim() }).catch(() => {});

  let verificationEmailSent = false;
  try {
    await sendEmailVerification(cred.user);
    verificationEmailSent = true;
  } catch {
    verificationEmailSent = false;
  }

  await saveCitizenProfileToFirestore(
    cred.user.uid,
    { ...profile, email: email.trim().toLowerCase() },
    'password',
    cred.user.emailVerified,
  ).catch(() => {
    // Non-blocking if Firestore rules haven't been published yet
  });

  const idToken = await cred.user.getIdToken(true);
  return { user: cred.user, idToken, verificationEmailSent };
}

export async function firebaseSignInEmail(
  email: string,
  password: string,
): Promise<{ user: FirebaseUser; idToken: string }> {
  const auth = requireFirebaseAuth();
  await setPersistence(auth, browserLocalPersistence);
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  const idToken = await cred.user.getIdToken();
  return { user: cred.user, idToken };
}

export async function firebaseSignInGoogle(): Promise<{
  user: FirebaseUser;
  idToken: string;
}> {
  const auth = requireFirebaseAuth();
  await setPersistence(auth, browserLocalPersistence);
  const cred = await signInWithPopup(auth, googleAuthProvider);
  await saveCitizenProfileToFirestore(
    cred.user.uid,
    {
      full_name: cred.user.displayName || cred.user.email?.split('@')[0] || 'Citizen',
      email: (cred.user.email || '').toLowerCase(),
      phone: cred.user.phoneNumber,
    },
    'google.com',
    cred.user.emailVerified,
  ).catch(() => {
    // Non-blocking if Firestore rules haven't been published yet
  });
  const idToken = await cred.user.getIdToken();
  return { user: cred.user, idToken };
}

export async function firebaseSendPasswordReset(email: string): Promise<void> {
  const auth = requireFirebaseAuth();
  await sendPasswordResetEmail(auth, email.trim());
}

export async function firebaseResendVerificationEmail(): Promise<void> {
  const auth = requireFirebaseAuth();
  if (!auth.currentUser) {
    throw new Error('You must be signed in to resend a verification email.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function firebaseSignOutUser(): Promise<void> {
  if (!firebaseAuth) return;
  await signOut(firebaseAuth).catch(() => {});
}
