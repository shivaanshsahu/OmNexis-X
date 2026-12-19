export function LoadingState({
  cards = 4,
  rows = 4,
  variant = 'dashboard',
}: {
  cards?: number;
  rows?: number;
  variant?: 'dashboard' | 'table' | 'detail';
}) {
  if (variant === 'detail') {
    return (
      <div className="space-y-5" aria-busy="true" aria-label="Loading case details">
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
