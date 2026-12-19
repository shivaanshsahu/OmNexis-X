import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, Lock, Search, ArrowRight } from 'lucide-react';
import { useGrievances } from '../../hooks/useGrievances';
import type { Department, GrievanceStatus } from '../../types/contract';
import { DEPARTMENTS, DEPARTMENT_MAP } from '../../utils/status';
import { exportGrievancesCsv } from '../../utils/analytics';
import { downloadTextFile, formatConfidence, formatDate } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import { PriorityBadge } from '../../components/PriorityBadge';
import { LoadingState } from '../../components/LoadingState';
import { ErrorState } from '../../components/ErrorState';

export function AllComplaintsPage() {
  const [params] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') ?? '');
  const [status, setStatus] = useState<GrievanceStatus | ''>('');
  const [department, setDepartment] = useState<Department | ''>('');
  const [onlyReview, setOnlyReview] = useState(false);

  const { grievances, loading, error, reload } = useGrievances({
    status,
    department,
    search,
    needs_admin_review: onlyReview ? true : undefined,
  });

  const handleExport = () => {
    downloadTextFile(
      `civix-ai-grievances-${new Date().toISOString().slice(0, 10)}.csv`,
      exportGrievancesCsv(grievances),
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">All Complaints</h1>
          <p className="mt-1 text-xs text-[#94A6C8]">
            System-wide grievance register with Official Lock status, dispute flags, and CSV export.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={grievances.length === 0}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#080F1F]/70 px-4 py-2 text-xs font-medium text-[#C6D3EA] hover:border-[#00D5FF]/40 hover:text-white disabled:opacity-45"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>

      <div className="glass-panel flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A6C8]" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ID, title, landmark..." className="w-full rounded-xl border border-white/12 bg-[#080F1F]/80 py-2 pr-3 pl-9 text-xs text-[#F4F7FC]" />
        </div>
        <select value={department} onChange={(e) => setDepartment(e.target.value as Department | '')} className="rounded-xl border border-white/12 bg-[#080F1F]/80 px-3 py-2 text-xs text-[#F4F7FC]">
          <option value="">All Departments</option>
          {DEPARTMENTS.map((d) => <option key={d.id} value={d.id}>{d.shortName}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value as GrievanceStatus | '')} className="rounded-xl border border-white/12 bg-[#080F1F]/80 px-3 py-2 text-xs text-[#F4F7FC]">
          <option value="">All Statuses</option>
          {['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_VERIFICATION', 'PARTIALLY_RESOLVED', 'DISPUTED', 'ESCALATED', 'VERIFIED_RESOLVED', 'CLOSED'].map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
          ))}
        </select>
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#C6D3EA]">
          <input type="checkbox" checked={onlyReview} onChange={(e) => setOnlyReview(e.target.checked)} className="accent-[#FFB547]" />
          Needs Admin Review
        </label>
      </div>

      {loading ? (
        <LoadingState variant="table" rows={7} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void reload()} />
      ) : (
        <div className="glass-panel overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-[#080F1F]/60 font-mono text-[10px] tracking-wider text-[#94A6C8] uppercase">
                <tr>
                  <th className="px-3 py-3">ID</th>
                  <th className="px-3 py-3">Title</th>
                  <th className="hidden px-3 py-3 xl:table-cell">Department</th>
                  <th className="px-3 py-3">Priority</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="hidden px-3 py-3 lg:table-cell">Lock</th>
                  <th className="hidden px-3 py-3 2xl:table-cell">Conf.</th>
                  <th className="hidden px-3 py-3 lg:table-cell">Updated</th>
                  <th className="px-3 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {grievances.map((g) => (
                  <tr key={g.id} className="hover:bg-white/4">
                    <td className="px-3 py-3 font-mono text-[11px] font-semibold text-[#00D5FF] whitespace-nowrap">{g.id}</td>
                    <td className="max-w-[210px] px-3 py-3">
                      <Link to={`/admin/complaints/${g.id}`} className="font-medium text-[#F4F7FC] hover:text-[#00D5FF] line-clamp-1">
                        {g.title}
                      </Link>
                      <p className="mt-0.5 truncate text-[10px] text-[#94A6C8] xl:hidden">
                        {DEPARTMENT_MAP[g.department]?.shortName ?? g.department}
                      </p>
                    </td>
                    <td className="hidden px-3 py-3 text-[#C6D3EA] whitespace-nowrap xl:table-cell">{DEPARTMENT_MAP[g.department]?.shortName ?? g.department}</td>
                    <td className="px-3 py-3"><PriorityBadge priority={g.priority} /></td>
                    <td className="px-3 py-3"><StatusBadge status={g.status} /></td>
                    <td className="hidden px-3 py-3 lg:table-cell">
                      {g.official_lock ? (
                        <span className="inline-flex items-center gap-1 rounded bg-[#FFB547]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#FFC973]">
                          <Lock className="h-2.5 w-2.5" /> LOCK
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] text-[#22C98B]">Open</span>
                      )}
                    </td>
                    <td className="hidden px-3 py-3 font-mono text-[#C6D3EA] 2xl:table-cell">{formatConfidence(g.confidence_score)}</td>
                    <td className="hidden px-3 py-3 font-mono text-[11px] text-[#94A6C8] whitespace-nowrap lg:table-cell">{formatDate(g.updated_at)}</td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <Link to={`/admin/complaints/${g.id}`} className="inline-flex items-center gap-1 rounded-lg bg-[#3478F6]/20 px-2.5 py-1.5 text-[11px] font-semibold text-[#72A7FF] hover:bg-[#3478F6]/35 hover:text-white">
                        Manage <ArrowRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
