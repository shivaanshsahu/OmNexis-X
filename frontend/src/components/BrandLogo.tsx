import { cn } from '../utils/cn';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ compact = false, className }: BrandLogoProps) {
  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#3478F6] via-[#00D5FF] to-[#855BFF] p-[1.5px] shadow-[0_0_24px_-6px_rgba(0,213,255,0.65)]">
        <div className="flex h-full w-full items-center justify-center rounded-[10px] bg-[#080F1F]">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
            <path
              d="M12 2.5L20 7v10l-8 4.5L4 17V7l8-4.5z"
              stroke="url(#civixLogoGrad)"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="12" r="3.1" fill="#00D5FF" fillOpacity="0.92" />
            <path
              d="M12 4.5v4.4M18.2 8.2l-3.6 2.1M18.2 15.8l-3.6-2.1M12 19.5v-4.4M5.8 15.8l3.6-2.1M5.8 8.2l3.6 2.1"
              stroke="#855BFF"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient id="civixLogoGrad" x1="4" y1="2.5" x2="20" y2="21.5" gradientUnits="userSpaceOnUse">
                <stop stopColor="#00D5FF" />
                <stop offset="0.55" stopColor="#3478F6" />
                <stop offset="1" stopColor="#16D6B0" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="font-display text-base font-bold tracking-tight text-[#F4F7FC]">
              CIVIX
            </span>
            <span className="rounded bg-[#00D5FF]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#00D5FF] border border-[#00D5FF]/30">
              AI
            </span>
          </div>
          <p className="truncate font-mono text-[10px] tracking-wider text-[#94A6C8] uppercase">
            Civic Resolution
          </p>
        </div>
      )}
    </div>
  );
}
