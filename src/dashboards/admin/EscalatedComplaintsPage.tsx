import { Link } from 'react-router-dom';
import { ArrowRight, Siren } from 'lucide-react';
import { useGrievances } from '../../hooks/useGrievances';
import { isOverdue } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import { PriorityBadge } from '../../components/PriorityBadge';
import { LoadingState } from '../../components/LoadingState';
import { EmptyState } from '../../components/EmptyState';

export function EscalatedComplaintsPage() {
  const { grievances, loading } = useGrievances();
  const escalated = grievances.filter(
    (g) => g.status === 'ESCALATED' || g.needs_admin_review || g.escalation_level > 0 || isOverdue(g),
  );

  if (loading) return <LoadingState cards={3} />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Escalated Complaints</h1>
        <p className="mt-1 text-xs text-[#94A6C8]">
          Priority triage board covering department rejections, opposite-side conflicts, overdue SLAs, and uncertain evidence.
        </p>
      </div>

      {escalated.length === 0 ? (
        <EmptyState title="No Escalations Active" description="All cases are progressing within SLA and governance rules." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {escalated.map((g) => (
            <div key={g.id} className="glass-panel flex flex-col justify-between rounded-2xl border border-[#FF5B6E]/35 p-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#FF8C9A]">
                    <Siren className="h-3.5 w-3.5" /> LVL {Math.max(g.escalation_level, 1)} · {g.id}
                  </span>
                  <PriorityBadge priority={g.priority} />
                </div>
                <div className="mt-2"><StatusBadge status={g.status} pulse /></div>
                <h3 className="mt-2.5 font-display text-base font-semibold text-[#F4F7FC]">{g.title}</h3>
                <p className="mt-1.5 line-clamp-3 text-xs text-[#94A6C8]">
                  {g.current_conclusion || g.uncertainty_note}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                <span className="font-mono text-[10px] text-[#FFC973]">
                  {isOverdue(g) ? 'SLA OVERDUE' : g.needs_admin_review ? 'ADMIN REVIEW' : 'FLAGGED'}
                </span>
                <Link to={`/admin/complaints/${g.id}`} className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white">
                  Decide <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
