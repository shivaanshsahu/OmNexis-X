import type {
  AdminDecisionPayload,
  AgentTrace,
  AuditLog,
  Dispute,
  Grievance,
  GrievanceDetailResponse,
  GrievanceFilters,
} from '../types/contract';
import { apiClient, type FirebaseMediaItem } from './api';

export type { FirebaseMediaItem };

export async function fetchGrievances(filters?: GrievanceFilters): Promise<Grievance[]> {
  return apiClient.listGrievances(filters);
}

export async function fetchGrievanceDetail(id: string): Promise<GrievanceDetailResponse> {
  return apiClient.getGrievanceDetail(id);
}

export async function submitCitizenGrievance(formData: FormData): Promise<GrievanceDetailResponse> {
  return apiClient.createCitizenGrievance(formData);
}

export interface SubmitGrievanceInput {
  title: string;
  description: string;
  category: string;
  priority?: string;
  latitude: number;
  longitude: number;
  gps_accuracy_m?: number;
  location_label?: string;
  side_of_road?: string;
  gate_label?: string;
  caption?: string;
  captured_at?: string;
  contact_email?: string;
  contact_phone?: string;
  photo?: File | null;
  video?: File | null;
  media?: File[];
  supporting_document?: File | null;
  firebase_media_urls?: FirebaseMediaItem[];
}

export async function submitGrievance(
  input: FormData | SubmitGrievanceInput,
): Promise<GrievanceDetailResponse> {
  if (input instanceof FormData) {
    return apiClient.submitGrievance(input);
  }
  const fd = new FormData();
  fd.append('title', input.title.trim());
  fd.append('description', input.description.trim());
  fd.append('category', input.category);
  if (input.priority) fd.append('priority', input.priority);
  fd.append('latitude', String(input.latitude));
  fd.append('longitude', String(input.longitude));
  if (input.gps_accuracy_m !== undefined) fd.append('gps_accuracy_m', String(input.gps_accuracy_m));
  if (input.location_label) fd.append('location_label', input.location_label.trim());
  if (input.side_of_road) fd.append('side_of_road', input.side_of_road);
  if (input.gate_label) fd.append('gate_label', input.gate_label.trim());
  if (input.caption) fd.append('caption', input.caption.trim());
  if (input.captured_at) fd.append('captured_at', input.captured_at);
  if (input.contact_email) fd.append('contact_email', input.contact_email.trim());
  if (input.contact_phone) fd.append('contact_phone', input.contact_phone.trim());
  if (input.photo) fd.append('photo', input.photo);
  if (input.video) fd.append('video', input.video);
  if (input.media?.length) {
    for (const file of input.media) fd.append('media', file);
  }
  if (input.supporting_document) fd.append('supporting_document', input.supporting_document);
  if (input.firebase_media_urls?.length) {
    fd.append('firebase_media_urls', JSON.stringify(input.firebase_media_urls));
  }
  return apiClient.submitGrievance(fd);
}

export async function uploadEvidence(
  grievanceId: string,
  formData: FormData,
): Promise<GrievanceDetailResponse> {
  return apiClient.uploadEvidence(grievanceId, formData);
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
