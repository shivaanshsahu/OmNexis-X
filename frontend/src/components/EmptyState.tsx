import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="m3-glass flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[#1D4ED8] dark:text-[#38BDF8]">
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h4 className="font-display text-base font-semibold text-[var(--ink-primary)]">{title}</h4>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-[var(--ink-muted)]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
