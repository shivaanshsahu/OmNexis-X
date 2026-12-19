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
    <div className="rounded-2xl border border-[#FF5B6E]/35 bg-[#FF5B6E]/10 px-6 py-10 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FF5B6E]/20 text-[#FF5B6E]">
        <AlertOctagon className="h-6 w-6" />
      </div>
      <h4 className="font-display text-base font-semibold text-[#F4F7FC]">{title}</h4>
      <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-[#FFB7C0]">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-1.5 rounded-xl border border-[#FF5B6E]/45 bg-[#080F1F]/60 px-4 py-2 text-xs font-semibold text-[#F4F7FC] transition hover:bg-[#FF5B6E]/25"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Try Again
        </button>
      )}
    </div>
  );
}
