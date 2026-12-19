import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import {
  firebaseInitError,
  firebaseStorage,
  firestoreDb,
  isFirebaseConfigured,
} from './firebase';

export const MAX_IMAGE_UPLOAD_MB = 10;
export const MAX_VIDEO_UPLOAD_MB = 50;

const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov', '.m4v', '.mkv']);

function fileExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

export function validateMediaFile(file: File): { kind: 'image' | 'video'; error?: string } {
  const ext = fileExt(file.name);
  const mime = (file.type || '').toLowerCase();

  const isVideo = mime.startsWith('video/') || ALLOWED_VIDEO_EXTS.has(ext);
  const isImage = mime.startsWith('image/') || ALLOWED_IMAGE_EXTS.has(ext);

  if (isVideo) {
    if (ext && !ALLOWED_VIDEO_EXTS.has(ext)) {
      return {
        kind: 'video',
        error: `Unsupported video format (${ext}). Allowed: .mp4, .webm, .mov, .m4v, .mkv.`,
      };
    }
    const maxBytes = MAX_VIDEO_UPLOAD_MB * 1024 * 1024;
    if (file.size > maxBytes) {
      return {
        kind: 'video',
        error: `Video exceeds ${MAX_VIDEO_UPLOAD_MB} MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
      };
    }
    return { kind: 'video' };
  }

  if (isImage) {
    if (ext && !ALLOWED_IMAGE_EXTS.has(ext)) {
      return {
        kind: 'image',
        error: `Unsupported image format (${ext}). Allowed: .jpg, .jpeg, .png, .webp, .gif.`,
      };
    }
    const maxBytes = MAX_IMAGE_UPLOAD_MB * 1024 * 1024;
    if (file.size > maxBytes) {
      return {
        kind: 'image',
        error: `Image exceeds ${MAX_IMAGE_UPLOAD_MB} MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
      };
    }
    return { kind: 'image' };
  }

  return {
    kind: 'image',
    error: `Unsupported file type (${file.type || ext || 'unknown'}). Upload an image or video.`,
  };
}

export interface FirebaseMediaUploadResult {
  url: string;
  storagePath: string;
  mediaType: string;
  filename: string;
  sizeBytes: number;
}

export interface FirebaseComplaintRecord {
  id: string;
  title: string;
  description: string;
  category: string;
  department: string;
  status: string;
  priority?: string | null;
  latitude: number;
  longitude: number;
  gps_accuracy_m?: number | null;
  location_label?: string | null;
  side_of_road: string;
  gate_label?: string | null;
  official_lock: boolean;
  media_urls?: Array<{
    url: string;
    media_type: string;
    filename: string;
    size_bytes: number;
  }>;
  created_at?: string;
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'evidence';
}

export async function uploadComplaintMediaToFirebase(
  file: File,
  draftId: string,
  onProgress?: (percent: number) => void,
): Promise<FirebaseMediaUploadResult> {
  if (!isFirebaseConfigured || !firebaseStorage) {
    throw new Error(
      firebaseInitError ?? 'Firebase Storage is not configured. Set VITE_FIREBASE_* env vars.',
    );
  }

  const validation = validateMediaFile(file);
  if (validation.error) {
    throw new Error(validation.error);
  }

  const safeDraft = sanitizeFilename(draftId);
  const safeName = sanitizeFilename(file.name);
  const storagePath = `complaints/${safeDraft}/${Date.now()}-${safeName}`;
  const mediaType =
    file.type || (validation.kind === 'video' ? 'video/mp4' : 'image/jpeg');

  const storageRef = ref(firebaseStorage, storagePath);
  const task = uploadBytesResumable(storageRef, file, { contentType: mediaType });

  const url = await new Promise<string>((resolve, reject) => {
    task.on(
      'state_changed',
      (snapshot) => {
        if (onProgress && snapshot.totalBytes > 0) {
          const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          onProgress(pct);
        }
      },
      (err) => reject(err instanceof Error ? err : new Error('Firebase upload failed.')),
      async () => {
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          resolve(downloadUrl);
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Failed to fetch Firebase download URL.'));
        }
      },
    );
  });

  return {
    url,
    storagePath,
    mediaType,
    filename: file.name,
    sizeBytes: file.size,
  };
}

export async function saveComplaintRecordToFirestore(
  record: FirebaseComplaintRecord,
): Promise<void> {
  if (!isFirebaseConfigured || !firestoreDb) {
    throw new Error(
      firebaseInitError ?? 'Firebase Firestore is not configured. Set VITE_FIREBASE_* env vars.',
    );
  }

  const docRef = doc(firestoreDb, 'grievances', record.id);
  await setDoc(
    docRef,
    {
      ...record,
      updated_at_server: serverTimestamp(),
      synced_from: 'civix-web-client',
    },
    { merge: true },
  );
}
