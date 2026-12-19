# CivicResolve (GOV-01) — 1-Page Specification

## 1. Problem & Goal
Municipal grievance systems routinely fail through **blind duplicate merging** (collapsing distinct nearby issues into one ticket) and **premature closure** (accepting a single completion photo as proof the entire problem is resolved).

**CivicResolve** is a Vercel-native **multi-API NVIDIA NIM 6-agent platform** pairing Nemotron multimodal/decision/retrieval models (see [`MODEL_ROUTING.md`](./MODEL_ROUTING.md)) with deterministic Node.js guardrails in `/api/` and Neon Serverless Postgres. It verifies evidence across opposite sides of a road, preserves immutable dispute and audit history, and enforces a hard **Authorised Official Approval** Red Line.

## 2. Six-Agent Pipeline
1. **Intake Agent** (`nvidia/nemotron-3.5-lightning-30b-a3b`): Extracts category, severity, landmarks, and missing non-critical fields without over-blocking intake.
2. **Investigation Agent** (`nemotron-3.5-embed-1b` + `nemotron-3.5-rerank-1b` w/ cosine fallback + Python `geo_check`): Semantic + spatial deduplication. Deterministic Haversine + road-side/landmark check **always overrides** semantic similarity.
3. **Routing & Gating Agent** (`nvidia/nemotron-3.5-decision-8b` w/ Lightning 30B fallback + `department_router`): Calibrated department routing, merge-risk gating, and confidence scoring.
4. **Coordination Agent** (`nvidia/nemotron-3.5-lightning-30b-a3b`): Generates department handoffs, citizen status updates, and evidence-request drafts.
5. **Verification Agent** (`nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` + Decision 8B + Python checks): Compares initial, completion, and citizen dispute photos (base64 vision, defensive JSON parsing) and detects unresolved scope.
6. **Escalation Agent** (`nvidia/nemotron-3.5-lightning-30b-a3b` + Python rules): Escalates department rejections, citizen disputes, or uncertain evidence to Administrator Review.

*(Optional Round 3 guardrail: `nvidia/nemoguard-jailbreak-detect` via `NVIDIA_API_KEY_SAFETY`.)*

## 3. Three Role Dashboards
- **Citizen Dashboard:** Submit grievances with photo & GPS, inspect live status and trace summary, confirm resolution, or file a dispute with counter-evidence.
- **Department Official Dashboard:** View assigned queue, accept or reject cases (rejection triggers Escalation Agent), log progress updates, and upload completion evidence.
- **Administrator / Authorised Official Dashboard:** Review escalated/disputed cases on a Leaflet map (showing road centerline & both gates), compare photos side-by-side, inspect full 6-agent `agent_traces` & `audit_logs`, request more evidence, split scope, reassign department, reopen, or execute explicit **Authorised Official Approval**.

## 4. Official Benchmark Scenario: Standing Water Near School Entrance

```mermaid
sequenceDiagram
    participant C as Citizen A / B
    participant D as Department Official
    participant Pipe as 6-Agent NVIDIA NIM Pipeline
    participant A as Administrator (Authorised Official)

    C->>Pipe: T0: Report standing water near school entrance (no gate_label)
    Pipe->>Pipe: Intake -> Investigation (embed+rerank+geo_check) -> Routing (Decision 8B) -> Coordination
    Pipe-->>D: Status: ASSIGNED (do NOT over-block; missing gate_label logged as uncertainty)

    D->>Pipe: T1: Accept, clear Drain A (North Gate), upload completion photo
    Pipe->>Pipe: Verification (Omni 30B -> Decision 8B + Python checks)
    Pipe-->>A: Status: PENDING_VERIFICATION (official_lock = true; never auto-CLOSE)

    C->>Pipe: T2: Resident B disputes with newer photo at opposite gate (Drain B, South Gate)
    Pipe->>Pipe: Investigation (geo_check -> OPPOSITE_SIDE, NO_MERGE) -> Verification (active water) -> Escalation
    Pipe-->>A: Status: DISPUTED / PARTIALLY_RESOLVED (immutable dispute + audit_log, official_lock = true)

    A->>Pipe: T3: Explicit sign-off (SPLIT_NEW_CASE / REOPEN / MARK_PARTIAL / REQUEST_MORE_EVIDENCE / APPROVE_CLOSE)
    Pipe-->>C: Decision persisted in audit_logs, dispute history & full traces preserved
```

## 5. Acceptance Criteria
1. Missing non-critical intake fields (e.g., `gate_label`) do **not** block routing; uncertainty is logged explicitly.
2. Semantic similarity **never** overrides deterministic `geo_check` across opposite sides of a road (`OPPOSITE_SIDE` → `NO_MERGE`).
3. Hosted reranker `403`/`404`/timeout falls back cleanly to local cosine similarity with `fallback_used=true` logged in `agent_traces`.
4. Department completion uploads move only to `PENDING_VERIFICATION` — never directly to `CLOSED`. Even citizen confirmation cannot bypass `official_lock`.
5. Department rejection or citizen counter-evidence triggers Verification + Escalation Agent → Administrator Review, preserving immutable `disputes` and `audit_logs`.
6. Every API call logs real outputs, `agent_name`, `model_id`, `endpoint_type`, masked `key_alias`, `tool_calls`, `confidence_score`, `uncertainty_note`, and `fallback_used` (zero mocks).
7. No case can reach `CLOSED` without explicit Authorised Official Approval recorded via `POST /api/admin/grievances/{grievance_id}/decision`.
