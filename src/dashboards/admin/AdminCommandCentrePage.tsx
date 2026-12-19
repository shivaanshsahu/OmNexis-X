import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Flame,
  MessageSquareWarning,
  ShieldAlert,
  Siren,
} from 'lucide-react';
import { useDataSource } from '../../context/DataSourceContext';
import { useGrievances } from '../../hooks/useGrievances';
import { fetchAllAuditLogs, fetchAllTraces } from '../../services/civicService';
import type { AgentTrace, AuditLog } from '../../types/contract';
import { M3_SPRING_EXPRESSIVE } from '../../animations/variants';
import {
  computeCategoryBreakdown,
  computeDepartmentBreakdown,
  computePriorityBreakdown,
  computeSummaryMetrics,
} from '../../utils/analytics';
import { formatRelativeTime } from '../../utils/format';
import { StatCard } from '../../components/StatCard';
import { MapView } from '../../components/MapView';
import { AgentMonitor } from '../../components/AgentMonitor';
import { DataChart } from '../../components/DataChart';
import { StatusBadge } from '../../components/StatusBadge';
import { EscalationSweepButton } from '../../components/EscalationSweepButton';
import { LoadingState } from '../../components/LoadingState';
import { ErrorState } from '../../components/ErrorState';
import { ConnectionStatusBadge } from '../../components/ConnectionStatusBadge';

export function AdminCommandCentrePage() {
  const { backendOnline, health, dataVersion } = useDataSource();
  const { grievances, loading, error, reload } = useGrievances();
  const [traces, setTraces] = useState<AgentTrace[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [sweptIds, setSweptIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    void fetchAllTraces().then(setTraces).catch(() => setTraces([]));
    void fetchAllAuditLogs().then(setLogs).catch(() => setLogs([]));
  }, [dataVersion]);

  if (loading) return <LoadingState cards={6} />;
  if (error) return <ErrorState message={error} onRetry={() => void reload()} />;

  const metrics = computeSummaryMetrics(grievances);
  const deptData = computeDepartmentBreakdown(grievances);
  const catData = computeCategoryBreakdown(grievances);
  const priorityData = computePriorityBreakdown(grievances);
  const escalations = grievances.filter(
    (g) => g.status === 'DISPUTED' || g.status === 'ESCALATED' || g.needs_admin_review,
  );

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Command Centre Hero Header */}
      <div
        style={{ borderRadius: '28px' }}
        className="m3-glass-elevated gradient-border relative flex flex-wrap items-center justify-between gap-5 rounded-[28px] p-6 sm:p-7"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent" />
          <div className="absolute -top-24 -left-16 h-56 w-56 rounded-full bg-[#00D5FF]/14 blur-3xl" />
          <div className="absolute -right-16 -bottom-24 h-56 w-56 rounded-full bg-[#855BFF]/16 blur-3xl" />
        </div>
        <div className="relative z-10 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex h-2.5 w-2.5 rounded-full bg-[#00D5FF] shadow-[0_0_12px_#00D5FF]" />
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#F4F7FC] sm:text-3xl">
              CIVIX AI Command Centre
            </h1>
            <ConnectionStatusBadge online={backendOnline} />
            {health?.db_backend && (
              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--ink-secondary)] uppercase">
                DB: {health.db_backend}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#B4C4E2] sm:text-[13px]">
            Unified oversight for grievances, geographic risk hotspots, multi-agent telemetry, and Authorised Official Approval gates.
          </p>
        </div>
        <div className="relative z-10 flex flex-wrap gap-2.5">
          <EscalationSweepButton
            rolePrefix="/admin"
            onSweepComplete={(ids) => {
              if (ids.length > 0) setSweptIds(new Set(ids));
            }}
          />
          <Link
            to="/admin/map"
            className="m3-glass-pill inline-flex items-center rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-[#D6E1F5] transition hover:border-[#00D5FF]/45 hover:text-white"
          >
            Full Map
          </Link>
          <Link
            to="/admin/agents"
            className="inline-flex items-center rounded-full border border-[#00D5FF]/38 bg-[#00D5FF]/14 px-4 py-2 text-xs font-semibold text-[#7BE9FF] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.18)] transition hover:bg-[#00D5FF]/24 hover:text-white"
          >
            Agent Topology
          </Link>
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} transition={M3_SPRING_EXPRESSIVE}>
            <Link
              to="/admin/escalations"
              className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Review Queue ({metrics.needsAdminReview})
            </Link>
          </motion.div>
        </div>
      </div>

      {/* Top 6 KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Total Grievances" value={metrics.total} icon={<FileText className="h-5 w-5" />} accent="#3478F6" sparkline={[3, 4, 6, 5, 8, 9, metrics.total]} />
        <StatCard label="Active Grievances" value={metrics.active} icon={<Activity className="h-5 w-5" />} accent="#00D5FF" sparkline={[2, 4, 5, 6, 6, 7, metrics.active]} />
        <StatCard label="Resolved Grievances" value={metrics.resolved} icon={<CheckCircle2 className="h-5 w-5" />} accent="#22C98B" sparkline={[0, 1, 1, 2, 2, 3, metrics.resolved]} />
        <StatCard label="Overdue Grievances" value={metrics.overdue} icon={<AlertTriangle className="h-5 w-5" />} accent="#FFB547" />
        <StatCard label="Disputed Grievances" value={metrics.disputed} icon={<MessageSquareWarning className="h-5 w-5" />} accent="#FF5B6E" />
        <StatCard label="Avg Resolution Time" value={metrics.avgResolutionHours} suffix="h" decimals={1} icon={<Clock className="h-5 w-5" />} accent="#855BFF" />
      </div>

      {/* Map + Escalation Alerts */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="m3-glass relative overflow-hidden rounded-[28px] p-5 sm:p-6 xl:col-span-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
          />
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-[#F4F7FC]">
                Geographic Grievance & Density Map
              </h2>
              <p className="text-[11px] text-[#A8B8D8]">
                Hover or click markers to inspect road-side metadata, status, and opposite-side corridor checks.
              </p>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={M3_SPRING_EXPRESSIVE}
              onClick={() => setShowHeatmap((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                showHeatmap
                  ? 'border-[#FF5B6E]/48 bg-[#FF5B6E]/18 text-[#FF99A6] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.16)]'
                  : 'm3-glass-pill border-white/15 text-[#D6E1F5] hover:border-white/25'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              Heatmap {showHeatmap ? 'ON' : 'OFF'}
            </motion.button>
          </div>
          <div className="overflow-hidden rounded-[22px] border border-white/10">
            <MapView
              grievances={grievances}
              showHeatmap={showHeatmap}
              roadReference={null}
              heightClass="h-[390px]"
            />
          </div>
        </div>

        {/* Escalation Alerts */}
        <div className="m3-glass relative flex flex-col overflow-hidden rounded-[28px] p-5 sm:p-6 xl:col-span-4">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
          />
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#FF5B6E]/35 bg-[#FF5B6E]/14 text-[#FF8C9A]">
                <Siren className="h-3.5 w-3.5" />
              </span>
              <h2 className="font-display text-base font-semibold text-[#F4F7FC]">Escalation Alerts</h2>
            </div>
            <Link
              to="/admin/escalations"
              className="m3-glass-pill rounded-full border border-[#00D5FF]/25 px-3 py-1 text-[11px] font-medium text-[#7BE9FF] transition hover:border-[#00D5FF]/50 hover:text-white"
            >
              View all
            </Link>
          </div>
          <div className="flex-1 max-h-[390px] space-y-3 overflow-y-auto pr-1">
            {escalations.length === 0 ? (
              <p className="py-12 text-center text-xs text-[#94A6C8]">No active escalations.</p>
            ) : (
              escalations.map((g) => (
                <Link
                  key={g.id}
                  to={`/admin/complaints/${g.id}`}
                  className={`m3-shape-morph group block rounded-[22px] border p-4 backdrop-blur-md transition ${
                    sweptIds.has(g.id)
                      ? 'border-[#FF5B6E]/70 bg-[#FF5B6E]/12 shadow-[0_0_0_1px_rgba(255,91,110,0.3)]'
                      : 'border-[#FF5B6E]/28 bg-[#080F1F]/55 hover:border-[#FF5B6E]/60 hover:bg-[#0D172E]/70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full bg-[#FF5B6E]/14 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#FF99A6]">
                        {g.id}
                      </span>
                      {sweptIds.has(g.id) && (
                        <span className="rounded-full bg-[#FF5B6E]/28 px-2 py-0.5 font-mono text-[9px] font-bold text-white">
                          NEW
                        </span>
                      )}
                    </div>
                    <StatusBadge status={g.status} />
                  </div>
                  <p className="mt-2 line-clamp-1 text-xs font-semibold text-[#F4F7FC] transition-colors group-hover:text-white">
                    {g.title}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#A8B8D8]">
                    {g.uncertainty_note || g.current_conclusion}
                  </p>
                  <span className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-[#00D5FF]/12 px-2.5 py-0.5 text-[10px] font-semibold text-[#7BE9FF] transition group-hover:bg-[#00D5FF]/22">
                    Inspect & Decide <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Dedicated 6-Agent Monitor */}
      <AgentMonitor traces={traces} health={health} />

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <DataChart
          className="lg:col-span-5"
          title="Department Performance"
          subtitle="Active vs resolved vs disputed cases"
          type="bar"
          xKey="department"
          data={deptData}
          series={[
            { key: 'resolved', name: 'Resolved', color: '#22C98B' },
            { key: 'active', name: 'Active', color: '#3478F6' },
            { key: 'disputed', name: 'Disputed', color: '#FF5B6E' },
          ]}
        />
        <DataChart
          className="lg:col-span-4"
          title="Complaint Categories"
          subtitle="Share across grievance types"
          type="donut"
          data={catData}
        />
        <DataChart
          className="lg:col-span-3"
          title="Priority Distribution"
          subtitle="Severity across caseload"
          type="bar"
          xKey="name"
          valueKey="count"
          data={priorityData}
        />
      </div>

      {/* Recent Activity Feed */}
      <div className="m3-glass relative overflow-hidden rounded-[28px] p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
        />
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-semibold text-[#F4F7FC]">Recent Governance Activity</h3>
          <Link
            to="/admin/audit-logs"
            className="m3-glass-pill rounded-full border border-[#00D5FF]/25 px-3.5 py-1.5 text-[11px] font-medium text-[#7BE9FF] transition hover:border-[#00D5FF]/50 hover:text-white"
          >
            Full Audit Ledger
          </Link>
        </div>
        <div className="divide-y divide-white/6">
          {logs.slice(0, 6).map((l) => (
            <div
              key={l.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl px-2.5 py-3 text-xs transition-colors hover:bg-white/[0.03]"
            >
              <div className="min-w-0">
                <span className="rounded-full bg-[#00D5FF]/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#4CE1FF]">
                  {l.grievance_id}
                </span>{' '}
                <span className="font-semibold text-[#F4F7FC]">{l.action.replace(/_/g, ' ')}</span>
                <span className="ml-2 text-[#A8B8D8]">— {l.rationale}</span>
              </div>
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] text-[#A8B8D8]">
                {l.actor_role} · {formatRelativeTime(l.created_at)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
