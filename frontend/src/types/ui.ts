import type { ActorRole, AgentName, Department, GrievanceStatus } from '../types/contract';

export type PriorityLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type AgentVisualState =
  | 'Idle'
  | 'Processing'
  | 'Completed'
  | 'Waiting for Input'
  | 'Failed';

export interface AuthSession {
  userId: string;
  username: string;
  name: string;
  email: string | null;
  role: Extract<ActorRole, 'CITIZEN' | 'DEPARTMENT_OFFICIAL' | 'ADMINISTRATOR'>;
  department?: Department | null;
  ward?: string | null;
  phone?: string | null;
  state?: string | null;
  district?: string | null;
  city?: string | null;
  municipal_authority?: string | null;
  ward_number?: string | null;
  ward_name?: string | null;
  residential_address?: string | null;
  pin_code?: string | null;
  firebase_uid?: string | null;
  auth_provider?: string | null;
  email_verified?: boolean;
}

export interface ApiUser {
  id: string;
  username: string;
  email: string | null;
  full_name: string;
  role: Extract<ActorRole, 'CITIZEN' | 'DEPARTMENT_OFFICIAL' | 'ADMINISTRATOR'>;
  department: Department | null;
  ward: string | null;
  phone: string | null;
  state?: string | null;
  district?: string | null;
  city?: string | null;
  municipal_authority?: string | null;
  ward_number?: string | null;
  ward_name?: string | null;
  residential_address?: string | null;
  pin_code?: string | null;
  firebase_uid?: string | null;
  auth_provider?: string | null;
  email_verified?: boolean;
  status: 'ACTIVE' | 'SUSPENDED';
  created_at: string;
  last_login_at: string | null;
}

export interface NotificationItem {
  id: string;
  role: Extract<ActorRole, 'CITIZEN' | 'DEPARTMENT_OFFICIAL' | 'ADMINISTRATOR'>;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'alert';
  grievanceId?: string | null;
  createdAt: string;
  read: boolean;
}

export interface DepartmentMeta {
  id: Department;
  name: string;
  shortName: string;
  leadOfficer: string;
  slaHours: number;
  categories: string[];
  accentColor: string;
  contactEmail: string;
  activeCrews: number;
}

export interface CoreAgentMeta {
  id: Extract<AgentName, 'intake' | 'investigation' | 'routing' | 'coordination' | 'verification' | 'escalation'>;
  label: string;
  shortLabel: string;
  accent: string;
  purpose: string;
  responsibilities: string[];
  inputSchema: string[];
  outputSchema: string[];
  modelKey: 'intake_coordination_escalation' | 'embeddings' | 'routing' | 'vision';
  secondaryModelKey?: 'rerank';
  fallbackRule: string;
  endpointType: string;
  symbolicGuard: string;
}

export interface StatusStyleMeta {
  label: string;
  color: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  dotClass: string;
  stageIndex: number;
}

export type StatusFilter = GrievanceStatus | 'ALL';
