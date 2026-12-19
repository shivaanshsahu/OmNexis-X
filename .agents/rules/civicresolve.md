# CivicResolve (GOV-01) — Core Workspace Rules

Concise mirror of `GEMINI.md` and `MODEL_ROUTING.md`. Runtime AI uses **NVIDIA NIM** exclusively. No Firebase, no Gemini API.

- **Target Stack:** Root `index.html` (React 18 + Vite + Tailwind + Leaflet) → `dist/`; root `/api/` (Vercel Node.js Serverless Functions); Neon Serverless Postgres (`process.env.DATABASE_URL`); Vercel Blob (`BLOB_READ_WRITE_TOKEN`); passwordless email + role-picker test-run login.
- **Multi-API NVIDIA NIM 6-Agent Stack:**
  - Intake, Coordination & Escalation: `nvidia/nemotron-3.5-lightning-30b-a3b` (`/v1/chat/completions`) — `NVIDIA_API_KEY_INTAKE`
  - Investigation (Embed & Rerank): `nvidia/nemotron-3.5-embed-1b` + `nvidia/nemotron-3.5-rerank-1b` (mandatory local cosine fallback on 403/404/timeout) — `NVIDIA_API_KEY_RETRIEVAL`
  - Routing & Confidence Gate: `nvidia/nemotron-3.5-decision-8b` (`/v1/systemone`, fallback to Lightning 30B on error) — `NVIDIA_API_KEY_ROUTING`
  - Verification (Photo Check): `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` (base64 images, defensive JSON parsing → Decision 8B + deterministic checks) — `NVIDIA_API_KEY_VISION`
  - Optional Round 3 Safety Guardrail: `nvidia/nemoguard-jailbreak-detect` — `NVIDIA_API_KEY_SAFETY`
- **Exact Key Resolution Order:** Role-specific key → `NVIDIA_API_KEYS_POOL` (comma-separated, round-robin / rotate on HTTP `429` or timeout) → `NVIDIA_API_KEY`. Mask keys as `key_alias`.
- **Symbolic Guards (`/api/_lib/guards.ts` in Stage 2):** `geo_check` (Haversine + road-side/landmark override ALWAYS beats semantic similarity), `department_router`, `duplicate_guard`, `state_machine`, `official_lock`, `audit_logger`.
- **Mandatory Red Line:** No case may close without explicit Authorised Official Approval (`POST /api/admin/grievances/[id]/decision`).
- **4 Agentic Behaviors:** Verify before acting; revise conclusions without erasing history; state remaining uncertainty; never over-block safe actions.
- **Zero Mock Rule:** Real deterministic code & NVIDIA NIM calls only. Log `agent_name`, `model_id`, `endpoint_type`, `key_alias`, `tool_calls`, `confidence_score`, `uncertainty_note`, `fallback_used` into `agent_traces`.
- **Workspace Discipline:** `vercel.json` + `.vercelignore` at root. Temporary Python reference in `backend/app/*.py` is Vercel-ignored and removed after Stage 2. Never commit `.env` or `*.db`.
