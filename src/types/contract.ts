// TypeScript contract aligned with backend CONTRACT.md schema and API responses

export type GrievanceStatus =
  | 'OPEN'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'PENDING_VERIFICATION'
  | 'PARTIALLY_RESOLVED'
  | 'DISPUTED'
  | 'ESCALATED'
  | 'VERIFIED_RESOLVED'
  | 'CLOSED';

export type DeptAckStatus = 'PENDING_ACK' | 'ACCEPTED' | 'REJECTED';

export type Department =
  | 'stormwater_drainage'
  | 'roads_pwd'
  | 'sanitation'
  | 'water_supply'
  | 'street_lighting'
  | 'school_zone_safety'
  | 'general_civic';

export type ActorRole = 'CITIZEN' | 'DEPARTMENT_OFFICIAL' | 'ADMINISTRATOR' | 'SYSTEM_GUARD';

export type SideOfRoad = 'SIDE_A' | 'SIDE_B' | 'NORTH' | 'SOUTH' | 'EAST' | 'WEST' | 'UNCERTAIN';

export type GeoRelation = 'SAME_SPOT' | 'SAME_SIDE' | 'OPPOSITE_SIDE' | 'DISTANT' | 'UNCERTAIN';

export type EvidenceRole =
  | 'RESIDENT_INITIAL'
  | 'DEPT_PROGRESS'
  | 'DEPT_COMPLETION'
  | 'RESIDENT_DISPUTE'
  | 'OFFICIAL_INSPECTION';

export type DisputeType =
  | 'OPPOSITE_SIDE_UNRESOLVED'
  | 'PARTIAL_RESOLUTION'
  | 'EVIDENCE_CONTRADICTION'
  | 'DEPT_REJECTION'
  | 'WRONG_DEPARTMENT'
  | 'DUPLICATE_REJECTED'
  | 'MANUAL_ESCALATION';

export type DisputeStatus =
  | 'OPEN'
  | 'UNDER_ADMIN_REVIEW'
  | 'UPHELD_REOPENED'
  | 'UPHELD_SPLIT_SCOPE'
  | 'DISMISSED_BY_OFFICIAL';

export type AdminAction =
  | 'ACCEPT_REQUEST'
  | 'APPROVE_CLOSE'
  | 'REQUEST_MORE_EVIDENCE'
  | 'MARK_PARTIAL'
  | 'REOPEN'
  | 'SPLIT_NEW_CASE'
  | 'REASSIGN_DEPT'
  | 'DISMISS_DISPUTE';

export type AgentName =
  | 'intake'
  | 'investigation'
  | 'routing'
  | 'coordination'
  | 'verification'
  | 'escalation'
  | 'safety'
  | 'symbolic_guard'
  | 'human:official';

export type EndpointType =
  | 'chat_completions'
  | 'embeddings'
  | 'reranking'
  | 'systemone'
  | 'vision_chat'
  | 'safety_guard'
  | 'local_python'
  | 'local_cosine_fallback';

export type TracePhase = 'PLAN' | 'TOOL_CALL' | 'TOOL_RESULT' | 'UNCERTAINTY' | 'DECISION';

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

export interface HealthResponse {
  status: string;
  database_dialect: string;
  db_backend?: string;
  database_ready?: boolean;
  database_note?: string;
  storage_backend?: string;
  vercel_blob_configured?: boolean;
  max_image_upload_mb?: number;
  max_video_upload_mb?: number;
  nvidia_keys_configured?: {
    intake: boolean;
    retrieval: boolean;
    routing: boolean;
    vision: boolean;
    pool_count: number;
    default: boolean;
    safety: boolean;
  };
  models?: {
    intake_coordination_escalation: string;
    embeddings: string;
    rerank: string;
    routing: string;
    vision: string;
    safety: string;
  };
}

export type ImageAuthenticityStatus =
  | 'LIKELY_GENUINE'
  | 'SUSPICIOUS'
  | 'IRRELEVANT'
  | 'UNCERTAIN'
  | 'NO_PHOTO';

export interface ImageVerificationSummary {
  has_image?: boolean;
  status: ImageAuthenticityStatus | string;
  label: string;
  confidence_score?: number | null;
  matches_description?: boolean | null;
  match_note?: string | null;
  visible_issue_summary?: string | null;
  uncertainty_note?: string | null;
}

export interface ResolutionChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface AgentDecisionSummary {
  agent: string;
  decision: string;
  detail: string;
  confidence_score?: number | null;
  fallback_used?: boolean;
}

export interface GrievanceAiAnalysis {
  run_id?: string;
  severity?: string;
  priority_level?: string;
  priority_reasoning?: string;
  sla_hours?: number;
  sla_label?: string;
  asset_hint?: string | null;
  landmark_clues?: string | null;
  summary?: string;
  handoff_brief?: string;
  citizen_update?: string;
  recommended_department?: string;
  department?: string;
  image_verification?: ImageVerificationSummary;
  image_verification_status?: string;
  image_verification_label?: string;
  image_match_note?: string;
  resolution_checklist?: ResolutionChecklistItem[];
  agent_decisions?: AgentDecisionSummary[];
  verification?: Record<string, unknown>;
  escalation?: Record<string, unknown>;
  confidence_score?: number;
  missing_fields?: string[];
  uncertainty_note?: string | null;
}

export interface DraftCitizenUpdateResponse {
  run_id: string;
  draft_message: string;
  tone: 'empathetic' | 'informative' | 'urgent';
  next_step: string;
  model_id: string | null;
  endpoint_type: string;
  key_alias: string;
  fallback_used: boolean;
  latency_ms: number | null;
  error?: string | null;
}

export interface EscalatedSweepCase {
  id: string;
  title: string;
  department: Department;
  priority: string;
  status: GrievanceStatus;
  reasons: string[];
  brief: string;
  escalation_level: number;
  newly_escalated: boolean;
  run_id: string;
}

export interface EscalationSweepResponse {
  scanned_count: number;
  candidate_count: number;
  escalated_count: number;
  skipped_count: number;
  scope_department: string | null;
  swept_at: string;
  escalated_cases: EscalatedSweepCase[];
}

export interface LiveStatisticsResponse {
  scope_department: string | null;
  days: number;
  category: string | null;
  generated_at: string;
  summary: {
    total: number;
    active: number;
    resolved: number;
    overdue: number;
    disputed: number;
    escalated: number;
    needs_admin_review: number;
    avg_resolution_hours: number;
    resolution_rate_pct: number;
    high_or_critical: number;
    flagged_images: number;
    verified_genuine_images: number;
  };
  priority_breakdown: Array<{ name: string; priority: string; count: number; value: number; color: string }>;
  status_breakdown?: Array<{ status: string; name: string; value: number; color: string }>;
  image_authenticity_breakdown: Array<{ name: string; status: string; value: number; color: string }>;
  category_breakdown: Array<{ category: string; name: string; value: number; color: string }>;
  department_breakdown: Array<{ deptId: string; department: string; total: number; active: number; resolved: number; disputed: number }>;
  trend: Array<{ date: string; submitted: number; resolved: number; disputed: number }>;
  agent_health: {
    total_traces: number;
    fallback_count: number;
    fallback_rate_pct: number;
    avg_latency_ms: number;
  };
}

export interface ExecutiveBriefingResponse {
  stats: LiveStatisticsResponse;
  briefing: {
    headline: string;
    executive_summary: string;
    hotspots: string[];
    priority_risks: string[];
    recommended_actions: string[];
    data_limitations: string;
  };
  generated_by: string;
  model_id: string | null;
  endpoint_type: string;
  key_alias: string;
  fallback_used: boolean;
  latency_ms: number | null;
  generated_at: string;
}

export interface Grievance {
  id: string;
  title: string;
  description: string;
  category: string;
  status: GrievanceStatus;
  department: Department;
  dept_ack_status: DeptAckStatus;
  routing_matrix_key: string | null;
  latitude: number;
  longitude: number;
  gps_accuracy_m: number | null;
  road_segment_id: string | null;
  side_of_road: SideOfRoad;
  gate_label: string | null;
  parent_grievance_id: string | null;
  official_lock: boolean;
  needs_admin_review: boolean;
  escalation_level: number;
  citizen_confirmed: boolean;
  revision_count: number;
  confidence_score: number | null;
  last_agent_name: AgentName | null;
  current_conclusion: string | null;
  uncertainty_note: string | null;
  official_decision_by: string | null;
  official_decision_role: ActorRole | null;
  official_decision_at: string | null;
  official_decision_note: string | null;
  created_at: string;
  updated_at: string;
  // Optional metadata surfaced by UI/demo adapter (never blocks contract payload)
  citizen_id?: string;
  citizen_name?: string;
  contact_email?: string;
  contact_phone?: string;
  location_label?: string;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  due_at?: string;
  has_open_dispute?: boolean;
  estimated_next_update?: string;
  evidence_count?: number;
  dispute_count?: number;
  ai_analysis?: GrievanceAiAnalysis;
}

export interface EvidenceUpload {
  id: string;
  grievance_id: string;
  role: EvidenceRole;
  uploader_id: string;
  uploader_name: string;
  uploader_role: ActorRole;
  file_path: string;
  storage_url?: string | null;
  media_type?: string | null;
  mime_type: string;
  caption: string;
  latitude: number | null;
  longitude: number | null;
  gps_accuracy_m: number | null;
  side_of_road: SideOfRoad;
  gate_label: string | null;
  captured_at: string;
  uploaded_at: string;
  analysis_model_id: string | null;
  ai_analysis_json: Record<string, unknown> | null;
  raw_reasoning_excerpt: string | null;
  preview_url?: string;
}

export interface Dispute {
  id: string;
  grievance_id: string;
  trigger_evidence_id: string | null;
  related_grievance_id: string | null;
  triggered_by_role: ActorRole;
  escalated_by_agent: AgentName;
  dispute_type: DisputeType;
  status: DisputeStatus;
  summary: string;
  geo_comparison_json: Record<string, unknown> | null;
  visual_comparison_json: Record<string, unknown> | null;
  previous_conclusion: string | null;
  revised_conclusion: string | null;
  uncertainty_statement: string | null;
  created_at: string;
  resolved_at: string | null;
  resolved_by_official: string | null;
  official_rationale: string | null;
}

export interface TraceToolCall {
  tool: string;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
}

export interface AgentTrace {
  id: string;
  grievance_id: string;
  run_id: string;
  seq: number;
  phase: TracePhase;
  agent_name: AgentName;
  model_id: string | null;
  endpoint_type: EndpointType;
  key_alias: string;
  tool_calls: TraceToolCall[];
  confidence_score: number | null;
  uncertainty_note: string | null;
  fallback_used: boolean;
  summary: string;
  payload: Record<string, unknown>;
  latency_ms: number | null;
  retry_count: number;
  created_at: string;
}

export interface AuditLog {
  id: string;
  grievance_id: string;
  actor_id: string;
  actor_role: ActorRole;
  action: string;
  from_status: GrievanceStatus | null;
  to_status: GrievanceStatus | null;
  rationale: string | null;
  metadata_json: Record<string, unknown>;
  created_at: string;
}

export interface RoadReference {
  road_segment_id: string;
  name: string;
  centerline: Array<[number, number]>;
  side_a_label: string;
  side_b_label: string;
  landmark_points?: Array<{ label: string; lat: number; lng: number; side: SideOfRoad }>;
}

export interface GrievanceDetailResponse {
  grievance: Grievance;
  evidence_uploads: EvidenceUpload[];
  disputes: Dispute[];
  agent_traces: AgentTrace[];
  audit_logs: AuditLog[];
  road_reference: RoadReference | null;
  allowed_actions: string[];
}

export interface AdminDecisionPayload {
  actor_id: string;
  actor_role: 'ADMINISTRATOR';
  action: AdminAction;
  rationale: string;
  target_department?: Department | null;
  split_evidence_id?: string | null;
  override_dispute_warning?: boolean;
}

export interface GrievanceFilters {
  status?: GrievanceStatus | '';
  department?: Department | '';
  dept_ack_status?: DeptAckStatus | '';
  has_open_dispute?: boolean;
  needs_admin_review?: boolean;
  search?: string;
}
