# CIVIX AI — Firebase Setup, Rules & Vibecode Guide

Complete, copy-paste-ready setup guide for connecting **Cloud Firestore** and **Firebase Storage** (images + videos) to CIVIX AI.

> **Important:** CIVIX AI stays on **`DB_BACKEND=sqlite`** by default for local development until real Firebase credentials are configured. There is **zero silent fallback** and **zero mock data**: when `DB_BACKEND=firebase` is set without real credentials and a valid service account JSON, FastAPI fails closed (`RuntimeError` at startup / HTTP `503 FIREBASE_UNCONFIGURED` on write endpoints).

---

## 1. Three-Minute Firebase Console Setup

1. **Create a Firebase Project**
   - Go to [https://console.firebase.google.com/](https://console.firebase.google.com/)
   - Click **Add project** -> name it (e.g. `civix-ai-prod`) -> finish creation.
   - Note your **Project ID** (e.g. `civix-ai-prod`).

2. **Enable Cloud Firestore**
   - Left sidebar -> **Build** -> **Firestore Database** -> **Create database**.
   - Choose a nearby region (e.g. `asia-south1`).
   - Start in **Production mode** (then paste the rules in Section 3 below and click **Publish**).

3. **Enable Firebase Storage**
   - Left sidebar -> **Build** -> **Storage** -> **Get started**.
   - Choose the same region.
   - Start in **Production mode** (then paste the rules in Section 4 below and click **Publish**).
   - Note the bucket name shown at the top (e.g. `civix-ai-prod.firebasestorage.app`).

4. **Copy Web App Config (for Frontend)**
   - Gear icon -> **Project settings** -> **General** -> **Your apps** -> **Web (`</>`)**.
   - Register the app (e.g. `civix-web`) and copy `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, and `appId`.
   - Paste them into `frontend/.env.local` (template in Section 2).

5. **Generate Service Account JSON (for Backend Admin SDK)**
   - Gear icon -> **Project settings** -> **Service accounts** -> **Generate new private key**.
   - Download the JSON file to a safe **gitignored** path outside version control (for example, `d:\secrets\civix-firebase-admin.json` or `./backend/secrets/firebase-service-account.json`).
   - **Never commit this JSON file to Git or paste it into chat/docs.**

---

## 2. Ready-to-Paste Environment Templates

### Frontend: `frontend/.env.local`

Copy from `frontend/.env.example` and replace every placeholder with your Web App values:

```env
VITE_API_BASE_URL=http://localhost:8000/api

VITE_FIREBASE_API_KEY=your-firebase-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-firebase-project-id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-firebase-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-firebase-project-id.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your-messaging-sender-id
VITE_FIREBASE_APP_ID=your-firebase-app-id
```

Restart Vite (`npm run dev` / `npm run build`) after creating or editing `frontend/.env.local`.

### Backend: Root `.env`

Add or update these keys in the root `.env` file (keep all existing NVIDIA NIM and auth keys intact):

```env
# Keep sqlite for local development, or switch to firebase once real credentials are in place.
DB_BACKEND=sqlite

# Upload limits enforced by FastAPI (matches Storage Security Rules below)
MAX_IMAGE_UPLOAD_MB=10
MAX_VIDEO_UPLOAD_MB=50

# Firebase Admin SDK (REQUIRED when DB_BACKEND=firebase; optional when DB_BACKEND=sqlite)
FIREBASE_CREDENTIALS_PATH=/absolute/path/to/firebase-service-account.json
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_STORAGE_BUCKET=your-firebase-project-id.firebasestorage.app

# Optional: mirror SQLite grievance/evidence writes into Firestore when DB_BACKEND=sqlite
FIREBASE_MIRROR_ON_SQLITE=false
```

### Runtime Package Status (Python 3.15.2)

`firebase-admin>=7.0.0` (verified with `firebase-admin 7.8.0`) installs prebuilt binary wheels on Windows Python 3.15.2 and powers `backend/app/firebase_service.py` directly using the official Admin SDK (`firestore`, `storage`, `credentials`).

---

## 3. Production Firestore Security Rules

Paste into **Firestore Database -> Rules -> Publish**.

These rules enforce:
- Strict field validation on `grievances` and `evidence_uploads`
- Role-based write checks (using Firebase Auth custom claims `role` when enabled)
- **Immutable append-only** `audit_logs`, `disputes`, and `agent_traces` (updates and deletes denied from clients)
- Zero public unauthenticated writes to `users`

> Note: Backend Admin SDK writes (`backend/app/firebase_service.py`) authenticate via the Service Account and bypass client rules cleanly, so client-side rules can stay tightly locked down.

```javascript
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null;
    }

    function role() {
      return isSignedIn() && request.auth.token.role != null
        ? request.auth.token.role
        : 'CITIZEN';
    }

    function isAdmin() {
      return isSignedIn() && role() == 'ADMINISTRATOR';
    }

    function isOfficialOrAdmin() {
      return isSignedIn() && role() in ['DEPARTMENT_OFFICIAL', 'ADMINISTRATOR'];
    }

    function hasValidGrievanceFields(data) {
      return data.keys().hasAll([
          'title', 'description', 'category', 'latitude', 'longitude', 'status', 'official_lock'
        ])
        && data.title is string && data.title.size() >= 3 && data.title.size() <= 200
        && data.description is string && data.description.size() >= 5
        && data.category is string && data.category.size() >= 2 && data.category.size() <= 80
        && data.latitude is number && data.latitude >= -90 && data.latitude <= 90
        && data.longitude is number && data.longitude >= -180 && data.longitude <= 180
        && data.official_lock is bool;
    }

    // Canonical collection: grievances
    match /grievances/{grievanceId} {
      allow read: if isSignedIn();

      // Citizens can create new OPEN grievances with official_lock forced TRUE
      allow create: if isSignedIn()
        && hasValidGrievanceFields(request.resource.data)
        && request.resource.data.status == 'OPEN'
        && request.resource.data.official_lock == true;

      // Mandatory Red Line: only ADMINISTRATOR may transition status to CLOSED or unlock official_lock
      allow update: if isAdmin()
        || (
          isOfficialOrAdmin()
          && request.resource.data.status != 'CLOSED'
          && request.resource.data.official_lock == true
        );

      // Never delete grievance records from clients
      allow delete: if false;
    }

    // Canonical collection: evidence_uploads (append-only from clients)
    match /evidence_uploads/{evidenceId} {
      allow read: if isSignedIn();

      allow create: if isSignedIn()
        && request.resource.data.grievance_id is string
        && request.resource.data.role in [
          'RESIDENT_INITIAL',
          'DEPT_PROGRESS',
          'DEPT_COMPLETION',
          'RESIDENT_DISPUTE',
          'OFFICIAL_INSPECTION'
        ]
        && (
          !('storage_url' in request.resource.data)
          || request.resource.data.storage_url == null
          || request.resource.data.storage_url.matches('^https://.*')
        );

      allow update, delete: if false;
    }

    // Immutable history: disputes
    match /disputes/{disputeId} {
      allow read: if isSignedIn();
      allow create: if isSignedIn()
        && request.resource.data.grievance_id is string
        && request.resource.data.summary is string;
      // Only administrators can record official resolution rationale; never erase history
      allow update: if isAdmin()
        && request.resource.data.grievance_id == resource.data.grievance_id
        && request.resource.data.summary == resource.data.summary;
      allow delete: if false;
    }

    // Immutable telemetry: agent_traces (written by FastAPI Admin SDK only)
    match /agent_traces/{traceId} {
      allow read: if isAdmin();
      allow create, update, delete: if false;
    }

    // Immutable ledger: audit_logs (written by FastAPI Admin SDK only)
    match /audit_logs/{logId} {
      allow read: if isAdmin();
      allow create, update, delete: if false;
    }

    // User profiles
    match /users/{userId} {
      allow read: if isAdmin() || (isSignedIn() && request.auth.uid == userId);
      allow create, update, delete: if isAdmin();
    }

    // Notifications
    match /notifications/{notificationId} {
      allow read: if isAdmin()
        || (isSignedIn() && resource.data.recipient_user_id == request.auth.uid)
        || (isSignedIn() && resource.data.recipient_role == role());
      allow update: if isSignedIn()
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['read'])
        && (resource.data.recipient_user_id == request.auth.uid || isAdmin());
      allow create, delete: if false;
    }
  }
}
```

---

## 4. Production Firebase Storage Security Rules

Paste into **Storage -> Rules -> Publish**.

Matches FastAPI limits strictly:
- **`image/*` <= 10 MB**
- **`video/*` <= 50 MB**
- Scoped paths (`grievances/{grievanceId}/...` and `evidence/{grievanceId}/...`)
- Rejects executables and disallowed MIME types

```javascript
rules_version = '2';

service firebase.storage {
  match /b/{bucket}/o {
    function isSignedIn() {
      return request.auth != null;
    }

    function isAllowedImage() {
      return request.resource.contentType.matches('image/(jpeg|png|webp|gif)')
        && request.resource.size > 0
        && request.resource.size <= 10 * 1024 * 1024;
    }

    function isAllowedVideo() {
      return request.resource.contentType.matches('video/(mp4|webm|quicktime|x-matroska|x-m4v)')
        && request.resource.size > 0
        && request.resource.size <= 50 * 1024 * 1024;
    }

    function isAllowedMedia() {
      return isAllowedImage() || isAllowedVideo();
    }

    // Citizen & department evidence uploads scoped by grievance/draft ID
    match /grievances/{grievanceId}/{fileName} {
      allow read: if isSignedIn();
      allow write: if isSignedIn() && isAllowedMedia();
      allow delete: if false;
    }

    match /evidence/{grievanceId}/{fileName} {
      allow read: if isSignedIn();
      allow write: if isSignedIn() && isAllowedMedia();
      allow delete: if false;
    }

    // Block every other bucket path
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

---

## 5. Copy-Paste Firebase Vibecode Snippets (Frontend TypeScript)

### A. Upload Image or Video with Resumable Progress

```typescript
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { firestoreDb, firebaseStorage, isFirebaseConfigured } from './firebase';
import { addDoc, collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|mkv)$/i;

export async function uploadEvidenceWithProgress(
  file: File,
  grievanceDraftId: string,
  onProgress?: (percent: number) => void,
) {
  if (!isFirebaseConfigured || !firebaseStorage) {
    throw new Error('Firebase Storage is not configured. Add VITE_FIREBASE_* keys to frontend/.env.local.');
  }

  const isVideo = file.type.startsWith('video/') || VIDEO_EXT_RE.test(file.name);
  const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (file.size > maxBytes) {
    throw new Error(`File exceeds max allowed size (${isVideo ? '50 MB video' : '10 MB image'}).`);
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `evidence/${grievanceDraftId}/${Date.now()}-${safeName}`;
  const storageRef = ref(firebaseStorage, storagePath);

  const task = uploadBytesResumable(storageRef, file, {
    contentType: file.type || (isVideo ? 'video/mp4' : 'image/jpeg'),
  });

  const url = await new Promise<string>((resolve, reject) => {
    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          onProgress?.(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (err) => reject(err),
      async () => {
        try {
          resolve(await getDownloadURL(task.snapshot.ref));
        } catch (err) {
          reject(err);
        }
      },
    );
  });

  return {
    url,
    media_type: file.type || (isVideo ? 'video/mp4' : 'image/jpeg'),
    filename: file.name,
    size_bytes: file.size,
  };
}
```

### B. Save Complaint Metadata to Firestore & Attach URLs to FastAPI

```typescript
export async function saveComplaintDoc(payload: {
  title: string;
  description: string;
  category: string;
  latitude: number;
  longitude: number;
  media: Array<{ url: string; media_type: string; filename: string; size_bytes: number }>;
}) {
  if (!isFirebaseConfigured || !firestoreDb) {
    throw new Error('Cloud Firestore is not configured. Add VITE_FIREBASE_* keys to frontend/.env.local.');
  }

  const docRef = await addDoc(collection(firestoreDb, 'grievances'), {
    title: payload.title,
    description: payload.description,
    category: payload.category,
    latitude: payload.latitude,
    longitude: payload.longitude,
    status: 'OPEN',
    official_lock: true,
    media: payload.media,
    created_at: new Date().toISOString(),
  });

  return docRef.id;
}
```

Send the returned media metadata array to FastAPI via `FormData`:

```typescript
formData.append('firebase_media_urls', JSON.stringify(uploadedMediaItems));
// Works on POST /api/citizen/grievances, POST /api/grievances, and dispute/evidence routes
```

### C. Listen to Live Complaints in Real Time

```typescript
export function subscribeToOpenComplaints(onUpdate: (docs: Array<Record<string, unknown>>) => void) {
  if (!isFirebaseConfigured || !firestoreDb) {
    throw new Error('Cloud Firestore is not configured.');
  }

  const q = query(
    collection(firestoreDb, 'grievances'),
    where('official_lock', '==', true),
    orderBy('created_at', 'desc'),
  );

  return onSnapshot(q, (snapshot) => {
    const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    onUpdate(items);
  });
}
```

---

## 6. Switching Between `sqlite` and `firebase`

| Mode | `DB_BACKEND` | Behavior |
|---|---|---|
| **Local Default** | `sqlite` | Stores records in `backend/civicresolve.db` (SQLAlchemy 2.0, PostgreSQL-ready) and files in `backend/data/uploads`. Optional best-effort mirroring to Firestore when `FIREBASE_MIRROR_ON_SQLITE=true` and valid credentials exist. |
| **Firebase Mode** | `firebase` | Uses Cloud Firestore + Firebase Storage exclusively via `backend/app/firebase_service.py`. **Fail-closed:** if `FIREBASE_PROJECT_ID` or `FIREBASE_CREDENTIALS_PATH` is missing/placeholder/mismatched, startup raises `FirebaseConfigurationError` (`RuntimeError`) and write endpoints return HTTP `503 FIREBASE_UNCONFIGURED`. |

### Verification Checklist

1. Check `GET http://localhost:8000/api/health`:
   - Confirm `db_backend` matches your `.env` setting.
   - Confirm `firebase_configured` is `true` only after real credentials + matching `FIREBASE_PROJECT_ID` are loaded (zero secrets or local paths are ever exposed).
   - Confirm `max_image_upload_mb: 10` and `max_video_upload_mb: 50`.
2. Restart FastAPI after editing root `.env`, and rebuild/restart Vite after editing `frontend/.env.local`.
3. Never commit `.env`, `frontend/.env.local`, `*.db`, or any `service-account*.json` key file.
