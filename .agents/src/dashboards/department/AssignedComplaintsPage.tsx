import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Search, XCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDataSource } from '../../context/DataSourceContext';
import { useToast } from '../../context/ToastContext';
import { useGrievances } from '../../hooks/useGrievances';
import { acceptGrievance, rejectGrievance } from '../../services/civicService';
import type { Department, GrievanceStatus } from '../../types/contract';
import { DEPARTMENTS, DEPARTMENT_MAP, formatCategory } from '../../utils/status';
import { formatDate } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import { PriorityBadge } from '../../components/PriorityBadge';
import { EscalationSweepButton } from '../../components/EscalationSweepButton';
import { LoadingState } from '../../components/LoadingState';
import { ErrorState } from '../../components/ErrorState';
import { Modal } from '../../components/Modal';

export function AssignedComplaintsPage() {
  const { session } = useAuth();
  const { bumpDataVersion } = useDataSource();
  const { notify } = useToast();
  const [params] = useSearchParams();

  const assignedDepartment = session?.department ?? '';
  const [search, setSearch] = useState(params.get('search') ?? '');
  const [status, setStatus] = useState<GrievanceStatus | ''>('');
  const [department, setDepartment] = useState<Department | ''>('');
  const effectiveDepartment = assignedDepartment || department;
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [sweptIds, setSweptIds] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const { grievances, loading, error, reload } = useGrievances({
    status,
    department: effectiveDepartment,
    search,
  });

  const handleAccept = async (id: string) => {
    setBusy(true);
    try {
      await acceptGrievance(id, {
        official_id: session?.userId ?? 'dept-official',
        note: 'Accepted from department queue.',
      });
      bumpDataVersion();
      notify({ type: 'success', title: `Accepted ${id}`, message: 'Case moved to In Progress.' });
    } catch (err) {
      notify({ type: 'error', title: 'Accept Failed', message: err instanceof Error ? err.message : 'Error' });
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (!rejectId || !rejectReason.trim()) return;
    setBusy(true);
    try {
      await rejectGrievance(rejectId, {
        official_id: session?.userId ?? 'dept-official',
        reason: rejectReason.trim(),
      });
      setRejectId(null);
      setRejectReason('');
      bumpDataVersion();
      notify({ type: 'warning', title: 'Rejected & Escalated', message: 'Sent to Administrator Review.' });
    } catch (err) {
      notify({ type: 'error', title: 'Reject Failed', message: err instanceof Error ? err.message : 'Error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Assigned Complaints</h1>
          <p className="mt-1 text-xs text-[#94A6C8]">
            Operational management queue with inline Accept, Reject with Reason, and case inspection actions.
          </p>
        </div>
        <EscalationSweepButton
          rolePrefix="/department"
          onSweepComplete={(ids) => {
            if (ids.length > 0) setSweptIds(new Set(ids));
          }}
        />
      </div>

      <div className="glass-panel flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A6C8]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, title, location..."
            className="w-full rounded-xl border border-white/12 bg-[#080F1F]/80 py-2 pr-3 pl-9 text-xs text-[#F4F7FC]"
          />
        </div>
        {assignedDepartment ? (
          <span className="rounded-xl border border-teal-400/35 bg-teal-500/12 px-3 py-2 text-xs font-semibold text-teal-300">
            {DEPARTMENT_MAP[assignedDepartment]?.shortName ?? assignedDepartment}
          </span>
        ) : (
          <select value={department} onChange={(e) => setDepartment(e.target.value as Department | '')} className="rounded-xl border border-white/12 bg-[#080F1F]/80 px-3 py-2 text-xs text-[#F4F7FC]">
            <option value="">All Departments</option>
            {DEPARTMENTS.map((d) => <option key={d.id} value={d.id}>{d.shortName}</option>)}
          </select>
        )}
        <select value={status} onChange={(e) => setStatus(e.target.value as GrievanceStatus | '')} className="rounded-xl border border-white/12 bg-[#080F1F]/80 px-3 py-2 text-xs text-[#F4F7FC]">
          <option value="">All Statuses</option>
          {['ASSIGNED', 'IN_PROGRESS', 'PENDING_VERIFICATION', 'PARTIALLY_RESOLVED', 'DISPUTED', 'ESCALATED', 'CLOSED'].map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingState variant="table" rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void reload()} />
      ) : (
        <div className="glass-panel overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-[#080F1F]/60 font-mono text-[10px] tracking-wider text-[#94A6C8] uppercase">
                <tr>
                  <th className="px-3 py-3">Complaint ID</th>
                  <th className="px-3 py-3">Title</th>
                  <th className="hidden px-3 py-3 xl:table-cell">Category</th>
                  <th className="hidden px-3 py-3 2xl:table-cell">Location</th>
                  <th className="px-3 py-3">Priority</th>
                  <th className="hidden px-3 py-3 lg:table-cell">Received</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {grievances.map((g) => (
                  <tr
                    key={g.id}
                    className={`transition ${
                      sweptIds.has(g.id)
                        ? 'bg-[#FF5B6E]/10 hover:bg-[#FF5B6E]/15'
                        : 'hover:bg-white/4'
                    }`}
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
                      <Link to={`/department/complaints/${g.id}`} className="font-medium text-[#F4F7FC] hover:text-[#00D5FF] line-clamp-1">
                        {g.title}
                      </Link>
                      <p className="mt-0.5 truncate text-[10px] text-[#94A6C8] 2xl:hidden">
                        {g.gate_label || g.location_label || formatCategory(g.category)}
                      </p>
                    </td>
                    <td className="hidden px-3 py-3 text-[#C6D3EA] whitespace-nowrap xl:table-cell">{formatCategory(g.category)}</td>
                    <td className="hidden max-w-[160px] truncate px-3 py-3 text-[#94A6C8] 2xl:table-cell">{g.gate_label || g.location_label || '—'}</td>
                    <td className="px-3 py-3"><PriorityBadge priority={g.priority} /></td>
                    <td className="hidden px-3 py-3 font-mono text-[11px] text-[#94A6C8] whitespace-nowrap lg:table-cell">{formatDate(g.created_at)}</td>
                    <td className="px-3 py-3"><StatusBadge status={g.status} /></td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {g.status === 'ASSIGNED' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleAccept(g.id)}
                            title="Accept Complaint"
                            className="rounded-lg border border-[#22C98B]/40 bg-[#22C98B]/15 p-1.5 text-[#52DBA7] hover:bg-[#22C98B]/25"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {(g.status === 'ASSIGNED' || g.status === 'IN_PROGRESS') && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setRejectId(g.id)}
                            title="Reject with Reason"
                            className="rounded-lg border border-[#FF5B6E]/40 bg-[#FF5B6E]/12 p-1.5 text-[#FF8C9A] hover:bg-[#FF5B6E]/25"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <Link
                          to={`/department/complaints/${g.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#3478F6]/20 px-2.5 py-1.5 text-[11px] font-semibold text-[#72A7FF] hover:bg-[#3478F6]/35 hover:text-white"
                        >
                          Open <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(rejectId)}
        onClose={() => setRejectId(null)}
        title={`Reject ${rejectId ?? ''}`}
        subtitle="Rejection reason is mandatory and triggers Escalation Agent."
        footer={
          <>
            <button type="button" onClick={() => setRejectId(null)} className="rounded-xl border border-white/15 px-4 py-2 text-xs text-[#C6D3EA]">Cancel</button>
            <button type="button" disabled={busy || !rejectReason.trim()} onClick={() => void handleReject()} className="rounded-xl bg-[#FF5B6E] px-4 py-2 text-xs font-semibold text-[#080F1F] disabled:opacity-50">
              Confirm Reject
            </button>
          </>
        }
      >
        <textarea
          rows={4}
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="Explain jurisdiction mismatch or reason for rejecting this assignment..."
          className="w-full rounded-xl border border-white/15 bg-[#080F1F] p-3 text-sm text-[#F4F7FC]"
        />
      </Modal>
    </div>
  );
}
