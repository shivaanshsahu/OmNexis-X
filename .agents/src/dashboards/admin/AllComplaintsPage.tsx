import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Download, Loader2, Lock, Search, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDataSource } from '../../context/DataSourceContext';
import { useToast } from '../../context/ToastContext';
import { useGrievances } from '../../hooks/useGrievances';
import { submitAdminDecision } from '../../services/civicService';
import type { Department, Grievance, GrievanceStatus } from '../../types/contract';
import { DEPARTMENTS, DEPARTMENT_MAP } from '../../utils/status';
import { exportGrievancesCsv } from '../../utils/analytics';
import { downloadTextFile, formatConfidence, formatDate } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import { PriorityBadge } from '../../components/PriorityBadge';
import { EscalationSweepButton } from '../../components/EscalationSweepButton';
import { LoadingState } from '../../components/LoadingState';
import { ErrorState } from '../../components/ErrorState';
import { RefreshButton } from '../../components/RefreshButton';

export function AllComplaintsPage() {
  const { session } = useAuth();
  const { bumpDataVersion } = useDataSource();
  const { notify } = useToast();
  const [params] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') ?? '');
  const [status, setStatus] = useState<GrievanceStatus | ''>('');
  const [department, setDepartment] = useState<Department | ''>('');
  const [onlyReview, setOnlyReview] = useState(false);
  const [sweptIds, setSweptIds] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);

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

  const handleQuickAction = async (g: Grievance, action: 'ACCEPT_REQUEST' | 'APPROVE_CLOSE') => {
    setBusyId(`${g.id}:${action}`);
    try {
      await submitAdminDecision(g.id, {
        actor_id: session?.userId ?? 'administrator',
        actor_role: 'ADMINISTRATOR',
        action,
        rationale:
          action === 'ACCEPT_REQUEST'
            ? 'Complaint request accepted by Authorised Administrator and moved to active work.'
            : 'Issue verified as resolved and approved for closure by Authorised Administrator.',
        override_dispute_warning: false,
      });
      bumpDataVersion();
      notify({
        type: 'success',
        title: action === 'ACCEPT_REQUEST' ? 'Request Accepted' : 'Issue Resolved',
        message:
          action === 'ACCEPT_REQUEST'
            ? `Case ${g.id} accepted and moved to In Progress.`
            : `Case ${g.id} resolved and closed. Citizen updated.`,
      });
      await reload();
    } catch (err) {
      notify({
        type: 'error',
        title: 'Action Needs Review',
        message:
          err instanceof Error
            ? `${err.message} Open Manage to review disputes or details.`
            : 'Unable to complete action.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">All Complaints</h1>
          <p className="mt-1 text-xs text-[#94A6C8]">
            System-wide grievance register with quick Request Accept, Issue Resolved, and Official Lock controls.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <EscalationSweepButton
            rolePrefix="/admin"
            onSweepComplete={(ids) => {
              if (ids.length > 0) setSweptIds(new Set(ids));
            }}
          />
          <RefreshButton onRefresh={() => reload()} label="Refresh" />
          <button
            type="button"
            onClick={handleExport}
            disabled={grievances.length === 0}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#080F1F]/70 px-4 py-2 text-xs font-medium text-[#C6D3EA] hover:border-[#00D5FF]/40 hover:text-white disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        </div>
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
        <LoadingState variant="table" rows={7} label="Refreshing complaints register..." />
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
                  <th className="px-3 py-3 text-right">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {grievances.map((g) => {
                  const canAccept =
                    g.status !== 'CLOSED' &&
                    (g.dept_ack_status !== 'ACCEPTED' || g.status === 'OPEN' || g.status === 'ASSIGNED');
                  const canResolve = g.status !== 'CLOSED';
                  const accepting = busyId === `${g.id}:ACCEPT_REQUEST`;
                  const resolving = busyId === `${g.id}:APPROVE_CLOSE`;
                  return (
                    <tr
                      key={g.id}
                      className={
                        sweptIds.has(g.id)
                          ? 'bg-[#FF5B6E]/10 hover:bg-[#FF5B6E]/15'
                          : 'hover:bg-white/4'
                      }
                    >
                      <td className="px-3 py-3 font-mono text-[11px] font-semibold text-[#00D5FF] whitespace-nowrap">
                        {g.id}
                        {sweptIds.has(g.id) && (
                          <span className="ml-1.5 rounded bg-[#FF5B6E]/25 px-1.5 py-0.5 text-[9px] font-bold text-[#FF99A6]">
                            NEW ESC
                          </span>
                        )}
                      </td>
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
                        <div className="inline-flex items-center gap-1.5">
                          {canAccept && (
                            <button
                              type="button"
                              disabled={busyId !== null}
                              onClick={() => void handleQuickAction(g, 'ACCEPT_REQUEST')}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#7BE9FF] hover:bg-[#38BDF8]/25 disabled:opacity-45"
                            >
                              {accepting ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                              Accept
                            </button>
                          )}
                          {canResolve && (
                            <button
                              type="button"
                              disabled={busyId !== null}
                              onClick={() => void handleQuickAction(g, 'APPROVE_CLOSE')}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#22C98B]/40 bg-[#22C98B]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#52DBA7] hover:bg-[#22C98B]/25 disabled:opacity-45"
                            >
                              {resolving ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                              Resolve
                            </button>
                          )}
                          <Link to={`/admin/complaints/${g.id}`} className="inline-flex items-center gap-1 rounded-lg bg-[#3478F6]/20 px-2.5 py-1.5 text-[11px] font-semibold text-[#72A7FF] hover:bg-[#3478F6]/35 hover:text-white">
                            Manage <ArrowRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
