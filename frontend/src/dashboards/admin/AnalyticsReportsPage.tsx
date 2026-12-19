import { useState } from 'react';
import { Download } from 'lucide-react';
import { useGrievances } from '../../hooks/useGrievances';
import type { Department } from '../../types/contract';
import { CATEGORY_OPTIONS, DEPARTMENTS } from '../../utils/status';
import {
  computeCategoryBreakdown,
  computeDepartmentBreakdown,
  computePriorityBreakdown,
  computeTrendSeries,
  exportGrievancesCsv,
} from '../../utils/analytics';
import { downloadTextFile } from '../../utils/format';
import { DataChart } from '../../components/DataChart';
import { LoadingState } from '../../components/LoadingState';

export function AnalyticsReportsPage() {
  const [department, setDepartment] = useState<Department | ''>('');
  const [category, setCategory] = useState('');
  const [days, setDays] = useState(14);
  const { grievances, loading, isDemoData } = useGrievances({ department });

  const filtered = category ? grievances.filter((g) => g.category === category) : grievances;

  if (loading) return <LoadingState cards={4} />;

  const trend = computeTrendSeries(filtered, days);
  const deptData = computeDepartmentBreakdown(filtered);
  const catData = computeCategoryBreakdown(filtered);
  const priorityData = computePriorityBreakdown(filtered);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Analytics & Reports</h1>
          <p className="mt-1 text-xs text-[#94A6C8]">
            Interactive trends, department performance, category shares, and downloadable reports computed from active dataset.
          </p>
        </div>
        <button
          type="button"
          onClick={() => downloadTextFile(`civix-analytics-${days}d.csv`, exportGrievancesCsv(filtered))}
          className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
        >
          <Download className="h-3.5 w-3.5" /> Export Report CSV
        </button>
      </div>

      <div className="glass-panel flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]">
          <option value={7}>Last 7 Days</option>
          <option value={14}>Last 14 Days</option>
          <option value={30}>Last 30 Days</option>
        </select>
        <select value={department} onChange={(e) => setDepartment(e.target.value as Department | '')} className="rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]">
          <option value="">All Departments</option>
          {DEPARTMENTS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]">
          <option value="">All Categories</option>
          {CATEGORY_OPTIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        <span className="ml-auto font-mono text-[11px] text-[#94A6C8]">
          {filtered.length} matching records
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <DataChart
          title="Complaint Volume Trend"
          subtitle={`Daily submissions & disputes (${days}d)`}
          type="line"
          xKey="date"
          data={trend}
          series={[
            { key: 'submitted', name: 'Submitted', color: '#00D5FF' },
            { key: 'disputed', name: 'Disputed', color: '#FF5B6E' },
          ]}
          isDemoData={isDemoData}
        />
        <DataChart
          title="Verified Resolution Trend"
          subtitle={`Closed cases vs intake (${days}d)`}
          type="area"
          xKey="date"
          data={trend}
          series={[
            { key: 'submitted', name: 'Intake', color: '#855BFF' },
            { key: 'resolved', name: 'Officially Closed', color: '#22C98B' },
          ]}
          isDemoData={isDemoData}
        />
        <DataChart
          title="Department Performance"
          type="bar"
          xKey="department"
          data={deptData}
          series={[
            { key: 'resolved', name: 'Resolved', color: '#22C98B' },
            { key: 'active', name: 'Active', color: '#3478F6' },
            { key: 'disputed', name: 'Disputed', color: '#FF5B6E' },
          ]}
          isDemoData={isDemoData}
        />
        <div className="grid gap-6 sm:grid-cols-2">
          <DataChart title="Categories" type="donut" data={catData} isDemoData={isDemoData} />
          <DataChart title="Priorities" type="bar" xKey="name" valueKey="count" data={priorityData} isDemoData={isDemoData} />
        </div>
      </div>
    </div>
  );
}
