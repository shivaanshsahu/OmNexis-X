import type { GrievanceStatus } from '../types/contract';
import { STATUS_META } from '../utils/status';
import { cn } from '../utils/cn';

interface StatusBadgeProps {
  status: GrievanceStatus;
  pulse?: boolean;
  className?: string;
}

export function StatusBadge({ status, pulse = false, className }: StatusBadgeProps) {
  const meta = STATUS_META[status] ?? STATUS_META.OPEN;
  const shouldPulse =
    pulse || status === 'DISPUTED' || status === 'ESCALATED' || status === 'IN_PROGRESS';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap',
        meta.bgClass,
        meta.textClass,
        meta.borderClass,
        className,
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full shrink-0',
          meta.dotClass,
          shouldPulse && 'animate-pulse',
        )}
      />
      {meta.label}
    </span>
  );
}
