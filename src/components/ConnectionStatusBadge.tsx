import { AlertTriangle, Radio, WifiOff } from 'lucide-react';
import { useDataSource } from '../context/DataSourceContext';
import { useTheme } from '../context/ThemeContext';
import { cn } from '../utils/cn';

export function ConnectionStatusBadge({
  online,
  databaseReady,
  className,
}: {
  online: boolean;
  databaseReady?: boolean;
  className?: string;
}) {
  const { isDark } = useTheme();
  const { health } = useDataSource();
  const resolvedDbReady = databaseReady ?? health?.database_ready;

  if (online && resolvedDbReady === false) {
    return (
      <span
        className={cn(
          'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase',
          isDark
            ? 'border-amber-400/35 bg-amber-400/12 text-amber-300'
            : 'border-amber-200 bg-amber-50 text-amber-800',
          className,
        )}
        title="API is online, but DATABASE_URL is not configured. Connect Neon Serverless Postgres in .env or Vercel Environment Variables."
      >
        <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
        NO DB
      </span>
    );
  }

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
        title="Connected to live CIVIX AI API and Neon Postgres."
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
      title="API endpoint is unreachable. Actions are disabled until connection is restored."
    >
      <WifiOff className="h-2.5 w-2.5 shrink-0" />
      OFFLINE
    </span>
  );
}
