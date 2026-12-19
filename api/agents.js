import { assertCanAccessGrievance, requireRoles } from './_lib/auth.js';
import { getKeyReadiness, getNvidiaConfig } from './_lib/config.js';
import { dbQuery } from './_lib/db.js';
import { departmentRouter, VALID_DEPARTMENTS } from './_lib/guards.js';
import {
  ApiHttpError,
  cleanText,
  handleHandlerError,
  handleOptions,
  parseJsonBody,
  sendJson,
} from './_lib/http.js';
import { chatJson, decisionGate, safetyCheck } from './_lib/nim.js';
import { runIntakePipeline, runVerificationPipeline } from './_lib/pipeline.js';
import { serializeTrace } from './_lib/serializers.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

/**
 * GET  /api/agents -> Returns model registry and zero-secret key pool readiness booleans.
 * POST /api/agents -> Runs live NVIDIA NIM agent workflow strictly server-side:
 *   - If grievance_id or complaint_id is provided -> re-runs live Verification or Intake pipeline
 *     and returns new run_id + persisted agent_traces (never closes a case).
 *   - Otherwise -> executes live Safety + Intake + Routing triage on { title, description, category }.
 */
export default async function handler(req, res) {
  if (handleOptions(req, res)) return;

  try {
    const cfg = getNvidiaConfig();

    if (req.method === 'GET') {
      await requireRoles(req, ['DEPARTMENT_OFFICIAL', 'ADMINISTRATOR']);
      return sendJson(res, 200, {
        status: 'ok',
        nvidia_keys_configured: getKeyReadiness(),
        models: cfg.models,
        official_lock_policy: 'No agent may autonomously close a case; Administrator decision required.',
      });
    }

    if (req.method === 'POST') {
      const user = await requireRoles(req, ['DEPARTMENT_OFFICIAL', 'ADMINISTRATOR']);
      const body = await parseJsonBody(req);
      const targetId = cleanText(body.grievance_id || body.complaint_id, 80);

      if (targetId) {
        const gRows = await dbQuery(`SELECT * FROM grievances WHERE id = $1 LIMIT 1`, [targetId]);
        if (gRows.length === 0) {
          throw new ApiHttpError(404, 'NOT_FOUND', 'Grievance/complaint not found.');
        }
        const g = gRows[0];
        assertCanAccessGrievance(user, g);
        const evRows = await dbQuery(
          `SELECT * FROM evidence_uploads WHERE grievance_id = $1 ORDER BY uploaded_at ASC`,
          [targetId],
        );

        let runId;
        const mode = String(body.mode || 'full').toLowerCase();
        if (mode === 'verification' && evRows.length > 0) {
          const out = await runVerificationPipeline(
            g,
            evRows,
            cleanText(body.note, 500) || 'Agent verification run triggered via /api/agents.',
          );
          runId = out.runId;
        } else if (mode === 'intake') {
          const out = await runIntakePipeline(g, evRows);
          runId = out.runId;
        } else {
          // 'full' mode: refresh Intake + Vision authenticity + Priority + Routing + Checklist
          // and if completion/dispute evidence exists, run Verification comparison too.
          const intakeOut = await runIntakePipeline(g, evRows);
          runId = intakeOut.runId;
          const hasComparisonEv = evRows.some(
            (ev) => ev.role === 'DEPT_COMPLETION' || ev.role === 'RESIDENT_DISPUTE',
          );
          if (hasComparisonEv) {
            const verOut = await runVerificationPipeline(
              intakeOut.grievance || g,
              evRows,
              cleanText(body.note, 500) || 'Full multi-agent re-run verification pass.',
            );
            runId = verOut.runId;
          }
        }

        const traces = await dbQuery(
          `SELECT * FROM agent_traces WHERE grievance_id = $1 ORDER BY created_at DESC, seq ASC LIMIT 40`,
          [targetId],
        );
        return sendJson(res, 200, {
          run_id: runId,
          grievance_id: targetId,
          traces: traces.filter((t) => t.run_id === runId).map(serializeTrace),
        });
      }

      // Ad-hoc server-side triage (zero persistence side-effects, zero mock responses)
      const title = cleanText(body.title, 200);
      const description = cleanText(body.description, 3000);
      const category = cleanText(body.category || 'other_civic', 80);
      if (!title && !description) {
        throw new ApiHttpError(
          400,
          'MISSING_INPUT',
          'Provide either grievance_id/complaint_id or title/description to run agents.',
        );
      }

      const [safetyRes, intakeRes] = await Promise.all([
        safetyCheck(`${title}\n${description}`),
        chatJson(
          'intake',
          'Return ONLY JSON: {"summary": str, "severity": "LOW"|"MEDIUM"|"HIGH"|"CRITICAL", "asset_hint": str, "uncertainty_note": str}',
          `Title: ${title}\nDescription: ${description}\nCategory: ${category}`,
          320,
          12000,
        ),
      ]);

      const decisionRes = await decisionGate(
        { category, title_present: Boolean(title), missing_fields: ['coordinates'] },
        VALID_DEPARTMENTS,
      );
      const aiChoice =
        decisionRes.data?.answers?.department_route ?? decisionRes.data?.department_route ?? null;
      const { department, routingMatrixKey } = departmentRouter(
        category,
        typeof aiChoice === 'string' ? aiChoice : null,
      );

      return sendJson(res, 200, {
        department,
        routing_matrix_key: routingMatrixKey,
        official_lock: true,
        safety: {
          model_id: safetyRes.modelId,
          key_alias: safetyRes.keyAlias,
          fallback_used: safetyRes.fallbackUsed,
          result: safetyRes.data,
          latency_ms: safetyRes.latencyMs,
        },
        intake: {
          model_id: intakeRes.modelId,
          key_alias: intakeRes.keyAlias,
          fallback_used: intakeRes.fallbackUsed,
          ok: intakeRes.ok,
          result: intakeRes.data,
          error: intakeRes.error,
          latency_ms: intakeRes.latencyMs,
        },
        routing: {
          model_id: decisionRes.modelId,
          endpoint_type: decisionRes.endpointType,
          key_alias: decisionRes.keyAlias,
          fallback_used: decisionRes.fallbackUsed,
          result: decisionRes.data,
          error: decisionRes.error,
          latency_ms: decisionRes.latencyMs,
        },
      });
    }

    throw new ApiHttpError(405, 'METHOD_NOT_ALLOWED', 'Only GET and POST are supported on /api/agents.');
  } catch (err) {
    return handleHandlerError(res, err);
  }
}
