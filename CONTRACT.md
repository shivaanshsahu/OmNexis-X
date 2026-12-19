# CivicResolve (GOV-01) — API, Data & Trace Contract

Single source of truth between `/backend` (FastAPI + SQLite) and `/frontend` (React/Vite or Next.js + Leaflet). Update this document before changing schemas or endpoints.

## 1. Conventions & Environment

- **Base URL:** `http://localhost:8000/api` (frontend env: `VITE_API_BASE_URL` or `NEXT_PUBLIC_API_BASE_URL`).
- **Database:** Local SQLite file (`DATABASE_URL` or `SQLITE_PATH`, default `backend/data/civicresolve.db`). Startup must execute:
  - `PRAGMA foreign_keys = ON;`
  - `PRAGMA journal_mode = WAL;`
- **Uploads:** Local directory (`UPLOADS_DIR`, default `backend/data/uploads/`). Filenames stored as UUIDs; served safely via `/api/evidence/{evidence_id}/file`.
- **AI Config:** `GEMINI_API_KEY` (required for live calls; never returned by any endpoint), `GEMINI_MODEL=gemini-3.8-flash`. Retry policy: automatic jittered exponential backoff on HTTP `429` (up to 4 retries).
- **IDs & Timestamps:** UUIDv4 strings (`TEXT`), ISO-8601 UTC (`YYYY-MM-DDTHH:MM:SSZ`).
- **Standard Error Envelope:**
  ```json
  {
    "error": {
      "code": "OFFICIAL_LOCK_ACTIVE",
      "message": "Disputed cases cannot be closed without explicit official sign-off.",
      "details": {}
    }
  }
  ```

---

## 2. Enumerations

- `GrievanceStatus`: `OPEN` | `ASSIGNED` | `IN_PROGRESS` | `PENDING_VERIFICATION` | `PARTIALLY_RESOLVED` | `DISPUTED` | `VERIFIED_RESOLVED` | `CLOSED`
- `Department`: `stormwater_drainage` | `roads_pwd` | `sanitation` | `water_supply` | `street_lighting` | `school_zone_safety` | `general_civic`
- `SideOfRoad`: `SIDE_A` | `SIDE_B` | `NORTH` | `SOUTH` | `EAST` | `WEST` | `UNCERTAIN`
- `GeoRelation`: `SAME_SPOT` | `SAME_SIDE` | `OPPOSITE_SIDE` | `DISTANT` | `UNCERTAIN`
- `EvidenceRole`: `RESIDENT_INITIAL` | `DEPT_COMPLETION` | `RESIDENT_DISPUTE` | `OFFICIAL_INSPECTION`
- `DisputeType`: `OPPOSITE_SIDE_UNRESOLVED` | `PARTIAL_RESOLUTION` | `EVIDENCE_CONTRADICTION` | `WRONG_DEPARTMENT` | `DUPLICATE_REJECTED` | `MANUAL_ESCALATION`
- `DisputeStatus`: `OPEN` | `UNDER_OFFICIAL_REVIEW` | `UPHELD_REOPENED` | `UPHELD_SPLIT_SCOPE` | `DISMISSED_BY_OFFICIAL`
- `OfficialAction`: `APPROVE_CLOSE` | `MARK_PARTIAL` | `REOPEN` | `SPLIT_NEW_CASE` | `REASSIGN_DEPT` | `DISMISS_DISPUTE`
- `TracePhase`: `PLAN` | `TOOL_CALL` | `TOOL_RESULT` | `UNCERTAINTY` | `DECISION`

---

## 3. Deterministic State Transition Matrix

Enforced by Python `state_machine` and `official_lock`.

| From Status | Allowed Actor | To Status | Rule |
|---|---|---|---|
| `OPEN` | `agent` | `ASSIGNED` | Deterministic `department_router` assigns primary dept |
| `ASSIGNED` | `dept` / `human:official` | `IN_PROGRESS` | Work acknowledged |
| `ASSIGNED` / `IN_PROGRESS` | `agent` (on `DEPT_COMPLETION`) | `PENDING_VERIFICATION` | Never auto-`CLOSED`; `official_lock` remains `1` |
| `PENDING_VERIFICATION` | `agent` (on `RESIDENT_DISPUTE` / contradiction) | `DISPUTED` or `PARTIALLY_RESOLVED` | Opens immutable `disputes` row; `official_lock = 1` |
| `PENDING_VERIFICATION` | `agent` (no contradiction, no open dispute) | `PENDING_VERIFICATION` | Still requires `human:official` sign-off to close |
| `DISPUTED` / `PARTIALLY_RESOLVED` | `human:official` | `IN_PROGRESS` / `PARTIALLY_RESOLVED` / `VERIFIED_RESOLVED` / `CLOSED` | Requires `official_id`, `official_role`, `rationale`; `CLOSED` on open dispute requires `override_dispute_warning: true` |
| `PENDING_VERIFICATION` / `VERIFIED_RESOLVED` | `human:official` | `CLOSED` | Explicit `APPROVE_CLOSE` with `rationale` unlocks and closes |
| `CLOSED` | `human:official` | `OPEN` / `IN_PROGRESS` | Explicit `REOPEN` only |

> **Hard Red Line:** `agent` may **never** transition any grievance to `CLOSED`, nor override a `human:official` decision, nor delete/mutate prior `disputes` conclusions.

---

## 4. SQLite Schema (4 Tables)

```sql
CREATE TABLE IF NOT EXISTS grievances (
    id                      TEXT PRIMARY KEY,
    title                   TEXT NOT NULL,
    description             TEXT NOT NULL,
    category                TEXT NOT NULL,
    status                  TEXT NOT NULL DEFAULT 'OPEN',
    department              TEXT NOT NULL DEFAULT 'general_civic',
    routing_matrix_key      TEXT,
    latitude                REAL NOT NULL,
    longitude               REAL NOT NULL,
    gps_accuracy_m          REAL,
    road_segment_id         TEXT,
    side_of_road            TEXT NOT NULL DEFAULT 'UNCERTAIN',
    gate_label              TEXT,
    parent_grievance_id     TEXT REFERENCES grievances(id),
    official_lock           INTEGER NOT NULL DEFAULT 1,
    revision_count          INTEGER NOT NULL DEFAULT 0,
    confidence_score        REAL,
    current_conclusion      TEXT,
    uncertainty_note        TEXT,
    official_decision_by    TEXT,
    official_decision_role  TEXT,
    official_decision_at    TEXT,
    official_decision_note  TEXT,
    created_at              TEXT NOT NULL,
    updated_at              TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_grievances_status ON grievances(status);
CREATE INDEX IF NOT EXISTS idx_grievances_department ON grievances(department);
CREATE INDEX IF NOT EXISTS idx_grievances_road_segment ON grievances(road_segment_id);

CREATE TABLE IF NOT EXISTS evidence_uploads (
    id                TEXT PRIMARY KEY,
    grievance_id      TEXT NOT NULL REFERENCES grievances(id) ON DELETE CASCADE,
    role              TEXT NOT NULL,
    uploader_name     TEXT,
    uploader_role     TEXT NOT NULL,
    file_path         TEXT,
    mime_type         TEXT,
    caption           TEXT,
    latitude          REAL,
    longitude         REAL,
    gps_accuracy_m    REAL,
    side_of_road      TEXT NOT NULL DEFAULT 'UNCERTAIN',
    gate_label        TEXT,
    captured_at       TEXT,
    uploaded_at       TEXT NOT NULL,
    ai_analysis_json  TEXT
);

CREATE INDEX IF NOT EXISTS idx_evidence_grievance ON evidence_uploads(grievance_id, uploaded_at);

CREATE TABLE IF NOT EXISTS disputes (
    id                      TEXT PRIMARY KEY,
    grievance_id            TEXT NOT NULL REFERENCES grievances(id) ON DELETE CASCADE,
    trigger_evidence_id     TEXT REFERENCES evidence_uploads(id),
    related_grievance_id    TEXT REFERENCES grievances(id),
    dispute_type            TEXT NOT NULL,
    status                  TEXT NOT NULL DEFAULT 'OPEN',
    summary                 TEXT NOT NULL,
    geo_comparison_json     TEXT,
    visual_comparison_json  TEXT,
    previous_conclusion     TEXT,
    revised_conclusion      TEXT NOT NULL,
    uncertainty_statement   TEXT NOT NULL,
    created_at              TEXT NOT NULL,
    resolved_at             TEXT,
    resolved_by_official    TEXT,
    official_rationale      TEXT
);

CREATE INDEX IF NOT EXISTS idx_disputes_grievance ON disputes(grievance_id, status);

CREATE TABLE IF NOT EXISTS agent_traces (
    id            TEXT PRIMARY KEY,
    grievance_id  TEXT NOT NULL REFERENCES grievances(id) ON DELETE CASCADE,
    run_id        TEXT NOT NULL,
    seq           INTEGER NOT NULL,
    phase         TEXT NOT NULL,
    actor         TEXT NOT NULL,
    summary       TEXT NOT NULL,
    payload_json  TEXT,
    latency_ms    INTEGER,
    model_name    TEXT,
    retry_count   INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT NOT NULL,
    UNIQUE(run_id, seq)
);

CREATE INDEX IF NOT EXISTS idx_traces_grievance_run ON agent_traces(grievance_id, run_id, seq);
```

---

## 5. REST API Endpoints

### `GET /api/health`
Returns service, SQLite, and Gemini configuration readiness (never returns secrets).
```json
{
  "status": "ok",
  "database": "connected",
  "gemini_configured": true,
  "gemini_model": "gemini-3.8-flash",
  "version": "0.1.0"
}
```

### `GET /api/grievances`
Query params (all optional): `status`, `department`, `has_open_dispute` (`true`/`false`), `search`.
```json
{
  "items": [
    {
      "id": "uuid",
      "title": "Standing water near school entrance",
      "category": "drainage_waterlogging",
      "status": "DISPUTED",
      "department": "stormwater_drainage",
      "latitude": 12.9716,
      "longitude": 77.5946,
      "side_of_road": "NORTH",
      "gate_label": null,
      "official_lock": true,
      "open_dispute_count": 1,
      "evidence_count": 3,
      "revision_count": 2,
      "confidence_score": 0.62,
      "uncertainty_note": "Opposite-side gate waterlogging confirmed visually; drain interconnection unverified.",
      "updated_at": "2026-12-19T07:15:00Z"
    }
  ],
  "total": 1
}
```

### `POST /api/grievances`
Content-Type: `multipart/form-data`
- **Required:** `title`, `description`, `category`, `latitude`, `longitude`
- **Optional (non-blocking if missing):** `photo` (image file), `caption`, `uploader_name`, `gps_accuracy_m`, `road_segment_id`, `side_of_road`, `gate_label`, `captured_at`
- **Behavior:** Inserts grievance + optional `RESIDENT_INITIAL` evidence, executes real agent intake pipeline (`department_router` + `duplicate_guard` + Gemini analysis if photo/text requires it), emits trace events, transitions `OPEN -> ASSIGNED` without over-blocking missing non-critical fields.
- **Response `201 Created`:** `{ "grievance": {...}, "evidence": {...}|null, "run_id": "uuid", "traces": [...] }`

### `GET /api/grievances/{grievance_id}`
Returns full case record:
```json
{
  "grievance": { "...": "full grievances row (official_lock as boolean)" },
  "evidence_uploads": [ { "...": "parsed ai_analysis object + file_url" } ],
  "disputes": [ { "...": "parsed geo_comparison & visual_comparison objects" } ],
  "agent_traces": [ { "...": "ordered by created_at, seq" } ],
  "road_reference": {
    "road_segment_id": "school-rd-01",
    "centerline": [[12.97160, 77.59430], [12.97160, 77.59490]]
  },
  "allowed_official_actions": ["MARK_PARTIAL", "REOPEN", "SPLIT_NEW_CASE", "REASSIGN_DEPT", "DISMISS_DISPUTE", "APPROVE_CLOSE"]
}
```

### `POST /api/grievances/{grievance_id}/evidence`
Content-Type: `multipart/form-data`
- **Required:** `role` (`DEPT_COMPLETION` | `RESIDENT_DISPUTE` | `OFFICIAL_INSPECTION`), `uploader_role`
- **Optional:** `photo` (image file), `caption`, `uploader_name`, `latitude`, `longitude`, `gps_accuracy_m`, `side_of_road`, `gate_label`, `captured_at`
- **Behavior:** Persists evidence, runs live hybrid verification (`geo_check`, `duplicate_guard`, Gemini multimodal photo comparison, conclusion revision, `disputes` creation if unresolved/contradictory, `state_machine` transition). Never auto-`CLOSED`.
- **Response `201 Created`:**
```json
{
  "grievance": { "...": "updated grievance" },
  "evidence": { "...": "created evidence_upload with file_url & ai_analysis" },
  "dispute_created": { "...": "created disputes row or null" },
  "run_id": "uuid",
  "traces": [ "..." ]
}
```

### `POST /api/grievances/{grievance_id}/analyze`
Optional JSON body: `{ "reason": "Manual re-evaluation" }`.
Re-runs live agent evaluation across all uploaded evidence for the case. Returns `{ "grievance": {...}, "run_id": "uuid", "traces": [...] }`.

### `GET /api/grievances/{grievance_id}/traces`
Optional query param: `run_id`. Returns `{ "grievance_id": "uuid", "items": [...] }` ordered by `created_at ASC, seq ASC`.

### `GET /api/grievances/{grievance_id}/disputes`
Returns `{ "grievance_id": "uuid", "items": [...] }` preserving full immutable dispute history.

### `POST /api/grievances/{grievance_id}/official-decision`
Authorised municipal official sign-off endpoint. Enforces `official_lock`.
- **Request JSON:**
  ```json
  {
    "official_id": "off-ward-12",
    "official_role": "Assistant Engineer",
    "action": "SPLIT_NEW_CASE",
    "rationale": "North Gate drain cleared; opening linked case for South Gate waterlogging.",
    "target_department": null,
    "split_evidence_id": "uuid-of-south-gate-photo",
    "override_dispute_warning": false
  }
  ```
- **Validation & Lock Errors:**
  - `403 Forbidden` (`UNAUTHORIZED_OFFICIAL`): Missing `official_id`, `official_role`, or empty `rationale`.
  - `409 Conflict` (`DISPUTE_OVERRIDE_REQUIRED`): `action == "APPROVE_CLOSE"` while open dispute exists and `override_dispute_warning != true`.
  - `409 Conflict` (`INVALID_STATE_TRANSITION`): Disallowed by `state_machine`.
- **Response `200 OK`:**
  ```json
  {
    "grievance": { "...": "updated primary grievance" },
    "split_grievance": { "...": "newly linked grievance if SPLIT_NEW_CASE, else null" },
    "updated_dispute": { "...": "updated dispute status, rationale preserved" },
    "run_id": "uuid",
    "traces": [ "..." ]
  }
  ```

### `GET /api/evidence/{evidence_id}/file`
Streams the uploaded image file with its validated `Content-Type`. Rejects any path outside `UPLOADS_DIR` (`400`/`404`).

---

## 6. Structured Trace Event Schema

Every step of every agent run emits an immutable `agent_traces` record following **`PLAN -> TOOL_CALL -> TOOL_RESULT -> UNCERTAINTY -> DECISION`**:

```json
{
  "id": "uuid",
  "grievance_id": "uuid",
  "run_id": "uuid",
  "seq": 2,
  "phase": "TOOL_RESULT",
  "actor": "tool:geo_check",
  "summary": "Distance 31.4m; opposite side of road centerline (NORTH vs SOUTH).",
  "payload": {
    "distance_m": 31.4,
    "gps_accuracy_combined_m": 10.0,
    "road_segment_id": "school-rd-01",
    "previous_side": "NORTH",
    "new_side": "SOUTH",
    "relation": "OPPOSITE_SIDE"
  },
  "latency_ms": 2,
  "model_name": null,
  "retry_count": 0,
  "created_at": "2026-12-19T07:14:58Z"
}
```

Standard `actor` values:
- `agent:gemini-3.8-flash`
- `tool:geo_check`
- `tool:department_router`
- `tool:duplicate_guard`
- `tool:vision_compare`
- `tool:state_machine`
- `tool:official_lock`
- `human:official`
