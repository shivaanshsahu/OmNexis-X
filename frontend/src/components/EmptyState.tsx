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
    <div className="glass-panel flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-[#152544]/80 text-[#00D5FF]">
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h4 className="font-display text-base font-semibold text-[#F4F7FC]">{title}</h4>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-[#94A6C8]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
