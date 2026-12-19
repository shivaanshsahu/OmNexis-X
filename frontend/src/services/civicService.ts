import type {
  AdminDecisionPayload,
  AgentTrace,
  AuditLog,
  Dispute,
  Grievance,
  GrievanceDetailResponse,
  GrievanceFilters,
} from '../types/contract';
import { apiClient } from './api';

export async function fetchGrievances(filters?: GrievanceFilters): Promise<Grievance[]> {
  return apiClient.listGrievances(filters);
}

export async function fetchGrievanceDetail(id: string): Promise<GrievanceDetailResponse> {
  return apiClient.getGrievanceDetail(id);
}

export async function submitCitizenGrievance(formData: FormData): Promise<GrievanceDetailResponse> {
  return apiClient.createCitizenGrievance(formData);
}

export async function confirmResolution(
  grievanceId: string,
  payload: { citizen_id?: string; note: string },
): Promise<GrievanceDetailResponse> {
  return apiClient.citizenConfirm(grievanceId, payload);
}

export async function submitDispute(
  grievanceId: string,
  formData: FormData,
): Promise<GrievanceDetailResponse> {
  return apiClient.citizenDispute(grievanceId, formData);
}

export async function acceptGrievance(
  grievanceId: string,
  payload: { official_id?: string; note: string },
): Promise<GrievanceDetailResponse> {
  return apiClient.departmentAccept(grievanceId, payload);
}

export async function rejectGrievance(
  grievanceId: string,
  payload: { official_id?: string; reason: string },
): Promise<GrievanceDetailResponse> {
  return apiClient.departmentReject(grievanceId, payload);
}

export async function submitProgress(
  grievanceId: string,
  formData: FormData,
): Promise<GrievanceDetailResponse> {
  return apiClient.departmentProgress(grievanceId, formData);
}

export async function submitCompletionEvidence(
  grievanceId: string,
  formData: FormData,
): Promise<GrievanceDetailResponse> {
  return apiClient.departmentCompletionEvidence(grievanceId, formData);
}

export async function submitAdminDecision(
  grievanceId: string,
  payload: AdminDecisionPayload,
): Promise<GrievanceDetailResponse> {
  return apiClient.adminDecision(grievanceId, payload);
}

export async function triggerAdminAnalysis(
  grievanceId: string,
): Promise<{ run_id: string; traces: AgentTrace[] }> {
  return apiClient.adminAnalyze(grievanceId);
}

export async function fetchAllTraces(): Promise<AgentTrace[]> {
  return apiClient.listAllTraces();
}

export async function fetchAllDisputes(): Promise<Dispute[]> {
  return apiClient.listAllDisputes();
}

export async function fetchAllAuditLogs(): Promise<AuditLog[]> {
  return apiClient.listAllAuditLogs();
}
