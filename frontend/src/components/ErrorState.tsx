import { AlertOctagon, RefreshCw } from 'lucide-react';

export function ErrorState({
  title = 'Unable to Load Data',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 px-6 py-10 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
        <AlertOctagon className="h-6 w-6" />
      </div>
      <h4 className="font-display text-base font-semibold text-[var(--ink-primary)]">{title}</h4>
      <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-rose-800 dark:text-rose-200">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-500/15 dark:text-rose-200"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Try Again
        </button>
      )}
    </div>
  );
}
