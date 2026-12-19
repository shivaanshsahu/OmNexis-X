# CivicResolve (GOV-01)

Autonomous civic grievance verification and dispute-resolution platform built for **Vercel Free (Hobby)** deployment directly from GitHub.

## Architecture
- **Frontend:** Root `index.html` — React 18, Vite, Tailwind CSS, Leaflet, Recharts, Three.js (builds to `dist/`).
- **Backend:** Root `/api/` — **4 Vercel Node.js Serverless Functions** (`login.js`, `complaints.js`, `agents.js`, `index.js`) with shared underscore modules under `api/_lib/` (stays well within the Hobby 12-function limit; see [`api/README.md`](./api/README.md)).
- **AI Layer:** Multi-API **NVIDIA NIM** 6-agent pipeline + optional `nemoguard-jailbreak-detect` routed strictly server-side (see [`MODEL_ROUTING.md`](./MODEL_ROUTING.md)).
- **Database:** Neon Serverless Postgres (`@neondatabase/serverless`, `process.env.DATABASE_URL`) with automatic idempotent `CREATE TABLE IF NOT EXISTS` bootstrap for all 8 tables (`users`, `grievances`, `complaints`, `evidence_uploads`, `disputes`, `agent_traces`, `audit_logs`, `notifications`) on first request.
- **Media Storage:** Vercel Blob (`BLOB_READ_WRITE_TOKEN`) with a ≤ 2 MB inline Postgres `data_url` fallback when Blob is unset (zero local disk writes).
- **Login:** Frictionless passwordless test-run mode — enter any email ID (plus optional display name and role: `CITIZEN`, `DEPARTMENT_OFFICIAL`, or `ADMINISTRATOR`) with no passwords, OTP, or verification.

## Current Status
- **Stage 1 (Complete):** Cleaned legacy clutter and locked down root Vite + Vercel skeleton.
- **Stage 2 (Complete):** Implemented auto-bootstrapped Neon Postgres layer, passwordless `/api/login` & `/api/auth/login` with `localStorage` session persistence, unified `/api/complaints` & `/api/agents`, full CivicResolve REST API under `/api/index.js`, Vercel Blob + inline fallback uploads, and removed temporary `backend/` Python reference.

## Local Commands
```bash
npm install
npm run typecheck
npm run build
npm run preview
```

## Vercel Environment Variables
Copy names from [`.env.example`](./.env.example): `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `VERCEL_BLOB_STORE_URL`, `VITE_API_BASE_URL=/api`, and `NVIDIA_API_KEY*` variables.
