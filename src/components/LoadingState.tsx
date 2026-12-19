import { cn } from '../utils/cn';
import { useTheme } from '../context/ThemeContext';

export function LoadingState({
  cards = 4,
  rows = 4,
  variant = 'dashboard',
  label = 'Syncing live civic data...',
}: {
  cards?: number;
  rows?: number;
  variant?: 'dashboard' | 'table' | 'detail';
  label?: string;
}) {
  const { isDark } = useTheme();

  const orbHeader = (
    <div
      className={cn(
        'glass-panel relative flex items-center justify-between gap-4 overflow-hidden rounded-2xl px-5 py-3.5',
        isDark ? 'border-white/10' : 'border-slate-200',
      )}
    >
      <span aria-hidden="true" className="refresh-sweep pointer-events-none absolute inset-0 opacity-60" />
      <div className="relative z-10 flex items-center gap-3.5">
        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center">
          <span className="civix-orb-ring absolute inset-0 rounded-full" />
          <span className="civix-orb-ring-inner absolute inset-1.5 rounded-full" />
          <span className={cn('h-2 w-2 rounded-full', isDark ? 'bg-[#38BDF8]' : 'bg-blue-600')} />
        </div>
        <div>
          <p className={cn('font-display text-xs font-semibold tracking-wide', isDark ? 'text-[#F4F7FC]' : 'text-slate-900')}>
            {label}
          </p>
          <p className={cn('font-mono text-[10px]', isDark ? 'text-[#94A6C8]' : 'text-slate-500')}>
            Verifying status &amp; official checkpoints
          </p>
        </div>
      </div>
      <div className="relative z-10 flex items-center gap-1">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={cn('civix-dot-pulse h-1.5 w-1.5 rounded-full', isDark ? 'bg-[#38BDF8]' : 'bg-blue-600')}
            style={{ animationDelay: `${i * 180}ms` }}
          />
        ))}
      </div>
    </div>
  );

  if (variant === 'detail') {
    return (
      <div className="space-y-5" aria-busy="true" aria-label="Loading case details">
        {orbHeader}
        <div className="skeleton-shimmer h-20 rounded-2xl border border-white/5" />
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="skeleton-shimmer h-[420px] rounded-2xl border border-white/5 lg:col-span-2" />
          <div className="skeleton-shimmer h-[420px] rounded-2xl border border-white/5" />
        </div>
        <div className="skeleton-shimmer h-64 rounded-2xl border border-white/5" />
      </div>
    );
  }

  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading content">
      {orbHeader}
      {variant === 'dashboard' && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: cards }).map((_, i) => (
            <div key={i} className="skeleton-shimmer h-28 rounded-2xl border border-white/5" />
          ))}
        </div>
      )}
      <div className="glass-panel space-y-3 rounded-2xl p-5">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="skeleton-shimmer h-11 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
