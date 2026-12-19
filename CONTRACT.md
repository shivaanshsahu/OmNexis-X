# CivicResolve (GOV-01) — API, SQLAlchemy & Trace Contract

Single source of truth between root `/api` (Vercel Node.js Serverless Functions + Neon Serverless Postgres) and root `src/` (React 18 + Vite + Tailwind + 3 role dashboards + Leaflet). Paired with [`MODEL_ROUTING.md`](./MODEL_ROUTING.md). Update this document before changing schemas, routes, or env vars.

## 1. Conventions & Environment

- **Base URL:** Same-origin `/api` (`VITE_API_BASE_URL=/api`).
- **Database:** Neon Serverless Postgres via `process.env.DATABASE_URL` (`@neondatabase/serverless`, Stage 2).
  - Connection URL resolution order (pooled-first): `DATABASE_URL` → `POSTGRES_URL` → `POSTGRES_PRISMA_URL` → `DATABASE_URL_UNPOOLED` → `POSTGRES_URL_NON_POOLING`.
  - Use portable PostgreSQL column types (`TEXT`, `DOUBLE PRECISION`, `INTEGER`, `BOOLEAN`, `JSONB`).
- **Evidence Media:** Vercel Blob (`BLOB_READ_WRITE_TOKEN`, optional `VERCEL_BLOB_STORE_URL`, Stage 2). Zero local `UPLOADS_DIR`.
- **Standardized AI Env Vars (exact names; see `.env.example` & `MODEL_ROUTING.md`):**
  1. `NVIDIA_API_KEY_INTAKE` — Intake, Coordination & Escalation (`nvidia/nemotron-3.5-lightning-30b-a3b`)
  2. `NVIDIA_API_KEY_RETRIEVAL` — Investigation Embeddings & Rerank (`nvidia/nemotron-3.5-embed-1b`, `nvidia/nemotron-3.5-rerank-1b`)
  3. `NVIDIA_API_KEY_ROUTING` — Routing & Confidence Gate (`nvidia/nemotron-3.5-decision-8b`)
  4. `NVIDIA_API_KEY_VISION` — Verification Photo Comparison (`nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`)
  5. `NVIDIA_API_KEYS_POOL` — Comma-separated backup keys (`nvapi-key1,nvapi-key2`) for HTTP `429`/timeout rotation
  6. `NVIDIA_API_KEY` — Global fallback default NVIDIA NIM key
  7. `NVIDIA_API_KEY_SAFETY` — Optional Round 3 guardrail (`nvidia/nemoguard-jailbreak-detect`)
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

## 4. Neon Postgres Schema (8 Tables — Auto-Bootstrapped on First Request)

Connected via `process.env.DATABASE_URL` (Neon Serverless Postgres, `@neondatabase/serverless`). Tables are created automatically via idempotent `CREATE TABLE IF NOT EXISTS` statements on first request with zero manual SQL setup.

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
- `id` (`TEXT` PK), `grievance_id` (FK -> `grievances.id`, CASCADE, indexed)
- `role` (`TEXT`), `uploader_id` (`TEXT`), `uploader_name` (`TEXT`), `uploader_role` (`TEXT`)
- `file_path` (`TEXT`), `storage_url` (`TEXT`, nullable — Vercel Blob public URL), `media_type` (`TEXT`, nullable), `data_url` (`TEXT`, nullable — small-image fallback ≤ 2 MB when Blob token unset; zero local disk), `mime_type` (`TEXT`), `caption` (`TEXT`)
- `latitude`, `longitude`, `gps_accuracy_m` (`DOUBLE PRECISION`), `side_of_road` (`TEXT`), `gate_label` (`TEXT`)
- `captured_at`, `uploaded_at` (`TEXT`)
- `analysis_model_id` (`TEXT`), `ai_analysis_json` (`JSONB`), `raw_reasoning_excerpt` (`TEXT`)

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

### 6. `users` (Test-Run Email Accounts — Passwordless)
- `id` (`TEXT` PK), `username` (`TEXT` UNIQUE), `email` (`TEXT` UNIQUE, NOT NULL)
- `display_name` (`TEXT`), `full_name` (`TEXT`) — no password, no OTP, no auth verification in test-run mode
- `role` (`TEXT` — `CITIZEN` | `DEPARTMENT_OFFICIAL` | `ADMINISTRATOR`, selected on login)
- `department` (`TEXT`, nullable), `ward` (`TEXT`, nullable), `phone` (`TEXT`, nullable)
- Municipal location profile fields: `state`, `district`, `city`, `municipal_authority`, `ward_number`, `ward_name`, `residential_address`, `pin_code` (`TEXT`, nullable)
- `auth_provider` (`TEXT`, default `test_email`), `email_verified` (`BOOLEAN`, default `TRUE`)
- `status` (`TEXT` — `ACTIVE` | `SUSPENDED`), `created_at` (`TEXT`), `last_login_at` (`TEXT`, nullable)

### 7. `notifications` (Persistent Role & User Alerts)
- `id` (`TEXT` PK), `recipient_role` (`TEXT`, indexed), `recipient_user_id` (`TEXT`, nullable, indexed)
- `grievance_id` (`TEXT` FK -> `grievances.id`, CASCADE, nullable)
- `title` (`TEXT`), `message` (`TEXT`), `type` (`TEXT` — `info` | `success` | `warning` | `alert`)
- `read` (`BOOLEAN`, default `FALSE`), `created_at` (`TEXT`)

### 8. `complaints` (Unified Complaint Summary Synced With `grievances`)
- `id` (`TEXT` PK), `user_email` (`TEXT`, NOT NULL, indexed)
- `title` (`TEXT`, NOT NULL), `category` (`TEXT`, NOT NULL, default `other_civic`), `description` (`TEXT`, NOT NULL)
- `status` (`TEXT`, NOT NULL, default `ASSIGNED`), `department` (`TEXT`, NOT NULL, default `general_civic`)
- `ai_analysis` (`JSONB`, NOT NULL, default `{}`), `agent_actions` (`JSONB`, NOT NULL, default `[]`)
- `grievance_id` (`TEXT` FK -> `grievances.id`, ON DELETE SET NULL, nullable)
- `created_at` (`TEXT`, NOT NULL), `updated_at` (`TEXT`, NOT NULL)

---

## 5. Role-Scoped REST API Endpoints (4 Serverless Functions — Hobby Limit Safe)

Consolidated into **4 Vercel Node.js Serverless Functions** (`api/login.js`, `api/complaints.js`, `api/agents.js`, `api/index.js`) with shared underscore modules under `api/_lib/` so deployments stay well within Vercel Free (Hobby)'s 12-function limit.

### Test-Run Login & Unified Complaints/Agents Endpoints
- `POST /api/login` (`JSON`: `{ "email": "user@example.com", "display_name"?: "...", "name"?: "...", "role"?: "CITIZEN" | "DEPARTMENT_OFFICIAL" | "ADMINISTRATOR" }`) — Passwordless upsert in Postgres; preserves existing `users.role` when `role` is omitted (defaults to `CITIZEN` only for new accounts). Sets an `HttpOnly; SameSite=Lax; Path=/` session cookie (`civicresolve_session`) for browser media previews and returns `{ "access_token": "...", "token_type": "bearer", "user": { ... } }`.
- `POST /api/auth/logout` — Clears the `civicresolve_session` cookie and returns `{ "ok": true }`.
- `GET /api/complaints` (Authenticated) — Lists synced `complaints` rows scoped by role:
  - `CITIZEN`: strictly own `user_email` only (returns `403` on explicit foreign `?user_email=`), `agent_actions` emptied and `ai_analysis` simplified to `{ summary, recommended_department, severity }`.
  - `DEPARTMENT_OFFICIAL`: scoped to `users.department` when assigned (`403` on foreign `?department=`), or all departments when unassigned.
  - `ADMINISTRATOR`: full list with all optional filters (`?user_email=&status=&category=&department=`).
- `POST /api/complaints` (Authenticated) — Submits a complaint bound to the authenticated user (`title`, `description`, `category`, optional GPS/photo), runs live NVIDIA NIM agent workflow, persists `grievances` + `complaints` + `agent_traces`, returns structured JSON (`201`). Citizen responses simplify `ai_analysis` and hide `agent_actions`.
- `GET /api/agents` (`DEPARTMENT_OFFICIAL` / `ADMINISTRATOR`) — Agent registry, model IDs, and zero-secret key pool readiness booleans. Returns `401` when logged out and `403` for `CITIZEN`.
- `POST /api/agents` (`DEPARTMENT_OFFICIAL` / `ADMINISTRATOR`) — Runs live NVIDIA NIM pipeline against an existing case (`mode`: `full` | `intake` | `verification`, dept-scoped when Officer has `users.department` set) or ad-hoc triage request (never closes a case).
- `POST /api/grievances/{grievance_id}/draft-update` (`DEPARTMENT_OFFICIAL` / `ADMINISTRATOR`, dept-scoped) — Calls Coordination Agent (`nemotron-3.5-lightning-30b-a3b`) grounded in real case state, evidence, and disputes to return a plain-language citizen reply draft (`{ draft_message, tone, next_step, model_id, fallback_used, latency_ms, key_alias }`). Logs an `agent_traces` event.
- `PATCH /api/grievances/{grievance_id}/checklist` (`DEPARTMENT_OFFICIAL` / `ADMINISTRATOR`, dept-scoped) — Toggles or updates Officer resolution checklist items stored in `grievances.ai_analysis.resolution_checklist` and logs an `audit_logs` entry.
- `POST /api/staff/escalation-sweep` (`DEPARTMENT_OFFICIAL` / `ADMINISTRATOR`, dept-scoped when Officer has `users.department`) — Scans active non-closed cases for SLA breach, stale unacknowledged high/critical issues, open disputes, or suspicious/irrelevant image authenticity flags. Runs Escalation Agent (`nemotron-3.5-lightning-30b-a3b`) on candidates, sets `needs_admin_review = true`, increments `escalation_level`, preserves `official_lock = true` (never closes cases), logs `agent_traces` + `audit_logs`, and returns `{ scanned_count, escalated_count, skipped_count, escalated_cases }`.
- `GET /api/staff/statistics` (`DEPARTMENT_OFFICIAL` / `ADMINISTRATOR`, dept-scoped when Officer has `users.department`) — Computes real PostgreSQL aggregations (`summary`, `priority_breakdown`, `status_breakdown`, `image_authenticity_breakdown`, `category_breakdown`, `department_breakdown`, `trend`, `agent_health`) with zero hardcoded KPIs. Optional `?days=7|14|30&department=...&category=...`.
- `POST /api/staff/statistics/briefing` (`DEPARTMENT_OFFICIAL` / `ADMINISTRATOR`, dept-scoped when Officer has `users.department`) — Aggregates live Postgres stats and calls Escalation/Executive Agent (Agent 6, `nemotron-3.5-lightning-30b-a3b`) to return `{ stats, briefing: { headline, executive_summary, hotspots, priority_risks, recommended_actions, data_limitations }, model_id, endpoint_type, key_alias, fallback_used, latency_ms, generated_at }`.
- `POST /api/auth/login` (`JSON`: `{ "email": "user@example.com", "display_name"?: "...", "role"?: "CITIZEN" | "DEPARTMENT_OFFICIAL" | "ADMINISTRATOR" }`) — Auto-creates or loads user by email (preserving existing `role` if omitted), sets `civicresolve_session` cookie, and returns `{ "access_token": "...", "token_type": "bearer", "user": { ... } }`.
- `GET /api/auth/me` — Returns current session user profile.
- `PATCH /api/auth/me` — Updates profile & municipal location fields.
- `/register` redirects to `/login` in the SPA.

### Notifications & User Management Endpoints
- `GET /api/notifications` (Authenticated) — Returns notifications targeted to `recipient_user_id = user.id` OR broadcast to `recipient_user_id IS NULL AND recipient_role = user.role` (never leaks another user's targeted alerts).
- `POST /api/notifications/{notification_id}/read` (Authenticated) — Marks owned/role-broadcast notification read (`ADMINISTRATOR` may mark any).
- `POST /api/notifications/read-all` (Authenticated) — Marks visible owned/role-broadcast notifications read.
- `GET /api/users` (`ADMINISTRATOR`) — Lists real user accounts.
- `POST /api/users` (`ADMINISTRATOR`) — Creates passwordless test-run `CITIZEN` / `DEPARTMENT_OFFICIAL` / `ADMINISTRATOR` account (`email` required; `password` ignored).
- `PATCH /api/users/{user_id}` (`ADMINISTRATOR`) — Updates role, department, ward, phone, or `status`.

### Global Admin Telemetry Feeds
- `GET /api/traces` (`ADMINISTRATOR`) — Recent `agent_traces` across all grievances (optional `?agent_name=...&fallback_only=true`).
- `GET /api/disputes` (Authenticated) — Immutable dispute records (`CITIZEN` sees own cases matched by `citizen_id` or `contact_email` with internal comparison JSON stripped; `DEPARTMENT_OFFICIAL` scoped to assigned `users.department` when set; `ADMINISTRATOR` sees all).
- `GET /api/audit-logs` (`ADMINISTRATOR`) — Append-only `audit_logs` across all grievances.

### System & Shared Read Endpoints
- `GET /api/health` — DB dialect (`postgresql`), `db_backend`, `database_ready`, storage backend, upload limits. Exposes `nvidia_keys_configured` and `models` **only** when authenticated as `DEPARTMENT_OFFICIAL` or `ADMINISTRATOR`:
  ```json
  {
    "status": "ok",
    "database_dialect": "postgresql",
    "nvidia_keys_configured": {
      "intake": true,
      "retrieval": true,
      "routing": true,
      "vision": true,
      "pool_count": 2,
      "default": true,
      "safety": false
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
- `GET /api/grievances` (Authenticated) — Role-scoped list (`CITIZEN`: own `citizen_id`/`contact_email` with redacted internal AI/debug fields; `DEPARTMENT_OFFICIAL`: assigned `department` when set, else all; `ADMINISTRATOR`: all). Staff records include `ai_analysis` (`priority_reasoning`, `sla_hours`, `image_verification`, `resolution_checklist`, `agent_decisions`, `handoff_brief`, `citizen_update`). Citizen records include only a simplified citizen-safe `ai_analysis` (`summary`, `citizen_update`, `recommended_department`, `severity`, `image_verification_status`, `image_verification_label`, `image_match_note`, `sla_label`). Query filters: `status`, `department`, `dept_ack_status`, `has_open_dispute`, `needs_admin_review`, `search`.
- `GET /api/grievances/{grievance_id}` (Authenticated + owner/dept check) — Full record for staff; for `CITIZEN`, returns `agent_traces: []`, `audit_logs: []`, stripped evidence AI metadata (`analysis_model_id`, `ai_analysis_json`, `raw_reasoning_excerpt`), stripped dispute comparison JSON, and citizen-safe `allowed_actions` (`confirm`, `dispute`).
- `GET /api/grievances/{grievance_id}/traces` (`DEPARTMENT_OFFICIAL` / `ADMINISTRATOR`, dept-scoped if assigned) — Optional `?run_id=...`, ordered by `created_at ASC, seq ASC`.
- `GET /api/grievances/{grievance_id}/disputes` (Authenticated + owner/dept check) — Full immutable dispute history (internal JSON stripped for `CITIZEN`).
- `GET /api/grievances/{grievance_id}/audit-logs` (`DEPARTMENT_OFFICIAL` / `ADMINISTRATOR`, dept-scoped if assigned) — Full append-only audit log.
- `GET /api/evidence/{evidence_id}/file` (Authenticated via Bearer header or `civicresolve_session` cookie + owner/dept check) — Redirects (`302`) to Vercel Blob `storage_url` or streams stored `data_url` bytes safely with verified `Content-Type` and `Cache-Control: private`.

### Citizen Endpoints
- `POST /api/citizen/grievances` (`multipart/form-data`) — Required: `title`, `description`, `category`, `latitude`, `longitude`. Optional (non-blocking): `photo`, `caption`, `citizen_id`, `citizen_name`, `gps_accuracy_m`, `road_segment_id`, `side_of_road`, `gate_label`, `captured_at`. Runs **Safety (optional) → Intake → Investigation → Routing → Coordination**. Returns `201` (redacted detail payload for `CITIZEN`).
- `POST /api/citizen/grievances/{grievance_id}/confirm` (`JSON`: `{ "citizen_id": "...", "note": "..." }`) — Owner check enforced (unless `ADMINISTRATOR`). Logs citizen confirmation (`audit_logs` + `citizen_confirmed=true`). **Does NOT unlock or close the case.**
- `POST /api/citizen/grievances/{grievance_id}/dispute` (`multipart/form-data`) — Owner check enforced (unless `ADMINISTRATOR`). Required: `description` (or `caption`), optional `photo`, `latitude`, `longitude`, `gps_accuracy_m`, `side_of_road`, `gate_label`, `citizen_id`, `citizen_name`. Runs **Investigation → Verification (Omni 30B → Decision 8B + Python checks) → Escalation**. Creates immutable `disputes` row, keeps `official_lock=true`. Returns `201`.

### Department Official Endpoints
- All department mutation endpoints verify `assertCanAccessGrievance` when `users.department` is set (`ADMINISTRATOR` may act across all departments).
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
