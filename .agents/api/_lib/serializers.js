import { dbQuery } from './db.js';
import { computeAllowedActions } from './guards.js';
import { ApiHttpError } from './http.js';

export function serializeEvidence(ev) {
  return {
    id: ev.id,
    grievance_id: ev.grievance_id,
    role: ev.role,
    uploader_id: ev.uploader_id,
    uploader_name: ev.uploader_name,
    uploader_role: ev.uploader_role,
    file_path: ev.file_path,
    storage_url: ev.storage_url || null,
    media_type: ev.media_type || (ev.mime_type?.startsWith('video/') ? 'video' : 'image'),
    mime_type: ev.mime_type,
    caption: ev.caption || '',
    latitude: ev.latitude ?? null,
    longitude: ev.longitude ?? null,
    gps_accuracy_m: ev.gps_accuracy_m ?? null,
    side_of_road: ev.side_of_road || 'UNCERTAIN',
    gate_label: ev.gate_label || null,
    captured_at: ev.captured_at,
    uploaded_at: ev.uploaded_at,
    analysis_model_id: ev.analysis_model_id || null,
    ai_analysis_json: ev.ai_analysis_json || null,
    raw_reasoning_excerpt: ev.raw_reasoning_excerpt || null,
  };
}

export function serializeEvidenceForRole(ev, role) {
  const base = serializeEvidence(ev);
  if (role === 'CITIZEN') {
    return {
      ...base,
      analysis_model_id: null,
      ai_analysis_json: null,
      raw_reasoning_excerpt: null,
    };
  }
  return base;
}

export function serializeDispute(d) {
  return {
    id: d.id,
    grievance_id: d.grievance_id,
    trigger_evidence_id: d.trigger_evidence_id || null,
    related_grievance_id: d.related_grievance_id || null,
    triggered_by_role: d.triggered_by_role,
    escalated_by_agent: d.escalated_by_agent,
    dispute_type: d.dispute_type,
    status: d.status,
    summary: d.summary,
    geo_comparison_json: d.geo_comparison_json || null,
    visual_comparison_json: d.visual_comparison_json || null,
    previous_conclusion: d.previous_conclusion || null,
    revised_conclusion: d.revised_conclusion || null,
    uncertainty_statement: d.uncertainty_statement || null,
    created_at: d.created_at,
    resolved_at: d.resolved_at || null,
    resolved_by_official: d.resolved_by_official || null,
    official_rationale: d.official_rationale || null,
  };
}

export function serializeDisputeForRole(d, role) {
  const base = serializeDispute(d);
  if (role === 'CITIZEN') {
    return {
      ...base,
      escalated_by_agent: 'escalation',
      geo_comparison_json: null,
      visual_comparison_json: null,
      uncertainty_statement: null,
    };
  }
  return base;
}

export function serializeTrace(t) {
  return {
    id: t.id,
    grievance_id: t.grievance_id,
    run_id: t.run_id,
    seq: Number(t.seq),
    phase: t.phase,
    agent_name: t.agent_name,
    model_id: t.model_id || null,
    endpoint_type: t.endpoint_type,
    key_alias: t.key_alias,
    tool_calls: Array.isArray(t.tool_calls_json) ? t.tool_calls_json : [],
    confidence_score: t.confidence_score ?? null,
    uncertainty_note: t.uncertainty_note || null,
    fallback_used: Boolean(t.fallback_used),
    summary: t.summary,
    payload: t.payload_json && typeof t.payload_json === 'object' ? t.payload_json : {},
    latency_ms: t.latency_ms ?? null,
    retry_count: Number(t.retry_count || 0),
    created_at: t.created_at,
  };
}

export function serializeAudit(l) {
  return {
    id: l.id,
    grievance_id: l.grievance_id,
    actor_id: l.actor_id,
    actor_role: l.actor_role,
    action: l.action,
    from_status: l.from_status || null,
    to_status: l.to_status || null,
    rationale: l.rationale || null,
    metadata_json: l.metadata_json && typeof l.metadata_json === 'object' ? l.metadata_json : {},
    created_at: l.created_at,
  };
}

export function serializeNotification(n) {
  return {
    id: n.id,
    role: n.recipient_role,
    title: n.title,
    message: n.message,
    type: n.type || 'info',
    grievanceId: n.grievance_id || null,
    createdAt: n.created_at,
    read: Boolean(n.read),
  };
}

export function serializeGrievance(row) {
  const aiAnalysis = row.ai_analysis && typeof row.ai_analysis === 'object' ? row.ai_analysis : {};
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    status: row.status,
    department: row.department,
    dept_ack_status: row.dept_ack_status,
    routing_matrix_key: row.routing_matrix_key || null,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    gps_accuracy_m: row.gps_accuracy_m !== null && row.gps_accuracy_m !== undefined ? Number(row.gps_accuracy_m) : null,
    location_label: row.location_label || null,
    road_segment_id: row.road_segment_id || null,
    side_of_road: row.side_of_road || 'UNCERTAIN',
    gate_label: row.gate_label || null,
    parent_grievance_id: row.parent_grievance_id || null,
    priority: row.priority || 'MEDIUM',
    citizen_id: row.citizen_id || null,
    citizen_name: row.citizen_name || null,
    contact_email: row.contact_email || null,
    contact_phone: row.contact_phone || null,
    estimated_next_update: row.estimated_next_update || null,
    due_at: row.due_at || null,
    official_lock: Boolean(row.official_lock),
    needs_admin_review: Boolean(row.needs_admin_review),
    escalation_level: Number(row.escalation_level || 0),
    citizen_confirmed: Boolean(row.citizen_confirmed),
    revision_count: Number(row.revision_count || 0),
    confidence_score: row.confidence_score !== null && row.confidence_score !== undefined ? Number(row.confidence_score) : null,
    last_agent_name: row.last_agent_name || null,
    current_conclusion: row.current_conclusion || null,
    uncertainty_note: row.uncertainty_note || null,
    official_decision_by: row.official_decision_by || null,
    official_decision_role: row.official_decision_role || null,
    official_decision_at: row.official_decision_at || null,
    official_decision_note: row.official_decision_note || null,
    has_open_dispute: Boolean(row.has_open_dispute),
    evidence_count: Number(row.evidence_count || 0),
    dispute_count: Number(row.dispute_count || 0),
    ai_analysis: aiAnalysis,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function serializeGrievanceForRole(row, role) {
  const base = serializeGrievance(row);
  if (role === 'CITIZEN') {
    return {
      ...base,
      routing_matrix_key: null,
      revision_count: 0,
      confidence_score: null,
      last_agent_name: null,
      official_decision_role: null,
      ai_analysis: simplifyAiAnalysisForCitizen(base.ai_analysis),
    };
  }
  return base;
}

export function simplifyAiAnalysisForCitizen(aiAnalysis) {
  if (!aiAnalysis || typeof aiAnalysis !== 'object') return {};
  const summary =
    typeof aiAnalysis.summary === 'string'
      ? aiAnalysis.summary
      : typeof aiAnalysis.conclusion === 'string'
        ? aiAnalysis.conclusion
        : null;
  const citizenUpdate =
    typeof aiAnalysis.citizen_update === 'string' && aiAnalysis.citizen_update.trim()
      ? aiAnalysis.citizen_update.trim()
      : null;
  const recommendedDepartment =
    typeof aiAnalysis.recommended_department === 'string'
      ? aiAnalysis.recommended_department
      : typeof aiAnalysis.department === 'string'
        ? aiAnalysis.department
        : null;
  const severity = typeof aiAnalysis.severity === 'string' ? aiAnalysis.severity : null;
  const imgVer =
    aiAnalysis.image_verification && typeof aiAnalysis.image_verification === 'object'
      ? aiAnalysis.image_verification
      : null;
  const imgStatus =
    typeof aiAnalysis.image_verification_status === 'string'
      ? aiAnalysis.image_verification_status
      : typeof imgVer?.status === 'string'
        ? imgVer.status
        : null;
  const imgLabel =
    typeof aiAnalysis.image_verification_label === 'string'
      ? aiAnalysis.image_verification_label
      : typeof imgVer?.label === 'string'
        ? imgVer.label
        : null;
  const imgMatchNote =
    typeof aiAnalysis.image_match_note === 'string'
      ? aiAnalysis.image_match_note
      : typeof imgVer?.match_note === 'string'
        ? imgVer.match_note
        : null;
  const slaHours =
    typeof aiAnalysis.sla_hours === 'number' && Number.isFinite(aiAnalysis.sla_hours)
      ? aiAnalysis.sla_hours
      : null;
  const slaLabel =
    typeof aiAnalysis.sla_label === 'string'
      ? aiAnalysis.sla_label
      : slaHours
        ? `Target response within ${slaHours} hours`
        : null;
  return {
    ...(summary ? { summary } : {}),
    ...(citizenUpdate ? { citizen_update: citizenUpdate } : {}),
    ...(recommendedDepartment ? { recommended_department: recommendedDepartment } : {}),
    ...(severity ? { severity } : {}),
    ...(imgStatus ? { image_verification_status: imgStatus } : {}),
    ...(imgLabel ? { image_verification_label: imgLabel } : {}),
    ...(imgMatchNote ? { image_match_note: imgMatchNote } : {}),
    ...(slaLabel ? { sla_label: slaLabel } : {}),
  };
}

export function serializeComplaint(row) {
  return {
    id: row.id,
    user_email: row.user_email,
    title: row.title,
    category: row.category,
    description: row.description,
    status: row.status,
    department: row.department,
    ai_analysis: row.ai_analysis && typeof row.ai_analysis === 'object' ? row.ai_analysis : {},
    agent_actions: Array.isArray(row.agent_actions) ? row.agent_actions : [],
    grievance_id: row.grievance_id || row.id,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function serializeComplaintForRole(row, role) {
  const base = serializeComplaint(row);
  if (role === 'CITIZEN') {
    return {
      ...base,
      ai_analysis: simplifyAiAnalysisForCitizen(base.ai_analysis),
      agent_actions: [],
    };
  }
  return base;
}

export async function syncComplaintFromGrievance(grievance, aiAnalysis, agentActions) {
  const userEmail = String(grievance.contact_email || 'anonymous@civicresolve.local').toLowerCase();
  const analysisObj =
    aiAnalysis !== undefined
      ? aiAnalysis
      : grievance.ai_analysis && typeof grievance.ai_analysis === 'object'
        ? grievance.ai_analysis
        : {};
  const actionsArr =
    agentActions !== undefined
      ? agentActions
      : Array.isArray(grievance.agent_actions)
        ? grievance.agent_actions
        : [];

  await dbQuery(
    `INSERT INTO complaints (
      id, user_email, title, category, description, status, department, ai_analysis, agent_actions, grievance_id, created_at, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$1,$10,$11)
    ON CONFLICT (id) DO UPDATE SET
      status = EXCLUDED.status,
      department = EXCLUDED.department,
      ai_analysis = EXCLUDED.ai_analysis,
      agent_actions = EXCLUDED.agent_actions,
      updated_at = EXCLUDED.updated_at`,
    [
      grievance.id,
      userEmail,
      grievance.title,
      grievance.category,
      grievance.description,
      grievance.status,
      grievance.department,
      JSON.stringify(analysisObj || {}),
      JSON.stringify(actionsArr || []),
      grievance.created_at,
      grievance.updated_at,
    ],
  );
}

export async function buildGrievanceDetail(grievanceId, viewer = null) {
  const gRows = await dbQuery(
    `SELECT g.*,
       EXISTS (
         SELECT 1 FROM disputes d
         WHERE d.grievance_id = g.id AND d.status IN ('OPEN', 'UNDER_ADMIN_REVIEW')
       ) AS has_open_dispute,
       (SELECT COUNT(*)::int FROM evidence_uploads e WHERE e.grievance_id = g.id) AS evidence_count,
       (SELECT COUNT(*)::int FROM disputes d WHERE d.grievance_id = g.id) AS dispute_count
     FROM grievances g
     WHERE g.id = $1
     LIMIT 1`,
    [grievanceId],
  );

  if (gRows.length === 0) {
    throw new ApiHttpError(404, 'NOT_FOUND', 'Grievance not found.');
  }

  const viewerRole = viewer?.role || null;
  const isCitizen = viewerRole === 'CITIZEN';

  const [evidence, disputes, traces, logs] = await Promise.all([
    dbQuery(
      `SELECT id, grievance_id, role, uploader_id, uploader_name, uploader_role,
              file_path, storage_url, media_type, mime_type, caption,
              latitude, longitude, gps_accuracy_m, side_of_road, gate_label,
              captured_at, uploaded_at, analysis_model_id, ai_analysis_json, raw_reasoning_excerpt
       FROM evidence_uploads
       WHERE grievance_id = $1
       ORDER BY uploaded_at ASC`,
      [grievanceId],
    ),
    dbQuery(
      `SELECT * FROM disputes WHERE grievance_id = $1 ORDER BY created_at DESC`,
      [grievanceId],
    ),
    isCitizen
      ? Promise.resolve([])
      : dbQuery(
          `SELECT * FROM agent_traces WHERE grievance_id = $1 ORDER BY created_at ASC, seq ASC`,
          [grievanceId],
        ),
    isCitizen
      ? Promise.resolve([])
      : dbQuery(
          `SELECT * FROM audit_logs WHERE grievance_id = $1 ORDER BY created_at DESC`,
          [grievanceId],
        ),
  ]);

  const g = isCitizen ? serializeGrievanceForRole(gRows[0], 'CITIZEN') : serializeGrievance(gRows[0]);
  const hasOpen = disputes.some((d) => d.status === 'OPEN' || d.status === 'UNDER_ADMIN_REVIEW');
  const rawActions = computeAllowedActions(g, hasOpen);
  const allowedActions = isCitizen
    ? rawActions.filter((a) => a === 'confirm' || a === 'dispute')
    : rawActions;

  return {
    grievance: g,
    evidence_uploads: evidence.map((ev) => serializeEvidenceForRole(ev, viewerRole)),
    disputes: disputes.map((d) => serializeDisputeForRole(d, viewerRole)),
    agent_traces: isCitizen ? [] : traces.map(serializeTrace),
    audit_logs: isCitizen ? [] : logs.map(serializeAudit),
    road_reference: null,
    allowed_actions: allowedActions,
  };
}
