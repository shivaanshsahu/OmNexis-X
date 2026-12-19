import { Radio, WifiOff } from 'lucide-react';
import { cn } from '../utils/cn';

export function DemoDataBadge({
  label = 'OFFLINE',
  className,
}: {
  label?: string;
  className?: string;
}) {
  // Repurposed strictly to surface honest backend-offline status in real working mode
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-[#FF5B6E]/45 bg-[#FF5B6E]/12 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#FF8C9A] uppercase',
        className,
      )}
    >
      <WifiOff className="h-2.5 w-2.5" />
      {label}
    </span>
  );
}

export function LiveApiBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-[#22C98B]/45 bg-[#22C98B]/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#52DBA7] uppercase',
        className,
      )}
    >
      <Radio className="h-2.5 w-2.5 animate-pulse" />
      LIVE API
    </span>
  );
}
