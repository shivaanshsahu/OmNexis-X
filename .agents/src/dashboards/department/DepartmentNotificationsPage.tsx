import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../services/api';
import type { NotificationItem } from '../../types/ui';
import { NotificationPanel } from '../../components/NotificationPanel';

export function DepartmentNotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);

  const load = useCallback(async () => {
    try {
      setItems(await apiClient.listNotifications());
    } catch {
      setItems([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Department Notifications</h1>
        <p className="mt-1 text-xs text-[#94A6C8]">
          Live dispatch alerts, citizen counter-evidence warnings, and official verification requests.
        </p>
      </div>
      <div className="m3-glass overflow-hidden rounded-[26px]">
        <NotificationPanel
          items={items}
          rolePrefix="/department"
          onMarkRead={(id) => void apiClient.markNotificationRead(id).then(() => load())}
          onMarkAllRead={() => void apiClient.markAllNotificationsRead().then(() => load())}
        />
      </div>
    </div>
  );
}
