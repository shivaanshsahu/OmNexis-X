---
description: Permanent project rules for CivicResolve (GOV-01) — multi-API NVIDIA NIM 6-agent architecture, standardized env keys, official-authority red line, agentic behaviors, zero-mock rule, and workspace discipline.
---

# CivicResolve (GOV-01) — Permanent Project Rules

> **Runtime AI uses NVIDIA NIM exclusively.**

Local-first, PostgreSQL-ready civic grievance verification and dispute-resolution platform for a 24-hour Agentic AI Hackathon.

## 1. Hybrid Neuro-Symbolic Architecture (NVIDIA NIM — see `MODEL_ROUTING.md`)

- **Neural Layer — Multi-API NVIDIA NIM 6-Agent Pipeline:**
  1. **Intake, Coordination & Escalation Agent:** `nvidia/nemotron-3.5-lightning-30b-a3b` via `POST https://integrate.api.nvidia.com/v1/chat/completions` (OpenAI SDK compatible, structured JSON + tool calling). Key: `NVIDIA_API_KEY_INTAKE`.
  2. **Investigation Agent (Deduplication):**
     - Embeddings: `nvidia/nemotron-3.5-embed-1b` via `POST https://integrate.api.nvidia.com/v1/embeddings` (`input_type="passage"` for stored cases, query text for incoming).
     - Reranker: `nvidia/nemotron-3.5-rerank-1b` via `POST https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-rerank-1b/reranking` with mandatory automatic fallback to **local cosine similarity** on `403`/`404`/timeout.
     - Key: `NVIDIA_API_KEY_RETRIEVAL`.
  3. **Routing & Confidence Gate Agent:** `nvidia/nemotron-3.5-decision-8b` via `POST https://integrate.api.nvidia.com/v1/systemone` (`choice`, `score`, `noul` questions). Mandatory fallback to `nvidia/nemotron-3.5-lightning-30b-a3b` on `/systemone` error. Key: `NVIDIA_API_KEY_ROUTING`.
  4. **Verification Agent (Photo Comparison):** `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` via `POST https://integrate.api.nvidia.com/v1/chat/completions` (base64 image inputs; no structured output & reasoning on by default → parse JSON defensively and feed verdict into Decision 8B + Python state checks). Key: `NVIDIA_API_KEY_VISION`.
  5. **Optional Round 3 Safety Guardrail:** `nvidia/nemoguard-jailbreak-detect`. Key: `NVIDIA_API_KEY_SAFETY`.
  6. **Optional Bonus Track:** Olostep integration. Key: `OLOSTEP_API_KEY`.
- **Standardized Env Key Resolution Order:**
  - `Role-specific key` (`NVIDIA_API_KEY_INTAKE` / `NVIDIA_API_KEY_RETRIEVAL` / `NVIDIA_API_KEY_ROUTING` / `NVIDIA_API_KEY_VISION` / `NVIDIA_API_KEY_SAFETY`) → `NVIDIA_API_KEYS_POOL` (comma-separated backup keys, round-robin / rotate on HTTP `429` or timeout with exponential backoff) → `NVIDIA_API_KEY` (global fallback default).
  - Never hardcode, expose, or log full keys; emit only masked `key_alias` (last 4 chars) in traces.
- **Symbolic Layer — Deterministic Python Tools in FastAPI:**
  - Hard rules are NEVER delegated solely to an LLM:
    1. `geo_check`: Haversine distance + road-centerline signed-offset & landmark check (`same_side`, `opposite_side`, `uncertain`) accounting for GPS accuracy. **Always overrides semantic similarity.**
    2. `department_router`: Deterministic ownership matrix mapping issue category/asset context to the municipal department.
    3. `duplicate_guard`: Anti-blind-merge gate combining `geo_check`, time window, embeddings/rerank, and visual evidence.
    4. `state_machine`: Strict allowed lifecycle transition validator.
    5. `official_lock`: Hard authorization gate protecting closure and dispute overrides.
    6. `audit_logger`: Append-only human/system action ledger in `audit_logs`.

## 2. Mandatory Red Line — Official Decision Authority

- An **authorised municipal official ALWAYS retains final decision authority**.
- Agents MAY: classify, deduplicate, route, coordinate, verify photos, reject blind merges, flag partial resolutions, revise conclusions, open/preserve disputes, and escalate to Administrator Review.
- Agents MUST NEVER: autonomously override an official, unlock `official_lock`, erase dispute/audit history, or force-close any case (even if citizen confirmed or department uploaded a completion photo) without explicit official sign-off recorded via `POST /api/admin/grievances/{grievance_id}/decision`.

## 3. Required Agentic Behaviors

1. **Verify before acting**: Check coordinates, road-side relation, existing photos, and case/dispute history before routing, merging, or changing status.
2. **Revise conclusions when new evidence arrives**: Re-evaluate prior claims on counter-evidence or newer photos; preserve prior conclusions in `disputes` and increment `revision_count`.
3. **Explicitly state remaining uncertainty**: Surface concrete uncertainty notes (GPS drift, missing angles, occlusion, lighting, unparsed vision reasoning, unverified adjacent drains).
4. **Never over-block safe actions**: Proceed with safe non-destructive intake/routing/logging when one non-critical detail (e.g., `gate_label`) is missing, and log the gap as uncertainty.

## 4. Zero Mock Rule

- **Never fake, stub, or hardcode** agent reasoning, NVIDIA NIM outputs, photo comparisons, rerank scores, or tool results.
- Every agent run executes real Python tools and real NVIDIA NIM API calls, emitting ordered structured trace events (`PLAN -> TOOL_CALL -> TOOL_RESULT -> UNCERTAINTY/DECISION`) into `agent_traces` with `agent_name`, `model_id`, `endpoint_type`, `key_alias`, `tool_calls`, `confidence_score`, `uncertainty_note`, `fallback_used`, `latency_ms`, and `retry_count`.
- On failure or fallback, log the exact event honestly—never fabricate reasoning.

## 5. Workspace Discipline

- Strict separation: `/backend` (FastAPI + SQLAlchemy 2.0 defaulting to `DATABASE_URL=sqlite:///./civicresolve.db`, PostgreSQL-ready) and `/frontend` (React/Vite or Next.js + Leaflet with 3 role dashboards: Citizen, Department Official, Administrator).
- Governed by `CONTRACT.md` and `MODEL_ROUTING.md`. Update them first before changing schemas, routes, or env vars.
- Always present a plan before editing multiple files.
- Never commit `.env`, `.env.*` (except `.env.example`), `*.db`, `*.sqlite3`, caches, venvs, build artifacts, or OS clutter.
