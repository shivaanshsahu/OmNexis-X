import { CheckCircle2, Clock, ShieldAlert, TrendingUp } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useGrievances } from '../../hooks/useGrievances';
import {
  computeDepartmentBreakdown,
  computePriorityBreakdown,
  computeSummaryMetrics,
  computeTrendSeries,
} from '../../utils/analytics';
import { StatCard } from '../../components/StatCard';
import { DataChart } from '../../components/DataChart';
import { ExecutiveBriefingCard } from '../../components/ExecutiveBriefingCard';
import { ImageVerificationBadge } from '../../components/ImageVerificationBadge';
import { LoadingState } from '../../components/LoadingState';

export function DepartmentPerformancePage() {
  const { session } = useAuth();
  const { grievances, loading } = useGrievances();

  if (loading) return <LoadingState cards={4} />;

  const metrics = computeSummaryMetrics(grievances);
  const deptData = computeDepartmentBreakdown(grievances);
  const trend = computeTrendSeries(grievances, 10);
  const priorityData = computePriorityBreakdown(grievances);
  const authSummary = [
    { name: 'Likely Genuine', status: 'LIKELY_GENUINE', value: grievances.filter((g) => g.ai_analysis?.image_verification?.status === 'LIKELY_GENUINE').length },
    { name: 'Suspicious', status: 'SUSPICIOUS', value: grievances.filter((g) => g.ai_analysis?.image_verification?.status === 'SUSPICIOUS').length },
    { name: 'Irrelevant', status: 'IRRELEVANT', value: grievances.filter((g) => g.ai_analysis?.image_verification?.status === 'IRRELEVANT').length },
    { name: 'Uncertain', status: 'UNCERTAIN', value: grievances.filter((g) => g.ai_analysis?.image_verification?.status === 'UNCERTAIN').length },
  ];
  const resolutionRate = metrics.total ? Math.round((metrics.resolved / metrics.total) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Department Performance</h1>
        <p className="mt-1 text-xs text-[#94A6C8]">
          SLA turnaround, resolution quality, and dispute rate metrics across operational units.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Verified Closure Rate" value={resolutionRate} suffix="%" icon={<TrendingUp className="h-5 w-5" />} accent="#22C98B" />
        <StatCard label="Avg Resolution Time" value={metrics.avgResolutionHours} suffix="h" decimals={1} icon={<Clock className="h-5 w-5" />} accent="#00D5FF" />
        <StatCard label="Open Disputes / Esc." value={metrics.disputed + metrics.escalated} icon={<ShieldAlert className="h-5 w-5" />} accent="#FF5B6E" />
        <StatCard label="Officially Closed" value={metrics.resolved} icon={<CheckCircle2 className="h-5 w-5" />} accent="#16D6B0" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <DataChart
          title="10-Day Assignment vs Resolution Trend"
          type="area"
          xKey="date"
          data={trend}
          series={[
            { key: 'submitted', name: 'Assigned', color: '#3478F6' },
            { key: 'resolved', name: 'Verified Closed', color: '#22C98B' },
          ]}
        />
        <DataChart
          title="Unit Resolution Breakdown"
          type="bar"
          xKey="department"
          data={deptData}
          series={[
            { key: 'resolved', name: 'Resolved', color: '#22C98B' },
            { key: 'active', name: 'Active', color: '#00D5FF' },
          ]}
        />
        <DataChart
          title="Priority Distribution"
          subtitle="Low / Medium / High / Critical"
          type="bar"
          xKey="name"
          valueKey="count"
          data={priorityData}
        />
        <div className="m3-glass rounded-[24px] p-5">
          <h3 className="mb-3 font-display text-sm font-semibold text-[#F4F7FC]">
            Image Authenticity Indicators
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {authSummary.map((item) => (
              <div
                key={item.status}
                className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#080F1F]/60 p-3.5"
              >
                <ImageVerificationBadge status={item.status} label={item.name} audience="staff" />
                <span className="font-display text-xl font-bold text-[#F4F7FC]">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ExecutiveBriefingCard days={14} department={session?.department ?? ''} />
    </div>
  );
}
