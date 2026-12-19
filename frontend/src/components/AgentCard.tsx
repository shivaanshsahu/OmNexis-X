import { motion } from 'framer-motion';
import {
  GitBranch,
  Inbox,
  Network,
  Radar,
  ShieldCheck,
  Siren,
  Activity,
} from 'lucide-react';
import { M3_SPRING_EXPRESSIVE } from '../animations/variants';
import type { AgentVisualState, CoreAgentMeta } from '../types/ui';
import { formatRelativeTime } from '../utils/format';
import { cn } from '../utils/cn';

export function AgentIcon({
  id,
  className = 'h-5 w-5',
}: {
  id: CoreAgentMeta['id'];
  className?: string;
}) {
  switch (id) {
    case 'intake':
      return <Inbox className={className} />;
    case 'investigation':
      return <Radar className={className} />;
    case 'routing':
      return <GitBranch className={className} />;
    case 'coordination':
      return <Network className={className} />;
    case 'verification':
      return <ShieldCheck className={className} />;
    case 'escalation':
      return <Siren className={className} />;
  }
}

const stateStyles: Record<AgentVisualState, string> = {
  Idle: 'border-[#94A6C8]/30 bg-[#94A6C8]/10 text-[#B5C4E0]',
  Processing: 'border-[#00D5FF]/45 bg-[#00D5FF]/15 text-[#4CE1FF]',
  Completed: 'border-[#22C98B]/40 bg-[#22C98B]/15 text-[#52DBA7]',
  'Waiting for Input': 'border-[#FFB547]/45 bg-[#FFB547]/15 text-[#FFC973]',
  Failed: 'border-[#FF5B6E]/45 bg-[#FF5B6E]/15 text-[#FF8C9A]',
};

interface AgentCardProps {
  agent: CoreAgentMeta;
  state: AgentVisualState;
  currentTask: string;
  lastActivity?: string | null;
  processedCount: number;
  modelName?: string | null;
  onClick?: () => void;
}

export function AgentCard({
  agent,
  state,
  currentTask,
  lastActivity,
  processedCount,
  modelName,
  onClick,
}: AgentCardProps) {
  return (
    <motion.button
      type="button"
      whileHover={{ y: -4, scale: 1.015 }}
      whileTap={{ scale: 0.985 }}
      transition={M3_SPRING_EXPRESSIVE}
      onClick={onClick}
      className={cn(
        'm3-glass m3-shape-morph group relative flex w-full flex-col overflow-hidden rounded-[26px] p-4 text-left transition-colors hover:border-white/25 hover:rounded-[28px]',
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-white/28 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
        style={{ background: `linear-gradient(90deg, ${agent.accent}, transparent)` }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -bottom-8 h-24 w-24 rounded-full opacity-18 blur-2xl transition-opacity group-hover:opacity-34"
        style={{ background: agent.accent }}
      />

      <div className="flex items-start justify-between gap-2">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/15 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.22)] transition-transform duration-300 group-hover:scale-105"
          style={{ backgroundColor: `${agent.accent}20`, color: agent.accent }}
        >
          <AgentIcon id={agent.id} className="h-5 w-5" />
        </div>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap',
            stateStyles[state],
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              state === 'Processing' && 'animate-ping bg-[#00D5FF]',
              state === 'Completed' && 'bg-[#22C98B]',
              state === 'Waiting for Input' && 'bg-[#FFB547]',
              state === 'Failed' && 'bg-[#FF5B6E]',
              state === 'Idle' && 'bg-[#94A6C8]',
            )}
          />
          {state}
        </span>
      </div>

      <h4 className="mt-3 font-display text-sm font-semibold text-[var(--ink-primary)] transition-colors group-hover:text-[#1D4ED8] dark:group-hover:text-[#4CE1FF]">
        {agent.label}
      </h4>
      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[var(--ink-muted)]">{currentTask}</p>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5 text-[10px] font-mono text-[var(--ink-muted)]">
        <span className="inline-flex items-center gap-1 text-[var(--ink-secondary)]">
          <Activity className="h-3 w-3" style={{ color: agent.accent }} />
          {processedCount} events
        </span>
        <span>{lastActivity ? formatRelativeTime(lastActivity) : 'Standby'}</span>
      </div>
      <p className="mt-1.5 truncate font-mono text-[10px] text-[var(--ink-muted)]">
        {modelName ? modelName : 'Model: awaiting /api/health'}
      </p>
    </motion.button>
  );
}
