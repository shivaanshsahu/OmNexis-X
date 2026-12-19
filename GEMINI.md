---
description: Permanent project rules for CivicResolve (GOV-01) — hybrid neuro-symbolic architecture, official-authority red line, agentic behaviors, zero-mock rule, and workspace discipline.
---

# CivicResolve (GOV-01) — Permanent Project Rules

Local-first, deploy-ready civic grievance verification and dispute-resolution platform for a 24-hour Agentic AI Hackathon.

## 1. Hybrid Neuro-Symbolic Architecture

- **Neural Layer — Gemini (`gemini-3.8-flash`)**:
  - Invoked via Google AI Studio API key loaded from `.env` (`GEMINI_API_KEY`; configurable model env `GEMINI_MODEL=gemini-3.8-flash`). Never hardcode or expose API keys.
  - Must use **automatic jittered exponential backoff retry on HTTP `429`** (rate limits).
  - Responsible for multimodal reasoning, grievance text understanding, landmark/context extraction, before/after/counter-evidence photo comparison, and drafting human-readable uncertainty statements and rationales.
- **Symbolic Layer — Deterministic Python Tools in FastAPI**:
  - Hard rules are NEVER delegated solely to an LLM. Python tools own:
    1. `geo_check`: Haversine distance + road-centerline signed-offset side-of-road check (`same_side`, `opposite_side`, `uncertain`) accounting for GPS accuracy.
    2. `department_router`: Deterministic ownership matrix mapping issue category/asset context to the responsible municipal department.
    3. `duplicate_guard`: Anti-blind-merge gate combining `geo_check`, time window, and visual comparison. Rejects merging across opposite sides of a road or contradictory newer evidence.
    4. `state_machine`: Strict allowed lifecycle transition validator.
    5. `official_lock`: Hard authorization gate protecting closure and dispute overrides.

## 2. Mandatory Red Line — Official Decision Authority

- An **authorised municipal official ALWAYS retains final decision authority**.
- The agent MAY: classify, route, verify evidence, compare photos, reject blind duplicate merges, flag partial resolutions, revise conclusions, and open/preserve disputes.
- The agent MUST NEVER: autonomously override an official, unlock `official_lock`, erase dispute history, or force-close a case (especially a disputed or partially resolved case) without explicit official sign-off recorded via `POST /api/grievances/{grievance_id}/official-decision`.

## 3. Required Agentic Behaviors

1. **Verify before acting**: Inspect coordinates, road-side relation, existing photos, and case/dispute history before routing, merging, or updating status.
2. **Revise conclusions when new evidence arrives**: Re-evaluate prior claims whenever counter-evidence or newer photos arrive; preserve previous conclusions in `disputes` and increment `revision_count`.
3. **Explicitly state remaining uncertainty**: Surface concrete uncertainty notes (e.g., GPS accuracy drift, missing camera angle, occlusion, lighting, unverified adjacent drains) instead of faking certainty.
4. **Never over-block safe actions**: When one non-critical detail is missing (e.g., optional gate label or house number), proceed with safe non-destructive actions (intake, routing, logging) and record the missing field as uncertainty.

## 4. Zero Mock Rule

- **Never fake, stub, or hardcode** agent reasoning, Gemini outputs, photo comparisons, or tool results.
- Every agent run must execute real Python tool logic and real Gemini API calls, emitting ordered structured trace events (`PLAN -> TOOL_CALL -> TOOL_RESULT -> UNCERTAINTY/DECISION`) persisted to SQLite `agent_traces`.
- If Gemini fails after retry exhaustion, record an explicit failure/degraded state in the trace and return an honest error/partial status—never fabricate reasoning.

## 5. Workspace Discipline

- Strict separation between:
  - `/backend` — FastAPI + SQLite (`WAL`, `PRAGMA foreign_keys = ON`), local-first, no Docker/Postgres.
  - `/frontend` — React/Vite or Next.js + Leaflet map UI.
- Both halves are governed by `CONTRACT.md` (API routes, JSON schemas, SQLite tables, enums, state machine, trace schema). Do not break `CONTRACT.md` silently; update it first when changes are needed.
- Always present a plan before editing multiple files.
- Keep `.env`, `.env.*`, SQLite databases, caches, build artifacts, and OS clutter out of version control.
