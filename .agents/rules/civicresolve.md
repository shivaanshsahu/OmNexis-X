---
trigger: always_on
description: Mirror of CivicResolve (GOV-01) core NVIDIA NIM architecture and project rules.
---

# CivicResolve (GOV-01) — Core Workspace Rules

Concise mirror of `GEMINI.md` and `MODEL_ROUTING.md`. Runtime AI uses **NVIDIA NIM** exclusively.

- **Multi-API NVIDIA NIM 6-Agent Stack:**
  - Intake, Coordination & Escalation: `nvidia/nemotron-3.5-lightning-30b-a3b` (`/v1/chat/completions`) — `NVIDIA_API_KEY_INTAKE`
  - Investigation (Embed & Rerank): `nvidia/nemotron-3.5-embed-1b` + `nvidia/nemotron-3.5-rerank-1b` (mandatory local cosine fallback on 403/404/timeout) — `NVIDIA_API_KEY_RETRIEVAL`
  - Routing & Confidence Gate: `nvidia/nemotron-3.5-decision-8b` (`/v1/systemone`, fallback to Lightning 30B on error) — `NVIDIA_API_KEY_ROUTING`
  - Verification (Photo Check): `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` (base64 images, defensive JSON parsing → Decision 8B + Python checks) — `NVIDIA_API_KEY_VISION`
  - Optional Round 3 Safety Guardrail: `nvidia/nemoguard-jailbreak-detect` — `NVIDIA_API_KEY_SAFETY`
  - Optional Olostep Bonus Track: `OLOSTEP_API_KEY`
- **Exact Key Resolution Order:** Role-specific key → `NVIDIA_API_KEYS_POOL` (comma-separated, round-robin / rotate on HTTP `429` or timeout with exponential backoff) → `NVIDIA_API_KEY`. Mask keys as `key_alias`.
- **Symbolic Guards (FastAPI Python):** `geo_check` (Haversine + road-side/landmark override ALWAYS beats semantic similarity), `department_router`, `duplicate_guard`, `state_machine`, `official_lock`, `audit_logger`.
- **Mandatory Red Line:** No case may close without explicit Authorised Official Approval (`POST /api/admin/grievances/{grievance_id}/decision`).
- **4 Agentic Behaviors:** Verify before acting; revise conclusions without erasing history; state remaining uncertainty; never over-block safe actions.
- **Zero Mock Rule:** Real Python & NVIDIA NIM calls only. Log `agent_name`, `model_id`, `endpoint_type`, `key_alias`, `tool_calls`, `confidence_score`, `uncertainty_note`, `fallback_used` into `agent_traces`.
- **Workspace Discipline:** `/backend` (FastAPI + SQLAlchemy, `DATABASE_URL=sqlite:///./civicresolve.db`, Postgres-ready) & `/frontend` (3 role dashboards + Leaflet) aligned to `CONTRACT.md`. Plan before multi-file edits. Never commit `.env` or `*.db`.
