import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  ArrowRight,
  Bell,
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
import { DemoDataBadge } from '../../components/DemoDataBadge';

export function CitizenOverviewPage() {
  const { session } = useAuth();
  const { dataVersion } = useDataSource();
  const { grievances, loading, error, isDemoData, reload } = useGrievances();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    void apiClient.listNotifications().then((list) => setNotifications(list.slice(0, 4))).catch(() => setNotifications([]));
  }, [dataVersion]);

  if (loading) return <LoadingState cards={4} />;
  if (error) return <ErrorState message={error} onRetry={() => void reload()} />;

  const metrics = computeSummaryMetrics(grievances);
  const distribution = computeStatusDistribution(grievances);
  const attentionCount = grievances.filter(
    (g) => g.status === 'DISPUTED' || g.status === 'PENDING_VERIFICATION' || g.status === 'PARTIALLY_RESOLVED',
  ).length;

  return (
    <div className="space-y-6">
      <div className="glass-panel gradient-border flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">
              Welcome back, {session?.name.split(' ')[0] ?? 'Resident'}
            </h1>
            {isDemoData && <DemoDataBadge />}
          </div>
          <p className="mt-1 text-xs text-[#94A6C8]">
            Report public hazards, verify department updates, and track every official approval checkpoint.
          </p>
        </div>
        <Link
          to="/citizen/submit"
          className="btn-gradient-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
        >
          <FilePlus2 className="h-4 w-4" />
          Submit New Complaint
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Complaints"
          value={metrics.total}
          icon={<FileText className="h-5 w-5" />}
          accent="#3478F6"
          subtitle="Visible citizen & ward records"
        />
        <StatCard
          label="In Progress"
          value={metrics.active}
          icon={<Clock className="h-5 w-5" />}
          accent="#00D5FF"
          subtitle="Assigned, active, or verifying"
        />
        <StatCard
          label="Resolved & Closed"
          value={metrics.resolved}
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="#22C98B"
          subtitle="Approved by Authorised Official"
        />
        <StatCard
          label="Requiring Attention"
          value={attentionCount}
          icon={<AlertTriangle className="h-5 w-5" />}
          accent="#FFB547"
          subtitle="Pending review or disputed"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <DataChart
          className="lg:col-span-5"
          title="Complaint Status Distribution"
          subtitle="Breakdown across civic resolution stages"
          type="donut"
          data={distribution}
          isDemoData={isDemoData}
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
