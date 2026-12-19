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
import { ExecutiveBriefingCard } from '../../components/ExecutiveBriefingCard';
import { ImageVerificationBadge } from '../../components/ImageVerificationBadge';
import { LoadingState } from '../../components/LoadingState';

export function AnalyticsReportsPage() {
  const [department, setDepartment] = useState<Department | ''>('');
  const [category, setCategory] = useState('');
  const [days, setDays] = useState(14);
  const { grievances, loading } = useGrievances({ department });

  const filtered = category ? grievances.filter((g) => g.category === category) : grievances;

  if (loading) return <LoadingState cards={4} />;

  const trend = computeTrendSeries(filtered, days);
  const deptData = computeDepartmentBreakdown(filtered);
  const catData = computeCategoryBreakdown(filtered);
  const priorityData = computePriorityBreakdown(filtered);
  const authSummary = [
    { name: 'Likely Genuine', status: 'LIKELY_GENUINE', value: filtered.filter((g) => g.ai_analysis?.image_verification?.status === 'LIKELY_GENUINE').length, color: '#22C98B' },
    { name: 'Suspicious', status: 'SUSPICIOUS', value: filtered.filter((g) => g.ai_analysis?.image_verification?.status === 'SUSPICIOUS').length, color: '#FF5B6E' },
    { name: 'Irrelevant', status: 'IRRELEVANT', value: filtered.filter((g) => g.ai_analysis?.image_verification?.status === 'IRRELEVANT').length, color: '#FFB547' },
    { name: 'Uncertain', status: 'UNCERTAIN', value: filtered.filter((g) => g.ai_analysis?.image_verification?.status === 'UNCERTAIN').length, color: '#855BFF' },
  ];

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
        />
        <div className="grid gap-6 sm:grid-cols-2">
          <DataChart title="Categories" type="donut" data={catData} />
          <DataChart title="Priorities" type="bar" xKey="name" valueKey="count" data={priorityData} />
        </div>
      </div>

      <div className="m3-glass rounded-[24px] p-5">
        <h3 className="mb-3 font-display text-sm font-semibold text-[#F4F7FC]">
          Image Authenticity Indicators
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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

      <ExecutiveBriefingCard days={days} department={department} category={category} />
    </div>
  );
}
