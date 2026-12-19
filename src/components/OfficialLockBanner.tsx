import { ShieldCheck, ShieldAlert } from 'lucide-react';
import { cn } from '../utils/cn';

interface OfficialLockBannerProps {
  locked: boolean;
  approvedBy?: string | null;
  approvedAt?: string | null;
  compact?: boolean;
  className?: string;
}

export function OfficialLockBanner({
  locked,
  approvedBy,
  approvedAt,
  compact = false,
  className,
}: OfficialLockBannerProps) {
  if (locked) {
    return (
      <div
        className={cn(
          'flex items-start gap-2.5 rounded-xl border border-[#FFB547]/40 bg-[#FFB547]/10 px-3.5 py-2.5 text-[#FFE0A6]',
          className,
        )}
      >
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#FFB547]" />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#FFB547]">
            Official Decision Lock Active
          </p>
          {!compact && (
            <p className="mt-0.5 text-[11px] leading-relaxed text-[#E5C996]">
              AI agents, citizen confirmation, and department uploads cannot close this case.
              Explicit Authorised Official sign-off is required.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex items-start gap-2.5 rounded-xl border border-[#22C98B]/35 bg-[#22C98B]/10 px-3.5 py-2.5 text-[#B4F2DA]',
        className,
      )}
    >
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#22C98B]" />
      <div className="min-w-0">
        <p className="text-xs font-semibold text-[#52DBA7]">Officially Approved & Unlocked</p>
        {!compact && approvedBy && (
          <p className="mt-0.5 text-[11px] text-[#9BE6CA]">
            Signed off by <span className="font-mono">{approvedBy}</span>
            {approvedAt ? ` · ${new Date(approvedAt).toLocaleString('en-IN')}` : ''}
          </p>
        )}
      </div>
    </div>
  );
}
