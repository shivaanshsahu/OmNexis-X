import { neon } from '@neondatabase/serverless';
import crypto from 'node:crypto';
import { ApiHttpError } from './http.js';

let cachedUrl = null;
let cachedSql = null;
let bootstrapPromise = null;
let bootstrappedForUrl = null;

export function newUuid() {
  return crypto.randomUUID();
}

export function utcNowIso() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

const DB_URL_ENV_ORDER = [
  'DATABASE_URL',
  'POSTGRES_URL',
  'POSTGRES_PRISMA_URL',
  'DATABASE_URL_UNPOOLED',
  'POSTGRES_URL_NON_POOLING',
];

export function findDatabaseUrl() {
  for (const key of DB_URL_ENV_ORDER) {
    const val = (process.env[key] || '').trim();
    if (val) return { key, url: val };
  }
  return null;
}

export function getDatabaseUrl() {
  const found = findDatabaseUrl();
  if (!found) {
    throw new ApiHttpError(
      503,
      'DATABASE_NOT_CONFIGURED',
      'DATABASE_URL environment variable is not set. Connect Neon Serverless Postgres in Vercel Environment Variables.',
    );
  }
  return found.url;
}

export function getSql() {
  const url = getDatabaseUrl();
  if (!cachedSql || cachedUrl !== url) {
    cachedUrl = url;
    cachedSql = neon(url);
    bootstrappedForUrl = null;
    bootstrapPromise = null;
  }
  return cachedSql;
}

const BOOTSTRAP_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    display_name TEXT,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'CITIZEN',
    department TEXT,
    ward TEXT,
    phone TEXT,
    state TEXT,
    district TEXT,
    city TEXT,
    municipal_authority TEXT,
    ward_number TEXT,
    ward_name TEXT,
    residential_address TEXT,
    pin_code TEXT,
    auth_provider TEXT NOT NULL DEFAULT 'test_email',
    email_verified BOOLEAN NOT NULL DEFAULT TRUE,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    created_at TEXT NOT NULL,
    last_login_at TEXT
  )`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name TEXT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS state TEXT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS district TEXT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS city TEXT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS municipal_authority TEXT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS ward_number TEXT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS ward_name TEXT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS residential_address TEXT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS pin_code TEXT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_provider TEXT NOT NULL DEFAULT 'test_email'`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT TRUE`,
  `CREATE INDEX IF NOT EXISTS idx_users_role ON users(role)`,
  `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,

  `CREATE TABLE IF NOT EXISTS grievances (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'OPEN',
    department TEXT NOT NULL DEFAULT 'general_civic',
    dept_ack_status TEXT NOT NULL DEFAULT 'PENDING_ACK',
    routing_matrix_key TEXT,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    gps_accuracy_m DOUBLE PRECISION,
    location_label TEXT,
    road_segment_id TEXT,
    side_of_road TEXT NOT NULL DEFAULT 'UNCERTAIN',
    gate_label TEXT,
    parent_grievance_id TEXT REFERENCES grievances(id) ON DELETE SET NULL,
    embedding_json JSONB,
    priority TEXT NOT NULL DEFAULT 'MEDIUM',
    citizen_id TEXT,
    citizen_name TEXT,
    contact_email TEXT,
    contact_phone TEXT,
    estimated_next_update TEXT,
    due_at TEXT,
    official_lock BOOLEAN NOT NULL DEFAULT TRUE,
    needs_admin_review BOOLEAN NOT NULL DEFAULT FALSE,
    escalation_level INTEGER NOT NULL DEFAULT 0,
    citizen_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    revision_count INTEGER NOT NULL DEFAULT 0,
    confidence_score DOUBLE PRECISION,
    last_agent_name TEXT,
    current_conclusion TEXT,
    uncertainty_note TEXT,
    official_decision_by TEXT,
    official_decision_role TEXT,
    official_decision_at TEXT,
    official_decision_note TEXT,
    ai_analysis JSONB NOT NULL DEFAULT '{}'::jsonb,
    agent_actions JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `ALTER TABLE grievances ADD COLUMN IF NOT EXISTS ai_analysis JSONB NOT NULL DEFAULT '{}'::jsonb`,
  `ALTER TABLE grievances ADD COLUMN IF NOT EXISTS agent_actions JSONB NOT NULL DEFAULT '[]'::jsonb`,
  `CREATE INDEX IF NOT EXISTS idx_grievances_status ON grievances(status)`,
  `CREATE INDEX IF NOT EXISTS idx_grievances_department ON grievances(department)`,
  `CREATE INDEX IF NOT EXISTS idx_grievances_needs_review ON grievances(needs_admin_review)`,
  `CREATE INDEX IF NOT EXISTS idx_grievances_citizen_id ON grievances(citizen_id)`,
  `CREATE INDEX IF NOT EXISTS idx_grievances_road_segment ON grievances(road_segment_id)`,

  `CREATE TABLE IF NOT EXISTS complaints (
    id TEXT PRIMARY KEY,
    user_email TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'other_civic',
    description TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ASSIGNED',
    department TEXT NOT NULL DEFAULT 'general_civic',
    ai_analysis JSONB NOT NULL DEFAULT '{}'::jsonb,
    agent_actions JSONB NOT NULL DEFAULT '[]'::jsonb,
    grievance_id TEXT REFERENCES grievances(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_complaints_user_email ON complaints(user_email)`,
  `CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status)`,

  `CREATE TABLE IF NOT EXISTS evidence_uploads (
    id TEXT PRIMARY KEY,
    grievance_id TEXT NOT NULL REFERENCES grievances(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    uploader_id TEXT NOT NULL,
    uploader_name TEXT NOT NULL,
    uploader_role TEXT NOT NULL,
    file_path TEXT NOT NULL,
    storage_url TEXT,
    media_type TEXT,
    data_url TEXT,
    mime_type TEXT NOT NULL,
    caption TEXT NOT NULL DEFAULT '',
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    gps_accuracy_m DOUBLE PRECISION,
    side_of_road TEXT NOT NULL DEFAULT 'UNCERTAIN',
    gate_label TEXT,
    captured_at TEXT NOT NULL,
    uploaded_at TEXT NOT NULL,
    analysis_model_id TEXT,
    ai_analysis_json JSONB,
    raw_reasoning_excerpt TEXT
  )`,
  `ALTER TABLE evidence_uploads ADD COLUMN IF NOT EXISTS storage_url TEXT`,
  `ALTER TABLE evidence_uploads ADD COLUMN IF NOT EXISTS media_type TEXT`,
  `ALTER TABLE evidence_uploads ADD COLUMN IF NOT EXISTS data_url TEXT`,
  `CREATE INDEX IF NOT EXISTS idx_evidence_grievance_id ON evidence_uploads(grievance_id)`,

  `CREATE TABLE IF NOT EXISTS disputes (
    id TEXT PRIMARY KEY,
    grievance_id TEXT NOT NULL REFERENCES grievances(id) ON DELETE CASCADE,
    trigger_evidence_id TEXT REFERENCES evidence_uploads(id) ON DELETE SET NULL,
    related_grievance_id TEXT REFERENCES grievances(id) ON DELETE SET NULL,
    triggered_by_role TEXT NOT NULL,
    escalated_by_agent TEXT NOT NULL,
    dispute_type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'OPEN',
    summary TEXT NOT NULL,
    geo_comparison_json JSONB,
    visual_comparison_json JSONB,
    previous_conclusion TEXT,
    revised_conclusion TEXT,
    uncertainty_statement TEXT,
    created_at TEXT NOT NULL,
    resolved_at TEXT,
    resolved_by_official TEXT,
    official_rationale TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_disputes_grievance_id ON disputes(grievance_id)`,
  `CREATE INDEX IF NOT EXISTS idx_disputes_status ON disputes(status)`,

  `CREATE TABLE IF NOT EXISTS agent_traces (
    id TEXT PRIMARY KEY,
    grievance_id TEXT NOT NULL REFERENCES grievances(id) ON DELETE CASCADE,
    run_id TEXT NOT NULL,
    seq INTEGER NOT NULL,
    phase TEXT NOT NULL,
    agent_name TEXT NOT NULL,
    model_id TEXT,
    endpoint_type TEXT NOT NULL,
    key_alias TEXT NOT NULL,
    tool_calls_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    confidence_score DOUBLE PRECISION,
    uncertainty_note TEXT,
    fallback_used BOOLEAN NOT NULL DEFAULT FALSE,
    summary TEXT NOT NULL,
    payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    latency_ms INTEGER,
    retry_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    UNIQUE(run_id, seq)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_traces_grievance_id ON agent_traces(grievance_id)`,
  `CREATE INDEX IF NOT EXISTS idx_traces_run_id ON agent_traces(run_id)`,

  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    grievance_id TEXT NOT NULL REFERENCES grievances(id) ON DELETE CASCADE,
    actor_id TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    from_status TEXT,
    to_status TEXT,
    rationale TEXT,
    metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_audit_grievance_id ON audit_logs(grievance_id)`,

  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    recipient_role TEXT NOT NULL,
    recipient_user_id TEXT,
    grievance_id TEXT REFERENCES grievances(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'info',
    read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_notifications_role ON notifications(recipient_role)`,
  `CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(recipient_user_id)`,
];

export async function ensureSchema() {
  const url = getDatabaseUrl();
  if (bootstrappedForUrl === url) return getSql();

  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      const sql = getSql();
      for (const stmt of BOOTSTRAP_STATEMENTS) {
        await sql.query(stmt, []);
      }
      bootstrappedForUrl = url;
      return sql;
    })().catch((err) => {
      bootstrapPromise = null;
      throw err;
    });
  }

  return bootstrapPromise;
}

/**
 * Convenience query helper: auto-bootstraps schema once per cold start,
 * then executes a parameterized PostgreSQL query via Neon HTTP driver.
 */
export async function dbQuery(text, params = []) {
  const sql = await ensureSchema();
  return sql.query(text, params);
}

/**
 * Testing seam: resets bootstrap cache (only used by automated test scripts).
 */
export function _setCustomSqlForTesting(mockSql, urlTag = 'mock://test') {
  cachedSql = mockSql;
  cachedUrl = urlTag;
  bootstrappedForUrl = urlTag;
  bootstrapPromise = null;
}
