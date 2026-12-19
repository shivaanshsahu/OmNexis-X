import { Cloud, CloudOff, Radio, WifiOff } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { cn } from '../utils/cn';

export function ConnectionStatusBadge({
  online,
  className,
}: {
  online: boolean;
  className?: string;
}) {
  const { isDark } = useTheme();

  if (online) {
    return (
      <span
        className={cn(
          'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase',
          isDark
            ? 'border-emerald-400/30 bg-emerald-400/12 text-emerald-300'
            : 'border-emerald-200 bg-emerald-50 text-emerald-700',
          className,
        )}
        title="Connected to live FastAPI backend."
      >
        <Radio className="h-2.5 w-2.5 shrink-0" />
        LIVE
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase',
        isDark
          ? 'border-rose-400/35 bg-rose-500/12 text-rose-300'
          : 'border-rose-200 bg-rose-50 text-rose-700',
        className,
      )}
      title="Backend API is unreachable. Actions are disabled until connection is restored."
    >
      <WifiOff className="h-2.5 w-2.5 shrink-0" />
      OFFLINE
    </span>
  );
}

export function FirebaseStatusBadge({
  configured,
  className,
}: {
  configured: boolean;
  className?: string;
}) {
  const { isDark } = useTheme();

  if (configured) {
    return (
      <span
        className={cn(
          'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase',
          isDark
            ? 'border-teal-400/30 bg-teal-400/12 text-teal-300'
            : 'border-teal-200 bg-teal-50 text-teal-700',
          className,
        )}
        title="Firebase Cloud Storage and Firestore are configured."
      >
        <Cloud className="h-2.5 w-2.5 shrink-0" />
        FIREBASE
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase',
        isDark
          ? 'border-amber-400/30 bg-amber-400/12 text-amber-300'
          : 'border-amber-200 bg-amber-50 text-amber-800',
        className,
      )}
      title="Firebase Storage environment keys are not configured."
    >
      <CloudOff className="h-2.5 w-2.5 shrink-0" />
      STORAGE UNCONFIGURED
    </span>
  );
}
