import { getCurrentUser } from './_lib/auth.js';
import { storeEvidenceFile } from './_lib/blob.js';
import { dbQuery, newUuid, utcNowIso } from './_lib/db.js';
import { appendAuditLog } from './_lib/guards.js';
import {
  ApiHttpError,
  cleanText,
  getFirstFile,
  getQueryParams,
  handleHandlerError,
  handleOptions,
  parseMultipartOrJson,
  sendJson,
  toNullableNumber,
} from './_lib/http.js';
import { runIntakePipeline } from './_lib/pipeline.js';
import {
  serializeComplaintForRole,
  serializeGrievanceForRole,
  simplifyAiAnalysisForCitizen,
} from './_lib/serializers.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

/**
 * GET  /api/complaints -> List synced complaints (optional ?user_email=...&status=...)
 * POST /api/complaints -> Create complaint (JSON or multipart), run live NVIDIA NIM agents,
 *                         persist analysis + agent_actions in Neon Postgres, return structured JSON.
 */
export default async function handler(req, res) {
  if (handleOptions(req, res)) return;

  try {
    if (req.method === 'GET') {
      const user = await getCurrentUser(req);
      const qs = getQueryParams(req);
      const clauses = [];
      const params = [];

      if (user.role === 'CITIZEN') {
        const selfEmail = String(user.email || '').trim().toLowerCase();
        if (qs.user_email && qs.user_email.trim().toLowerCase() !== selfEmail) {
          throw new ApiHttpError(
            403,
            'FORBIDDEN',
            'You can only view complaints submitted under your own email address.',
          );
        }
        params.push(selfEmail);
        clauses.push(`LOWER(user_email) = $${params.length}`);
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
          clauses.push(`department = $${params.length}`);
        } else if (qs.department && qs.department.trim()) {
          params.push(qs.department.trim());
          clauses.push(`department = $${params.length}`);
        }
        if (qs.user_email && qs.user_email.trim()) {
          params.push(qs.user_email.trim().toLowerCase());
          clauses.push(`LOWER(user_email) = $${params.length}`);
        }
      } else {
        if (qs.user_email && qs.user_email.trim()) {
          params.push(qs.user_email.trim().toLowerCase());
          clauses.push(`LOWER(user_email) = $${params.length}`);
        }
        if (qs.department && qs.department.trim()) {
          params.push(qs.department.trim());
          clauses.push(`department = $${params.length}`);
        }
      }

      if (qs.status && qs.status.trim()) {
        params.push(qs.status.trim().toUpperCase());
        clauses.push(`status = $${params.length}`);
      }
      if (qs.category && qs.category.trim()) {
        params.push(qs.category.trim());
        clauses.push(`category = $${params.length}`);
      }

      const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      const rows = await dbQuery(
        `SELECT * FROM complaints ${whereSql} ORDER BY updated_at DESC LIMIT 200`,
        params,
      );
      return sendJson(res, 200, {
        complaints: rows.map((row) => serializeComplaintForRole(row, user.role)),
        count: rows.length,
      });
    }

    if (req.method === 'POST') {
      const user = await getCurrentUser(req);
      const { fields, files } = await parseMultipartOrJson(req, 4 * 1024 * 1024);

      const title = cleanText(fields.title, 200);
      const description = cleanText(fields.description, 4000);
      const category = cleanText(fields.category || 'other_civic', 80);

      if (title.length < 3) {
        throw new ApiHttpError(400, 'INVALID_TITLE', 'Complaint title must be at least 3 characters.');
      }
      if (description.length < 5) {
        throw new ApiHttpError(400, 'INVALID_DESCRIPTION', 'Complaint description must be at least 5 characters.');
      }

      const latitude = toNullableNumber(fields.latitude) ?? 0;
      const longitude = toNullableNumber(fields.longitude) ?? 0;
      const gpsAccuracyM = toNullableNumber(fields.gps_accuracy_m);
      const sideOfRoad = cleanText(fields.side_of_road || 'UNCERTAIN', 20).toUpperCase();
      const gateLabel = cleanText(fields.gate_label, 80) || null;
      const priority = cleanText(fields.priority || 'MEDIUM', 20).toUpperCase();
      const locationLabel =
        cleanText(fields.location_label, 255) ||
        (latitude || longitude ? `${latitude.toFixed(6)}, ${longitude.toFixed(6)}` : 'Location not specified');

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
          user.email,
          cleanText(fields.contact_phone || user.phone, 40) || null,
          now,
        ],
      );
      const grievance = inserted[0];

      const initialEvRows = [];
      const primaryFile = getFirstFile(files, ['photo', 'video', 'media', 'file']);
      if (primaryFile) {
        const stored = await storeEvidenceFile(primaryFile);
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
            cleanText(fields.caption || 'Resident initial upload', 500),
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

      await appendAuditLog({
        grievanceId: id,
        actorId: user.id,
        actorRole: user.role,
        action: 'GRIEVANCE_SUBMITTED',
        fromStatus: null,
        toStatus: 'OPEN',
        rationale: `Submitted via /api/complaints (${user.email}).`,
        metadata: { gps_accuracy_m: gpsAccuracyM, gate_label: gateLabel },
      });

      const pipelineResult = await runIntakePipeline(grievance, initialEvRows);
      const complaintRows = await dbQuery(`SELECT * FROM complaints WHERE id = $1 LIMIT 1`, [id]);

      const isCitizen = user.role === 'CITIZEN';
      return sendJson(res, 201, {
        complaint: complaintRows[0] ? serializeComplaintForRole(complaintRows[0], user.role) : null,
        grievance: serializeGrievanceForRole(pipelineResult.grievance, user.role),
        run_id: isCitizen ? null : pipelineResult.runId,
        ai_analysis: isCitizen
          ? simplifyAiAnalysisForCitizen(pipelineResult.aiAnalysis)
          : pipelineResult.aiAnalysis,
        agent_actions: isCitizen ? [] : pipelineResult.agentActions,
      });
    }

    throw new ApiHttpError(405, 'METHOD_NOT_ALLOWED', 'Only GET and POST are supported on /api/complaints.');
  } catch (err) {
    return handleHandlerError(res, err);
  }
}
