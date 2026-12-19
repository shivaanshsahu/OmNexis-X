import { motion } from 'framer-motion';
import { Bot, Shield, UserCheck, Users, AlertTriangle } from 'lucide-react';
import type { ActorRole } from '../types/contract';
import { formatDateTime } from '../utils/format';
import { cn } from '../utils/cn';

export interface TimelineEntry {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  actor?: string;
  role?: ActorRole | string;
  badge?: string;
  tone?: 'blue' | 'cyan' | 'purple' | 'teal' | 'green' | 'amber' | 'red';
  meta?: string;
}

const toneMap = {
  blue: 'border-[#3478F6]/50 bg-[#3478F6]/15 text-[#6CA2FF]',
  cyan: 'border-[#00D5FF]/50 bg-[#00D5FF]/15 text-[#00D5FF]',
  purple: 'border-[#855BFF]/50 bg-[#855BFF]/15 text-[#AE91FF]',
  teal: 'border-[#16D6B0]/50 bg-[#16D6B0]/15 text-[#16D6B0]',
  green: 'border-[#22C98B]/50 bg-[#22C98B]/15 text-[#22C98B]',
  amber: 'border-[#FFB547]/50 bg-[#FFB547]/15 text-[#FFB547]',
  red: 'border-[#FF5B6E]/50 bg-[#FF5B6E]/15 text-[#FF5B6E]',
};

function iconFor(role?: string, tone?: TimelineEntry['tone']) {
  if (tone === 'red') return <AlertTriangle className="h-3.5 w-3.5" />;
  if (role === 'ADMINISTRATOR') return <UserCheck className="h-3.5 w-3.5" />;
  if (role === 'DEPARTMENT_OFFICIAL') return <Users className="h-3.5 w-3.5" />;
  if (role === 'SYSTEM_GUARD') return <Shield className="h-3.5 w-3.5" />;
  return <Bot className="h-3.5 w-3.5" />;
}

export function ActivityTimeline({ items }: { items: TimelineEntry[] }) {
  if (items.length === 0) {
    return <p className="py-6 text-center text-xs text-[#94A6C8]">No activity entries recorded yet.</p>;
  }

  return (
    <div className="space-y-4">
      {items.map((item, idx) => {
        const tone = item.tone ?? 'cyan';
        return (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: Math.min(idx * 0.035, 0.35) }}
            className="relative flex gap-3.5"
          >
            {idx < items.length - 1 && (
              <span
                aria-hidden="true"
                className="absolute top-8 bottom-[-16px] left-[14px] w-px bg-white/12"
              />
            )}
            <div
              className={cn(
                'relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border',
                toneMap[tone],
              )}
            >
              {iconFor(item.role, tone)}
            </div>
            <div className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#080F1F]/55 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-semibold text-[#F4F7FC]">{item.title}</p>
                  {item.badge && (
                    <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#C6D3EA]">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="font-mono text-[10px] text-[#94A6C8]">
                  {formatDateTime(item.timestamp)}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#C6D3EA]">{item.description}</p>
              {(item.actor || item.meta) && (
                <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-[10px] text-[#94A6C8]">
                  {item.actor && <span>Actor: {item.actor}</span>}
                  {item.meta && <span>{item.meta}</span>}
                </div>
              )}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
