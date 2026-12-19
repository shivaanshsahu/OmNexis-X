import { useState } from 'react';
import { motion } from 'framer-motion';
import { Radio, Info } from 'lucide-react';
import { M3_SPRING_EFFECTS } from '../animations/variants';
import type { AgentTrace, HealthResponse } from '../types/contract';
import type { AgentVisualState, CoreAgentMeta } from '../types/ui';
import { CORE_AGENTS } from '../utils/status';
import { formatRelativeTime } from '../utils/format';
import { AgentCard } from './AgentCard';
import { AgentDetailDrawer } from './AgentDetailDrawer';
import { ConnectionStatusBadge } from './ConnectionStatusBadge';

interface AgentMonitorProps {
  traces: AgentTrace[];
  health: HealthResponse | null;
}

export function AgentMonitor({ traces, health }: AgentMonitorProps) {
  const [selectedAgent, setSelectedAgent] = useState<CoreAgentMeta | null>(null);
  const isOnline = Boolean(health);

  const agentStats = CORE_AGENTS.map((agent) => {
    const logs = traces.filter((t) => t.agent_name === agent.id);
    const latest = logs[0];
    let state: AgentVisualState = 'Idle';
    if (latest) {
      if (latest.phase === 'UNCERTAINTY') state = 'Waiting for Input';
      else if (latest.fallback_used) state = 'Waiting for Input';
      else if (latest.phase === 'DECISION' || latest.phase === 'TOOL_RESULT') state = 'Completed';
      else state = 'Processing';
    }
    const modelName = health?.models ? health.models[agent.modelKey] : null;
    return {
      agent,
      state,
      processedCount: logs.length,
      lastActivity: latest?.created_at ?? null,
      currentTask: latest?.summary ?? 'Standing by for incoming pipeline events.',
      modelName,
    };
  });

  const recentEvents = traces.slice(0, 8);

  return (
    <div className="m3-glass relative overflow-hidden rounded-[28px] p-5 sm:p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
      />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#00D5FF]/30 bg-[#00D5FF]/12 text-[#00D5FF]">
              <Radio className="h-3.5 w-3.5" />
            </span>
            <h3 className="font-display text-base font-semibold text-[#F4F7FC]">
              AI Agent Monitor
            </h3>
            <ConnectionStatusBadge online={isOnline} />
          </div>
          <p className="mt-1 text-xs text-[#A8B8D8]">
            Six specialised autonomous agents with deterministic server-side guards. Click any agent to inspect contracts & logs.
          </p>
        </div>

        <div className="m3-glass-pill inline-flex items-center gap-1.5 border border-white/14 px-3.5 py-1.5 text-[11px] text-[#D6E1F5]">
          <Info className="h-3.5 w-3.5 text-[#00D5FF]" />
          {!isOnline
            ? 'Backend offline — awaiting connection'
            : health?.database_ready === false
              ? 'API online — DATABASE_URL not configured'
              : 'Synced to live backend /api/traces'}
        </div>
      </div>

      {/* Subtle animated pipeline connector ribbon */}
      <div className="relative mb-4 hidden h-6 items-center xl:flex" aria-hidden="true">
        <svg viewBox="0 0 1200 24" className="h-full w-full" preserveAspectRatio="none">
          <path
            d="M 100 12 L 1100 12"
            stroke="rgba(0, 213, 255, 0.25)"
            strokeWidth="2"
            strokeDasharray="6 6"
            className="animate-flow-dash"
          />
          {[100, 300, 500, 700, 900, 1100].map((cx, i) => (
            <circle key={i} cx={cx} cy={12} r={4.5} fill={CORE_AGENTS[i].accent} opacity="0.9" />
          ))}
        </svg>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {agentStats.map((entry) => (
          <AgentCard
            key={entry.agent.id}
            agent={entry.agent}
            state={entry.state}
            currentTask={entry.currentTask}
            lastActivity={entry.lastActivity}
            processedCount={entry.processedCount}
            modelName={entry.modelName}
            onClick={() => setSelectedAgent(entry.agent)}
          />
        ))}
      </div>

      {/* Activity Event Feed */}
      <div className="mt-5 rounded-[22px] border border-white/12 bg-[#080F1F]/55 p-4 backdrop-blur-md sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-semibold tracking-wider text-[#D6E1F5] uppercase">
            Recorded Pipeline Events
          </h4>
          <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] text-[#A8B8D8]">
            {recentEvents.length} trace events shown
          </span>
        </div>

        {recentEvents.length === 0 ? (
          <p className="py-4 text-center text-xs text-[#94A6C8]">
            No trace events recorded yet. Submit or analyze a grievance to emit structured events.
          </p>
        ) : (
          <div className="divide-y divide-white/6">
            {recentEvents.map((evt, idx) => {
              const meta = CORE_AGENTS.find((a) => a.id === evt.agent_name);
              const accent = meta?.accent ?? '#FFB547';
              return (
                <motion.div
                  key={evt.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ ...M3_SPRING_EFFECTS, delay: idx * 0.025 }}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-xl px-2 py-2.5 text-xs transition-colors hover:bg-white/[0.03]"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <span
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: accent, boxShadow: `0 0 8px ${accent}` }}
                    />
                    <div className="min-w-0">
                      <span className="font-semibold text-[#F4F7FC]">
                        {meta?.label ?? evt.agent_name}:
                      </span>{' '}
                      <span className="text-[#C6D3EA]">{evt.summary}</span>
                      <div className="mt-1 flex flex-wrap gap-1.5 font-mono text-[10px] text-[#94A6C8]">
                        <span className="rounded-full bg-white/5 px-2 py-0.5">{evt.grievance_id}</span>
                        <span className="rounded-full bg-white/5 px-2 py-0.5">{evt.phase}</span>
                        <span className="rounded-full bg-white/5 px-2 py-0.5">key: {evt.key_alias}</span>
                        {evt.fallback_used && (
                          <span className="rounded-full border border-[#FFB547]/30 bg-[#FFB547]/12 px-2 py-0.5 text-[#FFD28A]">
                            fallback: {evt.endpoint_type}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-[#94A6C8]">
                    {formatRelativeTime(evt.created_at)}
                  </span>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      <AgentDetailDrawer
        agent={selectedAgent}
        state={agentStats.find((s) => s.agent.id === selectedAgent?.id)?.state}
        health={health}
        traces={traces}
        onClose={() => setSelectedAgent(null)}
      />
    </div>
  );
}
