import { dbQuery, newUuid, utcNowIso } from './db.js';
import {
  VALID_DEPARTMENTS,
  appendAuditLog,
  cosineSimilarity,
  departmentRouter,
  duplicateGuard,
  geoCheck,
  pushNotification,
} from './guards.js';
import {
  assessImageAuthenticity,
  chatJson,
  decisionGate,
  embedText,
  rerank,
  safetyCheck,
  verifyVision,
} from './nim.js';
import { syncComplaintFromGrievance } from './serializers.js';

const PIPELINE_BUDGET_MS = 45000;

const PRIORITY_SLA_HOURS = {
  CRITICAL: 12,
  HIGH: 24,
  MEDIUM: 48,
  LOW: 72,
};

function normalizePriority(raw, fallback = 'MEDIUM') {
  const s = String(raw || '').trim().toUpperCase();
  if (['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].includes(s)) return s;
  return ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].includes(fallback) ? fallback : 'MEDIUM';
}

function buildDefaultChecklist(dept, category, hasSuspiciousImage = false) {
  const deptLabel = String(dept || 'general_civic').replace(/_/g, ' ');
  const catLabel = String(category || 'civic issue').replace(/_/g, ' ');
  const items = [
    { id: 'chk-verify-site', label: `Confirm exact location and road-side landmark for ${catLabel}`, done: false },
    { id: 'chk-dispatch', label: `Acknowledge ticket and assign ${deptLabel} field crew`, done: false },
    { id: 'chk-proof', label: 'Capture wide-angle completion photo showing clear surrounding landmark', done: false },
    { id: 'chk-signoff', label: 'Submit for AI verification and Authorised Official sign-off', done: false },
  ];
  if (hasSuspiciousImage) {
    items.unshift({
      id: 'chk-photo-audit',
      label: 'Manually verify citizen photo authenticity before dispatching crew',
      done: false,
    });
  }
  return items;
}

async function resolveImagePayload(ev) {
  if (!ev || !ev.mime_type?.startsWith('image/')) return null;
  if (ev.data_url) {
    return { role: ev.role, mimeType: ev.mime_type, dataUrl: ev.data_url };
  }
  if (ev.storage_url && /^https:\/\//i.test(ev.storage_url)) {
    try {
      const resp = await fetch(ev.storage_url);
      if (resp.ok) {
        const buf = Buffer.from(await resp.arrayBuffer());
        if (buf.length <= 3 * 1024 * 1024) {
          return {
            role: ev.role,
            mimeType: ev.mime_type,
            base64: buf.toString('base64'),
          };
        }
      }
    } catch {
      return null;
    }
  }
  return null;
}

async function emitTrace({
  grievanceId,
  runId,
  seq,
  phase,
  agentName,
  modelId = null,
  endpointType,
  keyAlias,
  summary,
  toolCalls = [],
  confidenceScore = null,
  uncertaintyNote = null,
  fallbackUsed = false,
  payload = {},
  latencyMs = null,
  retryCount = 0,
}) {
  const id = newUuid();
  const createdAt = utcNowIso();
  const rows = await dbQuery(
    `INSERT INTO agent_traces (
      id, grievance_id, run_id, seq, phase, agent_name, model_id, endpoint_type,
      key_alias, tool_calls_json, confidence_score, uncertainty_note, fallback_used,
      summary, payload_json, latency_ms, retry_count, created_at
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13,$14,$15::jsonb,$16,$17,$18
    ) RETURNING *`,
    [
      id,
      grievanceId,
      runId,
      seq,
      phase,
      agentName,
      modelId,
      endpointType,
      keyAlias,
      JSON.stringify(toolCalls || []),
      confidenceScore,
      uncertaintyNote,
      Boolean(fallbackUsed),
      summary,
      JSON.stringify(payload || {}),
      latencyMs,
      retryCount,
      createdAt,
    ],
  );
  return rows[0];
}

function addHoursIso(hours) {
  return new Date(Date.now() + hours * 3600 * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Runs Safety (optional) -> parallel(Intake, Embeddings) -> Rerank + geo_check + duplicate_guard
 * -> Decision 8B + department_router -> Coordination.
 * Keeps total runtime strictly under Vercel Hobby limits and logs real traces / fallbacks honestly.
 */
export async function runIntakePipeline(grievance, initialEvidenceRows = null) {
  const runId = newUuid();
  const startedAt = Date.now();
  let seq = 0;
  const actions = [];
  const agentDecisions = [];

  const missingFields = [];
  if (!grievance.gate_label) missingFields.push('gate_label');
  if ((grievance.side_of_road || 'UNCERTAIN') === 'UNCERTAIN') missingFields.push('side_of_road');

  const evCandidates = Array.isArray(initialEvidenceRows)
    ? initialEvidenceRows
    : await dbQuery(
        `SELECT * FROM evidence_uploads WHERE grievance_id = $1 AND mime_type LIKE 'image/%' ORDER BY uploaded_at ASC LIMIT 1`,
        [grievance.id],
      );
  const initialImgEv = evCandidates.find((ev) => ev && ev.mime_type?.startsWith('image/')) || null;
  const imagePayload = initialImgEv ? await resolveImagePayload(initialImgEv) : null;

  // 0, 1 & 2a. Run Safety Guardrail, Intake+Priority LLM, Embeddings, and Vision Authenticity in parallel
  const queryText = `${grievance.title}. ${grievance.description}. ${grievance.location_label || ''}`;
  const [safetyRes, intakeRes, embedRes, authVisionRes] = await Promise.all([
    safetyCheck(`${grievance.title}\n${grievance.description}`),
    chatJson(
      'intake',
      'You are CIVIX AI Intake & Priority Agent. Return ONLY JSON: ' +
        '{"summary": str, "severity": "LOW"|"MEDIUM"|"HIGH"|"CRITICAL", ' +
        '"priority_reasoning": "1-sentence rationale for severity", ' +
        '"asset_hint": str, "landmark_clues": str, "uncertainty_note": str}',
      `Title: ${grievance.title}\nDescription: ${grievance.description}\nCategory: ${grievance.category}\n` +
        `Reporter Urgency Hint: ${grievance.priority || 'MEDIUM'}\n` +
        `Lat/Lng: ${grievance.latitude}, ${grievance.longitude} (acc ±${grievance.gps_accuracy_m ?? 'unknown'}m)\n` +
        `Side: ${grievance.side_of_road}, Gate: ${grievance.gate_label || 'OMITTED'}`,
      420,
      14000,
    ),
    embedText(queryText, 'passage'),
    imagePayload
      ? assessImageAuthenticity({
          title: grievance.title,
          description: grievance.description,
          category: grievance.category,
          image: imagePayload,
        })
      : Promise.resolve(null),
  ]);

  seq += 1;
  const safetySummary = safetyRes.data?.skipped
    ? 'Safety check skipped (NVIDIA_API_KEY_SAFETY unset).'
    : `Safety screen completed (safe=${safetyRes.data?.safe !== false}).`;
  await emitTrace({
    grievanceId: grievance.id,
    runId,
    seq,
    phase: 'TOOL_RESULT',
    agentName: 'safety',
    modelId: safetyRes.modelId,
    endpointType: safetyRes.endpointType,
    keyAlias: safetyRes.keyAlias,
    summary: safetySummary,
    fallbackUsed: safetyRes.fallbackUsed,
    payload: safetyRes.data || {},
    latencyMs: safetyRes.latencyMs,
    retryCount: safetyRes.retryCount,
  });
  actions.push({ agent: 'safety', summary: safetySummary, fallback_used: safetyRes.fallbackUsed });

  let imageVerification = {
    has_image: false,
    status: 'NO_PHOTO',
    label: 'No Photo',
    confidence_score: null,
    matches_description: null,
    match_note: 'No photo was attached to this complaint.',
    visible_issue_summary: null,
    uncertainty_note: null,
  };

  if (authVisionRes && initialImgEv) {
    const vd = authVisionRes.data || {};
    imageVerification = {
      has_image: true,
      status: vd.authenticity_status || 'UNCERTAIN',
      label: vd.authenticity_label || 'Uncertain',
      confidence_score: typeof vd.confidence_score === 'number' ? vd.confidence_score : null,
      matches_description:
        typeof vd.matches_description === 'boolean' ? vd.matches_description : null,
      match_note: vd.match_note || null,
      visible_issue_summary: vd.visible_issue_summary || null,
      uncertainty_note: vd.uncertainty_note || null,
    };

    await dbQuery(
      `UPDATE evidence_uploads
       SET analysis_model_id = $1,
           ai_analysis_json = $2::jsonb,
           raw_reasoning_excerpt = $3
       WHERE id = $4`,
      [
        authVisionRes.modelId,
        JSON.stringify(vd),
        authVisionRes.rawExcerpt || null,
        initialImgEv.id,
      ],
    );

    const visionSummary = `Image authenticity: ${imageVerification.label}${imageVerification.confidence_score !== null ? ` (${Math.round(imageVerification.confidence_score * 100)}%)` : ''}. ${imageVerification.match_note || ''}`.trim();
    seq += 1;
    await emitTrace({
      grievanceId: grievance.id,
      runId,
      seq,
      phase: 'TOOL_RESULT',
      agentName: 'verification',
      modelId: authVisionRes.modelId,
      endpointType: authVisionRes.endpointType,
      keyAlias: authVisionRes.keyAlias,
      summary: visionSummary,
      confidenceScore: imageVerification.confidence_score,
      uncertaintyNote: imageVerification.uncertainty_note || authVisionRes.error || null,
      fallbackUsed: authVisionRes.fallbackUsed,
      payload: vd,
      latencyMs: authVisionRes.latencyMs,
      retryCount: authVisionRes.retryCount,
    });
    actions.push({ agent: 'verification', summary: visionSummary, fallback_used: authVisionRes.fallbackUsed });
    agentDecisions.push({
      agent: 'Vision Agent',
      decision: imageVerification.label,
      detail: imageVerification.match_note || visionSummary,
      confidence_score: imageVerification.confidence_score,
      fallback_used: authVisionRes.fallbackUsed,
    });
  }

  const intakeData = intakeRes.data && typeof intakeRes.data === 'object' ? intakeRes.data : {};
  const derivedPriority = normalizePriority(intakeData.severity, grievance.priority || 'MEDIUM');
  const priorityReasoning =
    typeof intakeData.priority_reasoning === 'string' && intakeData.priority_reasoning.trim()
      ? intakeData.priority_reasoning.trim().slice(0, 260)
      : intakeRes.ok
        ? `Ranked ${derivedPriority} based on category (${grievance.category}) and reported civic impact.`
        : `Retained ${derivedPriority} urgency (Intake LLM unavailable: ${intakeRes.error}).`;
  const intakeSummary =
    intakeData.summary ||
    (intakeRes.ok
      ? `Structured ${grievance.category} grievance recorded.`
      : `Structured ${grievance.category} grievance recorded (Intake LLM unavailable: ${intakeRes.error}).`);
  const intakeUncertainty = intakeRes.ok
    ? intakeData.uncertainty_note ||
      (missingFields.length > 0
        ? `Non-critical field(s) omitted: ${missingFields.join(', ')}; proceeding safely.`
        : null)
    : `Intake fallback note: ${intakeRes.error}`;

  seq += 1;
  await emitTrace({
    grievanceId: grievance.id,
    runId,
    seq,
    phase: 'PLAN',
    agentName: 'intake',
    modelId: intakeRes.modelId,
    endpointType: intakeRes.endpointType,
    keyAlias: intakeRes.keyAlias,
    summary: intakeSummary,
    confidenceScore: intakeRes.ok ? 0.88 : 0.65,
    uncertaintyNote: intakeUncertainty,
    fallbackUsed: intakeRes.fallbackUsed,
    payload: { intake: intakeData, priority: derivedPriority, priority_reasoning: priorityReasoning, missing_fields: missingFields },
    latencyMs: intakeRes.latencyMs,
    retryCount: intakeRes.retryCount,
  });
  actions.push({ agent: 'intake', summary: intakeSummary, fallback_used: intakeRes.fallbackUsed });
  agentDecisions.push({
    agent: 'Intake & Priority Agent',
    decision: `${derivedPriority} Priority`,
    detail: `${intakeSummary} ${priorityReasoning}`.trim(),
    confidence_score: intakeRes.ok ? 0.88 : 0.65,
    fallback_used: intakeRes.fallbackUsed,
  });

  // 2b. Investigation Agent (rerank-1b w/ mandatory cosine fallback + hard geo_check)
  const queryVec = embedRes.ok && Array.isArray(embedRes.data) ? embedRes.data : null;
  const others = await dbQuery(
    `SELECT id, title, description, latitude, longitude, side_of_road, gate_label, embedding_json
     FROM grievances
     WHERE id <> $1
     ORDER BY created_at DESC
     LIMIT 12`,
    [grievance.id],
  );

  let bestSim = 0.0;
  let bestGeo = {
    distance_m: null,
    relation: 'NONE',
    merge_allowed: false,
    reason: 'No prior nearby cases.',
  };
  let nearestId = null;
  let invFallback = embedRes.fallbackUsed;
  let invEndpoint = embedRes.endpointType;
  let rerankErr = null;
  let rerankLatencyMs = 0;

  if (others.length > 0 && Date.now() - startedAt < PIPELINE_BUDGET_MS - 12000) {
    const rerankRes = await rerank(
      queryText,
      others.map((o) => `${o.title}. ${o.description}`),
    );
    rerankLatencyMs = Number(rerankRes.latencyMs || 0);
    if (!rerankRes.ok) {
      invFallback = true;
      invEndpoint = 'local_cosine_fallback';
      rerankErr = rerankRes.error;
    }

    for (const other of others) {
      const sim =
        queryVec && Array.isArray(other.embedding_json)
          ? cosineSimilarity(queryVec, other.embedding_json)
          : 0.0;
      const geo = geoCheck(
        Number(grievance.latitude),
        Number(grievance.longitude),
        grievance.side_of_road,
        grievance.gate_label,
        Number(other.latitude),
        Number(other.longitude),
        other.side_of_road,
        other.gate_label,
        grievance.gps_accuracy_m !== null && grievance.gps_accuracy_m !== undefined
          ? Number(grievance.gps_accuracy_m)
          : null,
      );
      if (bestGeo.distance_m === null || geo.distance_m < bestGeo.distance_m) {
        bestGeo = geo;
        bestSim = sim;
        nearestId = other.id;
      }
    }
  }

  const dupVerdict = nearestId
    ? duplicateGuard(bestSim, bestGeo)
    : {
        verdict: 'NO_MERGE',
        merge_allowed: false,
        distance_m: null,
        geo_relation: 'NONE',
        semantic_similarity: 0.0,
      };

  const invSummary = `Dedup check verdict: ${dupVerdict.verdict} (nearest=${nearestId || 'none'}, relation=${dupVerdict.geo_relation}, sim=${dupVerdict.semantic_similarity}).`;
  const invUncertainty =
    invEndpoint === 'local_cosine_fallback'
      ? `Hosted reranker unavailable (${rerankErr || 'fallback'}); used local cosine similarity fallback. Hard geo_check governs merge safety.`
      : embedRes.error || null;

  seq += 1;
  await emitTrace({
    grievanceId: grievance.id,
    runId,
    seq,
    phase: 'TOOL_RESULT',
    agentName: 'investigation',
    modelId: embedRes.modelId,
    endpointType: invEndpoint,
    keyAlias: embedRes.keyAlias,
    summary: invSummary,
    toolCalls: [
      { tool: 'geo_check', args: { nearest_id: nearestId }, result: bestGeo },
      { tool: 'duplicate_guard', args: { similarity: bestSim }, result: dupVerdict },
    ],
    confidenceScore: embedRes.ok ? 0.9 : 0.6,
    uncertaintyNote: invUncertainty,
    fallbackUsed: invFallback,
    payload: { dup_verdict: dupVerdict, geo: bestGeo },
    latencyMs: (embedRes.latencyMs || 0) + rerankLatencyMs,
    retryCount: embedRes.retryCount,
  });
  actions.push({ agent: 'investigation', summary: invSummary, fallback_used: invFallback });
  agentDecisions.push({
    agent: 'Investigation Agent',
    decision: dupVerdict.verdict,
    detail: invSummary,
    confidence_score: embedRes.ok ? 0.9 : 0.6,
    fallback_used: invFallback,
  });

  // 3. Routing & Gating Agent (Decision 8B w/ Lightning fallback + deterministic department_router)
  const routeState = {
    category: grievance.category,
    priority: derivedPriority,
    image_authenticity: imageVerification.status,
    geo_relation: bestGeo.relation,
    distance_m: bestGeo.distance_m,
    missing_fields: missingFields,
    open_disputes: 0,
  };
  let decisionRes;
  if (Date.now() - startedAt < PIPELINE_BUDGET_MS - 6000) {
    decisionRes = await decisionGate(routeState, VALID_DEPARTMENTS);
  } else {
    decisionRes = {
      ok: false,
      modelId: null,
      endpointType: 'local_python',
      keyAlias: 'routing:budget-guard',
      latencyMs: 0,
      retryCount: 0,
      fallbackUsed: true,
      data: null,
      error: 'Serverless time budget guard triggered; deterministic department_router governed assignment.',
    };
  }

  let aiChoice = null;
  let confScore = 0.85;
  if (decisionRes.data && typeof decisionRes.data === 'object') {
    aiChoice =
      decisionRes.data.answers?.department_route ?? decisionRes.data.department_route ?? null;
    const rawConf = decisionRes.data.resolution_confidence;
    if (typeof rawConf === 'number' && Number.isFinite(rawConf)) {
      confScore = Math.max(0, Math.min(1, rawConf));
    }
  }

  const { department: dept, routingMatrixKey: matrixKey } = departmentRouter(
    grievance.category,
    typeof aiChoice === 'string' ? aiChoice : null,
  );
  const prevStatus = grievance.status;
  const defaultSlaHours = PRIORITY_SLA_HOURS[derivedPriority] || 48;
  const estNext = addHoursIso(Math.min(6, Math.round(defaultSlaHours / 4)));
  const initialDueAt = addHoursIso(defaultSlaHours);

  const routeSummary = `Routed via department_router -> ${dept} (key=${matrixKey}).`;
  seq += 1;
  await emitTrace({
    grievanceId: grievance.id,
    runId,
    seq,
    phase: 'DECISION',
    agentName: 'routing',
    modelId: decisionRes.modelId,
    endpointType: decisionRes.endpointType,
    keyAlias: decisionRes.keyAlias,
    summary: routeSummary,
    toolCalls: [
      {
        tool: 'department_router',
        args: { category: grievance.category, ai_choice: aiChoice },
        result: { department: dept, routing_matrix_key: matrixKey },
      },
    ],
    confidenceScore: confScore,
    uncertaintyNote: decisionRes.fallbackUsed ? decisionRes.error : null,
    fallbackUsed: decisionRes.fallbackUsed,
    payload: { decision_raw: decisionRes.data, department: dept, sla_hours: defaultSlaHours },
    latencyMs: decisionRes.latencyMs,
    retryCount: decisionRes.retryCount,
  });
  actions.push({ agent: 'routing', summary: routeSummary, fallback_used: decisionRes.fallbackUsed });
  agentDecisions.push({
    agent: 'Routing Agent',
    decision: dept.replace(/_/g, ' '),
    detail: routeSummary,
    confidence_score: confScore,
    fallback_used: decisionRes.fallbackUsed,
  });

  // 4. Coordination Agent (action plan + resolution checklist + citizen update)
  let coordRes;
  if (Date.now() - startedAt < PIPELINE_BUDGET_MS - 3000) {
    coordRes = await chatJson(
      'coordination',
      'Return ONLY JSON: {"handoff_brief": str, "citizen_update": "warm plain-language 1-2 sentence acknowledgment and next step for the citizen, no jargon or model names", "sla_hours": integer, "resolution_checklist": ["3 to 5 short actionable field steps for the officer"]}',
      `Case ${grievance.id} (${derivedPriority} priority) assigned to ${dept}. Title: ${grievance.title}. ` +
        `Image check: ${imageVerification.label}. Missing: ${missingFields.join(', ') || 'none'}. ` +
        `Geo relation: ${bestGeo.relation}. Suggest SLA hours (default ${defaultSlaHours}) and checklist.`,
      380,
      10000,
    );
  } else {
    coordRes = {
      ok: false,
      modelId: null,
      endpointType: 'local_python',
      keyAlias: 'coordination:budget-guard',
      latencyMs: 0,
      retryCount: 0,
      fallbackUsed: true,
      data: null,
      error: 'Serverless time budget guard triggered; concise deterministic handoff recorded.',
    };
  }

  const coordData = coordRes.data && typeof coordRes.data === 'object' ? coordRes.data : {};
  const slaHoursRaw = Number(coordData.sla_hours);
  const slaHours =
    Number.isFinite(slaHoursRaw) && slaHoursRaw >= 4 && slaHoursRaw <= 240
      ? Math.round(slaHoursRaw)
      : defaultSlaHours;
  const dueAt = addHoursIso(slaHours) || initialDueAt;

  const isFlaggedImage =
    imageVerification.status === 'SUSPICIOUS' || imageVerification.status === 'IRRELEVANT';
  const rawChecklist = Array.isArray(coordData.resolution_checklist)
    ? coordData.resolution_checklist
        .map((item) => (typeof item === 'string' ? item.trim() : String(item?.label || '').trim()))
        .filter((s) => s.length >= 4)
        .slice(0, 6)
    : [];
  const resolutionChecklist =
    rawChecklist.length > 0
      ? rawChecklist.map((label, idx) => ({ id: `chk-${idx + 1}`, label: label.slice(0, 180), done: false }))
      : buildDefaultChecklist(dept, grievance.category, isFlaggedImage);

  const handoff =
    coordData.handoff_brief ||
    coordData.summary ||
    `Assigned to ${dept.replace(/_/g, ' ')} for field inspection (SLA target: ${slaHours}h).`;
  const citizenUpdate =
    (typeof coordData.citizen_update === 'string' && coordData.citizen_update.trim()) ||
    `Thank you for reporting this issue. It has been marked ${derivedPriority.toLowerCase()} priority and routed to ${dept.replace(/_/g, ' ')} with an estimated response window of ${slaHours} hours.`;
  const currentConclusion = `${intakeSummary} ${handoff}`.trim();
  const uncertaintyNote =
    intakeUncertainty ||
    imageVerification.uncertainty_note ||
    (invEndpoint === 'local_cosine_fallback'
      ? 'Hosted rerank fell back to local cosine similarity.'
      : null);

  seq += 1;
  await emitTrace({
    grievanceId: grievance.id,
    runId,
    seq,
    phase: 'DECISION',
    agentName: 'coordination',
    modelId: coordRes.modelId,
    endpointType: coordRes.endpointType,
    keyAlias: coordRes.keyAlias,
    summary: handoff,
    confidenceScore: coordRes.ok ? 0.9 : 0.7,
    uncertaintyNote: coordRes.fallbackUsed ? coordRes.error : null,
    fallbackUsed: coordRes.fallbackUsed,
    payload: { ...coordData, sla_hours: slaHours, checklist_count: resolutionChecklist.length },
    latencyMs: coordRes.latencyMs,
    retryCount: coordRes.retryCount,
  });
  actions.push({ agent: 'coordination', summary: handoff, fallback_used: coordRes.fallbackUsed });
  agentDecisions.push({
    agent: 'Coordination Agent',
    decision: `SLA ${slaHours}h · ${resolutionChecklist.length} checklist steps`,
    detail: handoff,
    confidence_score: coordRes.ok ? 0.9 : 0.7,
    fallback_used: coordRes.fallbackUsed,
  });

  const existingChecklist = Array.isArray(grievance.ai_analysis?.resolution_checklist)
    ? grievance.ai_analysis.resolution_checklist
    : [];
  const mergedChecklist =
    existingChecklist.some((c) => c && c.done === true) && rawChecklist.length === 0
      ? existingChecklist
      : resolutionChecklist;

  const aiAnalysis = {
    run_id: runId,
    severity: derivedPriority,
    priority_level: derivedPriority,
    priority_reasoning: priorityReasoning,
    sla_hours: slaHours,
    sla_label: `Target response within ${slaHours} hours`,
    asset_hint: intakeData.asset_hint || null,
    landmark_clues: intakeData.landmark_clues || null,
    summary: intakeSummary,
    handoff_brief: handoff,
    citizen_update: citizenUpdate,
    image_verification: imageVerification,
    resolution_checklist: mergedChecklist,
    agent_decisions: agentDecisions,
    department: dept,
    routing_matrix_key: matrixKey,
    confidence_score: Math.round(confScore * 1000) / 1000,
    duplicate_check: dupVerdict,
    geo_check: bestGeo,
    missing_fields: missingFields,
    uncertainty_note: uncertaintyNote,
  };

  const now = utcNowIso();
  const nextStatus =
    grievance.status && grievance.status !== 'OPEN' ? grievance.status : 'ASSIGNED';
  const updatedRows = await dbQuery(
    `UPDATE grievances
     SET department = $1,
         routing_matrix_key = $2,
         status = $3,
         priority = $4,
         dept_ack_status = CASE WHEN $3 = 'ASSIGNED' THEN 'PENDING_ACK' ELSE dept_ack_status END,
         confidence_score = $5,
         official_lock = TRUE,
         needs_admin_review = CASE WHEN $13 THEN TRUE ELSE needs_admin_review END,
         estimated_next_update = $6,
         due_at = $7,
         current_conclusion = $8,
         uncertainty_note = $9,
         last_agent_name = 'coordination',
         embedding_json = COALESCE($10::jsonb, embedding_json),
         ai_analysis = $11::jsonb,
         agent_actions = $12::jsonb,
         updated_at = $14
     WHERE id = $15
     RETURNING *`,
    [
      dept,
      matrixKey,
      nextStatus,
      derivedPriority,
      Math.round(confScore * 1000) / 1000,
      estNext,
      dueAt,
      currentConclusion,
      uncertaintyNote,
      queryVec ? JSON.stringify(queryVec) : null,
      JSON.stringify(aiAnalysis),
      JSON.stringify(actions),
      isFlaggedImage,
      now,
      grievance.id,
    ],
  );
  const updatedG = updatedRows[0] || {
    ...grievance,
    department: dept,
    status: nextStatus,
    priority: derivedPriority,
    due_at: dueAt,
    ai_analysis: aiAnalysis,
    updated_at: now,
  };
  await syncComplaintFromGrievance(updatedG, aiAnalysis, actions);

  await appendAuditLog({
    grievanceId: grievance.id,
    actorId: 'system:router',
    actorRole: 'SYSTEM_GUARD',
    action: 'DEPARTMENT_ASSIGNED',
    fromStatus: prevStatus,
    toStatus: 'ASSIGNED',
    rationale: `Assigned to ${dept} (${matrixKey}); duplicate guard=${dupVerdict.verdict}.`,
    metadata: { run_id: runId, missing_fields: missingFields },
  });

  await Promise.all([
    pushNotification({
      recipientRole: 'DEPARTMENT_OFFICIAL',
      title: 'New Grievance Assigned',
      message: `${grievance.title} routed to ${dept.replace(/_/g, ' ')}.`,
      type: 'info',
      grievanceId: grievance.id,
    }),
    pushNotification({
      recipientRole: 'CITIZEN',
      title: 'Grievance Intake Complete',
      message: `Your complaint was routed to ${dept.replace(/_/g, ' ')}.`,
      type: 'success',
      grievanceId: grievance.id,
      recipientUserId: grievance.citizen_id || null,
    }),
  ]);

  return { runId, aiAnalysis, agentActions: actions, grievance: updatedG };
}

/**
 * Runs Omni 30B Vision -> official_lock kept TRUE (NEVER auto-CLOSED).
 */
export async function runVerificationPipeline(grievance, evidenceItems, contextNote) {
  const runId = newUuid();
  const images = [];
  for (const ev of evidenceItems || []) {
    if (ev.mime_type?.startsWith('image/')) {
      if (ev.data_url) {
        images.push({ role: ev.role, mimeType: ev.mime_type, dataUrl: ev.data_url });
      } else if (ev.storage_url && /^https:\/\//i.test(ev.storage_url)) {
        // Fetch small image bytes from Blob for base64 Vision payload
        try {
          const resp = await fetch(ev.storage_url);
          if (resp.ok) {
            const buf = Buffer.from(await resp.arrayBuffer());
            if (buf.length <= 3 * 1024 * 1024) {
              images.push({
                role: ev.role,
                mimeType: ev.mime_type,
                base64: buf.toString('base64'),
              });
            }
          }
        } catch {
          // continue safely without blocking verification
        }
      }
    }
  }

  const visionRes = await verifyVision(
    `Compare civic grievance photos for: ${grievance.title}. ` +
      `Location side=${grievance.side_of_road}, gate=${grievance.gate_label || 'unknown'}. ` +
      `Context: ${contextNote}. Check if issue is genuinely resolved across the full scene, or partial/opposite-side.`,
    images,
  );

  const vdata = visionRes.data && typeof visionRes.data === 'object' ? visionRes.data : {};
  const latestEv = evidenceItems && evidenceItems.length > 0 ? evidenceItems[evidenceItems.length - 1] : null;
  if (latestEv) {
    await dbQuery(
      `UPDATE evidence_uploads
       SET analysis_model_id = $1,
           ai_analysis_json = $2::jsonb,
           raw_reasoning_excerpt = $3
       WHERE id = $4`,
      [visionRes.modelId, JSON.stringify(vdata), visionRes.rawExcerpt || null, latestEv.id],
    );
  }

  const conf =
    typeof vdata.confidence_score === 'number' && Number.isFinite(vdata.confidence_score)
      ? Math.max(0, Math.min(1, vdata.confidence_score))
      : 0.5;
  const verdict = String(vdata.verdict || 'UNCERTAIN');
  const uncertainty = vdata.uncertainty_note || visionRes.error || null;
  const conclusion =
    `Verification verdict: ${verdict} (confidence ${Math.round(conf * 100)}%). ` +
    'official_lock remains TRUE pending explicit Authorised Official sign-off.';
  const now = utcNowIso();

  const updatedRows = await dbQuery(
    `UPDATE grievances
     SET official_lock = TRUE,
         needs_admin_review = TRUE,
         confidence_score = $1,
         last_agent_name = 'verification',
         uncertainty_note = $2,
         current_conclusion = $3,
         ai_analysis = COALESCE(ai_analysis, '{}'::jsonb) || $4::jsonb,
         updated_at = $5
     WHERE id = $6
     RETURNING *`,
    [
      Math.round(conf * 1000) / 1000,
      uncertainty,
      conclusion,
      JSON.stringify({ verification: vdata }),
      now,
      grievance.id,
    ],
  );

  await emitTrace({
    grievanceId: grievance.id,
    runId,
    seq: 1,
    phase: 'TOOL_RESULT',
    agentName: 'verification',
    modelId: visionRes.modelId,
    endpointType: visionRes.endpointType,
    keyAlias: visionRes.keyAlias,
    summary: `Vision check verdict=${verdict}; official_lock kept TRUE (never auto-CLOSED).`,
    toolCalls: [
      {
        tool: 'official_lock',
        args: { attempted_close: false },
        result: { official_lock: true, status: grievance.status },
      },
    ],
    confidenceScore: conf,
    uncertaintyNote: uncertainty,
    fallbackUsed: visionRes.fallbackUsed,
    payload: vdata,
    latencyMs: visionRes.latencyMs,
    retryCount: visionRes.retryCount,
  });

  if (updatedRows[0]) {
    await syncComplaintFromGrievance(updatedRows[0]);
  }

  return { runId, visionData: vdata };
}

/**
 * Runs Escalation Agent -> Administrator Review (needs_admin_review=TRUE, official_lock=TRUE).
 */
export async function runEscalationPipeline(grievance, triggerSummary, disputeId = null) {
  const runId = newUuid();
  const escRes = await chatJson(
    'escalation',
    'Return ONLY JSON: {"admin_brief": str, "recommended_action": str, "uncertainty_note": str}',
    `Case ${grievance.id}: ${grievance.title}\nTrigger: ${triggerSummary}\n` +
      `Current status: ${grievance.status}, side=${grievance.side_of_road}, gate=${grievance.gate_label || 'omitted'}.`,
    260,
    10000,
  );

  const edata = escRes.data && typeof escRes.data === 'object' ? escRes.data : {};
  const brief =
    edata.admin_brief || edata.summary || `Escalated to Administrator Review: ${triggerSummary}`;
  const uncertainty = edata.uncertainty_note
    ? String(edata.uncertainty_note)
    : grievance.uncertainty_note || (escRes.fallbackUsed ? escRes.error : null);
  const now = utcNowIso();

  const updatedRows = await dbQuery(
    `UPDATE grievances
     SET needs_admin_review = TRUE,
         official_lock = TRUE,
         escalation_level = GREATEST(escalation_level + 1, 1),
         last_agent_name = 'escalation',
         current_conclusion = $1,
         uncertainty_note = $2,
         ai_analysis = COALESCE(ai_analysis, '{}'::jsonb) || $3::jsonb,
         updated_at = $4
     WHERE id = $5
     RETURNING *`,
    [brief, uncertainty, JSON.stringify({ escalation: edata }), now, grievance.id],
  );

  if (disputeId) {
    await dbQuery(
      `UPDATE disputes
       SET revised_conclusion = $1,
           uncertainty_statement = $2
       WHERE id = $3`,
      [brief, uncertainty, disputeId],
    );
  }

  await emitTrace({
    grievanceId: grievance.id,
    runId,
    seq: 1,
    phase: 'DECISION',
    agentName: 'escalation',
    modelId: escRes.modelId,
    endpointType: escRes.endpointType,
    keyAlias: escRes.keyAlias,
    summary: brief,
    confidenceScore: escRes.ok ? 0.72 : 0.6,
    uncertaintyNote: escRes.fallbackUsed ? escRes.error : uncertainty,
    fallbackUsed: escRes.fallbackUsed,
    payload: edata,
    latencyMs: escRes.latencyMs,
    retryCount: escRes.retryCount,
  });

  await pushNotification({
    recipientRole: 'ADMINISTRATOR',
    title: 'Escalation Requires Review',
    message: `${grievance.title}: ${String(triggerSummary || '').slice(0, 140)}`,
    type: 'alert',
    grievanceId: grievance.id,
  });

  if (updatedRows[0]) {
    await syncComplaintFromGrievance(updatedRows[0]);
  }

  return { runId, brief };
}

/**
 * Generates a plain-language citizen reply draft using the live Coordination Agent.
 * Does NOT mutate grievance status or unlock official_lock.
 */
export async function runDraftCitizenUpdate(grievance, evidenceRows = [], disputes = []) {
  const runId = newUuid();
  const latestEv = evidenceRows.length > 0 ? evidenceRows[evidenceRows.length - 1] : null;
  const openDisputes = disputes.filter(
    (d) => d.status === 'OPEN' || d.status === 'UNDER_ADMIN_REVIEW',
  );
  const deptLabel = String(grievance.department || 'general_civic').replace(/_/g, ' ');

  const coordRes = await chatJson(
    'coordination',
    'You are CivicResolve Coordination Agent drafting a respectful, clear, plain-language update for a citizen about their own civic complaint. ' +
      'Avoid technical jargon, model names, UUIDs, or promises to auto-close without official review. ' +
      'Return ONLY JSON: {"draft_message": "2-4 clear sentences", "tone": "empathetic"|"informative"|"urgent", "next_step": "1 short next step"}',
    `Title: ${grievance.title}\n` +
      `Current Status: ${grievance.status}\n` +
      `Department: ${deptLabel}\n` +
      `Priority: ${grievance.priority || 'MEDIUM'}\n` +
      `SLA Due: ${grievance.due_at || 'Not set'}\n` +
      `Current Conclusion: ${grievance.current_conclusion || 'Under review'}\n` +
      `Uncertainty Note: ${grievance.uncertainty_note || 'None'}\n` +
      `Latest Attachment Caption: ${latestEv?.caption || 'None'}\n` +
      `Open Disputes: ${openDisputes.length}`,
    360,
    12000,
  );

  const data = coordRes.data && typeof coordRes.data === 'object' ? coordRes.data : {};
  const draftMessage =
    (typeof data.draft_message === 'string' && data.draft_message.trim()) ||
    (typeof data.citizen_update === 'string' && data.citizen_update.trim()) ||
    `Update on "${grievance.title}": Your report is currently marked ${String(grievance.status || 'OPEN').replace(/_/g, ' ')} with the ${deptLabel} team. ` +
      `${openDisputes.length > 0 ? 'Our team is actively reviewing your follow-up concerns before taking further action. ' : ''}` +
      `Every resolution is checked by a municipal official before closing.`;
  const tone = ['empathetic', 'informative', 'urgent'].includes(String(data.tone || '').toLowerCase())
    ? String(data.tone).toLowerCase()
    : openDisputes.length > 0
      ? 'empathetic'
      : 'informative';
  const nextStep =
    (typeof data.next_step === 'string' && data.next_step.trim()) ||
    (grievance.status === 'PENDING_VERIFICATION'
      ? 'A municipal official will review the completion details and confirm closure shortly.'
      : 'Our field team will post another update as soon as site work progresses.');

  await emitTrace({
    grievanceId: grievance.id,
    runId,
    seq: 1,
    phase: 'DECISION',
    agentName: 'coordination',
    modelId: coordRes.modelId,
    endpointType: coordRes.endpointType,
    keyAlias: coordRes.keyAlias,
    summary: `Drafted citizen update (tone=${tone}).`,
    confidenceScore: coordRes.ok ? 0.88 : 0.6,
    uncertaintyNote: coordRes.fallbackUsed ? coordRes.error : null,
    fallbackUsed: coordRes.fallbackUsed,
    payload: { tone, next_step: nextStep },
    latencyMs: coordRes.latencyMs,
    retryCount: coordRes.retryCount,
  });

  return {
    run_id: runId,
    draft_message: draftMessage,
    tone,
    next_step: nextStep,
    model_id: coordRes.modelId,
    endpoint_type: coordRes.endpointType,
    key_alias: coordRes.keyAlias,
    fallback_used: coordRes.fallbackUsed,
    latency_ms: coordRes.latencyMs,
    error: coordRes.error || null,
  };
}

/**
 * Scans open/active grievances for SLA breaches, stale HIGH/CRITICAL tickets,
 * open disputes, or suspicious/irrelevant images, and escalates via Agent 6.
 * NEVER auto-closes any case; official_lock stays TRUE.
 */
export async function runAutoEscalationSweep({ scopeDepartment = null, actor }) {
  const params = [];
  let whereSql = `WHERE g.status NOT IN ('CLOSED', 'VERIFIED_RESOLVED')`;
  if (scopeDepartment) {
    params.push(scopeDepartment);
    whereSql += ` AND g.department = $${params.length}`;
  }

  const rows = await dbQuery(
    `SELECT g.*,
       EXISTS (
         SELECT 1 FROM disputes d
         WHERE d.grievance_id = g.id AND d.status IN ('OPEN', 'UNDER_ADMIN_REVIEW')
       ) AS has_open_dispute
     FROM grievances g
     ${whereSql}
     ORDER BY g.updated_at ASC
     LIMIT 150`,
    params,
  );

  const nowMs = Date.now();
  const candidates = [];

  for (const g of rows) {
    const reasons = [];
    const createdMs = Date.parse(g.created_at || '');
    const dueMs = g.due_at ? Date.parse(g.due_at) : NaN;
    const ageHours = Number.isFinite(createdMs) ? (nowMs - createdMs) / 3600000 : 0;
    const priority = String(g.priority || 'MEDIUM').toUpperCase();
    const imgStatus = String(g.ai_analysis?.image_verification?.status || '').toUpperCase();

    if (Number.isFinite(dueMs) && dueMs < nowMs) {
      reasons.push(`SLA overdue by ${Math.max(1, Math.round((nowMs - dueMs) / 3600000))}h`);
    }
    if ((priority === 'CRITICAL' || priority === 'HIGH') && g.status === 'ASSIGNED' && g.dept_ack_status === 'PENDING_ACK' && ageHours >= 6) {
      reasons.push(`${priority} priority unacknowledged for ${Math.round(ageHours)}h`);
    }
    if (g.status === 'ASSIGNED' && g.dept_ack_status === 'PENDING_ACK' && ageHours >= 24) {
      reasons.push(`Unacknowledged assignment > 24h (${Math.round(ageHours)}h)`);
    }
    if (imgStatus === 'SUSPICIOUS' || imgStatus === 'IRRELEVANT') {
      reasons.push(`Image authenticity flagged: ${imgStatus}`);
    }
    if (g.has_open_dispute && !g.needs_admin_review) {
      reasons.push('Open citizen dispute awaiting admin review');
    }

    if (reasons.length > 0) {
      // Avoid re-escalating a case that is already escalated & awaiting official review
      if (g.needs_admin_review && Number(g.escalation_level || 0) >= 1 && g.last_agent_name === 'escalation') {
        continue;
      }
      candidates.push({ g, reasons });
    }
  }

  // Cap live LLM escalations at 5 per sweep to stay well inside Vercel Hobby 60s budget
  const batch = candidates.slice(0, 5);
  const escalatedCases = [];
  const skippedCount = Math.max(0, candidates.length - batch.length);

  await Promise.all(
    batch.map(async ({ g, reasons }) => {
      const triggerText = `Auto-Escalation Sweep: ${reasons.join('; ')}`;
      const escOut = await runEscalationPipeline(g, triggerText, null);
      await appendAuditLog({
        grievanceId: g.id,
        actorId: actor?.id || 'system:sweep',
        actorRole: actor?.role || 'ADMINISTRATOR',
        action: 'AI_AUTO_ESCALATION_SWEEP',
        fromStatus: g.status,
        toStatus: g.status,
        rationale: triggerText,
        metadata: { run_id: escOut.runId, reasons, official_lock: true },
      });
      escalatedCases.push({
        id: g.id,
        title: g.title,
        department: g.department,
        priority: g.priority || 'MEDIUM',
        status: g.status,
        reasons,
        brief: escOut.brief,
        escalation_level: Math.max(Number(g.escalation_level || 0) + 1, 1),
        newly_escalated: true,
        run_id: escOut.runId,
      });
    }),
  );

  return {
    scanned_count: rows.length,
    candidate_count: candidates.length,
    escalated_count: escalatedCases.length,
    skipped_count: skippedCount,
    scope_department: scopeDepartment || null,
    swept_at: utcNowIso(),
    escalated_cases: escalatedCases,
  };
}

/**
 * Computes strictly real PostgreSQL aggregations for the Statistics & Executive Briefing page.
 */
export async function computeLiveStatistics({ scopeDepartment = null, days = 14, category = null }) {
  const safeDays = [7, 14, 30].includes(Number(days)) ? Number(days) : 14;
  const clauses = [];
  const params = [];

  if (scopeDepartment) {
    params.push(scopeDepartment);
    clauses.push(`g.department = $${params.length}`);
  }
  if (category && category.trim()) {
    params.push(category.trim());
    clauses.push(`g.category = $${params.length}`);
  }
  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';

  const [grievances, evRows, traceRows] = await Promise.all([
    dbQuery(
      `SELECT g.*,
         EXISTS (
           SELECT 1 FROM disputes d
           WHERE d.grievance_id = g.id AND d.status IN ('OPEN', 'UNDER_ADMIN_REVIEW')
         ) AS has_open_dispute
       FROM grievances g
       ${whereSql}
       ORDER BY g.created_at DESC
       LIMIT 500`,
      params,
    ),
    dbQuery(
      `SELECT e.grievance_id, e.role, e.mime_type, e.ai_analysis_json, g.department, g.category
       FROM evidence_uploads e
       INNER JOIN grievances g ON g.id = e.grievance_id
       ${whereSql}`,
      params,
    ),
    dbQuery(
      `SELECT t.agent_name, t.fallback_used, t.latency_ms, t.created_at
       FROM agent_traces t
       INNER JOIN grievances g ON g.id = t.grievance_id
       ${whereSql}
       ORDER BY t.created_at DESC
       LIMIT 500`,
      params,
    ),
  ]);

  const nowMs = Date.now();
  const total = grievances.length;
  const resolved = grievances.filter((g) => g.status === 'CLOSED' || g.status === 'VERIFIED_RESOLVED').length;
  const active = total - resolved;
  const disputed = grievances.filter((g) => g.status === 'DISPUTED' || g.has_open_dispute).length;
  const escalated = grievances.filter((g) => g.status === 'ESCALATED' || Number(g.escalation_level || 0) > 0).length;
  const needsAdminReview = grievances.filter((g) => g.needs_admin_review).length;
  const overdue = grievances.filter((g) => {
    if (g.status === 'CLOSED' || g.status === 'VERIFIED_RESOLVED') return false;
    const dueMs = g.due_at ? Date.parse(g.due_at) : NaN;
    return Number.isFinite(dueMs) && dueMs < nowMs;
  }).length;

  const resolvedCases = grievances.filter((g) => g.status === 'CLOSED' || g.status === 'VERIFIED_RESOLVED');
  let avgResolutionHours = 0;
  if (resolvedCases.length > 0) {
    const sum = resolvedCases.reduce((acc, g) => {
      const start = Date.parse(g.created_at || '');
      const end = Date.parse(g.official_decision_at || g.updated_at || '');
      if (!Number.isFinite(start) || !Number.isFinite(end)) return acc;
      return acc + Math.max(0.5, (end - start) / 3600000);
    }, 0);
    avgResolutionHours = Math.round((sum / resolvedCases.length) * 10) / 10;
  }

  // Priority breakdown (Low / Medium / High / Critical)
  const priCounts = { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
  for (const g of grievances) {
    const p = normalizePriority(g.priority, 'MEDIUM');
    priCounts[p] = (priCounts[p] || 0) + 1;
  }
  const priorityBreakdown = [
    { name: 'Low', priority: 'LOW', count: priCounts.LOW, value: priCounts.LOW, color: '#94A6C8' },
    { name: 'Medium', priority: 'MEDIUM', count: priCounts.MEDIUM, value: priCounts.MEDIUM, color: '#3478F6' },
    { name: 'High', priority: 'HIGH', count: priCounts.HIGH, value: priCounts.HIGH, color: '#FFB547' },
    { name: 'Critical', priority: 'CRITICAL', count: priCounts.CRITICAL, value: priCounts.CRITICAL, color: '#FF5B6E' },
  ];

  // Image authenticity breakdown (prefer evidence-level verdict, fallback to grievance.ai_analysis)
  const authCounts = {
    LIKELY_GENUINE: 0,
    SUSPICIOUS: 0,
    IRRELEVANT: 0,
    UNCERTAIN: 0,
    NO_PHOTO: 0,
  };
  const imgCheckedIds = new Set();
  for (const ev of evRows) {
    if (!String(ev.mime_type || '').startsWith('image/')) continue;
    const statusRaw = String(
      ev.ai_analysis_json?.authenticity_status || '',
    ).toUpperCase();
    if (statusRaw && statusRaw !== 'NO_PHOTO' && authCounts[statusRaw] !== undefined) {
      if (ev.role === 'RESIDENT_INITIAL' || !imgCheckedIds.has(ev.grievance_id)) {
        if (!imgCheckedIds.has(ev.grievance_id)) {
          authCounts[statusRaw] += 1;
          imgCheckedIds.add(ev.grievance_id);
        }
      }
    }
  }
  for (const g of grievances) {
    if (imgCheckedIds.has(g.id)) continue;
    const st = String(g.ai_analysis?.image_verification?.status || '').toUpperCase();
    if (st && authCounts[st] !== undefined) {
      authCounts[st] += 1;
    } else {
      const hasEv = evRows.some(
        (ev) => ev.grievance_id === g.id && String(ev.mime_type || '').startsWith('image/'),
      );
      authCounts[hasEv ? 'UNCERTAIN' : 'NO_PHOTO'] += 1;
    }
  }

  const imageAuthenticityBreakdown = [
    { name: 'Likely Genuine', status: 'LIKELY_GENUINE', value: authCounts.LIKELY_GENUINE, color: '#22C98B' },
    { name: 'Suspicious', status: 'SUSPICIOUS', value: authCounts.SUSPICIOUS, color: '#FF5B6E' },
    { name: 'Irrelevant', status: 'IRRELEVANT', value: authCounts.IRRELEVANT, color: '#FFB547' },
    { name: 'Uncertain', status: 'UNCERTAIN', value: authCounts.UNCERTAIN, color: '#855BFF' },
    { name: 'No Photo', status: 'NO_PHOTO', value: authCounts.NO_PHOTO, color: '#94A6C8' },
  ];

  // Category breakdown
  const catPalette = ['#00D5FF', '#3478F6', '#855BFF', '#16D6B0', '#FFB547', '#FF5B6E', '#22C98B'];
  const catMap = new Map();
  for (const g of grievances) {
    const safeCat = String(g.category || 'other_civic');
    catMap.set(safeCat, (catMap.get(safeCat) || 0) + 1);
  }
  const categoryBreakdown = Array.from(catMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([cat, count], idx) => ({
      category: cat,
      name: String(cat).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      value: count,
      color: catPalette[idx % catPalette.length],
    }));

  // Status breakdown (live Postgres statuses)
  const statusPalette = {
    OPEN: '#3478F6',
    ASSIGNED: '#855BFF',
    IN_PROGRESS: '#00D5FF',
    PENDING_VERIFICATION: '#FFB547',
    PARTIAL_RESOLUTION: '#F97316',
    DISPUTED: '#FF5B6E',
    ESCALATED: '#F43F5E',
    VERIFIED_RESOLVED: '#16D6B0',
    CLOSED: '#22C98B',
  };
  const statusMap = new Map();
  for (const g of grievances) {
    const st = String(g.status || 'OPEN').toUpperCase();
    statusMap.set(st, (statusMap.get(st) || 0) + 1);
  }
  const statusBreakdown = Array.from(statusMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([statusKey, count]) => ({
      status: statusKey,
      name: statusKey.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      value: count,
      color: statusPalette[statusKey] || '#94A6C8',
    }));

  // Per-case non-PII tuple lookup for strictly grounded Agent 6 briefings
  const evStatusByGrievance = new Map();
  for (const ev of evRows) {
    if (!String(ev.mime_type || '').startsWith('image/')) continue;
    const stRaw = String(ev.ai_analysis_json?.authenticity_status || '').toUpperCase();
    if (stRaw && stRaw !== 'NO_PHOTO' && (ev.role === 'RESIDENT_INITIAL' || !evStatusByGrievance.has(ev.grievance_id))) {
      evStatusByGrievance.set(ev.grievance_id, stRaw);
    }
  }
  const caseMatrix = grievances.slice(0, 40).map((g) => ({
    category: String(g.category || 'other_civic').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    department: String(g.department || 'general_civic').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    priority: normalizePriority(g.priority, 'MEDIUM'),
    status: String(g.status || 'OPEN').toUpperCase(),
    image_status:
      evStatusByGrievance.get(g.id) ||
      String(g.ai_analysis?.image_verification?.status || 'NO_PHOTO').toUpperCase(),
    needs_admin_review: Boolean(g.needs_admin_review),
  }));

  // Department breakdown
  const deptMap = new Map();
  for (const g of grievances) {
    const safeDept = String(g.department || 'general_civic');
    const cur = deptMap.get(safeDept) || {
      deptId: safeDept,
      department: safeDept.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      total: 0,
      active: 0,
      resolved: 0,
      disputed: 0,
    };
    cur.total += 1;
    if (g.status === 'CLOSED' || g.status === 'VERIFIED_RESOLVED') cur.resolved += 1;
    else cur.active += 1;
    if (g.status === 'DISPUTED' || g.has_open_dispute || g.status === 'ESCALATED') cur.disputed += 1;
    deptMap.set(safeDept, cur);
  }
  const departmentBreakdown = Array.from(deptMap.values()).sort((a, b) => b.total - a.total);

  // Trend series
  const trend = [];
  const today = new Date();
  for (let i = safeDays - 1; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    trend.push({
      date: label,
      submitted: grievances.filter((g) => String(g.created_at || '').slice(0, 10) === key).length,
      resolved: grievances.filter(
        (g) =>
          (g.status === 'CLOSED' || g.status === 'VERIFIED_RESOLVED') &&
          String(g.official_decision_at || g.updated_at || '').slice(0, 10) === key,
      ).length,
      disputed: grievances.filter(
        (g) =>
          (g.status === 'DISPUTED' || g.has_open_dispute) &&
          String(g.updated_at || '').slice(0, 10) === key,
      ).length,
    });
  }

  // Trace telemetry health
  const traceCount = traceRows.length;
  const fallbackCount = traceRows.filter((t) => Boolean(t.fallback_used)).length;
  const latencies = traceRows
    .map((t) => Number(t.latency_ms))
    .filter((n) => Number.isFinite(n) && n > 0);
  const avgLatencyMs =
    latencies.length > 0 ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : 0;

  return {
    scope_department: scopeDepartment || null,
    days: safeDays,
    category: category || null,
    generated_at: utcNowIso(),
    summary: {
      total,
      active,
      resolved,
      overdue,
      disputed,
      escalated,
      needs_admin_review: needsAdminReview,
      avg_resolution_hours: avgResolutionHours,
      resolution_rate_pct: total > 0 ? Math.round((resolved / total) * 100) : 0,
      high_or_critical: priCounts.HIGH + priCounts.CRITICAL,
      flagged_images: authCounts.SUSPICIOUS + authCounts.IRRELEVANT,
      verified_genuine_images: authCounts.LIKELY_GENUINE,
    },
    priority_breakdown: priorityBreakdown,
    status_breakdown: statusBreakdown,
    image_authenticity_breakdown: imageAuthenticityBreakdown,
    category_breakdown: categoryBreakdown,
    department_breakdown: departmentBreakdown,
    trend,
    agent_health: {
      total_traces: traceCount,
      fallback_count: fallbackCount,
      fallback_rate_pct: traceCount > 0 ? Math.round((fallbackCount / traceCount) * 100) : 0,
      avg_latency_ms: avgLatencyMs,
    },
    _case_matrix: caseMatrix,
  };
}

/**
 * Calls Agent 6 (Escalation / Executive Briefing Agent) grounded strictly in real Postgres aggregates.
 */
export async function runExecutiveBriefing({ scopeDepartment = null, days = 14, category = null, actor }) {
  const rawStats = await computeLiveStatistics({ scopeDepartment, days, category });
  const caseMatrix = rawStats._case_matrix || [];
  const stats = { ...rawStats };
  delete stats._case_matrix;
  const scopeLabel = scopeDepartment
    ? `Department: ${scopeDepartment.replace(/_/g, ' ')}`
    : 'All Municipal Departments';

  const llmRes = await chatJson(
    'escalation',
    'You are Agent 6 — CivicResolve Executive Briefing Analyst. Generate an honest, concise briefing strictly from the supplied real database metrics. ' +
      'Never invent numbers, cases, or cross-assign priorities between categories: read exact category/department/priority/status pairings ONLY from case_matrix. ' +
      'Return ONLY JSON: {"headline": "concise 1-line title", "executive_summary": "2-3 sentence synthesis", "hotspots": ["up to 4 emerging category/dept hotspots"], "priority_risks": ["up to 3 risk items"], "recommended_actions": ["3-4 concrete operational actions"], "data_limitations": "brief note on small sample size or fallback rate"}',
    `Scope: ${scopeLabel} (last ${stats.days} days)\nMetrics JSON:\n${JSON.stringify({
      summary: stats.summary,
      case_matrix: caseMatrix,
      priority_breakdown: stats.priority_breakdown.map((p) => ({ name: p.name, count: p.count })),
      status_breakdown: (stats.status_breakdown || []).map((st) => ({ name: st.name, count: st.value })),
      image_authenticity: stats.image_authenticity_breakdown.map((i) => ({ name: i.name, count: i.value })),
      top_categories: stats.category_breakdown.slice(0, 6).map((c) => ({ name: c.name, count: c.value })),
      departments: stats.department_breakdown.slice(0, 6),
      agent_health: stats.agent_health,
    })}`,
    520,
    16000,
  );

  const d = llmRes.data && typeof llmRes.data === 'object' ? llmRes.data : {};
  const topCat = stats.category_breakdown[0];
  const briefing = {
    headline:
      (typeof d.headline === 'string' && d.headline.trim()) ||
      (stats.summary.total === 0
        ? `No grievances recorded for ${scopeLabel}`
        : `${stats.summary.active} Active · ${stats.summary.overdue} Overdue · ${stats.summary.high_or_critical} High/Critical`),
    executive_summary:
      (typeof d.executive_summary === 'string' && d.executive_summary.trim()) ||
      (stats.summary.total === 0
        ? `There are currently zero complaints matching ${scopeLabel}. Once residents submit issues, live Agent 6 insights will summarize trends and hotspots here.`
        : `Across ${stats.summary.total} live cases (${stats.summary.resolution_rate_pct}% closed), ${stats.summary.overdue} are past SLA and ${stats.summary.disputed} have open disputes or escalations. ${stats.summary.flagged_images} image submission(s) are flagged for manual authenticity review.`),
    hotspots:
      Array.isArray(d.hotspots) && d.hotspots.length > 0
        ? d.hotspots.slice(0, 5).map((x) => String(x))
        : topCat
          ? [`Top category: ${topCat.name} (${topCat.value} case${topCat.value === 1 ? '' : 's'})`]
          : ['No category hotspots detected in the current dataset.'],
    priority_risks:
      Array.isArray(d.priority_risks) && d.priority_risks.length > 0
        ? d.priority_risks.slice(0, 4).map((x) => String(x))
        : [
            ...(stats.summary.overdue > 0 ? [`${stats.summary.overdue} ticket(s) have exceeded target SLA.`] : []),
            ...(stats.summary.flagged_images > 0
              ? [`${stats.summary.flagged_images} image(s) marked Suspicious or Irrelevant require staff check.`]
              : []),
            ...(stats.summary.needs_admin_review > 0
              ? [`${stats.summary.needs_admin_review} case(s) awaiting Authorised Official review.`]
              : []),
          ].slice(0, 3),
    recommended_actions:
      Array.isArray(d.recommended_actions) && d.recommended_actions.length > 0
        ? d.recommended_actions.slice(0, 5).map((x) => String(x))
        : [
            'Prioritize SLA-overdue High and Critical cases in the department queue.',
            'Inspect any Suspicious or Irrelevant citizen photos before field dispatch.',
            'Run the Auto-Escalation Sweep to surface unacknowledged or disputed tickets.',
            'Record explicit Authorised Official approvals on pending verification cases.',
          ],
    data_limitations:
      (typeof d.data_limitations === 'string' && d.data_limitations.trim()) ||
      (llmRes.fallbackUsed
        ? `Live LLM briefing fallback triggered (${llmRes.error || 'unavailable'}); summary generated deterministically from live database counts.`
        : stats.summary.total < 5
          ? `Small live sample (${stats.summary.total} record(s)); treat trend insights as directional.`
          : `Based strictly on ${stats.summary.total} persisted Neon Postgres records (agent fallback rate ${stats.agent_health.fallback_rate_pct}%).`),
  };

  return {
    stats,
    briefing,
    generated_by: actor?.role || 'ADMINISTRATOR',
    model_id: llmRes.modelId,
    endpoint_type: llmRes.endpointType,
    key_alias: llmRes.keyAlias,
    fallback_used: llmRes.fallbackUsed,
    latency_ms: llmRes.latencyMs,
    generated_at: utcNowIso(),
  };
}
