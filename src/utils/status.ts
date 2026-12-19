import type { Department, GrievanceStatus } from '../types/contract';
import type { CoreAgentMeta, DepartmentMeta, PriorityLevel, StatusStyleMeta } from '../types/ui';

export const STATUS_META: Record<GrievanceStatus, StatusStyleMeta> = {
  OPEN: {
    label: 'Open',
    color: '#3478F6',
    bgClass: 'bg-[#3478F6]/15',
    textClass: 'text-[#6CA2FF]',
    borderClass: 'border-[#3478F6]/35',
    dotClass: 'bg-[#3478F6]',
    stageIndex: 0,
  },
  ASSIGNED: {
    label: 'Assigned',
    color: '#855BFF',
    bgClass: 'bg-[#855BFF]/15',
    textClass: 'text-[#AE91FF]',
    borderClass: 'border-[#855BFF]/35',
    dotClass: 'bg-[#855BFF]',
    stageIndex: 3,
  },
  IN_PROGRESS: {
    label: 'In Progress',
    color: '#00D5FF',
    bgClass: 'bg-[#00D5FF]/14',
    textClass: 'text-[#4CE1FF]',
    borderClass: 'border-[#00D5FF]/35',
    dotClass: 'bg-[#00D5FF]',
    stageIndex: 4,
  },
  PENDING_VERIFICATION: {
    label: 'Pending Verification',
    color: '#FFB547',
    bgClass: 'bg-[#FFB547]/15',
    textClass: 'text-[#FFC973]',
    borderClass: 'border-[#FFB547]/35',
    dotClass: 'bg-[#FFB547]',
    stageIndex: 6,
  },
  PARTIALLY_RESOLVED: {
    label: 'Partially Resolved',
    color: '#FFB547',
    bgClass: 'bg-[#FFB547]/15',
    textClass: 'text-[#FFC973]',
    borderClass: 'border-[#FFB547]/35',
    dotClass: 'bg-[#FFB547]',
    stageIndex: 6,
  },
  DISPUTED: {
    label: 'Disputed',
    color: '#FF5B6E',
    bgClass: 'bg-[#FF5B6E]/15',
    textClass: 'text-[#FF8593]',
    borderClass: 'border-[#FF5B6E]/40',
    dotClass: 'bg-[#FF5B6E]',
    stageIndex: 6,
  },
  ESCALATED: {
    label: 'Escalated',
    color: '#FF5B6E',
    bgClass: 'bg-[#FF5B6E]/20',
    textClass: 'text-[#FF8C9A]',
    borderClass: 'border-[#FF5B6E]/50',
    dotClass: 'bg-[#FF5B6E]',
    stageIndex: 7,
  },
  VERIFIED_RESOLVED: {
    label: 'Verified Resolved',
    color: '#16D6B0',
    bgClass: 'bg-[#16D6B0]/15',
    textClass: 'text-[#4EE5C7]',
    borderClass: 'border-[#16D6B0]/35',
    dotClass: 'bg-[#16D6B0]',
    stageIndex: 7,
  },
  CLOSED: {
    label: 'Closed',
    color: '#22C98B',
    bgClass: 'bg-[#22C98B]/15',
    textClass: 'text-[#52DBA7]',
    borderClass: 'border-[#22C98B]/35',
    dotClass: 'bg-[#22C98B]',
    stageIndex: 8,
  },
};

export const PRIORITY_META: Record<
  PriorityLevel,
  { label: string; color: string; bgClass: string; textClass: string; borderClass: string }
> = {
  LOW: {
    label: 'Low',
    color: '#94A6C8',
    bgClass: 'bg-[#94A6C8]/12',
    textClass: 'text-[#B5C4E0]',
    borderClass: 'border-[#94A6C8]/30',
  },
  MEDIUM: {
    label: 'Medium',
    color: '#3478F6',
    bgClass: 'bg-[#3478F6]/15',
    textClass: 'text-[#72A7FF]',
    borderClass: 'border-[#3478F6]/35',
  },
  HIGH: {
    label: 'High',
    color: '#FFB547',
    bgClass: 'bg-[#FFB547]/15',
    textClass: 'text-[#FFC973]',
    borderClass: 'border-[#FFB547]/35',
  },
  CRITICAL: {
    label: 'Critical',
    color: '#FF5B6E',
    bgClass: 'bg-[#FF5B6E]/18',
    textClass: 'text-[#FF8C9A]',
    borderClass: 'border-[#FF5B6E]/45',
  },
};

export const DEPARTMENTS: DepartmentMeta[] = [
  {
    id: 'stormwater_drainage',
    name: 'Stormwater & Drainage',
    shortName: 'Drainage',
    leadOfficer: 'Eng. Ramesh Kulkarni',
    slaHours: 36,
    categories: ['drainage_waterlogging', 'stormwater_blockage', 'overflowing_culvert'],
    accentColor: '#00D5FF',
    contactEmail: 'drainage@civix.example.gov',
    activeCrews: 6,
  },
  {
    id: 'roads_pwd',
    name: 'Roads & Public Works (PWD)',
    shortName: 'Roads & PWD',
    leadOfficer: 'Eng. Meera Deshmukh',
    slaHours: 72,
    categories: ['pothole_road_damage', 'footpath_hazard', 'broken_divider'],
    accentColor: '#3478F6',
    contactEmail: 'pwd@civix.example.gov',
    activeCrews: 9,
  },
  {
    id: 'sanitation',
    name: 'Sanitation & Solid Waste',
    shortName: 'Sanitation',
    leadOfficer: 'Officer Sanjay Verma',
    slaHours: 24,
    categories: ['garbage_dump', 'waste_pickup_missed', 'bio_hazard_debris'],
    accentColor: '#16D6B0',
    contactEmail: 'sanitation@civix.example.gov',
    activeCrews: 11,
  },
  {
    id: 'water_supply',
    name: 'Water Supply & Pipelines',
    shortName: 'Water Supply',
    leadOfficer: 'Eng. Kavita Nair',
    slaHours: 24,
    categories: ['pipe_leakage', 'contaminated_water', 'low_pressure'],
    accentColor: '#3478F6',
    contactEmail: 'water@civix.example.gov',
    activeCrews: 5,
  },
  {
    id: 'street_lighting',
    name: 'Street Lighting & Electrical',
    shortName: 'Lighting',
    leadOfficer: 'Eng. Arun Joshi',
    slaHours: 48,
    categories: ['streetlight_outage', 'exposed_wiring', 'signal_malfunction'],
    accentColor: '#FFB547',
    contactEmail: 'lighting@civix.example.gov',
    activeCrews: 4,
  },
  {
    id: 'school_zone_safety',
    name: 'School Zone & Traffic Safety',
    shortName: 'School Safety',
    leadOfficer: 'Insp. Priya Sharma',
    slaHours: 18,
    categories: ['school_crossing_hazard', 'school_zone_waterlogging', 'missing_signage'],
    accentColor: '#855BFF',
    contactEmail: 'schoolsafety@civix.example.gov',
    activeCrews: 3,
  },
  {
    id: 'general_civic',
    name: 'General Civic Affairs',
    shortName: 'General Civic',
    leadOfficer: 'Dir. Vikram Patel',
    slaHours: 96,
    categories: ['encroachment', 'park_maintenance', 'other_civic'],
    accentColor: '#94A6C8',
    contactEmail: 'civic@civix.example.gov',
    activeCrews: 4,
  },
];

export const DEPARTMENT_MAP: Record<Department, DepartmentMeta> = DEPARTMENTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<Department, DepartmentMeta>,
);

export const CATEGORY_OPTIONS = [
  { value: 'drainage_waterlogging', label: 'Drainage & Waterlogging', dept: 'stormwater_drainage' as Department },
  { value: 'school_zone_waterlogging', label: 'School Zone Waterlogging', dept: 'school_zone_safety' as Department },
  { value: 'pothole_road_damage', label: 'Potholes & Road Damage', dept: 'roads_pwd' as Department },
  { value: 'garbage_dump', label: 'Garbage & Sanitation', dept: 'sanitation' as Department },
  { value: 'pipe_leakage', label: 'Water Pipe Leakage', dept: 'water_supply' as Department },
  { value: 'streetlight_outage', label: 'Streetlight Outage', dept: 'street_lighting' as Department },
  { value: 'footpath_hazard', label: 'Broken Footpath / Ramp', dept: 'roads_pwd' as Department },
  { value: 'school_crossing_hazard', label: 'School Crossing Safety', dept: 'school_zone_safety' as Department },
  { value: 'contaminated_water', label: 'Water Contamination', dept: 'water_supply' as Department },
  { value: 'other_civic', label: 'Other Civic Grievance', dept: 'general_civic' as Department },
];

export function formatCategory(cat: string): string {
  const found = CATEGORY_OPTIONS.find((c) => c.value === cat);
  if (found) return found.label;
  return cat
    .split('_')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

export const CORE_AGENTS: CoreAgentMeta[] = [
  {
    id: 'intake',
    label: 'Intake Agent',
    shortLabel: 'Intake',
    accent: '#3478F6',
    purpose:
      'Parses citizen complaints into structured civic records, extracts asset hints and landmarks, and logs missing non-critical details without over-blocking intake.',
    responsibilities: [
      'Normalize free-text grievance descriptions into structured JSON fields',
      'Detect severity, urgency, road-side clues, and nearby landmarks',
      'Flag omitted non-critical metadata (e.g., gate_label) as explicit uncertainty',
      'Trigger safe non-destructive intake even when partial details are missing',
    ],
    inputSchema: ['title', 'description', 'category', 'latitude', 'longitude', 'optional photo/caption'],
    outputSchema: ['structured_summary', 'asset_hints', 'landmark_clues', 'missing_fields[]'],
    modelKey: 'intake_coordination_escalation',
    fallbackRule: 'Rotate key pool on HTTP 429/timeout -> global default key',
    endpointType: 'chat_completions',
    symbolicGuard: 'Input schema check + non-blocking optional-field policy',
  },
  {
    id: 'investigation',
    label: 'Investigation Agent',
    shortLabel: 'Investigation',
    accent: '#00D5FF',
    purpose:
      'Performs semantic + spatial deduplication to prevent blind duplicate merging across opposite sides of roads, conflicting landmarks, or separate civic assets.',
    responsibilities: [
      'Embed incoming complaint text and retrieve semantically similar historical cases',
      'Rerank candidate matches or automatically fall back to local cosine similarity',
      'Execute deterministic Haversine + road-centerline signed-offset check (geo_check)',
      'Always override high semantic similarity when geo_check reports OPPOSITE_SIDE',
    ],
    inputSchema: ['query_text', 'stored_passage_vectors', 'coordinates', 'road_segment_id', 'side_of_road'],
    outputSchema: ['similarity_score', 'distance_m', 'geo_relation', 'merge_allowed', 'fallback_used'],
    modelKey: 'embeddings',
    secondaryModelKey: 'rerank',
    fallbackRule: 'Mandatory local cosine similarity fallback on rerank 403/404/timeout',
    endpointType: 'embeddings + reranking',
    symbolicGuard: 'geo_check + duplicate_guard (ALWAYS beats semantic similarity)',
  },
  {
    id: 'routing',
    label: 'Routing & Gating Agent',
    shortLabel: 'Routing',
    accent: '#855BFF',
    purpose:
      'Produces calibrated department routing probabilities, resolution confidence scores, and blind-merge risk gating paired with the deterministic ownership matrix.',
    responsibilities: [
      'Score department ownership candidates (choice question)',
      'Evaluate confidence that the full original complaint is resolved (score question)',
      'Assess risk that merging or closing hides unresolved opposite-side scope (noul)',
      'Combine calibrated probabilities with hard department_router rules',
    ],
    inputSchema: ['category', 'geo_relation', 'distance_m', 'vision_verdict', 'open_disputes'],
    outputSchema: ['department_route', 'resolution_confidence', 'blind_merge_risk', 'routing_matrix_key'],
    modelKey: 'routing',
    fallbackRule: 'Automatic fallback to Intake/Coordination Lightning model on Decision endpoint error',
    endpointType: 'systemone',
    symbolicGuard: 'department_router + state_machine transition validator',
  },
  {
    id: 'coordination',
    label: 'Coordination Agent',
    shortLabel: 'Coordination',
    accent: '#16D6B0',
    purpose:
      'Drafts clear department handoff briefs, citizen status updates, progress summaries, and targeted follow-up evidence requests without bypassing server-side state checks.',
    responsibilities: [
      'Generate structured department assignment briefs with location & road-side notes',
      'Draft plain-language citizen updates including explicit uncertainty statements',
      'Compose specific missing-angle or landmark evidence requests',
      'Maintain cross-team visibility for multi-department or split-scope cases',
    ],
    inputSchema: ['grievance_state', 'routing_decision', 'geo_summary', 'uncertainty_notes'],
    outputSchema: ['handoff_brief', 'citizen_update', 'evidence_request_draft'],
    modelKey: 'intake_coordination_escalation',
    fallbackRule: 'Rotate key pool on HTTP 429/timeout -> deterministic template notice',
    endpointType: 'chat_completions',
    symbolicGuard: 'Read-only messaging — cannot mutate status or unlock official_lock',
  },
  {
    id: 'verification',
    label: 'Verification Agent',
    shortLabel: 'Verification',
    accent: '#22C98B',
    purpose:
      'Compares initial resident photos, department completion photos, and citizen dispute counter-evidence to detect partial work, occlusion, or opposite-gate mismatches.',
    responsibilities: [
      'Analyze base64 citizen & department photos with defensive JSON extraction',
      'Strip reasoning blocks and store short safe excerpts for audit inspection',
      'Identify standing water, occlusion, lighting, or opposite-side landmark clues',
      'Feed validated verdict to Routing/Gating Agent — never auto-closes a case',
    ],
    inputSchema: ['RESIDENT_INITIAL', 'DEPT_COMPLETION', 'RESIDENT_DISPUTE', 'GPS & side_of_road'],
    outputSchema: ['verdict', 'same_scene_clues', 'occlusion_issues', 'confidence_score', 'uncertainty_note'],
    modelKey: 'vision',
    fallbackRule: 'Retry defensive parse; else record verdict="UNCERTAIN" & escalate',
    endpointType: 'vision_chat',
    symbolicGuard: 'official_lock remains TRUE on completion upload (moves to PENDING_VERIFICATION)',
  },
  {
    id: 'escalation',
    label: 'Escalation Agent',
    shortLabel: 'Escalation',
    accent: '#FF5B6E',
    purpose:
      'Automatically escalates department rejections, citizen counter-evidence, opposite-side conflicts, and uncertain verification verdicts to Administrator Review.',
    responsibilities: [
      'Trigger on department rejection (reason required)',
      'Escalate citizen disputes and preserve immutable prior conclusions',
      'Flag NO_MERGE / OPPOSITE_SIDE scope conflicts for potential case splitting',
      'Route low-confidence or unparseable vision evidence directly to human authority',
    ],
    inputSchema: ['dispute_event', 'dept_rejection_reason', 'verification_verdict', 'geo_conflict'],
    outputSchema: ['escalation_level', 'needs_admin_review', 'admin_brief', 'recommended_actions[]'],
    modelKey: 'intake_coordination_escalation',
    fallbackRule: 'Deterministic server-side escalation rules always fire on failure',
    endpointType: 'chat_completions + local_guards',
    symbolicGuard: 'audit_logger + official_lock (Administrator sign-off required)',
  },
];

export const LIFECYCLE_STAGES = [
  { key: 'submitted', label: 'Complaint Submitted', desc: 'Citizen report & optional GPS/photo captured safely.' },
  { key: 'investigation', label: 'AI Investigation', desc: 'Intake structures details, landmarks & missing gaps.' },
  { key: 'duplicate', label: 'Duplicate Check', desc: 'Embeddings + rerank/cosine + hard geo_check override.' },
  { key: 'assigned', label: 'Department Assigned', desc: 'Routing Agent + ownership matrix assigns municipal unit.' },
  { key: 'action', label: 'Department Action', desc: 'Official accepts case, mobilizes crew & logs progress.' },
  { key: 'evidence', label: 'Evidence Submitted', desc: 'Department uploads completion photo & location metadata.' },
  { key: 'verification', label: 'AI Verification', desc: 'Vision compares before/after & checks unresolved scope.' },
  { key: 'approval', label: 'Official Approval', desc: 'Authorised Official reviews lock, disputes & rationale.' },
  { key: 'resolved', label: 'Resolved', desc: 'Case closed strictly after explicit human sign-off.' },
];
