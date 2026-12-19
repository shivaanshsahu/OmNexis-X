import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowRight } from 'lucide-react';
import { useGrievances } from '../../hooks/useGrievances';
import { formatConfidence } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import { OfficialLockBanner } from '../../components/OfficialLockBanner';
import { LoadingState } from '../../components/LoadingState';
import { EmptyState } from '../../components/EmptyState';

export function EvidenceVerificationPage() {
  const { grievances, loading } = useGrievances();
  const queue = grievances.filter(
    (g) =>
      g.status === 'PENDING_VERIFICATION' ||
      g.status === 'PARTIALLY_RESOLVED' ||
      g.status === 'DISPUTED',
  );

  if (loading) return <LoadingState cards={3} />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Evidence Verification Queue</h1>
        <p className="mt-1 text-xs text-[#94A6C8]">
          Review side-by-side photos, verification uncertainty statements, and execute explicit Official Approval decisions.
        </p>
      </div>

      {queue.length === 0 ? (
        <EmptyState title="Verification Queue Clear" description="No cases are waiting for official evidence review." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {queue.map((g) => (
            <div key={g.id} className="glass-panel rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[#00D5FF]">{g.id}</span>
                <StatusBadge status={g.status} pulse />
              </div>
              <h3 className="mt-2 font-display text-base font-semibold text-[#F4F7FC]">{g.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#C6D3EA]">{g.current_conclusion}</p>
              {g.uncertainty_note && (
                <p className="mt-2 rounded-lg bg-[#FFB547]/10 p-2 text-[11px] text-[#FFE0A6]">
                  Uncertainty: {g.uncertainty_note}
                </p>
              )}
              <div className="mt-4">
                <OfficialLockBanner locked={g.official_lock} compact />
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                <span className="font-mono text-[11px] text-[#94A6C8]">
                  Confidence: <strong className="text-[#00D5FF]">{formatConfidence(g.confidence_score)}</strong> · Rev #{g.revision_count}
                </span>
                <Link
                  to={`/admin/complaints/${g.id}`}
                  className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Compare & Decide
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
