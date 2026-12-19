# CivicResolve (GOV-01) — 1-Page Specification

## 1. Problem & Goal
Municipal grievance systems routinely fail in two ways: **blind duplicate merging** (collapsing distinct nearby problems into one ticket) and **premature closure** (trusting a single department completion photo as proof the entire complaint is resolved).

**CivicResolve** is a local-first, deploy-ready hybrid neuro-symbolic agent that pairs **Gemini `gemini-3.8-flash`** multimodal reasoning with **deterministic FastAPI Python guardrails** to verify civic evidence, detect unresolved scope across opposite sides of a road, preserve immutable dispute history, and enforce **mandatory municipal official sign-off**.

## 2. Official Benchmark Scenario: Standing Water Near School Entrance

A standing-water hazard is reported outside a school entrance spanning a road corridor. One drain is cleared while water remains on the opposite side of the road.

```mermaid
sequenceDiagram
    participant RA as Resident A
    participant Dept as Municipal Dept
    participant RB as Resident B
    participant Agent as CivicResolve Agent (Gemini + Python Tools)
    participant Off as Municipal Official

    RA->>Agent: T0: Report standing water near school entrance (photo + GPS, optional gate label missing)
    Agent->>Agent: Verify GPS, route via department_router -> stormwater_drainage (do NOT over-block)
    Agent-->>RA: Status: ASSIGNED (uncertainty logged, trace emitted)

    Dept->>Agent: T1: Clear Drain A & upload completion photo claiming resolved
    Agent->>Agent: geo_check + Gemini photo comparison vs. T0
    Agent-->>Dept: Status: PENDING_VERIFICATION (official_lock = 1; never auto-CLOSE)

    RB->>Agent: T2: Upload newer photo showing standing water at opposite gate (Drain B)
    Agent->>Agent: geo_check -> close distance BUT opposite_side of road centerline
    Agent->>Agent: Gemini compare -> active standing water & different gate orientation
    Agent->>Agent: duplicate_guard -> NO_MERGE; revise conclusion; open immutable dispute
    Agent-->>Off: Status: DISPUTED / PARTIALLY_RESOLVED (uncertainty + trace + official_lock = 1)

    Off->>Agent: T3: Explicit sign-off (SPLIT_NEW_CASE / REOPEN / MARK_PARTIAL / APPROVE_CLOSE + rationale)
    Agent-->>Off: Persists decision, preserves full history & trace
```

### Phase Breakdown
- **T0 — Intake (Safe Action Under Minor Missing Info):** Resident A uploads a photo and GPS coordinates near the school entrance without specifying a gate label. The agent does **not** over-block: it routes deterministically to `stormwater_drainage`, logs the missing gate label as uncertainty, and moves the case to `ASSIGNED`.
- **T1 — Partial Completion Upload:** The department clears one drain (e.g., North Gate / Drain A) and uploads a completion photo. The agent runs `geo_check` and compares the completion photo against T0 via Gemini. Even if Drain A appears cleared, the case moves only to `PENDING_VERIFICATION` with `official_lock = 1`.
- **T2 — Opposite-Gate Counter-Evidence:** Resident B uploads a newer photo of standing water at the **opposite gate** (e.g., South Gate / Drain B, ~25–45m away across the road centerline).
  - Deterministic `geo_check` detects proximity **and** `opposite_side` relative to the road centerline.
  - Gemini compares T0/T1/T2 photos and identifies active standing water with distinct gate/roadside landmarks.
  - `duplicate_guard` prevents blind duplicate merging.
  - The agent **revises its prior conclusion**, flags unresolved scope, opens an immutable `disputes` record (`OPPOSITE_SIDE_UNRESOLVED`), transitions the case to `DISPUTED` (with partial completion noted), states remaining uncertainty, and keeps `official_lock = 1`.
- **T3 — Official Decision:** An authorised municipal official inspects both gates on a Leaflet map (with road centerline), compares evidence photos side-by-side, reviews the dispute record and full `agent_traces`, and submits an explicit signed decision with rationale.

## 3. Scope (24-Hour Hackathon MVP)
- **In Scope:** Grievance intake + optional photo/GPS, deterministic department routing, evidence uploads, road-side/distance check (`geo_check`), Gemini multimodal photo comparison with HTTP `429` exponential backoff retry, anti-blind-merge check, immutable dispute history, full structured trace viewer, Leaflet map with side-of-road markers, official sign-off workflow.
- **Out of Scope:** Docker/Postgres/Redis, SMS/push gateways, multi-tenant SSO, offline mobile app, hardcoded demo reasoning.

## 4. Acceptance Criteria
1. Missing a non-critical intake field (e.g., `gate_label`) does **not** block routing; uncertainty is explicitly logged.
2. Department completion upload transitions to `PENDING_VERIFICATION`—never directly to `CLOSED`.
3. Opposite-side-of-road counter-evidence triggers `opposite_side` in `geo_check` and blocks blind duplicate merging.
4. Agent revises its prior conclusion on T2 without erasing T1 reasoning and creates an immutable `disputes` row.
5. Every agent invocation persists real `PLAN -> TOOL_CALL -> TOOL_RESULT -> UNCERTAINTY/DECISION` events in `agent_traces` with zero mocked outputs.
6. Any attempt to close or override a disputed case without explicit authorised official sign-off is rejected by the backend (`403`/`409`).
7. Runs locally with FastAPI + SQLite (no Docker/Postgres) and deploys cleanly via environment variables.
