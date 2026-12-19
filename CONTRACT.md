# CivicResolve (GOV-01) — API, SQLAlchemy & Trace Contract

Single source of truth between `/backend` (FastAPI + SQLAlchemy 2.0) and `/frontend` (3 role dashboards + Leaflet). Paired with [`MODEL_ROUTING.md`](./MODEL_ROUTING.md). Update this document before changing schemas, routes, or env vars.

## 1. Conventions & Environment

- **Base URL:** `http://localhost:8000/api` (`VITE_API_BASE_URL` or `NEXT_PUBLIC_API_BASE_URL`).
- **Database:** SQLAlchemy 2.0 ORM via `DATABASE_URL` (default: `sqlite:///./civicresolve.db`; PostgreSQL-ready via `postgresql+psycopg://...`).
  - When dialect is SQLite, attach a connect listener enabling `PRAGMA foreign_keys = ON;` and `PRAGMA journal_mode = WAL;`.
  - Use portable column types (`String`, `Text`, `Float`, `Integer`, `Boolean`, `JSON`) — avoid SQLite-only syntax.
- **Uploads:** `UPLOADS_DIR` (default `./data/uploads`). Filenames stored as UUIDs; served safely via `GET /api/evidence/{evidence_id}/file`.
- **Standardized AI Env Vars (exact names; see `.env.example` & `MODEL_ROUTING.md`):**
  1. `NVIDIA_API_KEY_INTAKE` — Intake, Coordination & Escalation (`nvidia/nemotron-3.5-lightning-30b-a3b`)
  2. `NVIDIA_API_KEY_RETRIEVAL` — Investigation Embeddings & Rerank (`nvidia/nemotron-3.5-embed-1b`, `nvidia/nemotron-3.5-rerank-1b`)
  3. `NVIDIA_API_KEY_ROUTING` — Routing & Confidence Gate (`nvidia/nemotron-3.5-decision-8b`)
  4. `NVIDIA_API_KEY_VISION` — Verification Photo Comparison (`nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`)
  5. `NVIDIA_API_KEYS_POOL` — Comma-separated backup keys (`nvapi-key1,nvapi-key2`) for HTTP `429`/timeout rotation
  6. `NVIDIA_API_KEY` — Global fallback default NVIDIA NIM key
  7. `NVIDIA_API_KEY_SAFETY` — Optional Round 3 guardrail (`nvidia/nemoguard-jailbreak-detect`)
  8. `OLOSTEP_API_KEY` — Optional Olostep bonus-track key
  - **Key Resolution Order:** Role-specific key → `NVIDIA_API_KEYS_POOL` (round-robin / rotate on `429` or timeout) → `NVIDIA_API_KEY`.
- **IDs & Timestamps:** UUIDv4 strings (`String(36)`), ISO-8601 UTC (`YYYY-MM-DDTHH:MM:SSZ`).
- **Standard Error Envelope:**
  ```json
  {
    "error": {
      "code": "OFFICIAL_LOCK_ACTIVE",
      "message": "No case can close without explicit Authorised Official Approval.",
      "details": {}
    }
  }
  ```

---

## 2. Enumerations

- `GrievanceStatus`: `OPEN` | `ASSIGNED` | `IN_PROGRESS` | `PENDING_VERIFICATION` | `PARTIALLY_RESOLVED` | `DISPUTED` | `ESCALATED` | `VERIFIED_RESOLVED` | `CLOSED`
- `DeptAckStatus`: `PENDING_ACK` | `ACCEPTED` | `REJECTED`
- `Department`: `stormwater_drainage` | `roads_pwd` | `sanitation` | `water_supply` | `street_lighting` | `school_zone_safety` | `general_civic`
- `ActorRole`: `CITIZEN` | `DEPARTMENT_OFFICIAL` | `ADMINISTRATOR` | `SYSTEM_GUARD`
- `SideOfRoad`: `SIDE_A` | `SIDE_B` | `NORTH` | `SOUTH` | `EAST` | `WEST` | `UNCERTAIN`
- `GeoRelation`: `SAME_SPOT` | `SAME_SIDE` | `OPPOSITE_SIDE` | `DISTANT` | `UNCERTAIN`
- `EvidenceRole`: `RESIDENT_INITIAL` | `DEPT_PROGRESS` | `DEPT_COMPLETION` | `RESIDENT_DISPUTE` | `OFFICIAL_INSPECTION`
- `DisputeType`: `OPPOSITE_SIDE_UNRESOLVED` | `PARTIAL_RESOLUTION` | `EVIDENCE_CONTRADICTION` | `DEPT_REJECTION` | `WRONG_DEPARTMENT` | `DUPLICATE_REJECTED` | `MANUAL_ESCALATION`
- `DisputeStatus`: `OPEN` | `UNDER_ADMIN_REVIEW` | `UPHELD_REOPENED` | `UPHELD_SPLIT_SCOPE` | `DISMISSED_BY_OFFICIAL`
- `AdminAction`: `APPROVE_CLOSE` | `REQUEST_MORE_EVIDENCE` | `MARK_PARTIAL` | `REOPEN` | `SPLIT_NEW_CASE` | `REASSIGN_DEPT` | `DISMISS_DISPUTE`
- `AgentName`: `intake` | `investigation` | `routing` | `coordination` | `verification` | `escalation` | `safety` | `symbolic_guard` | `human:official`
- `EndpointType`: `chat_completions` | `embeddings` | `reranking` | `systemone` | `vision_chat` | `safety_guard` | `local_python` | `local_cosine_fallback`
- `TracePhase`: `PLAN` | `TOOL_CALL` | `TOOL_RESULT` | `UNCERTAINTY` | `DECISION`

---

## 3. Deterministic State Transition Matrix (Hard Python Red Line)

| From Status | Allowed Actor | To Status | Rule |
|---|---|---|---|
| `OPEN` | `intake` / `routing` | `ASSIGNED` | `department_router` + Decision 8B assigns dept |
| `ASSIGNED` | `DEPARTMENT_OFFICIAL` (`accept`) | `IN_PROGRESS` | `dept_ack_status = ACCEPTED` |
| `ASSIGNED` / `IN_PROGRESS` | `DEPARTMENT_OFFICIAL` (`reject`) | `ESCALATED` | Reason required; triggers Escalation Agent → `needs_admin_review = true` |
| `ASSIGNED` / `IN_PROGRESS` | `DEPARTMENT_OFFICIAL` (`completion-evidence`) | `PENDING_VERIFICATION` | Triggers Verification Agent; **never auto-`CLOSED`**; `official_lock = true` |
| `PENDING_VERIFICATION` | `CITIZEN` (`confirm`) | `PENDING_VERIFICATION` | Records citizen confirmation & confidence; **`official_lock` stays `true`** |
| `PENDING_VERIFICATION` / `IN_PROGRESS` / `ASSIGNED` | `CITIZEN` (`dispute`) | `DISPUTED` / `PARTIALLY_RESOLVED` | Runs Investigation + Verification + Escalation; opens immutable `disputes` row |
| `PENDING_VERIFICATION` / `DISPUTED` / `PARTIALLY_RESOLVED` / `ESCALATED` | `ADMINISTRATOR` (`decision`) | `IN_PROGRESS` / `PARTIALLY_RESOLVED` / `PENDING_VERIFICATION` / `VERIFIED_RESOLVED` / `CLOSED` | Explicit `actor_id`, `actor_role="ADMINISTRATOR"`, `rationale`; `APPROVE_CLOSE` on open dispute requires `override_dispute_warning: true` |
| `CLOSED` | `ADMINISTRATOR` (`REOPEN`) | `IN_PROGRESS` / `OPEN` | Explicit rationale recorded in `audit_logs` |

> **Mandatory Red Line:** No agent, citizen confirmation, or department upload can transition a case to `CLOSED`. Only `POST /api/admin/grievances/{grievance_id}/decision` with `action="APPROVE_CLOSE"` can close a case.

---

## 4. SQLAlchemy 2.0 Schema (7 Portable Tables)

Default `DATABASE_URL=sqlite:///./civicresolve.db`; PostgreSQL-ready with zero query changes.

### 1. `grievances`
| Column | SQLAlchemy Type | Notes |
|---|---|---|
| `id` | `String(36)` PK | UUIDv4 |
| `title`, `description`, `category` | `String(200)` / `Text` / `String(80)` | NOT NULL |
| `status` | `String(40)` | Default `OPEN`, indexed |
| `department` | `String(60)` | Default `general_civic`, indexed |
| `dept_ack_status` | `String(20)` | Default `PENDING_ACK` |
| `routing_matrix_key` | `String(80)` | Nullable |
| `latitude`, `longitude`, `gps_accuracy_m` | `Float` | Lat/Lng NOT NULL |
| `road_segment_id` | `String(80)` | Nullable, indexed |
| `side_of_road`, `gate_label` | `String(20)` / `String(80)` | Default `UNCERTAIN` / nullable |
| `parent_grievance_id` | `String(36)` FK -> `grievances.id` | Nullable (non-destructive split link) |
| `embedding_json` | `JSON` | Stored `nemotron-3.5-embed-1b` passage vector for cosine fallback |
| `official_lock` | `Boolean` | NOT NULL, default `True` |
| `needs_admin_review` | `Boolean` | NOT NULL, default `False`, indexed |
| `escalation_level` | `Integer` | Default `0` |
| `citizen_confirmed` | `Boolean` | Default `False` |
| `revision_count` | `Integer` | Default `0` |
| `confidence_score` | `Float` | Nullable (`0.0–1.0`) |
| `last_agent_name` | `String(40)` | Nullable |
| `current_conclusion`, `uncertainty_note` | `Text` | Nullable |
| `official_decision_by`, `official_decision_role`, `official_decision_at`, `official_decision_note` | `String` / `Text` | Nullable |
| `created_at`, `updated_at` | `String(30)` | ISO-8601 UTC NOT NULL |

### 2. `evidence_uploads`
- `id` (`String(36)` PK), `grievance_id` (FK -> `grievances.id`, CASCADE, indexed)
- `role` (`String(32)`), `uploader_id` (`String(80)`), `uploader_name` (`String(120)`), `uploader_role` (`String(32)`)
- `file_path` (`String(255)`), `mime_type` (`String(80)`), `caption` (`Text`)
- `latitude`, `longitude`, `gps_accuracy_m` (`Float`), `side_of_road` (`String(20)`), `gate_label` (`String(80)`)
- `captured_at`, `uploaded_at` (`String(30)`)
- `analysis_model_id` (`String(100)`), `ai_analysis_json` (`JSON`), `raw_reasoning_excerpt` (`Text`)

### 3. `disputes` (Immutable History)
- `id` (`String(36)` PK), `grievance_id` (FK -> `grievances.id`, CASCADE, indexed)
- `trigger_evidence_id` (FK -> `evidence_uploads.id`, nullable), `related_grievance_id` (FK -> `grievances.id`, nullable)
- `triggered_by_role` (`String(32)`), `escalated_by_agent` (`String(40)`)
- `dispute_type` (`String(40)`), `status` (`String(32)`, default `OPEN`, indexed)
- `summary` (`Text`), `geo_comparison_json` (`JSON`), `visual_comparison_json` (`JSON`)
- `previous_conclusion` (`Text`), `revised_conclusion` (`Text`), `uncertainty_statement` (`Text`)
- `created_at`, `resolved_at` (`String(30)`), `resolved_by_official` (`String(120)`), `official_rationale` (`Text`)

### 4. `agent_traces` (Append-Only Execution Telemetry)
- `id` (`String(36)` PK), `grievance_id` (FK -> `grievances.id`, CASCADE, indexed)
- `run_id` (`String(36)`, indexed), `seq` (`Integer`), `UNIQUE(run_id, seq)`
- `phase` (`String(20)`), `agent_name` (`String(40)`), `model_id` (`String(100)`, nullable), `endpoint_type` (`String(40)`)
- `key_alias` (`String(60)`, masked only — never full key)
- `tool_calls_json` (`JSON`), `confidence_score` (`Float`, nullable), `uncertainty_note` (`Text`, nullable)
- `fallback_used` (`Boolean`, default `False`), `summary` (`Text`), `payload_json` (`JSON`)
- `latency_ms` (`Integer`, nullable), `retry_count` (`Integer`, default `0`), `created_at` (`String(30)`)

### 5. `audit_logs` (Append-Only Human & Guard Action Ledger)
- `id` (`String(36)` PK), `grievance_id` (FK -> `grievances.id`, CASCADE, indexed)
- `actor_id` (`String(80)`), `actor_role` (`String(32)`), `action` (`String(60)`)
- `from_status` (`String(40)`, nullable), `to_status` (`String(40)`, nullable)
- `rationale` (`Text`, nullable), `metadata_json` (`JSON`), `created_at` (`String(30)`)

### 6. `users` (Real Auth & RBAC Accounts)
- `id` (`String(36)` PK), `username` (`String(80)` UNIQUE, indexed), `email` (`String(160)` UNIQUE, nullable, indexed)
- `full_name` (`String(120)`), `password_hash` (`String(255)` — salted `scrypt`, never plaintext)
- `role` (`String(32)` — `CITIZEN` | `DEPARTMENT_OFFICIAL` | `ADMINISTRATOR`)
- `department` (`String(60)`, nullable), `ward` (`String(80)`, nullable), `phone` (`String(40)`, nullable)
- `status` (`String(20)` — `ACTIVE` | `SUSPENDED`), `created_at` (`String(30)`), `last_login_at` (`String(30)`, nullable)

### 7. `notifications` (Persistent Role & User Alerts)
- `id` (`String(36)` PK), `recipient_role` (`String(32)`, indexed), `recipient_user_id` (`String(36)`, nullable, indexed)
- `grievance_id` (`String(36)` FK -> `grievances.id`, CASCADE, nullable)
- `title` (`String(160)`), `message` (`Text`), `type` (`String(20)` — `info` | `success` | `warning` | `alert`)
- `read` (`Boolean`, default `False`), `created_at` (`String(30)`)

---

## 5. Role-Scoped REST API Endpoints

### Authentication & RBAC Endpoints
- `POST /api/auth/login` (`JSON`: `{ "identifier": "username-or-email", "password": "..." }`) — Verifies salted `scrypt` hash, returns `{ "access_token": "...", "token_type": "bearer", "user": { ... } }`.
- `POST /api/auth/register` (`JSON`: `{ "full_name": "...", "email": "...", "password": "...", "username"?: "...", "phone"?: "...", "ward"?: "..." }`) — Creates real `CITIZEN` account and returns bearer token + user.
- `GET /api/auth/me` — Returns authenticated user profile (`401` if invalid/missing token).
- Protected write endpoints (`/api/citizen/**`, `/api/department/**`, `/api/admin/**`, `/api/users/**`) require `Authorization: Bearer <token>` and enforce server-side role checks (`401` unauthenticated, `403` wrong role). Admin account is seeded idempotently from env (`ADMIN_USERNAME`, `ADMIN_PASSWORD`) — never hardcoded.

### Notifications & User Management Endpoints
- `GET /api/notifications` — Authenticated user/role notifications.
- `POST /api/notifications/{notification_id}/read` — Marks notification read.
- `POST /api/notifications/read-all` — Marks visible notifications read.
- `GET /api/users` (`ADMINISTRATOR`) — Lists real user accounts (never returns `password_hash`).
- `POST /api/users` (`ADMINISTRATOR`) — Creates real `CITIZEN` / `DEPARTMENT_OFFICIAL` / `ADMINISTRATOR` account with hashed password.
- `PATCH /api/users/{user_id}` (`ADMINISTRATOR`) — Updates role, department, ward, or `status`.

### Global Admin Telemetry Feeds
- `GET /api/traces` (`ADMINISTRATOR`) — Recent `agent_traces` across all grievances (optional `?agent_name=...&fallback_only=true`).
- `GET /api/disputes` (`CITIZEN` / `ADMINISTRATOR`) — Immutable dispute records (citizens see their own cases; admins see all).
- `GET /api/audit-logs` (`ADMINISTRATOR`) — Append-only `audit_logs` across all grievances.

### System & Shared Read Endpoints
- `GET /api/health` — DB dialect (`sqlite`/`postgresql`), key readiness booleans & pool count (**zero secrets**), configured model IDs:
  ```json
  {
    "status": "ok",
    "database_dialect": "sqlite",
    "nvidia_keys_configured": {
      "intake": true,
      "retrieval": true,
      "routing": true,
      "vision": true,
      "pool_count": 2,
      "default": true,
      "safety": false,
      "olostep": false
    },
    "models": {
      "intake_coordination_escalation": "nvidia/nemotron-3.5-lightning-30b-a3b",
      "embeddings": "nvidia/nemotron-3.5-embed-1b",
      "rerank": "nvidia/nemotron-3.5-rerank-1b",
      "routing": "nvidia/nemotron-3.5-decision-8b",
      "vision": "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
      "safety": "nvidia/nemoguard-jailbreak-detect"
    }
  }
  ```
- `GET /api/grievances` — Query filters: `status`, `department`, `dept_ack_status`, `has_open_dispute`, `needs_admin_review`, `search`.
- `GET /api/grievances/{grievance_id}` — Full record (`grievance`, `evidence_uploads`, `disputes`, `agent_traces`, `audit_logs`, `road_reference`, `allowed_actions`).
- `GET /api/grievances/{grievance_id}/traces` — Optional `?run_id=...`, ordered by `created_at ASC, seq ASC`.
- `GET /api/grievances/{grievance_id}/disputes` — Full immutable dispute history.
- `GET /api/grievances/{grievance_id}/audit-logs` — Full append-only audit log.
- `GET /api/evidence/{evidence_id}/file` — Streams image safely (path-traversal protected).

### Citizen Endpoints
- `POST /api/citizen/grievances` (`multipart/form-data`) — Required: `title`, `description`, `category`, `latitude`, `longitude`. Optional (non-blocking): `photo`, `caption`, `citizen_id`, `citizen_name`, `gps_accuracy_m`, `road_segment_id`, `side_of_road`, `gate_label`, `captured_at`. Runs **Safety (optional) → Intake → Investigation → Routing → Coordination**. Returns `201`.
- `POST /api/citizen/grievances/{grievance_id}/confirm` (`JSON`: `{ "citizen_id": "...", "note": "..." }`) — Logs citizen confirmation (`audit_logs` + `citizen_confirmed=true`). **Does NOT unlock or close the case.**
- `POST /api/citizen/grievances/{grievance_id}/dispute` (`multipart/form-data`) — Required: `description` (or `caption`), optional `photo`, `latitude`, `longitude`, `gps_accuracy_m`, `side_of_road`, `gate_label`, `citizen_id`, `citizen_name`. Runs **Investigation → Verification (Omni 30B → Decision 8B + Python checks) → Escalation**. Creates immutable `disputes` row, keeps `official_lock=true`. Returns `201`.

### Department Official Endpoints
- `POST /api/department/grievances/{grievance_id}/accept` (`JSON`: `{ "official_id": "...", "note": "..." }`) — Marks `dept_ack_status=ACCEPTED`, moves to `IN_PROGRESS`, writes `audit_logs`.
- `POST /api/department/grievances/{grievance_id}/reject` (`JSON`: `{ "official_id": "...", "reason": "..." }`) — Requires `reason`; marks `dept_ack_status=REJECTED`, triggers **Escalation Agent** → `ESCALATED`, `needs_admin_review=true`, writes `audit_logs`.
- `POST /api/department/grievances/{grievance_id}/progress` (`multipart/form-data`) — `official_id`, `note`, optional `photo`, GPS metadata. Logs `DEPT_PROGRESS` evidence & `audit_logs`.
- `POST /api/department/grievances/{grievance_id}/completion-evidence` (`multipart/form-data`) — `official_id`, `note`, optional `photo`, `latitude`, `longitude`, `gps_accuracy_m`, `side_of_road`, `gate_label`. Runs **Verification Agent → Decision 8B + Python checks**. Moves to `PENDING_VERIFICATION` (**never `CLOSED`**; `official_lock=true`).

### Authorised Official / Administrator Endpoints
- `POST /api/admin/grievances/{grievance_id}/decision` (`JSON`):
  ```json
  {
    "actor_id": "admin-ward-12",
    "actor_role": "ADMINISTRATOR",
    "action": "SPLIT_NEW_CASE",
    "rationale": "North Gate drain cleared; opening linked case for South Gate waterlogging.",
    "target_department": null,
    "split_evidence_id": "uuid-of-south-gate-photo",
    "override_dispute_warning": false
  }
  ```
  - Actions: `APPROVE_CLOSE` | `REQUEST_MORE_EVIDENCE` | `MARK_PARTIAL` | `REOPEN` | `SPLIT_NEW_CASE` | `REASSIGN_DEPT` | `DISMISS_DISPUTE`.
  - Errors: `403 UNAUTHORIZED_OFFICIAL` (missing `actor_id`, invalid `actor_role`, or empty `rationale`); `409 DISPUTE_OVERRIDE_REQUIRED` (`APPROVE_CLOSE` on open dispute without `override_dispute_warning: true`); `409 INVALID_STATE_TRANSITION`.
  - Writes immutable `audit_logs` + `agent_traces` (`agent_name="human:official"`).
- `POST /api/admin/grievances/{grievance_id}/analyze` — Re-runs live Investigation / Verification / Routing / Escalation pipeline and returns a new `run_id` + trace events.

---

## 6. Structured Trace Event Schema

```json
{
  "id": "uuid",
  "grievance_id": "uuid",
  "run_id": "uuid",
  "seq": 3,
  "phase": "TOOL_RESULT",
  "agent_name": "investigation",
  "model_id": "nvidia/nemotron-3.5-rerank-1b",
  "endpoint_type": "local_cosine_fallback",
  "key_alias": "retrieval:nvapi-...a1b2",
  "tool_calls": [
    {
      "tool": "geo_check",
      "args": { "road_segment_id": "school-rd-01" },
      "result": { "distance_m": 31.4, "relation": "OPPOSITE_SIDE", "merge_allowed": false }
    }
  ],
  "confidence_score": 0.91,
  "uncertainty_note": "Hosted rerank endpoint returned 404; fell back to local cosine similarity. Hard geo_check blocks blind merge.",
  "fallback_used": true,
  "summary": "Semantic match high (0.84) via cosine fallback, but geo_check flagged OPPOSITE_SIDE -> NO_MERGE.",
  "payload": { "cosine_similarity": 0.84, "distance_m": 31.4, "relation": "OPPOSITE_SIDE" },
  "latency_ms": 148,
  "retry_count": 1,
  "created_at": "2026-12-19T07:25:00Z"
}
```
