import {
  assertCanAccessGrievance,
  clearSessionCookie,
  createAccessToken,
  getCurrentUser,
  getOptionalUser,
  isStaffRole,
  normalizeRole,
  requireRoles,
  serializeUser,
  setSessionCookie,
  upsertUserByEmail,
} from './_lib/auth.js';
import { isBlobConfigured, storeEvidenceFile } from './_lib/blob.js';
import { getKeyReadiness, getNvidiaConfig } from './_lib/config.js';
import { dbQuery, ensureSchema, findDatabaseUrl, newUuid, utcNowIso } from './_lib/db.js';
import {
  VALID_DEPARTMENTS,
  appendAuditLog,
  enforceOfficialLock,
  geoCheck,
  pushNotification,
  validateTransition,
} from './_lib/guards.js';
import {
  ApiHttpError,
  cleanText,
  getFirstFile,
  getPathname,
  getQueryParams,
  handleHandlerError,
  handleOptions,
  parseJsonBody,
  parseMultipartOrJson,
  sendJson,
  toNullableBoolean,
  toNullableNumber,
} from './_lib/http.js';
import {
  computeLiveStatistics,
  runAutoEscalationSweep,
  runDraftCitizenUpdate,
  runEscalationPipeline,
  runExecutiveBriefing,
  runIntakePipeline,
  runVerificationPipeline,
} from './_lib/pipeline.js';
import {
  buildGrievanceDetail,
  serializeAudit,
  serializeDisputeForRole,
  serializeGrievanceForRole,
  serializeNotification,
  serializeTrace,
  syncComplaintFromGrievance,
} from './_lib/serializers.js';
import loginHandler from './login.js';
import complaintsHandler from './complaints.js';
import agentsHandler from './agents.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

const VALID_ADMIN_ACTIONS = new Set([
  'ACCEPT_REQUEST',
  'APPROVE_CLOSE',
  'REQUEST_MORE_EVIDENCE',
  'MARK_PARTIAL',
  'REOPEN',
  'SPLIT_NEW_CASE',
  'REASSIGN_DEPT',
  'DISMISS_DISPUTE',
]);

async function handleHealth(req, res) {
  let dbOk = false;
  let dbError = null;
  const dbSource = findDatabaseUrl();
  if (dbSource) {
    try {
      await ensureSchema();
      dbOk = true;
    } catch (err) {
      dbError = err instanceof Error ? err.message : 'Database connection failed';
    }
  } else {
    dbError = 'DATABASE_URL not configured';
  }

  let viewer = null;
  if (dbOk) {
    try {
      viewer = await getOptionalUser(req);
    } catch {
      viewer = null;
    }
  }
  const showStaffTelemetry = isStaffRole(viewer?.role);
  const cfg = getNvidiaConfig();

  return sendJson(res, 200, {
    status: 'ok',
    database_dialect: 'postgresql',
    db_backend: dbOk ? 'neon_postgres' : 'unconfigured',
    database_ready: dbOk,
    ...(showStaffTelemetry && dbSource ? { database_env_source: dbSource.key } : {}),
    ...(showStaffTelemetry && dbError ? { database_note: dbError } : {}),
    storage_backend: isBlobConfigured() ? 'vercel_blob' : 'postgres_inline_fallback',
    vercel_blob_configured: isBlobConfigured(),
    max_image_upload_mb: 4,
    max_video_upload_mb: 4,
    ...(showStaffTelemetry
      ? {
          nvidia_keys_configured: getKeyReadiness(),
          models: cfg.models,
        }
      : {}),
  });
}

async function listGrievancesWithCounts(qs, user) {
  const clauses = [];
  const params = [];

  if (user.role === 'CITIZEN') {
    const emailLower = String(user.email || '').trim().toLowerCase();
    params.push(user.id, emailLower);
    clauses.push(`(g.citizen_id = $${params.length - 1} OR LOWER(COALESCE(g.contact_email, '')) = $${params.length})`);
  } else if (user.role === 'DEPARTMENT_OFFICIAL') {
    const assignedDept = String(user.department || '').trim();
    if (assignedDept) {
      if (qs.department && qs.department.trim() && qs.department.trim() !== assignedDept) {
        throw new ApiHttpError(
          403,
          'FORBIDDEN',
          `Your account is scoped to department "${assignedDept}".`,
        );
      }
      params.push(assignedDept);
      clauses.push(`g.department = $${params.length}`);
    } else if (qs.department && qs.department.trim()) {
      params.push(qs.department.trim());
      clauses.push(`g.department = $${params.length}`);
    }
  } else if (qs.department && qs.department.trim()) {
    params.push(qs.department.trim());
    clauses.push(`g.department = $${params.length}`);
  }

  if (qs.status && qs.status.trim()) {
    params.push(qs.status.trim().toUpperCase());
    clauses.push(`g.status = $${params.length}`);
  }
  if (qs.dept_ack_status && qs.dept_ack_status.trim()) {
    params.push(qs.dept_ack_status.trim().toUpperCase());
    clauses.push(`g.dept_ack_status = $${params.length}`);
  }
  const needsReview = toNullableBoolean(qs.needs_admin_review);
  if (needsReview !== null) {
    params.push(needsReview);
    clauses.push(`g.needs_admin_review = $${params.length}`);
  }
  if (qs.search && qs.search.trim()) {
    params.push(`%${qs.search.trim()}%`);
    const idx = params.length;
    clauses.push(
      `(g.id ILIKE $${idx} OR g.title ILIKE $${idx} OR g.description ILIKE $${idx} OR COALESCE(g.location_label,'') ILIKE $${idx} OR COALESCE(g.gate_label,'') ILIKE $${idx} OR g.department ILIKE $${idx})`,
    );
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = await dbQuery(
    `SELECT g.*,
       EXISTS (
         SELECT 1 FROM disputes d
         WHERE d.grievance_id = g.id AND d.status IN ('OPEN', 'UNDER_ADMIN_REVIEW')
       ) AS has_open_dispute,
       (SELECT COUNT(*)::int FROM evidence_uploads e WHERE e.grievance_id = g.id) AS evidence_count,
       (SELECT COUNT(*)::int FROM disputes d WHERE d.grievance_id = g.id) AS dispute_count
     FROM grievances g
     ${whereSql}
     ORDER BY g.updated_at DESC
     LIMIT 250`,
    params,
  );

  let serialized = rows.map((r) => serializeGrievanceForRole(r, user.role));
  const hasOpenFilter = toNullableBoolean(qs.has_open_dispute);
  if (hasOpenFilter !== null) {
    serialized = serialized.filter((r) => Boolean(r.has_open_dispute) === hasOpenFilter);
  }
  return serialized;
}

/**
 * Unified catch-all router for CivicResolve REST API (keeps total Vercel Hobby functions = 4).
 */
export default async function handler(req, res) {
  if (handleOptions(req, res)) return;

  try {
    const pathname = getPathname(req);
    const method = (req.method || 'GET').toUpperCase();
    const qs = getQueryParams(req);

    // Delegate aliases if invoked directly in local tooling or catch-all
    if (pathname === '/api/login') return loginHandler(req, res);
    if (pathname === '/api/complaints') return complaintsHandler(req, res);
    if (pathname === '/api/agents') return agentsHandler(req, res);

    // ------------------------------------------------------------------
    // System & Health
    // ------------------------------------------------------------------
    if (pathname === '/api/health' && method === 'GET') {
      return await handleHealth(req, res);
    }

    // ------------------------------------------------------------------
    // Auth (Passwordless test-run email + role picker)
    // ------------------------------------------------------------------
    if (pathname === '/api/auth/login' && method === 'POST') {
      const body = await parseJsonBody(req);
      const userRow = await upsertUserByEmail({
        email: body.email || body.identifier,
        displayName: body.display_name || body.full_name || body.name || null,
        role: body.role,
      });
      const token = createAccessToken(userRow);
      setSessionCookie(req, res, token);
      return sendJson(res, 200, {
        access_token: token,
        token_type: 'bearer',
        user: serializeUser(userRow),
      });
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      clearSessionCookie(req, res);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/auth/me' && method === 'GET') {
      const user = await getCurrentUser(req);
      return sendJson(res, 200, { user: serializeUser(user) });
    }

    if (pathname === '/api/auth/me' && method === 'PATCH') {
      const user = await getCurrentUser(req);
      const body = await parseJsonBody(req);
      const fullName = cleanText(body.full_name || body.display_name, 120) || user.full_name;
      const updated = await dbQuery(
        `UPDATE users
         SET full_name = $1,
             display_name = $1,
             phone = COALESCE($2, phone),
             ward = COALESCE($3, ward),
             state = COALESCE($4, state),
             district = COALESCE($5, district),
             city = COALESCE($6, city),
             municipal_authority = COALESCE($7, municipal_authority),
             ward_number = COALESCE($8, ward_number),
             ward_name = COALESCE($9, ward_name),
             residential_address = COALESCE($10, residential_address),
             pin_code = COALESCE($11, pin_code)
         WHERE id = $12
         RETURNING *`,
        [
          fullName,
          body.phone !== undefined ? cleanText(body.phone, 40) : null,
          body.ward !== undefined ? cleanText(body.ward, 80) : null,
          body.state !== undefined ? cleanText(body.state, 80) : null,
          body.district !== undefined ? cleanText(body.district, 80) : null,
          body.city !== undefined ? cleanText(body.city, 80) : null,
          body.municipal_authority !== undefined ? cleanText(body.municipal_authority, 160) : null,
          body.ward_number !== undefined ? cleanText(body.ward_number, 40) : null,
          body.ward_name !== undefined ? cleanText(body.ward_name, 120) : null,
          body.residential_address !== undefined ? cleanText(body.residential_address, 300) : null,
          body.pin_code !== undefined ? cleanText(body.pin_code, 20) : null,
          user.id,
        ],
      );
      return sendJson(res, 200, { user: serializeUser(updated[0]) });
    }

    // ------------------------------------------------------------------
    // Notifications
    // ------------------------------------------------------------------
    if (pathname === '/api/notifications' && method === 'GET') {
      const user = await getCurrentUser(req);
      const rows = await dbQuery(
        `SELECT * FROM notifications
         WHERE recipient_user_id = $1
            OR (recipient_user_id IS NULL AND recipient_role = $2)
         ORDER BY created_at DESC
         LIMIT 60`,
        [user.id, user.role],
      );
      return sendJson(res, 200, rows.map(serializeNotification));
    }

    if (pathname === '/api/notifications/read-all' && method === 'POST') {
      const user = await getCurrentUser(req);
      const rows = await dbQuery(
        `UPDATE notifications
         SET read = TRUE
         WHERE (recipient_user_id = $1 OR (recipient_user_id IS NULL AND recipient_role = $2))
           AND read = FALSE
         RETURNING id`,
        [user.id, user.role],
      );
      return sendJson(res, 200, { updated: rows.length });
    }

    let match = pathname.match(/^\/api\/notifications\/([^/]+)\/read$/);
    if (match && method === 'POST') {
      const user = await getCurrentUser(req);
      const notifId = decodeURIComponent(match[1]);
      const found = await dbQuery(`SELECT * FROM notifications WHERE id = $1 LIMIT 1`, [notifId]);
      if (found.length === 0) {
        throw new ApiHttpError(404, 'NOT_FOUND', 'Notification not found.');
      }
      const n = found[0];
      const canModify =
        user.role === 'ADMINISTRATOR' ||
        (n.recipient_user_id
          ? n.recipient_user_id === user.id
          : n.recipient_role === user.role);
      if (!canModify) {
        throw new ApiHttpError(403, 'FORBIDDEN', 'Not authorised to modify this notification.');
      }
      const updated = await dbQuery(
        `UPDATE notifications SET read = TRUE WHERE id = $1 RETURNING *`,
        [notifId],
      );
      return sendJson(res, 200, serializeNotification(updated[0]));
    }

    // ------------------------------------------------------------------
    // Users (Admin only — passwordless test-run accounts)
    // ------------------------------------------------------------------
    if (pathname === '/api/users' && method === 'GET') {
      await requireRoles(req, ['ADMINISTRATOR']);
      const rows = await dbQuery(`SELECT * FROM users ORDER BY created_at DESC LIMIT 300`);
      return sendJson(res, 200, rows.map(serializeUser));
    }

    if (pathname === '/api/users' && method === 'POST') {
      await requireRoles(req, ['ADMINISTRATOR']);
      const body = await parseJsonBody(req);
      const rawEmail = body.email || (body.username ? `${cleanText(body.username, 60)}@civicresolve.local` : '');
      const userRow = await upsertUserByEmail({
        email: rawEmail,
        displayName: cleanText(body.full_name || body.display_name, 120) || null,
        role: normalizeRole(body.role || 'CITIZEN'),
        department: cleanText(body.department, 60) || null,
        ward: cleanText(body.ward, 80) || null,
        phone: cleanText(body.phone, 40) || null,
      });
      return sendJson(res, 201, serializeUser(userRow));
    }

    match = pathname.match(/^\/api\/users\/([^/]+)$/);
    if (match && method === 'PATCH') {
      await requireRoles(req, ['ADMINISTRATOR']);
      const userId = decodeURIComponent(match[1]);
      const body = await parseJsonBody(req);
      const existing = await dbQuery(`SELECT * FROM users WHERE id = $1 LIMIT 1`, [userId]);
      if (existing.length === 0) {
        throw new ApiHttpError(404, 'NOT_FOUND', 'User not found.');
      }
      const nextStatus =
        body.status && ['ACTIVE', 'SUSPENDED'].includes(String(body.status).toUpperCase())
          ? String(body.status).toUpperCase()
          : null;
      const updated = await dbQuery(
        `UPDATE users
         SET full_name = COALESCE($1, full_name),
             display_name = COALESCE($1, display_name),
             role = COALESCE($2, role),
             department = COALESCE($3, department),
             ward = COALESCE($4, ward),
             phone = COALESCE($5, phone),
             status = COALESCE($6, status)
         WHERE id = $7
         RETURNING *`,
        [
          body.full_name ? cleanText(body.full_name, 120) : null,
          body.role ? normalizeRole(body.role) : null,
          body.department !== undefined ? cleanText(body.department, 60) || null : null,
          body.ward !== undefined ? cleanText(body.ward, 80) || null : null,
          body.phone !== undefined ? cleanText(body.phone, 40) || null : null,
          nextStatus,
          userId,
        ],
      );
      return sendJson(res, 200, serializeUser(updated[0]));
    }

    // ------------------------------------------------------------------
    // Global Telemetry Feeds
    // ------------------------------------------------------------------
    if (pathname === '/api/traces' && method === 'GET') {
      await requireRoles(req, ['ADMINISTRATOR']);
      const clauses = [];
      const params = [];
      if (qs.agent_name) {
        params.push(qs.agent_name.trim());
        clauses.push(`agent_name = $${params.length}`);
      }
      if (toNullableBoolean(qs.fallback_only) === true) {
        clauses.push(`fallback_used = TRUE`);
      }
      const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      const rows = await dbQuery(
        `SELECT * FROM agent_traces ${whereSql} ORDER BY created_at DESC, seq ASC LIMIT 250`,
        params,
      );
      return sendJson(res, 200, rows.map(serializeTrace));
    }

    if (pathname === '/api/disputes' && method === 'GET') {
      const user = await requireRoles(req, ['CITIZEN', 'DEPARTMENT_OFFICIAL', 'ADMINISTRATOR']);
      let rows;
      if (user.role === 'CITIZEN') {
        rows = await dbQuery(
          `SELECT d.*
           FROM disputes d
           INNER JOIN grievances g ON g.id = d.grievance_id
           WHERE g.citizen_id = $1 OR LOWER(COALESCE(g.contact_email, '')) = $2
           ORDER BY d.created_at DESC
           LIMIT 200`,
          [user.id, String(user.email || '').trim().toLowerCase()],
        );
      } else if (user.role === 'DEPARTMENT_OFFICIAL' && user.department) {
        rows = await dbQuery(
          `SELECT d.*
           FROM disputes d
           INNER JOIN grievances g ON g.id = d.grievance_id
           WHERE g.department = $1
           ORDER BY d.created_at DESC
           LIMIT 200`,
          [String(user.department).trim()],
        );
      } else {
        rows = await dbQuery(`SELECT * FROM disputes ORDER BY created_at DESC LIMIT 200`);
      }
      return sendJson(res, 200, rows.map((d) => serializeDisputeForRole(d, user.role)));
    }

    if (pathname === '/api/audit-logs' && method === 'GET') {
      await requireRoles(req, ['ADMINISTRATOR']);
      const rows = await dbQuery(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 300`);
      return sendJson(res, 200, rows.map(serializeAudit));
    }

    // ------------------------------------------------------------------
    // Evidence File Serving (Authenticated — Blob redirect or inline stream)
    // ------------------------------------------------------------------
    match = pathname.match(/^\/api\/evidence\/([^/]+)\/file$/);
    if (match && method === 'GET') {
      const user = await getCurrentUser(req);
      const evId = decodeURIComponent(match[1]);
      const rows = await dbQuery(
        `SELECT e.storage_url, e.data_url, e.mime_type, e.file_path,
                g.citizen_id, g.contact_email, g.department
         FROM evidence_uploads e
         INNER JOIN grievances g ON g.id = e.grievance_id
         WHERE e.id = $1
         LIMIT 1`,
        [evId],
      );
      if (rows.length === 0) {
        throw new ApiHttpError(404, 'NOT_FOUND', 'Evidence record not found.');
      }
      const ev = rows[0];
      assertCanAccessGrievance(user, ev);
      if (ev.storage_url && /^https?:\/\//i.test(ev.storage_url)) {
        res.statusCode = 302;
        res.setHeader('Location', ev.storage_url);
        res.end();
        return;
      }
      if (ev.data_url && ev.data_url.startsWith('data:')) {
        const commaIdx = ev.data_url.indexOf(',');
        const b64 = commaIdx >= 0 ? ev.data_url.slice(commaIdx + 1) : '';
        const buf = Buffer.from(b64, 'base64');
        res.statusCode = 200;
        res.setHeader('Content-Type', ev.mime_type || 'application/octet-stream');
        res.setHeader('Cache-Control', 'private, max-age=3600');
        res.end(buf);
        return;
      }
      throw new ApiHttpError(404, 'FILE_NOT_FOUND', 'Stored evidence media is unavailable.');
    }

    // ------------------------------------------------------------------
    // Shared Grievance Read Endpoints (Authenticated + Role/Owner Scoped)
    // ------------------------------------------------------------------
    if (pathname === '/api/grievances' && method === 'GET') {
      const user = await getCurrentUser(req);
      return sendJson(res, 200, await listGrievancesWithCounts(qs, user));
    }

    match = pathname.match(/^\/api\/grievances\/([^/]+)$/);
    if (match && method === 'GET') {
      const user = await getCurrentUser(req);
      const gid = decodeURIComponent(match[1]);
      const gRows = await dbQuery(`SELECT id, citizen_id, contact_email, department FROM grievances WHERE id = $1 LIMIT 1`, [gid]);
      if (gRows.length === 0) throw new ApiHttpError(404, 'NOT_FOUND', 'Grievance not found.');
      assertCanAccessGrievance(user, gRows[0]);
      return sendJson(res, 200, await buildGrievanceDetail(gid, user));
    }

    match = pathname.match(/^\/api\/grievances\/([^/]+)\/traces$/);
    if (match && method === 'GET') {
      const user = await requireRoles(req, ['DEPARTMENT_OFFICIAL', 'ADMINISTRATOR']);
      const gid = decodeURIComponent(match[1]);
      const gRows = await dbQuery(`SELECT id, citizen_id, contact_email, department FROM grievances WHERE id = $1 LIMIT 1`, [gid]);
      if (gRows.length === 0) throw new ApiHttpError(404, 'NOT_FOUND', 'Grievance not found.');
      assertCanAccessGrievance(user, gRows[0]);
      const params = [gid];
      let sql = `SELECT * FROM agent_traces WHERE grievance_id = $1`;
      if (qs.run_id) {
        params.push(qs.run_id);
        sql += ` AND run_id = $2`;
      }
      sql += ` ORDER BY created_at ASC, seq ASC`;
      const rows = await dbQuery(sql, params);
      return sendJson(res, 200, rows.map(serializeTrace));
    }

    match = pathname.match(/^\/api\/grievances\/([^/]+)\/disputes$/);
    if (match && method === 'GET') {
      const user = await getCurrentUser(req);
      const gid = decodeURIComponent(match[1]);
      const gRows = await dbQuery(`SELECT id, citizen_id, contact_email, department FROM grievances WHERE id = $1 LIMIT 1`, [gid]);
      if (gRows.length === 0) throw new ApiHttpError(404, 'NOT_FOUND', 'Grievance not found.');
      assertCanAccessGrievance(user, gRows[0]);
      const rows = await dbQuery(
        `SELECT * FROM disputes WHERE grievance_id = $1 ORDER BY created_at DESC`,
        [gid],
      );
      return sendJson(res, 200, rows.map((d) => serializeDisputeForRole(d, user.role)));
    }

    match = pathname.match(/^\/api\/grievances\/([^/]+)\/audit-logs$/);
    if (match && method === 'GET') {
      const user = await requireRoles(req, ['DEPARTMENT_OFFICIAL', 'ADMINISTRATOR']);
      const gid = decodeURIComponent(match[1]);
      const gRows = await dbQuery(`SELECT id, citizen_id, contact_email, department FROM grievances WHERE id = $1 LIMIT 1`, [gid]);
      if (gRows.length === 0) throw new ApiHttpError(404, 'NOT_FOUND', 'Grievance not found.');
      assertCanAccessGrievance(user, gRows[0]);
      const rows = await dbQuery(
        `SELECT * FROM audit_logs WHERE grievance_id = $1 ORDER BY created_at DESC`,
        [gid],
      );
      return sendJson(res, 200, rows.map(serializeAudit));
    }

    // ------------------------------------------------------------------
    // Citizen Endpoints
    // ------------------------------------------------------------------
    if (pathname === '/api/citizen/grievances' && method === 'POST') {
      const user = await requireRoles(req, ['CITIZEN', 'ADMINISTRATOR']);
      const { fields, files } = await parseMultipartOrJson(req, 4 * 1024 * 1024);

      const title = cleanText(fields.title, 200);
      const description = cleanText(fields.description, 4000);
      const category = cleanText(fields.category || 'other_civic', 80);
      const latitude = toNullableNumber(fields.latitude);
      const longitude = toNullableNumber(fields.longitude);

      if (!title || !description || latitude === null || longitude === null) {
        throw new ApiHttpError(
          400,
          'VALIDATION_ERROR',
          'Fields title, description, latitude, and longitude are required.',
        );
      }

      const gpsAccuracyM = toNullableNumber(fields.gps_accuracy_m);
      const sideOfRoad = cleanText(fields.side_of_road || 'UNCERTAIN', 20).toUpperCase();
      const gateLabel = cleanText(fields.gate_label, 80) || null;
      const priority = cleanText(fields.priority || 'MEDIUM', 20).toUpperCase();
      const locationLabel =
        cleanText(fields.location_label, 255) || `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
      const now = utcNowIso();
      const id = newUuid();

      const inserted = await dbQuery(
        `INSERT INTO grievances (
          id, title, description, category, status, department, dept_ack_status,
          latitude, longitude, gps_accuracy_m, location_label, road_segment_id,
          side_of_road, gate_label, priority, citizen_id, citizen_name,
          contact_email, contact_phone, official_lock, needs_admin_review,
          created_at, updated_at
        ) VALUES (
          $1,$2,$3,$4,'OPEN','general_civic','PENDING_ACK',
          $5,$6,$7,$8,$9,
          $10,$11,$12,$13,$14,
          $15,$16,TRUE,FALSE,
          $17,$17
        ) RETURNING *`,
        [
          id,
          title,
          description,
          category,
          latitude,
          longitude,
          gpsAccuracyM,
          locationLabel,
          cleanText(fields.road_segment_id, 80) || null,
          sideOfRoad,
          gateLabel,
          priority,
          user.id,
          user.full_name,
          user.role === 'CITIZEN' ? user.email : cleanText(fields.contact_email || user.email, 160) || null,
          cleanText(fields.contact_phone || user.phone, 40) || null,
          now,
        ],
      );
      const grievance = inserted[0];

      const initialEvRows = [];
      const primaryMedia = getFirstFile(files, ['photo', 'video', 'media']);
      if (primaryMedia) {
        const stored = await storeEvidenceFile(primaryMedia);
        const evInserted = await dbQuery(
          `INSERT INTO evidence_uploads (
            id, grievance_id, role, uploader_id, uploader_name, uploader_role,
            file_path, storage_url, media_type, data_url, mime_type, caption,
            latitude, longitude, gps_accuracy_m, side_of_road, gate_label,
            captured_at, uploaded_at
          ) VALUES (
            $1,$2,'RESIDENT_INITIAL',$3,$4,$5,
            $6,$7,$8,$9,$10,$11,
            $12,$13,$14,$15,$16,
            $17,$18
          ) RETURNING *`,
          [
            newUuid(),
            id,
            user.id,
            user.full_name,
            user.role,
            stored.filePath,
            stored.storageUrl,
            stored.mediaType,
            stored.dataUrl,
            stored.mimeType,
            cleanText(fields.caption || 'Resident live capture / initial evidence', 500),
            latitude,
            longitude,
            gpsAccuracyM,
            sideOfRoad,
            gateLabel,
            cleanText(fields.captured_at, 30) || now,
            now,
          ],
        );
        if (evInserted[0]) initialEvRows.push(evInserted[0]);
      }

      const supportDoc = getFirstFile(files, ['supporting_document']);
      if (supportDoc) {
        const storedDoc = await storeEvidenceFile(supportDoc);
        await dbQuery(
          `INSERT INTO evidence_uploads (
            id, grievance_id, role, uploader_id, uploader_name, uploader_role,
            file_path, storage_url, media_type, data_url, mime_type, caption,
            latitude, longitude, gps_accuracy_m, side_of_road, gate_label,
            captured_at, uploaded_at
          ) VALUES (
            $1,$2,'RESIDENT_INITIAL',$3,$4,$5,
            $6,$7,$8,$9,$10,$11,
            $12,$13,$14,$15,$16,
            $17,$17
          )`,
          [
            newUuid(),
            id,
            user.id,
            user.full_name,
            user.role,
            storedDoc.filePath,
            storedDoc.storageUrl,
            storedDoc.mediaType,
            storedDoc.dataUrl,
            storedDoc.mimeType,
            `Supporting document: ${cleanText(supportDoc.filename, 120)}`,
            latitude,
            longitude,
            gpsAccuracyM,
            sideOfRoad,
            gateLabel,
            now,
          ],
        );
      }

      await appendAuditLog({
        grievanceId: id,
        actorId: user.id,
        actorRole: user.role,
        action: 'GRIEVANCE_SUBMITTED',
        fromStatus: null,
        toStatus: 'OPEN',
        rationale: `Submitted with GPS ${latitude.toFixed(6)}, ${longitude.toFixed(6)}.`,
        metadata: { gps_accuracy_m: gpsAccuracyM, gate_label: gateLabel },
      });

      await runIntakePipeline(grievance, initialEvRows);
      return sendJson(res, 201, await buildGrievanceDetail(id, user));
    }

    match = pathname.match(/^\/api\/citizen\/grievances\/([^/]+)\/confirm$/);
    if (match && method === 'POST') {
      const user = await requireRoles(req, ['CITIZEN', 'ADMINISTRATOR']);
      const gid = decodeURIComponent(match[1]);
      const body = await parseJsonBody(req);
      const found = await dbQuery(`SELECT * FROM grievances WHERE id = $1 LIMIT 1`, [gid]);
      if (found.length === 0) throw new ApiHttpError(404, 'NOT_FOUND', 'Grievance not found.');
      const g = found[0];
      assertCanAccessGrievance(user, g);
      const now = utcNowIso();

      // RED LINE: Citizen confirmation NEVER unlocks or closes the case!
      await dbQuery(
        `UPDATE grievances
         SET citizen_confirmed = TRUE, official_lock = TRUE, updated_at = $1
         WHERE id = $2`,
        [now, gid],
      );
      await appendAuditLog({
        grievanceId: gid,
        actorId: user.id,
        actorRole: user.role,
        action: 'CITIZEN_CONFIRMED',
        fromStatus: g.status,
        toStatus: g.status,
        rationale: cleanText(body.note, 1500) || 'Citizen confirmed resolution; official_lock remains TRUE.',
        metadata: { official_lock: true },
      });
      await pushNotification({
        recipientRole: 'ADMINISTRATOR',
        title: 'Citizen Confirmed Resolution',
        message: `${g.title} confirmed by citizen. Official sign-off still required to close.`,
        type: 'info',
        grievanceId: gid,
      });
      return sendJson(res, 200, await buildGrievanceDetail(gid, user));
    }

    match = pathname.match(/^\/api\/citizen\/grievances\/([^/]+)\/dispute$/);
    if (match && method === 'POST') {
      const user = await requireRoles(req, ['CITIZEN', 'ADMINISTRATOR']);
      const gid = decodeURIComponent(match[1]);
      const found = await dbQuery(`SELECT * FROM grievances WHERE id = $1 LIMIT 1`, [gid]);
      if (found.length === 0) throw new ApiHttpError(404, 'NOT_FOUND', 'Grievance not found.');
      const g = found[0];
      assertCanAccessGrievance(user, g);

      const { fields, files } = await parseMultipartOrJson(req, 4 * 1024 * 1024);
      const description = cleanText(fields.description || fields.caption, 2000);
      if (description.length < 3) {
        throw new ApiHttpError(400, 'VALIDATION_ERROR', 'Dispute description is required.');
      }

      const lat = toNullableNumber(fields.latitude) ?? Number(g.latitude);
      const lng = toNullableNumber(fields.longitude) ?? Number(g.longitude);
      const acc = toNullableNumber(fields.gps_accuracy_m);
      const side = cleanText(fields.side_of_road || 'UNCERTAIN', 20).toUpperCase();
      const gate = cleanText(fields.gate_label, 80) || null;
      const now = utcNowIso();
      let triggerEvId = null;

      const mediaFile = getFirstFile(files, ['photo', 'video', 'media']);
      if (mediaFile) {
        const stored = await storeEvidenceFile(mediaFile);
        triggerEvId = newUuid();
        await dbQuery(
          `INSERT INTO evidence_uploads (
            id, grievance_id, role, uploader_id, uploader_name, uploader_role,
            file_path, storage_url, media_type, data_url, mime_type, caption,
            latitude, longitude, gps_accuracy_m, side_of_road, gate_label,
            captured_at, uploaded_at
          ) VALUES (
            $1,$2,'RESIDENT_DISPUTE',$3,$4,$5,
            $6,$7,$8,$9,$10,$11,
            $12,$13,$14,$15,$16,
            $17,$17
          )`,
          [
            triggerEvId,
            gid,
            user.id,
            user.full_name,
            user.role,
            stored.filePath,
            stored.storageUrl,
            stored.mediaType,
            stored.dataUrl,
            stored.mimeType,
            description,
            lat,
            lng,
            acc,
            side,
            gate,
            now,
          ],
        );
      }

      const geoCmp = geoCheck(
        Number(g.latitude),
        Number(g.longitude),
        g.side_of_road,
        g.gate_label,
        lat,
        lng,
        side,
        gate,
        acc,
      );
      const dtype = geoCmp.relation === 'OPPOSITE_SIDE' ? 'OPPOSITE_SIDE_UNRESOLVED' : 'PARTIAL_RESOLUTION';
      const disputeId = newUuid();

      await dbQuery(
        `INSERT INTO disputes (
          id, grievance_id, trigger_evidence_id, triggered_by_role, escalated_by_agent,
          dispute_type, status, summary, geo_comparison_json, previous_conclusion, created_at
        ) VALUES ($1,$2,$3,$4,'escalation',$5,'UNDER_ADMIN_REVIEW',$6,$7::jsonb,$8,$9)`,
        [
          disputeId,
          gid,
          triggerEvId,
          user.role,
          dtype,
          description,
          JSON.stringify(geoCmp),
          g.current_conclusion || null,
          now,
        ],
      );

      await dbQuery(
        `UPDATE grievances
         SET status = 'DISPUTED',
             official_lock = TRUE,
             needs_admin_review = TRUE,
             revision_count = revision_count + 1,
             updated_at = $1
         WHERE id = $2`,
        [now, gid],
      );

      await appendAuditLog({
        grievanceId: gid,
        actorId: user.id,
        actorRole: user.role,
        action: 'CITIZEN_DISPUTE_FILED',
        fromStatus: g.status,
        toStatus: 'DISPUTED',
        rationale: description,
        metadata: { dispute_id: disputeId, geo_relation: geoCmp.relation },
      });

      if (triggerEvId) {
        const allEv = await dbQuery(
          `SELECT * FROM evidence_uploads WHERE grievance_id = $1 ORDER BY uploaded_at ASC`,
          [gid],
        );
        const verOut = await runVerificationPipeline(
          { ...g, status: 'DISPUTED' },
          allEv,
          `Dispute counter-evidence: ${description}`,
        );
        await dbQuery(
          `UPDATE disputes SET visual_comparison_json = $1::jsonb WHERE id = $2`,
          [JSON.stringify(verOut.visionData || {}), disputeId],
        );
      }

      const refreshed = await dbQuery(`SELECT * FROM grievances WHERE id = $1 LIMIT 1`, [gid]);
      await runEscalationPipeline(refreshed[0] || g, description, disputeId);
      return sendJson(res, 201, await buildGrievanceDetail(gid, user));
    }

    // ------------------------------------------------------------------
    // Department Official Endpoints
    // ------------------------------------------------------------------
    match = pathname.match(/^\/api\/department\/grievances\/([^/]+)\/accept$/);
    if (match && method === 'POST') {
      const user = await requireRoles(req, ['DEPARTMENT_OFFICIAL', 'ADMINISTRATOR']);
      const gid = decodeURIComponent(match[1]);
      const body = await parseJsonBody(req);
      const found = await dbQuery(`SELECT * FROM grievances WHERE id = $1 LIMIT 1`, [gid]);
      if (found.length === 0) throw new ApiHttpError(404, 'NOT_FOUND', 'Grievance not found.');
      const g = found[0];
      assertCanAccessGrievance(user, g);
      const now = utcNowIso();

      const updatedRows = await dbQuery(
        `UPDATE grievances
         SET dept_ack_status = 'ACCEPTED', status = 'IN_PROGRESS', updated_at = $1
         WHERE id = $2
         RETURNING *`,
        [now, gid],
      );
      await syncComplaintFromGrievance(updatedRows[0]);
      await appendAuditLog({
        grievanceId: gid,
        actorId: user.id,
        actorRole: user.role,
        action: 'DEPT_ACCEPT',
        fromStatus: g.status,
        toStatus: 'IN_PROGRESS',
        rationale: cleanText(body.note, 1000) || 'Accepted assignment.',
      });
      await pushNotification({
        recipientRole: 'CITIZEN',
        title: 'Crew Accepted Grievance',
        message: `${g.title} is now In Progress.`,
        type: 'info',
        grievanceId: gid,
        recipientUserId: g.citizen_id || null,
      });
      return sendJson(res, 200, await buildGrievanceDetail(gid));
    }

    match = pathname.match(/^\/api\/department\/grievances\/([^/]+)\/reject$/);
    if (match && method === 'POST') {
      const user = await requireRoles(req, ['DEPARTMENT_OFFICIAL', 'ADMINISTRATOR']);
      const gid = decodeURIComponent(match[1]);
      const body = await parseJsonBody(req);
      const reason = cleanText(body.reason, 1500);
      if (reason.length < 3) {
        throw new ApiHttpError(400, 'VALIDATION_ERROR', 'Rejection reason must be at least 3 characters.');
      }

      const found = await dbQuery(`SELECT * FROM grievances WHERE id = $1 LIMIT 1`, [gid]);
      if (found.length === 0) throw new ApiHttpError(404, 'NOT_FOUND', 'Grievance not found.');
      const g = found[0];
      assertCanAccessGrievance(user, g);
      const now = utcNowIso();
      const disputeId = newUuid();

      await dbQuery(
        `UPDATE grievances
         SET dept_ack_status = 'REJECTED',
             status = 'ESCALATED',
             needs_admin_review = TRUE,
             official_lock = TRUE,
             updated_at = $1
         WHERE id = $2`,
        [now, gid],
      );
      await dbQuery(
        `INSERT INTO disputes (
          id, grievance_id, triggered_by_role, escalated_by_agent, dispute_type,
          status, summary, previous_conclusion, created_at
        ) VALUES ($1,$2,$3,'escalation','DEPT_REJECTION','OPEN',$4,$5,$6)`,
        [disputeId, gid, user.role, reason, g.current_conclusion || null, now],
      );
      await appendAuditLog({
        grievanceId: gid,
        actorId: user.id,
        actorRole: user.role,
        action: 'DEPT_REJECTED',
        fromStatus: g.status,
        toStatus: 'ESCALATED',
        rationale: reason,
      });

      const refreshed = await dbQuery(`SELECT * FROM grievances WHERE id = $1 LIMIT 1`, [gid]);
      await runEscalationPipeline(refreshed[0] || g, `Department rejected: ${reason}`, disputeId);
      return sendJson(res, 200, await buildGrievanceDetail(gid));
    }

    match = pathname.match(/^\/api\/department\/grievances\/([^/]+)\/progress$/);
    if (match && method === 'POST') {
      const user = await requireRoles(req, ['DEPARTMENT_OFFICIAL', 'ADMINISTRATOR']);
      const gid = decodeURIComponent(match[1]);
      const found = await dbQuery(`SELECT * FROM grievances WHERE id = $1 LIMIT 1`, [gid]);
      if (found.length === 0) throw new ApiHttpError(404, 'NOT_FOUND', 'Grievance not found.');
      const g = found[0];
      assertCanAccessGrievance(user, g);
      const { fields, files } = await parseMultipartOrJson(req, 4 * 1024 * 1024);
      const note = cleanText(fields.note, 2000) || 'Field progress update recorded.';
      const now = utcNowIso();
      const nextStatus = g.status === 'ASSIGNED' ? 'IN_PROGRESS' : g.status;
      const nextAck = g.status === 'ASSIGNED' ? 'ACCEPTED' : g.dept_ack_status;

      const updatedRows = await dbQuery(
        `UPDATE grievances SET status = $1, dept_ack_status = $2, updated_at = $3 WHERE id = $4 RETURNING *`,
        [nextStatus, nextAck, now, gid],
      );

      const mediaFile = getFirstFile(files, ['photo', 'video', 'media']);
      if (mediaFile) {
        const stored = await storeEvidenceFile(mediaFile);
        await dbQuery(
          `INSERT INTO evidence_uploads (
            id, grievance_id, role, uploader_id, uploader_name, uploader_role,
            file_path, storage_url, media_type, data_url, mime_type, caption,
            latitude, longitude, side_of_road, gate_label, captured_at, uploaded_at
          ) VALUES ($1,$2,'DEPT_PROGRESS',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$16)`,
          [
            newUuid(),
            gid,
            user.id,
            user.full_name,
            user.role,
            stored.filePath,
            stored.storageUrl,
            stored.mediaType,
            stored.dataUrl,
            stored.mimeType,
            note,
            toNullableNumber(fields.latitude) ?? Number(g.latitude),
            toNullableNumber(fields.longitude) ?? Number(g.longitude),
            cleanText(fields.side_of_road || g.side_of_road, 20).toUpperCase(),
            cleanText(fields.gate_label || g.gate_label, 80) || null,
            now,
          ],
        );
      }

      await syncComplaintFromGrievance(updatedRows[0]);
      await appendAuditLog({
        grievanceId: gid,
        actorId: user.id,
        actorRole: user.role,
        action: 'DEPT_PROGRESS_UPDATE',
        fromStatus: g.status,
        toStatus: nextStatus,
        rationale: note,
      });
      return sendJson(res, 200, await buildGrievanceDetail(gid));
    }

    match = pathname.match(/^\/api\/department\/grievances\/([^/]+)\/(?:completion-evidence|evidence)$/);
    if (match && method === 'POST') {
      const user = await requireRoles(req, ['DEPARTMENT_OFFICIAL', 'ADMINISTRATOR']);
      const gid = decodeURIComponent(match[1]);
      const found = await dbQuery(`SELECT * FROM grievances WHERE id = $1 LIMIT 1`, [gid]);
      if (found.length === 0) throw new ApiHttpError(404, 'NOT_FOUND', 'Grievance not found.');
      const g = found[0];
      assertCanAccessGrievance(user, g);
      const { fields, files } = await parseMultipartOrJson(req, 4 * 1024 * 1024);
      const note = cleanText(fields.note || fields.caption, 2000) || 'Completion evidence uploaded.';
      const now = utcNowIso();

      const mediaFile = getFirstFile(files, ['photo', 'video', 'media']);
      if (mediaFile) {
        const stored = await storeEvidenceFile(mediaFile);
        await dbQuery(
          `INSERT INTO evidence_uploads (
            id, grievance_id, role, uploader_id, uploader_name, uploader_role,
            file_path, storage_url, media_type, data_url, mime_type, caption,
            latitude, longitude, side_of_road, gate_label, captured_at, uploaded_at
          ) VALUES ($1,$2,'DEPT_COMPLETION',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$16)`,
          [
            newUuid(),
            gid,
            user.id,
            user.full_name,
            user.role,
            stored.filePath,
            stored.storageUrl,
            stored.mediaType,
            stored.dataUrl,
            stored.mimeType,
            note,
            toNullableNumber(fields.latitude) ?? Number(g.latitude),
            toNullableNumber(fields.longitude) ?? Number(g.longitude),
            cleanText(fields.side_of_road || g.side_of_road, 20).toUpperCase(),
            cleanText(fields.gate_label, 80) || null,
            now,
          ],
        );
      }

      // RED LINE: NEVER auto-CLOSED! official_lock stays TRUE.
      const updatedRows = await dbQuery(
        `UPDATE grievances
         SET status = 'PENDING_VERIFICATION',
             official_lock = TRUE,
             needs_admin_review = TRUE,
             updated_at = $1
         WHERE id = $2
         RETURNING *`,
        [now, gid],
      );

      await appendAuditLog({
        grievanceId: gid,
        actorId: user.id,
        actorRole: user.role,
        action: 'COMPLETION_EVIDENCE_UPLOADED',
        fromStatus: g.status,
        toStatus: 'PENDING_VERIFICATION',
        rationale: note,
        metadata: { official_lock: true },
      });
      await pushNotification({
        recipientRole: 'ADMINISTRATOR',
        title: 'Completion Evidence Awaiting Approval',
        message: `${g.title} moved to PENDING_VERIFICATION (official_lock remains TRUE).`,
        type: 'warning',
        grievanceId: gid,
      });

      const allEv = await dbQuery(
        `SELECT * FROM evidence_uploads WHERE grievance_id = $1 ORDER BY uploaded_at ASC`,
        [gid],
      );
      await runVerificationPipeline(updatedRows[0] || g, allEv, note);
      return sendJson(res, 200, await buildGrievanceDetail(gid));
    }

    // ------------------------------------------------------------------
    // Authorised Official / Administrator Endpoints
    // ------------------------------------------------------------------
    match = pathname.match(/^\/api\/admin\/grievances\/([^/]+)\/decision$/);
    if (match && method === 'POST') {
      const user = await requireRoles(req, ['ADMINISTRATOR']);
      const gid = decodeURIComponent(match[1]);
      const body = await parseJsonBody(req);

      const action = cleanText(body.action, 40).toUpperCase();
      const rationale = cleanText(body.rationale, 2000);
      const actorId = cleanText(body.actor_id, 120) || user.username;
      const actorRole = cleanText(body.actor_role, 40).toUpperCase();
      const overrideDispute = Boolean(body.override_dispute_warning);

      if (!actorId || actorRole !== 'ADMINISTRATOR' || rationale.length < 3) {
        throw new ApiHttpError(
          403,
          'UNAUTHORIZED_OFFICIAL',
          'Valid ADMINISTRATOR actor_id, actor_role="ADMINISTRATOR", and rationale (3+ chars) are required.',
        );
      }
      if (!VALID_ADMIN_ACTIONS.has(action)) {
        throw new ApiHttpError(400, 'INVALID_ACTION', `Unsupported official decision action: ${action}`);
      }

      const found = await dbQuery(`SELECT * FROM grievances WHERE id = $1 LIMIT 1`, [gid]);
      if (found.length === 0) throw new ApiHttpError(404, 'NOT_FOUND', 'Grievance not found.');
      const g = found[0];

      const openDisputes = await dbQuery(
        `SELECT * FROM disputes WHERE grievance_id = $1 AND status IN ('OPEN', 'UNDER_ADMIN_REVIEW')`,
        [gid],
      );
      const lockCheck = enforceOfficialLock(user.role, action, openDisputes.length > 0, overrideDispute);
      if (!lockCheck.allowed) {
        throw new ApiHttpError(409, lockCheck.code || 'OFFICIAL_LOCK_ACTIVE', lockCheck.message);
      }

      const now = utcNowIso();
      const prev = g.status;
      const actorLabel = user.username || actorId;
      let nextStatus = g.status;
      let nextLock = true;
      let nextNeedsReview = Boolean(g.needs_admin_review);
      let nextDept = g.department;
      let nextAck = g.dept_ack_status;

      if (action === 'APPROVE_CLOSE') {
        nextStatus = 'CLOSED';
        nextLock = false;
        nextNeedsReview = false;
      } else if (action === 'ACCEPT_REQUEST') {
        nextStatus = 'IN_PROGRESS';
        nextAck = 'ACCEPTED';
        nextLock = true;
        nextNeedsReview = false;
      } else if (action === 'REQUEST_MORE_EVIDENCE') {
        nextStatus = 'IN_PROGRESS';
        nextLock = true;
        nextNeedsReview = false;
      } else if (action === 'MARK_PARTIAL') {
        nextStatus = 'PARTIALLY_RESOLVED';
        nextLock = true;
        nextNeedsReview = true;
      } else if (action === 'REOPEN') {
        nextStatus = 'IN_PROGRESS';
        nextLock = true;
        nextNeedsReview = false;
      } else if (action === 'SPLIT_NEW_CASE') {
        nextStatus = 'PARTIALLY_RESOLVED';
        nextLock = true;
        nextNeedsReview = false;
      } else if (action === 'REASSIGN_DEPT') {
        if (body.target_department && VALID_DEPARTMENTS.includes(body.target_department)) {
          nextDept = body.target_department;
          nextAck = 'PENDING_ACK';
        }
        nextStatus = 'ASSIGNED';
        nextLock = true;
        nextNeedsReview = false;
      } else if (action === 'DISMISS_DISPUTE') {
        nextStatus = 'PENDING_VERIFICATION';
        nextLock = true;
      }

      if (!validateTransition(prev, nextStatus, 'ADMINISTRATOR') && prev !== nextStatus) {
        throw new ApiHttpError(
          409,
          'INVALID_STATE_TRANSITION',
          `Cannot transition grievance from ${prev} to ${nextStatus} via ${action}.`,
        );
      }

      if (action === 'APPROVE_CLOSE' || action === 'DISMISS_DISPUTE') {
        for (const d of openDisputes) {
          await dbQuery(
            `UPDATE disputes
             SET status = 'DISMISSED_BY_OFFICIAL',
                 resolved_at = $1,
                 resolved_by_official = $2,
                 official_rationale = $3
             WHERE id = $4`,
            [now, actorLabel, rationale, d.id],
          );
        }
      } else if (action === 'REOPEN') {
        for (const d of openDisputes) {
          await dbQuery(
            `UPDATE disputes
             SET status = 'UPHELD_REOPENED',
                 resolved_at = $1,
                 resolved_by_official = $2,
                 official_rationale = $3
             WHERE id = $4`,
            [now, actorLabel, rationale, d.id],
          );
        }
      } else if (action === 'SPLIT_NEW_CASE') {
        let splitEv = null;
        if (body.split_evidence_id) {
          const evRows = await dbQuery(`SELECT * FROM evidence_uploads WHERE id = $1 LIMIT 1`, [
            body.split_evidence_id,
          ]);
          splitEv = evRows[0] || null;
        }
        const childId = newUuid();
        await dbQuery(
          `INSERT INTO grievances (
            id, title, description, category, status, department, dept_ack_status,
            latitude, longitude, location_label, side_of_road, gate_label,
            parent_grievance_id, priority, citizen_id, citizen_name, contact_email,
            official_lock, needs_admin_review, created_at, updated_at
          ) VALUES (
            $1,$2,$3,$4,'ASSIGNED',$5,'PENDING_ACK',
            $6,$7,$8,$9,$10,
            $11,$12,$13,$14,$15,
            TRUE,FALSE,$16,$16
          )`,
          [
            childId,
            `[Split Scope] ${g.title}`.slice(0, 200),
            splitEv?.caption || rationale,
            g.category,
            g.department,
            splitEv?.latitude ?? g.latitude,
            splitEv?.longitude ?? g.longitude,
            g.location_label,
            splitEv?.side_of_road || 'UNCERTAIN',
            splitEv?.gate_label || 'Split Scope',
            g.id,
            g.priority || 'MEDIUM',
            g.citizen_id,
            g.citizen_name,
            g.contact_email,
            now,
          ],
        );
        for (const d of openDisputes) {
          await dbQuery(
            `UPDATE disputes
             SET status = 'UPHELD_SPLIT_SCOPE',
                 related_grievance_id = $1,
                 resolved_at = $2,
                 resolved_by_official = $3,
                 official_rationale = $4
             WHERE id = $5`,
            [childId, now, actorLabel, rationale, d.id],
          );
        }
      }

      const updatedRows = await dbQuery(
        `UPDATE grievances
         SET status = $1,
             department = $2,
             dept_ack_status = $3,
             official_lock = $4,
             needs_admin_review = $5,
             official_decision_by = $6,
             official_decision_role = 'ADMINISTRATOR',
             official_decision_at = $7,
             official_decision_note = $8,
             last_agent_name = 'human:official',
             updated_at = $7
         WHERE id = $9
         RETURNING *`,
        [nextStatus, nextDept, nextAck, nextLock, nextNeedsReview, actorLabel, now, rationale, gid],
      );
      await syncComplaintFromGrievance(updatedRows[0]);

      await appendAuditLog({
        grievanceId: gid,
        actorId: actorLabel,
        actorRole: 'ADMINISTRATOR',
        action: `OFFICIAL_DECISION_${action}`,
        fromStatus: prev,
        toStatus: nextStatus,
        rationale,
        metadata: {
          target_department: body.target_department || null,
          split_evidence_id: body.split_evidence_id || null,
          override_dispute_warning: overrideDispute,
        },
      });

      await dbQuery(
        `INSERT INTO agent_traces (
          id, grievance_id, run_id, seq, phase, agent_name, model_id, endpoint_type,
          key_alias, tool_calls_json, confidence_score, fallback_used, summary,
          payload_json, latency_ms, retry_count, created_at
        ) VALUES ($1,$2,$3,1,'DECISION','human:official',NULL,'local_python',$4,$5::jsonb,1.0,FALSE,$6,$7::jsonb,1,0,$8)`,
        [
          newUuid(),
          gid,
          newUuid(),
          `official:${actorLabel}`,
          JSON.stringify([
            {
              tool: 'official_lock',
              args: { action },
              result: { from: prev, to: nextStatus, official_lock: nextLock },
            },
          ]),
          `Authorised Official ${actorLabel} executed ${action} -> ${nextStatus}.`,
          JSON.stringify({ rationale }),
          now,
        ],
      );

      await pushNotification({
        recipientRole: 'CITIZEN',
        title: `Official Decision: ${action.replace(/_/g, ' ')}`,
        message: rationale,
        type: nextStatus === 'CLOSED' ? 'success' : 'info',
        grievanceId: gid,
        recipientUserId: g.citizen_id || null,
      });

      return sendJson(res, 200, await buildGrievanceDetail(gid, user));
    }

    match = pathname.match(/^\/api\/admin\/grievances\/([^/]+)\/analyze$/);
    if (match && method === 'POST') {
      await requireRoles(req, ['ADMINISTRATOR']);
      const gid = decodeURIComponent(match[1]);
      const found = await dbQuery(`SELECT * FROM grievances WHERE id = $1 LIMIT 1`, [gid]);
      if (found.length === 0) throw new ApiHttpError(404, 'NOT_FOUND', 'Grievance not found.');
      const g = found[0];
      const evRows = await dbQuery(
        `SELECT * FROM evidence_uploads WHERE grievance_id = $1 ORDER BY uploaded_at ASC`,
        [gid],
      );

      const out =
        evRows.length > 0
          ? await runVerificationPipeline(g, evRows, 'Administrator re-analysis triggered.')
          : await runIntakePipeline(g, evRows);

      const traces = await dbQuery(
        `SELECT * FROM agent_traces WHERE grievance_id = $1 AND run_id = $2 ORDER BY seq ASC`,
        [gid, out.runId],
      );
      return sendJson(res, 200, {
        run_id: out.runId,
        traces: traces.map(serializeTrace),
      });
    }

    // ------------------------------------------------------------------
    // Staff Multi-Agent Workspace Endpoints (Officer / Admin only)
    // ------------------------------------------------------------------
    match = pathname.match(/^\/api\/grievances\/([^/]+)\/draft-update$/);
    if (match && method === 'POST') {
      const user = await requireRoles(req, ['DEPARTMENT_OFFICIAL', 'ADMINISTRATOR']);
      const gid = decodeURIComponent(match[1]);
      const found = await dbQuery(`SELECT * FROM grievances WHERE id = $1 LIMIT 1`, [gid]);
      if (found.length === 0) throw new ApiHttpError(404, 'NOT_FOUND', 'Grievance not found.');
      const g = found[0];
      assertCanAccessGrievance(user, g);

      const [evRows, dispRows] = await Promise.all([
        dbQuery(`SELECT * FROM evidence_uploads WHERE grievance_id = $1 ORDER BY uploaded_at ASC`, [gid]),
        dbQuery(`SELECT * FROM disputes WHERE grievance_id = $1 ORDER BY created_at DESC`, [gid]),
      ]);
      const draft = await runDraftCitizenUpdate(g, evRows, dispRows);
      return sendJson(res, 200, draft);
    }

    match = pathname.match(/^\/api\/grievances\/([^/]+)\/checklist$/);
    if (match && method === 'PATCH') {
      const user = await requireRoles(req, ['DEPARTMENT_OFFICIAL', 'ADMINISTRATOR']);
      const gid = decodeURIComponent(match[1]);
      const body = await parseJsonBody(req);
      const found = await dbQuery(`SELECT * FROM grievances WHERE id = $1 LIMIT 1`, [gid]);
      if (found.length === 0) throw new ApiHttpError(404, 'NOT_FOUND', 'Grievance not found.');
      const g = found[0];
      assertCanAccessGrievance(user, g);

      const currentAnalysis =
        g.ai_analysis && typeof g.ai_analysis === 'object' ? { ...g.ai_analysis } : {};
      let nextChecklist = Array.isArray(currentAnalysis.resolution_checklist)
        ? currentAnalysis.resolution_checklist.map((item) => ({ ...item }))
        : [];

      if (Array.isArray(body.checklist)) {
        nextChecklist = body.checklist
          .slice(0, 10)
          .map((item, idx) => ({
            id: cleanText(item?.id || `chk-${idx + 1}`, 40),
            label: cleanText(item?.label || '', 200),
            done: Boolean(item?.done),
          }))
          .filter((item) => item.label.length > 0);
      } else if (body.item_id) {
        const targetId = String(body.item_id);
        let foundItem = false;
        nextChecklist = nextChecklist.map((item) => {
          if (String(item.id) === targetId) {
            foundItem = true;
            return { ...item, done: Boolean(body.done) };
          }
          return item;
        });
        if (!foundItem) {
          throw new ApiHttpError(404, 'ITEM_NOT_FOUND', `Checklist item ${targetId} not found.`);
        }
      } else {
        throw new ApiHttpError(400, 'VALIDATION_ERROR', 'Provide item_id/done or checklist array.');
      }

      currentAnalysis.resolution_checklist = nextChecklist;
      const now = utcNowIso();
      const updatedRows = await dbQuery(
        `UPDATE grievances
         SET ai_analysis = $1::jsonb,
             updated_at = $2
         WHERE id = $3
         RETURNING *`,
        [JSON.stringify(currentAnalysis), now, gid],
      );
      if (updatedRows[0]) {
        await syncComplaintFromGrievance(updatedRows[0], currentAnalysis);
      }
      await appendAuditLog({
        grievanceId: gid,
        actorId: user.id,
        actorRole: user.role,
        action: 'OFFICER_CHECKLIST_UPDATED',
        fromStatus: g.status,
        toStatus: g.status,
        rationale: body.item_id
          ? `Checklist item ${body.item_id} marked ${body.done ? 'done' : 'pending'}.`
          : `Updated ${nextChecklist.length} checklist step(s).`,
        metadata: {
          completed_count: nextChecklist.filter((i) => i.done).length,
          total_count: nextChecklist.length,
        },
      });
      return sendJson(res, 200, await buildGrievanceDetail(gid, user));
    }

    if (pathname === '/api/staff/escalation-sweep' && method === 'POST') {
      const user = await requireRoles(req, ['DEPARTMENT_OFFICIAL', 'ADMINISTRATOR']);
      const scopeDepartment =
        user.role === 'DEPARTMENT_OFFICIAL' && user.department
          ? String(user.department).trim()
          : null;
      const sweepResult = await runAutoEscalationSweep({ scopeDepartment, actor: user });
      return sendJson(res, 200, sweepResult);
    }

    if (pathname === '/api/staff/statistics' && method === 'GET') {
      const user = await requireRoles(req, ['DEPARTMENT_OFFICIAL', 'ADMINISTRATOR']);
      const assignedDept =
        user.role === 'DEPARTMENT_OFFICIAL' && user.department
          ? String(user.department).trim()
          : null;
      const reqDept = qs.department && qs.department.trim() ? qs.department.trim() : null;
      if (assignedDept && reqDept && reqDept !== assignedDept) {
        throw new ApiHttpError(
          403,
          'FORBIDDEN',
          `Your account is scoped to department "${assignedDept}".`,
        );
      }
      const rawStats = await computeLiveStatistics({
        scopeDepartment: assignedDept || reqDept || null,
        days: Number(qs.days || 14),
        category: qs.category && qs.category.trim() ? qs.category.trim() : null,
      });
      const stats = { ...rawStats };
      delete stats._case_matrix;
      return sendJson(res, 200, stats);
    }

    if (pathname === '/api/staff/statistics/briefing' && method === 'POST') {
      const user = await requireRoles(req, ['DEPARTMENT_OFFICIAL', 'ADMINISTRATOR']);
      const body = await parseJsonBody(req);
      const assignedDept =
        user.role === 'DEPARTMENT_OFFICIAL' && user.department
          ? String(user.department).trim()
          : null;
      const reqDept = body.department ? cleanText(body.department, 60) : null;
      if (assignedDept && reqDept && reqDept !== assignedDept) {
        throw new ApiHttpError(
          403,
          'FORBIDDEN',
          `Your account is scoped to department "${assignedDept}".`,
        );
      }
      const briefing = await runExecutiveBriefing({
        scopeDepartment: assignedDept || reqDept || null,
        days: Number(body.days || 14),
        category: body.category ? cleanText(body.category, 80) : null,
        actor: user,
      });
      return sendJson(res, 200, briefing);
    }

    throw new ApiHttpError(404, 'NOT_FOUND', `API route not found: ${method} ${pathname}`);
  } catch (err) {
    return handleHandlerError(res, err);
  }
}
