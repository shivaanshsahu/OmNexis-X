import { RefreshCw, WifiOff } from 'lucide-react';
import { useDataSource } from '../context/DataSourceContext';
import { useTheme } from '../context/ThemeContext';
import { API_BASE_URL } from '../services/config';
import { cn } from '../utils/cn';

export function DataSourceBanner() {
  const { checkingHealth, backendOnline, refreshHealth } = useDataSource();
  const { isDark } = useTheme();

  if (checkingHealth || backendOnline) return null;

  return (
    <div
      role="alert"
      className={cn(
        'mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs',
        isDark
          ? 'border-rose-400/35 bg-rose-500/10 text-rose-100'
          : 'border-rose-200 bg-rose-50 text-rose-900 shadow-xs',
      )}
    >
      <div className="flex items-start gap-2.5 sm:items-center">
        <WifiOff
          className={cn(
            'mt-0.5 h-4 w-4 shrink-0 sm:mt-0',
            isDark ? 'text-rose-300' : 'text-rose-600',
          )}
        />
        <span className="leading-relaxed">
          <strong
            className={cn(
              'font-mono tracking-wide',
              isDark ? 'text-rose-300' : 'text-rose-700',
            )}
          >
            API UNREACHABLE:
          </strong>{' '}
          Cannot reach{' '}
          <code
            className={cn(
              'rounded px-1.5 py-0.5 font-mono text-[11px]',
              isDark ? 'bg-rose-950/60 text-rose-200' : 'bg-rose-100 text-rose-800',
            )}
          >
            {API_BASE_URL}
          </code>
          . No offline or cached fallback is active. All write and verification actions remain disabled until FastAPI reconnects.
        </span>
      </div>
      <button
        type="button"
        onClick={() => void refreshHealth()}
        className={cn(
          'inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition',
          isDark
            ? 'border-rose-400/40 bg-rose-950/40 text-rose-100 hover:bg-rose-500/20'
            : 'border-rose-300 bg-white text-rose-700 shadow-2xs hover:bg-rose-100',
        )}
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Retry Connection
      </button>
    </div>
  );
}
