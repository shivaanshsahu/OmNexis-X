import type { PriorityLevel } from '../types/ui';
import { PRIORITY_META } from '../utils/status';
import { cn } from '../utils/cn';

export function PriorityBadge({
  priority = 'MEDIUM',
  className,
}: {
  priority?: PriorityLevel;
  className?: string;
}) {
  const meta = PRIORITY_META[priority];
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase whitespace-nowrap',
        meta.bgClass,
        meta.textClass,
        meta.borderClass,
        className,
      )}
    >
      {meta.label}
    </span>
  );
}
