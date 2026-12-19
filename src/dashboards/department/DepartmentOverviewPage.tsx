import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileCheck2,
  Inbox,
  ArrowRight,
  UploadCloud,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useGrievances } from '../../hooks/useGrievances';
import type { Department } from '../../types/contract';
import { DEPARTMENTS, DEPARTMENT_MAP } from '../../utils/status';
import { computeDepartmentBreakdown, computeSummaryMetrics } from '../../utils/analytics';
import { StatCard } from '../../components/StatCard';
import { DataChart } from '../../components/DataChart';
import { ComplaintCard } from '../../components/ComplaintCard';
import { EscalationSweepButton } from '../../components/EscalationSweepButton';
import { LoadingState } from '../../components/LoadingState';
import { ErrorState } from '../../components/ErrorState';

export function DepartmentOverviewPage() {
  const { session } = useAuth();
  const assignedDepartment = session?.department ?? '';
  const [deptFilter, setDeptFilter] = useState<Department | ''>('');
  const [sweptIds, setSweptIds] = useState<Set<string>>(new Set());
  const effectiveDept = assignedDepartment || deptFilter;
  const { grievances, loading, error, reload } = useGrievances({ department: effectiveDept });

  if (loading) return <LoadingState cards={6} />;
  if (error) return <ErrorState message={error} onRetry={() => void reload()} />;

  const metrics = computeSummaryMetrics(grievances);
  const deptBreakdown = computeDepartmentBreakdown(grievances);
  const awaitingEvidence = grievances.filter((g) => g.status === 'IN_PROGRESS' || g.status === 'PARTIALLY_RESOLVED').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Department Overview</h1>
          <p className="mt-1 text-xs text-[#94A6C8]">
            Manage assigned grievances, accept field dispatches, and submit evidence for verification.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <EscalationSweepButton
            rolePrefix="/department"
            onSweepComplete={(ids) => {
              if (ids.length > 0) setSweptIds(new Set(ids));
            }}
          />
          {assignedDepartment ? (
            <span className="rounded-xl border border-teal-400/35 bg-teal-500/12 px-3.5 py-2 text-xs font-semibold text-teal-300">
              Assigned: {DEPARTMENT_MAP[assignedDepartment]?.name ?? assignedDepartment}
            </span>
          ) : (
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value as Department | '')}
              className="rounded-xl border border-white/15 bg-[#080F1F]/85 px-3.5 py-2 text-xs text-[#F4F7FC]"
            >
              <option value="">All Departments</option>
              {DEPARTMENTS.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Assigned Cases" value={metrics.total} icon={<Inbox className="h-5 w-5" />} accent="#3478F6" />
        <StatCard label="Pending Acceptance" value={metrics.pendingAck} icon={<Clock className="h-5 w-5" />} accent="#855BFF" />
        <StatCard label="Active Cases" value={metrics.active} icon={<Activity className="h-5 w-5" />} accent="#00D5FF" />
        <StatCard label="Overdue Cases" value={metrics.overdue} icon={<AlertTriangle className="h-5 w-5" />} accent="#FF5B6E" />
        <StatCard label="Awaiting Evidence" value={awaitingEvidence} icon={<UploadCloud className="h-5 w-5" />} accent="#FFB547" />
        <StatCard label="Completed Cases" value={metrics.resolved} icon={<CheckCircle2 className="h-5 w-5" />} accent="#22C98B" />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <DataChart
          className="lg:col-span-7"
          title="Workload by Department"
          subtitle="Active vs resolved vs disputed cases"
          type="bar"
          xKey="department"
          data={deptBreakdown}
          series={[
            { key: 'active', name: 'Active', color: '#00D5FF' },
            { key: 'resolved', name: 'Resolved', color: '#22C98B' },
            { key: 'disputed', name: 'Disputed/Esc', color: '#FF5B6E' },
          ]}
          height={270}
        />

        <div className="glass-panel flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-[#FFB547]" />
              <h3 className="font-display text-sm font-semibold text-[#F4F7FC]">Operational Rules</h3>
            </div>
            <ul className="space-y-2.5 text-xs leading-relaxed text-[#C6D3EA]">
              <li className="rounded-xl bg-[#080F1F]/65 p-3">
                <strong className="text-[#00D5FF]">Accept / Start Work:</strong> Moves case to In Progress and records acknowledgement timestamp.
              </li>
              <li className="rounded-xl bg-[#080F1F]/65 p-3">
                <strong className="text-[#FF8C9A]">Reject with Reason:</strong> Mandatory rationale triggers escalation directly to Administrator Review.
              </li>
              <li className="rounded-xl bg-[#080F1F]/65 p-3">
                <strong className="text-[#FFB547]">Completion Evidence:</strong> Transitions to Pending Verification only — never automatically closed.
              </li>
            </ul>
          </div>
          <Link to="/department/complaints" className="btn-gradient-primary mt-4 inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold text-white">
            Open Assigned Queue <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div>
        <h2 className="mb-4 font-display text-lg font-semibold text-[#F4F7FC]">Priority Cases Requiring Crew Action</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {grievances
            .filter((g) => g.status !== 'CLOSED' && g.status !== 'VERIFIED_RESOLVED')
            .slice(0, 3)
            .map((g) => (
              <ComplaintCard
                key={g.id}
                grievance={g}
                highlighted={sweptIds.has(g.id)}
                detailsTo={`/department/complaints/${g.id}`}
              />
            ))}
        </div>
      </div>
    </div>
  );
}
