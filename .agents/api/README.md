# `/api` — Vercel Node.js Serverless Functions (Stage 2 Complete)

Consolidated into **4 Vercel Node.js Serverless Functions** (stays well within the Vercel Free/Hobby 12-function limit), with shared private helpers under `_lib/` (ignored by Vercel's function builder via the leading underscore).

## Active Serverless Functions (4)

- `api/login.js` — `POST /api/login` (passwordless email + optional `display_name`/`role` upsert into Neon Postgres)
- `api/complaints.js` — `GET /api/complaints`, `POST /api/complaints` (creates synced `grievances` + `complaints` rows, executes NVIDIA NIM agents, persists `ai_analysis` and `agent_actions`)
- `api/agents.js` — `GET /api/agents` (readiness & models), `POST /api/agents` (re-run live verification/intake pipeline or ad-hoc triage)
- `api/index.js` — Catch-all router for all CivicResolve REST endpoints (`/api/health`, `/api/auth/login`, `/api/auth/me`, `/api/notifications*`, `/api/users*`, `/api/grievances*`, `/api/traces`, `/api/disputes`, `/api/audit-logs`, `/api/evidence/:id/file`, `/api/citizen/*`, `/api/department/*`, `/api/admin/*`)

## Shared Helpers (`api/_lib/`)

- `config.js` — `process.env` reader, exact NVIDIA key resolution order (`role -> NVIDIA_API_KEYS_POOL -> NVIDIA_API_KEY`), secret masking (`key_alias`)
- `db.js` — `@neondatabase/serverless` client + automatic idempotent `CREATE TABLE IF NOT EXISTS` bootstrap for all 8 tables (`users`, `grievances`, `complaints`, `evidence_uploads`, `disputes`, `agent_traces`, `audit_logs`, `notifications`)
- `auth.js` — Stateless HMAC-SHA256 tokens, passwordless email upsert, role guards
- `http.js` — Standard JSON error envelopes, CORS headers, JSON & Busboy multipart parser (zero local temp files)
- `guards.js` — Deterministic symbolic guards (`geoCheck`, `departmentRouter`, `duplicateGuard`, `validateTransition`, `enforceOfficialLock`, `appendAuditLog`, `pushNotification`, `computeAllowedActions`)
- `blob.js` — Vercel Blob upload helper (`BLOB_READ_WRITE_TOKEN`) with ≤ 2 MB inline Postgres `data_url` fallback when Blob is unset
- `nim.js` — Multi-key NVIDIA NIM client (Safety, Lightning 30B, Embed 1B, Rerank 1B w/ cosine fallback, Decision 8B w/ Lightning fallback, Omni 30B Vision w/ defensive JSON parsing)
- `serializers.js` — JSON response serializers + `complaints` sync helper
- `pipeline.js` — Parallelized Intake pipeline + Verification pipeline (never auto-closes) + Escalation pipeline
