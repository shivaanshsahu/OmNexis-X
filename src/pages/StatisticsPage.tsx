import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDataSource } from '../context/DataSourceContext';
import { apiClient } from '../services/api';
import type { Department, LiveStatisticsResponse } from '../types/contract';
import { CATEGORY_OPTIONS, DEPARTMENTS, DEPARTMENT_MAP } from '../utils/status';
import { StatCard } from '../components/StatCard';
import { DataChart } from '../components/DataChart';
import { ExecutiveBriefingCard } from '../components/ExecutiveBriefingCard';
import { ImageVerificationBadge } from '../components/ImageVerificationBadge';
import { LoadingState } from '../components/LoadingState';
import { ErrorState } from '../components/ErrorState';
import { RefreshButton } from '../components/RefreshButton';

interface StatisticsPageProps {
  scope: 'department' | 'admin';
}

export function StatisticsPage({ scope }: StatisticsPageProps) {
  const { session } = useAuth();
  const { dataVersion } = useDataSource();
  const isAdmin = scope === 'admin';
  const assignedDept = !isAdmin && session?.department ? session.department : '';

  const [days, setDays] = useState(14);
  const [department, setDepartment] = useState<Department | ''>('');
  const [category, setCategory] = useState('');
  const [stats, setStats] = useState<LiveStatisticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const effectiveDept = assignedDept || department;

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getStaffStatistics({
        days,
        ...(effectiveDept ? { department: effectiveDept } : {}),
        ...(category ? { category } : {}),
      });
      setStats(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load statistics.');
    } finally {
      setLoading(false);
    }
  }, [days, effectiveDept, category]);

  useEffect(() => {
    void loadStats();
  }, [loadStats, dataVersion]);

  if (loading && !stats) return <LoadingState cards={6} label="Loading live statistics..." />;
  if (error && !stats) return <ErrorState message={error} onRetry={() => void loadStats()} />;
  if (!stats) return null;

  const s = stats.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">
            {isAdmin ? 'Platform Statistics & Agentic Insights' : 'Department Statistics & Agentic Insights'}
          </h1>
          <p className="mt-1 text-xs text-[#94A6C8]">
            Live PostgreSQL aggregations with priority distribution, image authenticity indicators, and Agent 6 executive briefings.
          </p>
        </div>
        <RefreshButton onRefresh={() => loadStats()} label="Refresh Stats" />
      </div>

      {/* Filters */}
      <div className="glass-panel flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]"
        >
          <option value={7}>Last 7 Days</option>
          <option value={14}>Last 14 Days</option>
          <option value={30}>Last 30 Days</option>
        </select>
        {assignedDept ? (
          <span className="rounded-xl border border-teal-400/35 bg-teal-500/12 px-3 py-2 text-xs font-semibold text-teal-300">
            Scoped: {DEPARTMENT_MAP[assignedDept]?.shortName ?? assignedDept}
          </span>
        ) : (
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value as Department | '')}
            className="rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]"
          >
            <option value="">All Departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        )}
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]"
        >
          <option value="">All Categories</option>
          {CATEGORY_OPTIONS.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
        <span className="ml-auto font-mono text-[11px] text-[#94A6C8]">
          {s.total} live record(s)
        </span>
      </div>

      {/* Agent 6 Executive Briefing Card */}
      <ExecutiveBriefingCard days={days} department={effectiveDept} category={category} />

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Total Cases" value={s.total} icon={<Activity className="h-5 w-5" />} accent="#3478F6" />
        <StatCard label="Closure Rate" value={s.resolution_rate_pct} suffix="%" icon={<TrendingUp className="h-5 w-5" />} accent="#22C98B" />
        <StatCard label="Avg Resolution" value={s.avg_resolution_hours} suffix="h" decimals={1} icon={<Clock className="h-5 w-5" />} accent="#00D5FF" />
        <StatCard label="Overdue SLA" value={s.overdue} icon={<AlertTriangle className="h-5 w-5" />} accent="#FFB547" />
        <StatCard label="High / Critical" value={s.high_or_critical} icon={<ShieldAlert className="h-5 w-5" />} accent="#FF5B6E" />
        <StatCard label="Verified Genuine" value={s.verified_genuine_images} icon={<CheckCircle2 className="h-5 w-5" />} accent="#16D6B0" />
      </div>

      {/* Image Authenticity Summary Indicators */}
      <div className="m3-glass rounded-[24px] p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-semibold text-[#F4F7FC]">
              Image Authenticity Summary Indicators
            </h3>
            <p className="text-[11px] text-[#94A6C8]">
              Breakdown of citizen photo screening across live records ({s.flagged_images} flagged for manual review)
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-[10px] text-[#C6D3EA]">
            <Cpu className="h-3.5 w-3.5 text-[#00D5FF]" />
            {stats.agent_health.total_traces} traces · {stats.agent_health.fallback_rate_pct}% fallback · {stats.agent_health.avg_latency_ms}ms avg
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {stats.image_authenticity_breakdown.map((item) => (
            <div
              key={item.status}
              className="flex flex-col items-start gap-2 rounded-2xl border border-white/10 bg-[#080F1F]/60 p-3.5"
            >
              <ImageVerificationBadge status={item.status} label={item.name} audience="staff" />
              <div className="flex w-full items-baseline justify-between">
                <span className="font-display text-2xl font-bold text-[#F4F7FC]">{item.value}</span>
                <span className="font-mono text-[10px] text-[#94A6C8]">
                  {s.total > 0 ? `${Math.round((item.value / s.total) * 100)}%` : '0%'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <DataChart
          title="Complaint Volume Trend"
          subtitle={`Daily submissions & disputes (${days}d)`}
          type="line"
          xKey="date"
          data={stats.trend}
          series={[
            { key: 'submitted', name: 'Submitted', color: '#00D5FF' },
            { key: 'disputed', name: 'Disputed', color: '#FF5B6E' },
          ]}
        />
        <DataChart
          title="Verified Resolution Trend"
          subtitle={`Officially closed vs intake (${days}d)`}
          type="area"
          xKey="date"
          data={stats.trend}
          series={[
            { key: 'submitted', name: 'Intake', color: '#855BFF' },
            { key: 'resolved', name: 'Officially Closed', color: '#22C98B' },
          ]}
        />
        <DataChart
          title="Priority Distribution (Low / Medium / High)"
          subtitle="AI-ranked severity across active dataset"
          type="bar"
          xKey="name"
          valueKey="count"
          data={stats.priority_breakdown}
        />
        {stats.status_breakdown && stats.status_breakdown.length > 0 && (
          <DataChart
            title="Status Distribution"
            subtitle="Live lifecycle states from PostgreSQL"
            type="donut"
            data={stats.status_breakdown}
          />
        )}
        <DataChart
          title="Image Authenticity Distribution"
          subtitle="Vision Agent screening status"
          type="donut"
          data={stats.image_authenticity_breakdown}
        />
        <DataChart
          title="Complaint Categories"
          type="donut"
          data={stats.category_breakdown}
        />
        <div className="lg:col-span-2">
          <DataChart
            title="Department Workload"
            type="bar"
            xKey="department"
            data={stats.department_breakdown}
            series={[
              { key: 'resolved', name: 'Resolved', color: '#22C98B' },
              { key: 'active', name: 'Active', color: '#3478F6' },
              { key: 'disputed', name: 'Disputed', color: '#FF5B6E' },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
