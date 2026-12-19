---
description: Permanent project rules for CivicResolve (GOV-01) — Vercel Free (Hobby) root Vite + Node.js /api/ + Neon Postgres + multi-API NVIDIA NIM 6-agent architecture, official-authority red line, zero-mock rule, and workspace discipline.
---

# CivicResolve (GOV-01) — Permanent Project Rules

> **Runtime AI uses NVIDIA NIM exclusively.** No Firebase, no Gemini API, no local SQLite server required.

Vercel Free (Hobby) web app deployable directly from GitHub: root `index.html` (React 18 + Vite + Tailwind + Leaflet + 3 role dashboards), root `/api/` Vercel Node.js Serverless Functions, Neon Serverless Postgres (`process.env.DATABASE_URL`), Vercel Blob (`BLOB_READ_WRITE_TOKEN`), and passwordless email + role-picker test-run login.

## 1. Hybrid Neuro-Symbolic Architecture (NVIDIA NIM — see `MODEL_ROUTING.md`)

- **Neural Layer — Multi-API NVIDIA NIM 6-Agent Pipeline:**
  1. **Intake, Coordination & Escalation Agent:** `nvidia/nemotron-3.5-lightning-30b-a3b` via `POST https://integrate.api.nvidia.com/v1/chat/completions` (`NVIDIA_API_KEY_INTAKE`).
  2. **Investigation Agent (Deduplication):**
     - Embeddings: `nvidia/nemotron-3.5-embed-1b` via `POST https://integrate.api.nvidia.com/v1/embeddings` (`input_type="passage"` for stored cases, `input_type="query"` for incoming).
     - Reranker: `nvidia/nemotron-3.5-rerank-1b` via `POST https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-rerank-1b/reranking` with mandatory automatic fallback to **local cosine similarity** on `403`/`404`/timeout.
     - Key: `NVIDIA_API_KEY_RETRIEVAL`.
  3. **Routing & Confidence Gate Agent:** `nvidia/nemotron-3.5-decision-8b` via `POST https://integrate.api.nvidia.com/v1/systemone` with mandatory fallback to `nvidia/nemotron-3.5-lightning-30b-a3b` on error (`NVIDIA_API_KEY_ROUTING`).
  4. **Verification Agent (Photo Comparison):** `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` via `POST https://integrate.api.nvidia.com/v1/chat/completions` (base64 image inputs, defensive JSON parsing → Decision 8B + deterministic checks) (`NVIDIA_API_KEY_VISION`).
  5. **Optional Round 3 Safety Guardrail:** `nvidia/nemoguard-jailbreak-detect` (`NVIDIA_API_KEY_SAFETY`).
- **Standardized Env Key Resolution Order:**
  - Role-specific key → `NVIDIA_API_KEYS_POOL` (comma-separated backup keys, round-robin / rotate on HTTP `429` or timeout with exponential backoff) → `NVIDIA_API_KEY`.
  - Never hardcode, expose, or log full keys; emit only masked `key_alias` (last 4 chars) in traces.
- **Symbolic Layer — Deterministic Server-Side Guards in `/api/_lib/guards.js`:**
  1. `geo_check`: Haversine distance + road-centerline signed-offset & landmark check (`same_side`, `opposite_side`, `uncertain`). **Always overrides semantic similarity.**
  2. `department_router`: Deterministic ownership matrix mapping issue category/asset context to the municipal department.
  3. `duplicate_guard`: Anti-blind-merge gate combining `geo_check`, time window, embeddings/rerank, and visual evidence.
  4. `state_machine`: Strict allowed lifecycle transition validator.
  5. `official_lock`: Hard authorization gate protecting closure and dispute overrides.
  6. `audit_logger`: Append-only human/system action ledger in `audit_logs`.

## 2. Mandatory Red Line — Official Decision Authority

- An **authorised municipal official ALWAYS retains final decision authority**.
- Agents MAY: classify, deduplicate, route, coordinate, verify photos, reject blind merges, flag partial resolutions, revise conclusions, open/preserve disputes, and escalate to Administrator Review.
- Agents MUST NEVER: autonomously override an official, unlock `official_lock`, erase dispute/audit history, or force-close any case without explicit official sign-off recorded via `POST /api/admin/grievances/[id]/decision`.

## 3. Required Agentic Behaviors

1. **Verify before acting**: Check coordinates, road-side relation, existing photos, and case/dispute history before routing, merging, or changing status.
2. **Revise conclusions when new evidence arrives**: Re-evaluate prior claims on counter-evidence or newer photos; preserve prior conclusions in `disputes` and increment `revision_count`.
3. **Explicitly state remaining uncertainty**: Surface concrete uncertainty notes (GPS drift, missing angles, occlusion, lighting, unparsed vision reasoning, unverified adjacent drains).
4. **Never over-block safe actions**: Proceed with safe non-destructive intake/routing/logging when one non-critical detail (e.g., `gate_label`) is missing, and log the gap as uncertainty.

## 4. Zero Mock Rule

- **Never fake, stub, or hardcode** agent reasoning, NVIDIA NIM outputs, photo comparisons, rerank scores, or tool results.
- Every agent run executes real guard code and real NVIDIA NIM API calls, emitting ordered structured trace events into `agent_traces` with `agent_name`, `model_id`, `endpoint_type`, `key_alias`, `tool_calls`, `confidence_score`, `uncertainty_note`, `fallback_used`, `latency_ms`, and `retry_count`.
- On failure or fallback, log the exact event honestly—never fabricate reasoning.

## 5. Workspace Discipline

- **Root frontend:** `index.html`, `package.json`, `vercel.json`, `vite.config.ts`, `tsconfig.json`, `public/`, `src/`.
- **Root backend:** `/api/` (4 Vercel Node.js Serverless Functions — `login.js`, `complaints.js`, `agents.js`, `index.js` — plus private `_lib/*.js` helpers, Neon Serverless Postgres via `process.env.DATABASE_URL`, auto-bootstrapped on first request).
- **Test-run login:** Email ID + optional display name + role selector (`CITIZEN` | `DEPARTMENT_OFFICIAL` | `ADMINISTRATOR`), no passwords, no OTP, no auth verification.
- Governed by `CONTRACT.md` and `MODEL_ROUTING.md`. Update them first before changing schemas, routes, or env vars.
- Never commit `.env`, `.env.*` (except `.env.example`), `*.db`, `*.sqlite3`, caches, venvs, build artifacts, or OS clutter.
