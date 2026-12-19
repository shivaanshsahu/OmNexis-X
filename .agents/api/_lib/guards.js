import { dbQuery, newUuid, utcNowIso } from './db.js';

export const DEPARTMENT_MATRIX = {
  drainage_waterlogging: 'stormwater_drainage',
  stormwater_blockage: 'stormwater_drainage',
  overflowing_culvert: 'stormwater_drainage',
  school_zone_waterlogging: 'stormwater_drainage',
  pothole_road_damage: 'roads_pwd',
  footpath_hazard: 'roads_pwd',
  broken_divider: 'roads_pwd',
  garbage_dump: 'sanitation',
  waste_pickup_missed: 'sanitation',
  bio_hazard_debris: 'sanitation',
  pipe_leakage: 'water_supply',
  contaminated_water: 'water_supply',
  low_pressure: 'water_supply',
  streetlight_outage: 'street_lighting',
  exposed_wiring: 'street_lighting',
  signal_malfunction: 'street_lighting',
  school_crossing_hazard: 'school_zone_safety',
  missing_signage: 'school_zone_safety',
  encroachment: 'general_civic',
  park_maintenance: 'general_civic',
  other_civic: 'general_civic',
};

export const VALID_DEPARTMENTS = [...new Set(Object.values(DEPARTMENT_MATRIX))].sort();

const OPPOSITE_PAIRS = new Set([
  'NORTH|SOUTH',
  'SOUTH|NORTH',
  'EAST|WEST',
  'WEST|EAST',
  'SIDE_A|SIDE_B',
  'SIDE_B|SIDE_A',
]);

export const ALLOWED_TRANSITIONS = {
  'OPEN|system': ['ASSIGNED'],
  'OPEN|ADMINISTRATOR': ['ASSIGNED', 'IN_PROGRESS', 'CLOSED'],
  'ASSIGNED|DEPARTMENT_OFFICIAL': ['IN_PROGRESS', 'ESCALATED', 'PENDING_VERIFICATION'],
  'IN_PROGRESS|DEPARTMENT_OFFICIAL': ['PENDING_VERIFICATION', 'ESCALATED', 'IN_PROGRESS'],
  'PENDING_VERIFICATION|CITIZEN': ['PENDING_VERIFICATION', 'DISPUTED', 'PARTIALLY_RESOLVED'],
  'ASSIGNED|CITIZEN': ['DISPUTED', 'PARTIALLY_RESOLVED'],
  'IN_PROGRESS|CITIZEN': ['DISPUTED', 'PARTIALLY_RESOLVED'],
  'PENDING_VERIFICATION|ADMINISTRATOR': [
    'IN_PROGRESS',
    'PARTIALLY_RESOLVED',
    'PENDING_VERIFICATION',
    'VERIFIED_RESOLVED',
    'CLOSED',
    'ASSIGNED',
  ],
  'DISPUTED|ADMINISTRATOR': [
    'IN_PROGRESS',
    'PARTIALLY_RESOLVED',
    'PENDING_VERIFICATION',
    'VERIFIED_RESOLVED',
    'CLOSED',
    'ASSIGNED',
  ],
  'PARTIALLY_RESOLVED|ADMINISTRATOR': [
    'IN_PROGRESS',
    'PARTIALLY_RESOLVED',
    'PENDING_VERIFICATION',
    'VERIFIED_RESOLVED',
    'CLOSED',
    'ASSIGNED',
  ],
  'ESCALATED|ADMINISTRATOR': [
    'IN_PROGRESS',
    'PARTIALLY_RESOLVED',
    'PENDING_VERIFICATION',
    'VERIFIED_RESOLVED',
    'CLOSED',
    'ASSIGNED',
  ],
  'ASSIGNED|ADMINISTRATOR': ['IN_PROGRESS', 'PARTIALLY_RESOLVED', 'ASSIGNED', 'CLOSED'],
  'IN_PROGRESS|ADMINISTRATOR': ['IN_PROGRESS', 'PARTIALLY_RESOLVED', 'ASSIGNED', 'CLOSED'],
  'VERIFIED_RESOLVED|ADMINISTRATOR': ['CLOSED', 'IN_PROGRESS'],
  'CLOSED|ADMINISTRATOR': ['IN_PROGRESS', 'OPEN'],
};

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

export function haversineM(lat1, lng1, lat2, lng2) {
  const r = 6371000.0;
  const p1 = toRadians(lat1);
  const p2 = toRadians(lat2);
  const dp = toRadians(lat2 - lat1);
  const dl = toRadians(lng2 - lng1);
  const a =
    Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0.0, 1 - a)));
}

export function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) {
    return 0.0;
  }
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    const x = Number(a[i]) || 0;
    const y = Number(b[i]) || 0;
    dot += x * y;
    na += x * x;
    nb += y * y;
  }
  if (na === 0 || nb === 0) return 0.0;
  return Math.max(-1.0, Math.min(1.0, dot / (Math.sqrt(na) * Math.sqrt(nb))));
}

/**
 * Hard deterministic spatial guard — ALWAYS overrides semantic similarity.
 */
export function geoCheck(
  lat1,
  lng1,
  side1,
  gate1,
  lat2,
  lng2,
  side2,
  gate2,
  accuracyM = null,
) {
  const dist = Math.round(haversineM(lat1, lng1, lat2, lng2) * 100) / 100;
  const s1 = String(side1 || 'UNCERTAIN').toUpperCase();
  const s2 = String(side2 || 'UNCERTAIN').toUpperCase();
  const g1 = String(gate1 || '').trim().toLowerCase();
  const g2 = String(gate2 || '').trim().toLowerCase();

  const conflictingGates =
    g1 &&
    g2 &&
    g1 !== g2 &&
    ((g1.includes('north') && g2.includes('south')) ||
      (g1.includes('south') && g2.includes('north')) ||
      (g1.includes('east') && g2.includes('west')) ||
      (g1.includes('west') && g2.includes('east')));

  if (OPPOSITE_PAIRS.has(`${s1}|${s2}`) || conflictingGates) {
    return {
      distance_m: dist,
      relation: 'OPPOSITE_SIDE',
      merge_allowed: false,
      reason: `Hard geo_check detected opposite sides (${s1} vs ${s2}) / conflicting landmarks.`,
    };
  }

  if (dist > 80.0) {
    return {
      distance_m: dist,
      relation: 'DISTANT',
      merge_allowed: false,
      reason: `Distance ${dist}m exceeds duplicate radius (80m).`,
    };
  }

  if (accuracyM !== null && accuracyM > 25.0) {
    return {
      distance_m: dist,
      relation: 'UNCERTAIN',
      merge_allowed: false,
      reason: `GPS accuracy ±${accuracyM}m too noisy to permit blind merge.`,
    };
  }

  if (s1 === 'UNCERTAIN' || s2 === 'UNCERTAIN') {
    return {
      distance_m: dist,
      relation: 'UNCERTAIN',
      merge_allowed: false,
      reason: 'One or both reports lack side_of_road; anti-blind-merge keeps separate.',
    };
  }

  if (s1 === s2 && dist <= 12.0) {
    return {
      distance_m: dist,
      relation: 'SAME_SPOT',
      merge_allowed: true,
      reason: `Same side (${s1}) within ${dist}m — eligible for human duplicate review.`,
    };
  }

  if (s1 === s2) {
    return {
      distance_m: dist,
      relation: 'SAME_SIDE',
      merge_allowed: false,
      reason: `Same side (${s1}) but ${dist}m apart — do not blind-merge.`,
    };
  }

  return {
    distance_m: dist,
    relation: 'UNCERTAIN',
    merge_allowed: false,
    reason: 'Road-side relation could not be verified safely.',
  };
}

export function departmentRouter(category, _aiChoice = null) {
  const det = DEPARTMENT_MATRIX[category] || 'general_civic';
  return {
    department: det,
    routingMatrixKey: `${category}:${det}`,
  };
}

/**
 * Anti-blind-merge gate: geo_check ALWAYS beats semantic similarity.
 */
export function duplicateGuard(similarity, geoResult) {
  const allowed = Boolean(geoResult?.merge_allowed) && similarity >= 0.88;
  return {
    semantic_similarity: Math.round(similarity * 10000) / 10000,
    geo_relation: geoResult?.relation || 'UNCERTAIN',
    distance_m: geoResult?.distance_m ?? null,
    merge_allowed: allowed,
    verdict: allowed ? 'POSSIBLE_DUPLICATE_REVIEW' : 'NO_MERGE',
  };
}

export function validateTransition(fromStatus, toStatus, actorRole) {
  const allowed = ALLOWED_TRANSITIONS[`${fromStatus}|${actorRole}`] || [];
  return allowed.includes(toStatus);
}

/**
 * Mandatory Official Authority Red Line:
 * No agent, citizen confirmation, or department upload can close a case.
 */
export function enforceOfficialLock(
  actorRole,
  action,
  hasOpenDispute,
  overrideDisputeWarning,
) {
  if (action === 'APPROVE_CLOSE') {
    if (actorRole !== 'ADMINISTRATOR') {
      return {
        allowed: false,
        code: 'OFFICIAL_LOCK_ACTIVE',
        message: 'No case can close without explicit Authorised Official Approval.',
      };
    }
    if (hasOpenDispute && !overrideDisputeWarning) {
      return {
        allowed: false,
        code: 'DISPUTE_OVERRIDE_REQUIRED',
        message:
          'Cannot APPROVE_CLOSE while an open dispute exists without explicit override_dispute_warning=true.',
      };
    }
  }
  return { allowed: true, code: null, message: null };
}

export function computeAllowedActions(grievance, hasOpenDispute) {
  const actions = [];
  if (grievance.status === 'ASSIGNED') {
    actions.push('accept', 'reject', 'progress');
  }
  if (grievance.status === 'IN_PROGRESS') {
    actions.push('progress', 'completion-evidence', 'reject');
  }
  if (['PENDING_VERIFICATION', 'ASSIGNED', 'IN_PROGRESS'].includes(grievance.status)) {
    actions.push('dispute');
  }
  if (grievance.status === 'PENDING_VERIFICATION') {
    actions.push('confirm');
  }
  if (
    ['PENDING_VERIFICATION', 'DISPUTED', 'PARTIALLY_RESOLVED', 'ESCALATED'].includes(
      grievance.status,
    )
  ) {
    actions.push('admin:decision');
  }
  if (hasOpenDispute) {
    actions.push('override_dispute_warning_required_for_close');
  }
  if (grievance.status === 'CLOSED') {
    actions.push('admin:REOPEN');
  }
  return actions;
}

export async function appendAuditLog({
  grievanceId,
  actorId,
  actorRole,
  action,
  fromStatus = null,
  toStatus = null,
  rationale = null,
  metadata = {},
}) {
  const id = newUuid();
  const createdAt = utcNowIso();
  const rows = await dbQuery(
    `INSERT INTO audit_logs (
      id, grievance_id, actor_id, actor_role, action, from_status, to_status, rationale, metadata_json, created_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10)
    RETURNING *`,
    [
      id,
      grievanceId,
      actorId,
      actorRole,
      action,
      fromStatus,
      toStatus,
      rationale,
      JSON.stringify(metadata || {}),
      createdAt,
    ],
  );
  return rows[0];
}

export async function pushNotification({
  recipientRole,
  title,
  message,
  type = 'info',
  grievanceId = null,
  recipientUserId = null,
}) {
  const id = newUuid();
  const createdAt = utcNowIso();
  const rows = await dbQuery(
    `INSERT INTO notifications (
      id, recipient_role, recipient_user_id, grievance_id, title, message, type, read, created_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,FALSE,$8)
    RETURNING *`,
    [id, recipientRole, recipientUserId, grievanceId, title.slice(0, 160), message, type, createdAt],
  );
  return rows[0];
}
