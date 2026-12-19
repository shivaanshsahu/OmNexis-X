import { motion } from 'framer-motion';
import { Check, Lock, TriangleAlert, CircleDot } from 'lucide-react';
import { M3_SPRING_EXPRESSIVE, M3_SPRING_SPATIAL } from '../animations/variants';
import type { GrievanceStatus } from '../types/contract';
import { LIFECYCLE_STAGES, STATUS_META } from '../utils/status';
import { cn } from '../utils/cn';

interface TrackingPipelineProps {
  status: GrievanceStatus;
  officialLock?: boolean;
  orientation?: 'vertical' | 'horizontal';
  activeOverride?: number;
}

export function TrackingPipeline({
  status,
  officialLock = true,
  orientation = 'vertical',
  activeOverride,
}: TrackingPipelineProps) {
  const activeStage = activeOverride ?? STATUS_META[status]?.stageIndex ?? 0;
  const isAlert = status === 'DISPUTED' || status === 'ESCALATED' || status === 'PARTIALLY_RESOLVED';

  if (orientation === 'horizontal') {
    return (
      <div className="overflow-x-auto pb-2">
        <div className="flex min-w-[640px] items-start justify-between gap-1 lg:min-w-[780px] lg:gap-1.5">
          {LIFECYCLE_STAGES.map((stage, idx) => {
            const done = idx < activeStage || (status === 'CLOSED' && idx <= 8);
            const current = idx === activeStage && status !== 'CLOSED';
            const lockedApproval = idx === 7 && officialLock && status !== 'CLOSED';
            return (
              <div key={stage.key} className="relative flex flex-1 flex-col items-center text-center">
                {idx < LIFECYCLE_STAGES.length - 1 && (
                  <div className="absolute top-[18px] left-1/2 h-[3px] w-full rounded-full bg-white/10">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: done ? 1 : 0 }}
                      transition={{ ...M3_SPRING_SPATIAL, delay: idx * 0.04 }}
                      className="h-full origin-left rounded-full bg-gradient-to-r from-[#00D5FF] to-[#22C98B]"
                    />
                  </div>
                )}
                <motion.div
                  initial={{ scale: 0.9, opacity: 0.7 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ ...M3_SPRING_EXPRESSIVE, delay: idx * 0.03 }}
                  className={cn(
                    'relative z-10 flex h-9 w-9 items-center justify-center rounded-full border text-xs font-semibold backdrop-blur-md transition-all',
                    done && 'border-[#22C98B]/60 bg-[#22C98B]/20 text-[#52DBA7] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.2)]',
                    current && isAlert && 'border-[#FF5B6E] bg-[#FF5B6E]/22 text-[#FF8C9A] shadow-[0_0_22px_rgba(255,91,110,0.45)]',
                    current && !isAlert && 'border-[#00D5FF] bg-[#00D5FF]/22 text-[#4CE1FF] shadow-[0_0_22px_rgba(0,213,255,0.45)]',
                    !done && !current && 'border-white/15 bg-[#101D35]/80 text-[#94A6C8]',
                  )}
                >
                  {done ? (
                    <Check className="h-4 w-4" />
                  ) : lockedApproval ? (
                    <Lock className="h-3.5 w-3.5 text-[#FFD28A]" />
                  ) : current && isAlert ? (
                    <TriangleAlert className="h-3.5 w-3.5" />
                  ) : current ? (
                    <CircleDot className="h-4 w-4 animate-pulse" />
                  ) : (
                    idx + 1
                  )}
                </motion.div>
                <span
                  className={cn(
                    'mt-2.5 inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium leading-tight transition-colors lg:px-2',
                    current && isAlert && 'border-[#FF5B6E]/40 bg-[#FF5B6E]/14 text-[#FF99A6]',
                    current && !isAlert && 'border-[#00D5FF]/40 bg-[#00D5FF]/14 text-[#7BE9FF]',
                    done && 'border-[#22C98B]/25 bg-[#22C98B]/10 text-[#E5F7F0]',
                    !done && !current && 'border-transparent text-[#94A6C8]',
                  )}
                >
                  {stage.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="relative space-y-2">
      {LIFECYCLE_STAGES.map((stage, idx) => {
        const done = idx < activeStage || (status === 'CLOSED' && idx <= 8);
        const current = idx === activeStage && status !== 'CLOSED';
        const lockedApproval = idx === 7 && officialLock && status !== 'CLOSED';

        return (
          <motion.div
            key={stage.key}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...M3_SPRING_EXPRESSIVE, delay: idx * 0.03 }}
            className={cn(
              'relative flex items-start gap-3.5 rounded-[22px] border px-3.5 py-3 transition-colors',
              current && isAlert && 'border-[#FF5B6E]/40 bg-[#FF5B6E]/10 backdrop-blur-md',
              current && !isAlert && 'm3-glass border-[#00D5FF]/35 bg-[#00D5FF]/8',
              done && 'border-white/8 bg-white/[0.025]',
              !done && !current && 'border-transparent bg-transparent',
            )}
          >
            {idx < LIFECYCLE_STAGES.length - 1 && (
              <div className="absolute top-[46px] -bottom-[14px] left-[31px] w-[2px] rounded-full bg-white/10">
                <div
                  className={cn(
                    'w-full rounded-full transition-all duration-500',
                    done ? 'h-full bg-gradient-to-b from-[#00D5FF] to-[#22C98B]' : 'h-0',
                  )}
                />
              </div>
            )}

            <div
              className={cn(
                'relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-semibold backdrop-blur-md',
                done && 'border-[#22C98B]/60 bg-[#22C98B]/20 text-[#52DBA7]',
                current && isAlert && 'border-[#FF5B6E] bg-[#FF5B6E]/22 text-[#FF8C9A] shadow-[0_0_20px_rgba(255,91,110,0.45)]',
                current && !isAlert && 'border-[#00D5FF] bg-[#00D5FF]/22 text-[#4CE1FF] shadow-[0_0_20px_rgba(0,213,255,0.45)]',
                !done && !current && 'border-white/15 bg-[#101D35]/80 text-[#94A6C8]',
              )}
            >
              {done ? (
                <Check className="h-4 w-4" />
              ) : lockedApproval ? (
                <Lock className="h-3.5 w-3.5 text-[#FFD28A]" />
              ) : current && isAlert ? (
                <TriangleAlert className="h-3.5 w-3.5" />
              ) : current ? (
                <CircleDot className="h-4 w-4 animate-pulse" />
              ) : (
                idx + 1
              )}
            </div>

            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <p
                  className={cn(
                    'text-sm font-semibold',
                    done || current ? 'text-[#F4F7FC]' : 'text-[#A8B8D8]',
                  )}
                >
                  {stage.label}
                </p>
                {current && (
                  <span
                    className={cn(
                      'rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase',
                      isAlert
                        ? 'border-[#FF5B6E]/40 bg-[#FF5B6E]/20 text-[#FF99A6]'
                        : 'border-[#00D5FF]/40 bg-[#00D5FF]/16 text-[#7BE9FF]',
                    )}
                  >
                    {isAlert ? status.replace(/_/g, ' ') : 'Current'}
                  </span>
                )}
                {lockedApproval && !current && (
                  <span className="rounded-full border border-[#FFB547]/35 bg-[#FFB547]/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#FFD28A]">
                    Human Lock
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-[#94A6C8]">{stage.desc}</p>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
