import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, MessageSquareWarning } from 'lucide-react';
import { useGrievances } from '../../hooks/useGrievances';
import { useGrievanceDetail } from '../../hooks/useGrievanceDetail';
import { TrackingPipeline } from '../../components/TrackingPipeline';
import { StatusBadge } from '../../components/StatusBadge';
import { EvidenceCompare } from '../../components/EvidenceCompare';
import { LoadingState } from '../../components/LoadingState';

export function TrackComplaintPage() {
  const { id } = useParams<{ id?: string }>();
  const { grievances, loading: listLoading } = useGrievances();
  const [selectedId, setSelectedId] = useState<string | undefined>(id);

  useEffect(() => {
    if (id) setSelectedId(id);
    else if (!selectedId && grievances.length > 0) setSelectedId(grievances[0].id);
  }, [id, grievances, selectedId]);

  const { detail, loading: detailLoading } = useGrievanceDetail(selectedId);

  if (listLoading) return <LoadingState variant="detail" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Track Complaint Lifecycle</h1>
          <p className="mt-1 text-xs text-[#94A6C8]">
            9-stage animated accountability timeline from submission through explicit Official Approval.
          </p>
        </div>
        <select
          value={selectedId ?? ''}
          onChange={(e) => setSelectedId(e.target.value)}
          className="min-w-[260px] rounded-xl border border-white/15 bg-[#080F1F]/85 px-3.5 py-2.5 text-xs text-[#F4F7FC]"
        >
          {grievances.map((g) => (
            <option key={g.id} value={g.id}>
              #{g.id.slice(0, 8).toUpperCase()} — {g.title.slice(0, 42)}
            </option>
          ))}
        </select>
      </div>

      {detailLoading || !detail ? (
        <LoadingState variant="detail" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="glass-panel rounded-2xl p-6 lg:col-span-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold text-[#00D5FF]">
                #{detail.grievance.id.slice(0, 8).toUpperCase()}
              </span>
              <StatusBadge status={detail.grievance.status} pulse />
            </div>
            <TrackingPipeline status={detail.grievance.status} officialLock={detail.grievance.official_lock} />
          </div>

          <div className="space-y-5 lg:col-span-7">
            <div className="glass-panel rounded-2xl p-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-[#F4F7FC]">{detail.grievance.title}</h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#C6D3EA]">
                {detail.grievance.current_conclusion || 'Your complaint is currently being reviewed by the assigned department.'}
              </p>
              <div className="mt-4 rounded-xl border border-white/10 bg-[#080F1F]/60 px-3.5 py-2.5 text-[11px] text-[#C6D3EA]">
                {detail.grievance.status === 'CLOSED'
                  ? 'This complaint has been verified and closed by municipal staff.'
                  : 'Municipal staff review and verify every resolution before a complaint is closed.'}
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  to={`/citizen/complaints/${detail.grievance.id}`}
                  className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
                >
                  Open Full Details <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to="/citizen/disputes"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF5B6E]/40 bg-[#FF5B6E]/12 px-4 py-2 text-xs font-semibold text-[#FF8C9A]"
                >
                  <MessageSquareWarning className="h-3.5 w-3.5" />
                  Dispute Resolution
                </Link>
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-5">
              <h3 className="mb-3 font-display text-sm font-semibold text-[#F4F7FC]">
                Submitted Evidence ({detail.evidence_uploads.length})
              </h3>
              <EvidenceCompare evidence={detail.evidence_uploads} showAnalysisDetails={false} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
