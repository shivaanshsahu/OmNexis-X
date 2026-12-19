import type { Department, Grievance } from '../types/contract';
import type { PriorityLevel } from '../types/ui';
import { DEPARTMENT_MAP, formatCategory } from './status';
import { isOverdue } from './format';

export interface SummaryMetrics {
  total: number;
  active: number;
  resolved: number;
  overdue: number;
  disputed: number;
  escalated: number;
  pendingVerification: number;
  pendingAck: number;
  needsAdminReview: number;
  avgResolutionHours: number;
}

export function computeSummaryMetrics(grievances: Grievance[]): SummaryMetrics {
  const total = grievances.length;
  const resolved = grievances.filter((g) => g.status === 'CLOSED' || g.status === 'VERIFIED_RESOLVED').length;
  const disputed = grievances.filter((g) => g.status === 'DISPUTED' || g.has_open_dispute).length;
  const escalated = grievances.filter((g) => g.status === 'ESCALATED').length;
  const pendingVerification = grievances.filter(
    (g) => g.status === 'PENDING_VERIFICATION' || g.status === 'PARTIALLY_RESOLVED',
  ).length;
  const pendingAck = grievances.filter((g) => g.status === 'ASSIGNED' && g.dept_ack_status === 'PENDING_ACK').length;
  const needsAdminReview = grievances.filter((g) => g.needs_admin_review).length;
  const active = grievances.filter((g) => g.status !== 'CLOSED' && g.status !== 'VERIFIED_RESOLVED').length;
  const overdue = grievances.filter(isOverdue).length;

  const resolvedCases = grievances.filter((g) => g.status === 'CLOSED' || g.status === 'VERIFIED_RESOLVED');
  let avgResolutionHours = 0;
  if (resolvedCases.length > 0) {
    const sumHours = resolvedCases.reduce((acc, g) => {
      const start = new Date(g.created_at).getTime();
      const end = new Date(g.official_decision_at ?? g.updated_at).getTime();
      const hours = Math.max(1, (end - start) / 3600000);
      return acc + hours;
    }, 0);
    avgResolutionHours = Math.round((sumHours / resolvedCases.length) * 10) / 10;
  }

  return {
    total,
    active,
    resolved,
    overdue,
    disputed,
    escalated,
    pendingVerification,
    pendingAck,
    needsAdminReview,
    avgResolutionHours,
  };
}

export function computeDepartmentBreakdown(grievances: Grievance[]) {
  const counts = new Map<
    Department,
    { department: string; deptId: Department; total: number; resolved: number; active: number; disputed: number; color: string }
  >();

  for (const g of grievances) {
    const meta = DEPARTMENT_MAP[g.department];
    const current = counts.get(g.department) ?? {
      department: meta?.shortName ?? g.department,
      deptId: g.department,
      total: 0,
      resolved: 0,
      active: 0,
      disputed: 0,
      color: meta?.accentColor ?? '#3478F6',
    };
    current.total += 1;
    if (g.status === 'CLOSED' || g.status === 'VERIFIED_RESOLVED') {
      current.resolved += 1;
    } else {
      current.active += 1;
    }
    if (g.status === 'DISPUTED' || g.has_open_dispute || g.status === 'ESCALATED') {
      current.disputed += 1;
    }
    counts.set(g.department, current);
  }

  return Array.from(counts.values()).sort((a, b) => b.total - a.total);
}

export function computeCategoryBreakdown(grievances: Grievance[]) {
  const palette = ['#00D5FF', '#3478F6', '#855BFF', '#16D6B0', '#FFB547', '#FF5B6E', '#22C98B'];
  const map = new Map<string, number>();
  for (const g of grievances) {
    map.set(g.category, (map.get(g.category) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([category, count], idx) => ({
      name: formatCategory(category),
      category,
      value: count,
      color: palette[idx % palette.length],
    }));
}

export function computePriorityBreakdown(grievances: Grievance[]) {
  const order: PriorityLevel[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
  const colors: Record<PriorityLevel, string> = {
    CRITICAL: '#FF5B6E',
    HIGH: '#FFB547',
    MEDIUM: '#3478F6',
    LOW: '#94A6C8',
  };
  return order.map((level) => ({
    name: level.charAt(0) + level.slice(1).toLowerCase(),
    priority: level,
    count: grievances.filter((g) => (g.priority ?? 'MEDIUM') === level).length,
    color: colors[level],
  }));
}

export function computeStatusDistribution(grievances: Grievance[]) {
  const groups = [
    { name: 'Open / Assigned', statuses: ['OPEN', 'ASSIGNED'], color: '#3478F6' },
    { name: 'In Progress', statuses: ['IN_PROGRESS'], color: '#00D5FF' },
    { name: 'Verification', statuses: ['PENDING_VERIFICATION', 'PARTIALLY_RESOLVED'], color: '#FFB547' },
    { name: 'Disputed / Escalated', statuses: ['DISPUTED', 'ESCALATED'], color: '#FF5B6E' },
    { name: 'Resolved / Closed', statuses: ['VERIFIED_RESOLVED', 'CLOSED'], color: '#22C98B' },
  ];
  return groups.map((grp) => ({
    name: grp.name,
    value: grievances.filter((g) => grp.statuses.includes(g.status)).length,
    color: grp.color,
  }));
}

export function computeTrendSeries(grievances: Grievance[], days = 14) {
  const buckets: Array<{ date: string; submitted: number; resolved: number; disputed: number }> = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    const submitted = grievances.filter((g) => g.created_at.slice(0, 10) === key).length;
    const resolved = grievances.filter(
      (g) => (g.status === 'CLOSED' || g.status === 'VERIFIED_RESOLVED') && (g.official_decision_at ?? g.updated_at).slice(0, 10) === key,
    ).length;
    const disputed = grievances.filter((g) => (g.status === 'DISPUTED' || g.has_open_dispute) && g.updated_at.slice(0, 10) === key).length;
    buckets.push({ date: label, submitted, resolved, disputed });
  }
  return buckets;
}

export function exportGrievancesCsv(grievances: Grievance[]): string {
  const header = [
    'ID',
    'Title',
    'Category',
    'Department',
    'Status',
    'Dept Ack',
    'Priority',
    'Side of Road',
    'Gate Label',
    'Latitude',
    'Longitude',
    'Official Lock',
    'Needs Admin Review',
    'Confidence',
    'Created At',
    'Updated At',
  ];
  const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = grievances.map((g) =>
    [
      g.id,
      g.title,
      g.category,
      g.department,
      g.status,
      g.dept_ack_status,
      g.priority ?? 'MEDIUM',
      g.side_of_road,
      g.gate_label ?? '',
      g.latitude,
      g.longitude,
      g.official_lock,
      g.needs_admin_review,
      g.confidence_score ?? '',
      g.created_at,
      g.updated_at,
    ]
      .map(escape)
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}
