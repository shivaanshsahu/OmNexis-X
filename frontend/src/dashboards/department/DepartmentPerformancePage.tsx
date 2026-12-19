import { CheckCircle2, Clock, ShieldAlert, TrendingUp } from 'lucide-react';
import { useGrievances } from '../../hooks/useGrievances';
import {
  computeDepartmentBreakdown,
  computeSummaryMetrics,
  computeTrendSeries,
} from '../../utils/analytics';
import { StatCard } from '../../components/StatCard';
import { DataChart } from '../../components/DataChart';
import { LoadingState } from '../../components/LoadingState';

export function DepartmentPerformancePage() {
  const { grievances, loading, isDemoData } = useGrievances();

  if (loading) return <LoadingState cards={4} />;

  const metrics = computeSummaryMetrics(grievances);
  const deptData = computeDepartmentBreakdown(grievances);
  const trend = computeTrendSeries(grievances, 10);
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
          isDemoData={isDemoData}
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
          isDemoData={isDemoData}
        />
      </div>
    </div>
  );
}
