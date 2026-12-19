import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  FilePlus2,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDataSource } from '../../context/DataSourceContext';
import { useGrievances } from '../../hooks/useGrievances';
import { computeStatusDistribution, computeSummaryMetrics } from '../../utils/analytics';
import { apiClient } from '../../services/api';
import type { NotificationItem } from '../../types/ui';
import { formatRelativeTime } from '../../utils/format';
import { StatCard } from '../../components/StatCard';
import { DataChart } from '../../components/DataChart';
import { ComplaintCard } from '../../components/ComplaintCard';
import { LoadingState } from '../../components/LoadingState';
import { ErrorState } from '../../components/ErrorState';
import { ConnectionStatusBadge } from '../../components/ConnectionStatusBadge';
import { RefreshButton } from '../../components/RefreshButton';
import { StatusBadge } from '../../components/StatusBadge';

export function CitizenOverviewPage() {
  const { session } = useAuth();
  const { backendOnline, dataVersion } = useDataSource();
  const { grievances, loading, error, reload } = useGrievances();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const loadNotifs = () =>
    apiClient
      .listNotifications()
      .then((list) => setNotifications(list.slice(0, 5)))
      .catch(() => setNotifications([]));

  useEffect(() => {
    void loadNotifs();
  }, [dataVersion]);

  const handleRefresh = async () => {
    await Promise.all([reload(), loadNotifs()]);
  };

  if (loading) return <LoadingState cards={4} label="Loading your civic dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={() => void handleRefresh()} />;

  const metrics = computeSummaryMetrics(grievances);
  const distribution = computeStatusDistribution(grievances);
  const acceptedCount = grievances.filter(
    (g) => g.status !== 'CLOSED' && (g.dept_ack_status === 'ACCEPTED' || g.status === 'IN_PROGRESS'),
  ).length;
  const resolvedCount = grievances.filter(
    (g) => g.status === 'CLOSED' || g.status === 'VERIFIED_RESOLVED',
  ).length;
  const attentionCount = grievances.filter(
    (g) =>
      g.status === 'DISPUTED' ||
      g.status === 'PENDING_VERIFICATION' ||
      g.status === 'PARTIALLY_RESOLVED' ||
      g.status === 'ESCALATED',
  ).length;

  const officialUpdates = grievances
    .filter((g) => g.official_decision_at || g.dept_ack_status === 'ACCEPTED')
    .sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''))
    .slice(0, 4);

  return (
    <div className="space-y-6">
      <div className="glass-panel gradient-border flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">
              Welcome back, {session?.name.split(' ')[0] ?? 'Resident'}
            </h1>
            <ConnectionStatusBadge online={backendOnline} />
          </div>
          <p className="mt-1 text-xs text-[#94A6C8]">
            Track requests accepted by officials, verified resolutions, and every live update for your complaints.
          </p>
          {session?.municipal_authority && (
            <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-[#C6D3EA]">
              <ShieldCheck className="h-3 w-3 text-[#22C98B]" />
              {session.municipal_authority}
              {session.ward ? ` · ${session.ward}` : ''}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <RefreshButton onRefresh={handleRefresh} label="Refresh Status" />
          <Link
            to="/citizen/submit"
            className="btn-gradient-primary inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white"
          >
            <FilePlus2 className="h-4 w-4" />
            Submit New Complaint
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Complaints"
          value={metrics.total}
          icon={<FileText className="h-5 w-5" />}
          accent="#3478F6"
          subtitle="Filed citizen & ward records"
        />
        <StatCard
          label="Request Accepted"
          value={acceptedCount}
          icon={<ClipboardCheck className="h-5 w-5" />}
          accent="#00D5FF"
          subtitle="Accepted by official · in progress"
        />
        <StatCard
          label="Issue Resolved"
          value={resolvedCount}
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="#22C98B"
          subtitle="Approved & closed by official"
        />
        <StatCard
          label="Needs Attention"
          value={attentionCount}
          icon={<AlertTriangle className="h-5 w-5" />}
          accent="#FFB547"
          subtitle="Pending review or disputed"
        />
      </div>

      {/* Live Official Decisions Feed */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#22C98B]" />
            <h3 className="font-display text-sm font-semibold text-[#F4F7FC]">
              Official Updates (Accepted &amp; Resolved)
            </h3>
          </div>
          <Link to="/citizen/complaints" className="text-xs font-medium text-[#00D5FF] hover:underline">
            View all complaints
          </Link>
        </div>
        {officialUpdates.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#94A6C8]">
            Once an administrator accepts your request or marks an issue resolved, the update appears here immediately.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {officialUpdates.map((item) => {
              const isResolved = item.status === 'CLOSED' || item.status === 'VERIFIED_RESOLVED';
              return (
                <Link
                  key={item.id}
                  to={`/citizen/complaints/${item.id}`}
                  className="group flex flex-col justify-between gap-2 rounded-xl border border-white/10 bg-[#080F1F]/60 p-4 transition hover:border-[#00D5FF]/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#F4F7FC] group-hover:text-[#00D5FF]">
                        {item.title}
                      </p>
                      <p className="mt-1 line-clamp-2 text-[11px] text-[#94A6C8]">
                        {item.official_decision_note ??
                          (isResolved
                            ? 'Issue verified as resolved and closed.'
                            : 'Your request has been accepted and work is underway.')}
                      </p>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-[#94A6C8]">
                    <span>
                      {isResolved ? 'ISSUE RESOLVED' : 'REQUEST ACCEPTED'}
                      {item.official_decision_by ? ` · ${item.official_decision_by}` : ''}
                    </span>
                    <span>{formatRelativeTime(item.updated_at)}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <DataChart
          className="lg:col-span-5"
          title="Complaint Status Distribution"
          subtitle="Breakdown across civic resolution stages"
          type="donut"
          data={distribution}
          height={265}
        />

        <div className="glass-panel rounded-2xl p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#00D5FF]" />
              <h3 className="font-display text-sm font-semibold text-[#F4F7FC]">Recent Notifications</h3>
            </div>
            <Link to="/citizen/notifications" className="text-xs font-medium text-[#00D5FF] hover:underline">
              View all
            </Link>
          </div>
          {notifications.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#94A6C8]">
              No unread citizen notifications right now.
            </p>
          ) : (
            <div className="space-y-2.5">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-white/8 bg-[#080F1F]/60 p-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F4F7FC]">{n.title}</p>
                    <p className="mt-0.5 text-[11px] text-[#94A6C8]">{n.message}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-[#94A6C8]">
                    {formatRelativeTime(n.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#F4F7FC]">Recent Complaint Activity</h2>
          <Link to="/citizen/complaints" className="inline-flex items-center gap-1 text-xs font-medium text-[#00D5FF] hover:underline">
            All Complaints <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {grievances.slice(0, 3).map((g) => (
            <ComplaintCard
              key={g.id}
              grievance={g}
              detailsTo={`/citizen/complaints/${g.id}`}
              trackTo={`/citizen/track/${g.id}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
