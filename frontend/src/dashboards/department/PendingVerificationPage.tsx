import { useGrievances } from '../../hooks/useGrievances';
import { ComplaintCard } from '../../components/ComplaintCard';
import { LoadingState } from '../../components/LoadingState';
import { EmptyState } from '../../components/EmptyState';

export function PendingVerificationPage() {
  const { grievances, loading } = useGrievances();
  const pending = grievances.filter(
    (g) => g.status === 'PENDING_VERIFICATION' || g.status === 'PARTIALLY_RESOLVED',
  );

  if (loading) return <LoadingState cards={3} />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Pending Verification</h1>
        <p className="mt-1 text-xs text-[#94A6C8]">
          Cases with submitted completion evidence awaiting AI verification review and explicit Authorised Official sign-off.
        </p>
      </div>
      {pending.length === 0 ? (
        <EmptyState title="Queue Clear" description="No department cases are currently awaiting verification." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {pending.map((g) => (
            <ComplaintCard key={g.id} grievance={g} detailsTo={`/department/complaints/${g.id}`} />
          ))}
        </div>
      )}
    </div>
  );
}
