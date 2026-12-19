import { Link } from 'react-router-dom';
import { Bell, CheckCheck, AlertCircle, Info, CheckCircle2, TriangleAlert } from 'lucide-react';
import type { NotificationItem } from '../types/ui';
import { formatRelativeTime } from '../utils/format';

interface NotificationPanelProps {
  items: NotificationItem[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  rolePrefix: string;
  compact?: boolean;
}

const iconByType = {
  info: <Info className="h-4 w-4 text-[#00D5FF]" />,
  success: <CheckCircle2 className="h-4 w-4 text-[#22C98B]" />,
  warning: <TriangleAlert className="h-4 w-4 text-[#FFB547]" />,
  alert: <AlertCircle className="h-4 w-4 text-[#FF5B6E]" />,
};

export function NotificationPanel({
  items,
  onMarkRead,
  onMarkAllRead,
  rolePrefix,
  compact = false,
}: NotificationPanelProps) {
  const unread = items.filter((n) => !n.read).length;

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-[#00D5FF]" />
          <span className="text-xs font-semibold text-[#F4F7FC]">Notifications</span>
          {unread > 0 && (
            <span className="rounded-full bg-[#FF5B6E]/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#FF8C9A]">
              {unread}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {unread > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#00D5FF] hover:text-[#4CE1FF]"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all
            </button>
          )}
        </div>
      </div>

      <div className={compact ? 'max-h-80 overflow-y-auto' : 'divide-y divide-white/5'}>
        {items.length === 0 ? (
          <p className="px-4 py-8 text-center text-xs text-[#94A6C8]">All caught up — no notifications.</p>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              onClick={() => !n.read && onMarkRead(n.id)}
              className={`flex cursor-pointer items-start gap-3 border-b border-white/5 px-4 py-3 transition hover:bg-white/5 ${
                n.read ? 'opacity-70' : 'bg-[#3478F6]/6'
              }`}
            >
              <div className="mt-0.5 shrink-0">{iconByType[n.type]}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-[#F4F7FC]">{n.title}</p>
                  {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#00D5FF]" />}
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#94A6C8]">{n.message}</p>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-[#94A6C8]">
                    {formatRelativeTime(n.createdAt)}
                  </span>
                  {n.grievanceId && (
                    <Link
                      to={`${rolePrefix}/complaints/${n.grievanceId}`}
                      className="text-[11px] font-medium text-[#00D5FF] hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      Open {n.grievanceId}
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
