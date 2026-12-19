import type {
  AdminDecisionPayload,
  AgentTrace,
  ApiErrorEnvelope,
  AuditLog,
  Dispute,
  Grievance,
  GrievanceDetailResponse,
  GrievanceFilters,
  HealthResponse,
} from '../types/contract';
import type { ApiUser, NotificationItem } from '../types/ui';
import { API_BASE_URL, API_TIMEOUT_MS, AUTH_TOKEN_STORAGE_KEY } from './config';

export class CivixApiError extends Error {
  status: number;
  code: string;
  details: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.name = 'CivixApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: ApiUser;
}

export interface FirebaseMediaItem {
  url: string;
  media_type: string;
  filename: string;
  size_bytes: number;
}

function getAuthHeader(): Record<string, string> {
  try {
    const token = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function request<T>(path: string, init: RequestInit = {}, timeoutMs = API_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        ...getAuthHeader(),
        ...(init.headers ?? {}),
      },
      signal: controller.signal,
    });

    const contentType = res.headers.get('content-type') ?? '';
    const isJson = contentType.includes('application/json');

    if (!res.ok) {
      if (isJson) {
        const body = (await res.json()) as Partial<ApiErrorEnvelope> & { detail?: string };
        if (body.error?.code) {
          throw new CivixApiError(
            res.status,
            body.error.code,
            body.error.message,
            body.error.details ?? {},
          );
        }
        if (typeof body.detail === 'string') {
          throw new CivixApiError(res.status, `HTTP_${res.status}`, body.detail);
        }
      }
      throw new CivixApiError(res.status, `HTTP_${res.status}`, `Request failed with status ${res.status}`);
    }

    if (isJson) {
      return (await res.json()) as T;
    }
    return undefined as T;
  } catch (err) {
    if (err instanceof CivixApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new CivixApiError(408, 'REQUEST_TIMEOUT', 'Backend request timed out.');
    }
    throw new CivixApiError(
      0,
      'NETWORK_UNAVAILABLE',
      err instanceof Error ? err.message : 'Unable to reach CIVIX AI backend.',
    );
  } finally {
    window.clearTimeout(timer);
  }
}

function toQueryString(filters?: GrievanceFilters): string {
  if (!filters) return '';
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.department) params.set('department', filters.department);
  if (filters.dept_ack_status) params.set('dept_ack_status', filters.dept_ack_status);
  if (typeof filters.has_open_dispute === 'boolean') {
    params.set('has_open_dispute', String(filters.has_open_dispute));
  }
  if (typeof filters.needs_admin_review === 'boolean') {
    params.set('needs_admin_review', String(filters.needs_admin_review));
  }
  if (filters.search?.trim()) params.set('search', filters.search.trim());
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const apiClient = {
  getEvidenceFileUrl(evidenceId: string): string {
    return `${API_BASE_URL}/evidence/${encodeURIComponent(evidenceId)}/file`;
  },

  health(): Promise<HealthResponse> {
    return request<HealthResponse>('/health', { method: 'GET' }, 4500);
  },

  // Real Auth
  login(identifier: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
  },

  register(payload: {
    full_name: string;
    email: string;
    password: string;
    username?: string;
    phone?: string;
    ward?: string;
    state?: string;
    district?: string;
    city?: string;
    municipal_authority?: string;
    ward_number?: string;
    ward_name?: string;
    residential_address?: string;
    pin_code?: string;
  }): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  firebaseSync(payload: {
    id_token: string;
    full_name?: string;
    phone?: string;
    ward?: string;
    state?: string;
    district?: string;
    city?: string;
    municipal_authority?: string;
    ward_number?: string;
    ward_name?: string;
    residential_address?: string;
    pin_code?: string;
  }): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/firebase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  me(): Promise<{ user: ApiUser }> {
    return request<{ user: ApiUser }>('/auth/me', { method: 'GET' });
  },

  updateMe(payload: {
    full_name?: string;
    phone?: string;
    ward?: string;
    state?: string;
    district?: string;
    city?: string;
    municipal_authority?: string;
    ward_number?: string;
    ward_name?: string;
    residential_address?: string;
    pin_code?: string;
  }): Promise<{ user: ApiUser }> {
    return request<{ user: ApiUser }>('/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  // Notifications
  listNotifications(): Promise<NotificationItem[]> {
    return request<NotificationItem[]>('/notifications', { method: 'GET' });
  },

  markNotificationRead(id: string): Promise<NotificationItem> {
    return request<NotificationItem>(`/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
    });
  },

  markAllNotificationsRead(): Promise<{ updated: number }> {
    return request<{ updated: number }>('/notifications/read-all', { method: 'POST' });
  },

  // Users (Admin only)
  listUsers(): Promise<ApiUser[]> {
    return request<ApiUser[]>('/users', { method: 'GET' });
  },

  createUser(payload: {
    username: string;
    full_name: string;
    email?: string;
    password: string;
    role: ApiUser['role'];
    department?: string;
    ward?: string;
    phone?: string;
  }): Promise<ApiUser> {
    return request<ApiUser>('/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  updateUser(userId: string, patch: Partial<Pick<ApiUser, 'full_name' | 'role' | 'department' | 'ward' | 'phone' | 'status'>>): Promise<ApiUser> {
    return request<ApiUser>(`/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
  },

  // Grievances & Telemetry
  listGrievances(filters?: GrievanceFilters): Promise<Grievance[]> {
    return request<Grievance[]>(`/grievances${toQueryString(filters)}`, { method: 'GET' });
  },

  getGrievanceDetail(id: string): Promise<GrievanceDetailResponse> {
    return request<GrievanceDetailResponse>(`/grievances/${encodeURIComponent(id)}`, { method: 'GET' });
  },

  getTraces(id: string, runId?: string): Promise<AgentTrace[]> {
    const qs = runId ? `?run_id=${encodeURIComponent(runId)}` : '';
    return request<AgentTrace[]>(`/grievances/${encodeURIComponent(id)}/traces${qs}`, { method: 'GET' });
  },

  listAllTraces(): Promise<AgentTrace[]> {
    return request<AgentTrace[]>('/traces', { method: 'GET' });
  },

  getDisputes(id: string): Promise<Dispute[]> {
    return request<Dispute[]>(`/grievances/${encodeURIComponent(id)}/disputes`, { method: 'GET' });
  },

  listAllDisputes(): Promise<Dispute[]> {
    return request<Dispute[]>('/disputes', { method: 'GET' });
  },

  getAuditLogs(id: string): Promise<AuditLog[]> {
    return request<AuditLog[]>(`/grievances/${encodeURIComponent(id)}/audit-logs`, { method: 'GET' });
  },

  listAllAuditLogs(): Promise<AuditLog[]> {
    return request<AuditLog[]>('/audit-logs', { method: 'GET' });
  },

  createCitizenGrievance(formData: FormData): Promise<GrievanceDetailResponse> {
    return request('/citizen/grievances', { method: 'POST', body: formData }, 90000);
  },

  submitGrievance(formData: FormData): Promise<GrievanceDetailResponse> {
    return request('/citizen/grievances', { method: 'POST', body: formData }, 90000);
  },

  uploadEvidence(grievanceId: string, formData: FormData): Promise<GrievanceDetailResponse> {
    return request(
      `/department/grievances/${encodeURIComponent(grievanceId)}/evidence`,
      { method: 'POST', body: formData },
      90000,
    );
  },

  citizenConfirm(grievanceId: string, payload: { citizen_id?: string; note: string }): Promise<GrievanceDetailResponse> {
    return request(`/citizen/grievances/${encodeURIComponent(grievanceId)}/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  citizenDispute(grievanceId: string, formData: FormData): Promise<GrievanceDetailResponse> {
    return request(
      `/citizen/grievances/${encodeURIComponent(grievanceId)}/dispute`,
      { method: 'POST', body: formData },
      60000,
    );
  },

  departmentAccept(
    grievanceId: string,
    payload: { official_id?: string; note: string },
  ): Promise<GrievanceDetailResponse> {
    return request(`/department/grievances/${encodeURIComponent(grievanceId)}/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  departmentReject(
    grievanceId: string,
    payload: { official_id?: string; reason: string },
  ): Promise<GrievanceDetailResponse> {
    return request(`/department/grievances/${encodeURIComponent(grievanceId)}/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }, 45000);
  },

  departmentProgress(grievanceId: string, formData: FormData): Promise<GrievanceDetailResponse> {
    return request(
      `/department/grievances/${encodeURIComponent(grievanceId)}/progress`,
      { method: 'POST', body: formData },
      45000,
    );
  },

  departmentCompletionEvidence(grievanceId: string, formData: FormData): Promise<GrievanceDetailResponse> {
    return request(
      `/department/grievances/${encodeURIComponent(grievanceId)}/completion-evidence`,
      { method: 'POST', body: formData },
      90000,
    );
  },

  adminDecision(grievanceId: string, payload: AdminDecisionPayload): Promise<GrievanceDetailResponse> {
    return request(`/admin/grievances/${encodeURIComponent(grievanceId)}/decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  adminAnalyze(grievanceId: string): Promise<{ run_id: string; traces: AgentTrace[] }> {
    return request(
      `/admin/grievances/${encodeURIComponent(grievanceId)}/analyze`,
      { method: 'POST' },
      60000,
    );
  },
};
