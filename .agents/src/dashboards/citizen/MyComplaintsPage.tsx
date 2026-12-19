import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FilePlus2, Search } from 'lucide-react';
import { useGrievances } from '../../hooks/useGrievances';
import type { GrievanceStatus } from '../../types/contract';
import { ComplaintCard } from '../../components/ComplaintCard';
import { LoadingState } from '../../components/LoadingState';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';

export function MyComplaintsPage() {
  const [params] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') ?? '');
  const [status, setStatus] = useState<GrievanceStatus | ''>('');
  const { grievances, loading, error, reload } = useGrievances({ status, search });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">My Complaints</h1>
          <p className="mt-1 text-xs text-[#94A6C8]">
            Monitor every reported grievance, open disputes, and inspect department progress.
          </p>
        </div>
        <Link to="/citizen/submit" className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white">
          <FilePlus2 className="h-4 w-4" /> New Complaint
        </Link>
      </div>

      <div className="glass-panel flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A6C8]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ID, title, or landmark..."
            className="w-full rounded-xl border border-white/12 bg-[#080F1F]/80 py-2 pr-3 pl-9 text-xs text-[#F4F7FC] outline-none focus:border-[#00D5FF]"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as GrievanceStatus | '')}
          className="rounded-xl border border-white/12 bg-[#080F1F]/80 px-3 py-2 text-xs text-[#F4F7FC]"
        >
          <option value="">All Statuses</option>
          {['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_VERIFICATION', 'PARTIALLY_RESOLVED', 'DISPUTED', 'ESCALATED', 'VERIFIED_RESOLVED', 'CLOSED'].map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingState cards={3} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void reload()} />
      ) : grievances.length === 0 ? (
        <EmptyState
          title="No Matching Complaints"
          description="Try clearing your search filter or submit a new civic grievance."
          action={
            <Link to="/citizen/submit" className="btn-gradient-primary rounded-xl px-4 py-2 text-xs font-semibold text-white">
              Submit Complaint
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {grievances.map((g) => (
            <ComplaintCard
              key={g.id}
              grievance={g}
              audience="citizen"
              detailsTo={`/citizen/complaints/${g.id}`}
              trackTo={`/citizen/track/${g.id}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
