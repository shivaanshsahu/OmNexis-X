import { useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldAlert, Sparkles } from 'lucide-react';
import type { AgentTrace, HealthResponse } from '../types/contract';
import type { AgentVisualState, CoreAgentMeta } from '../types/ui';
import { CORE_AGENTS } from '../utils/status';
import { AgentIcon } from './AgentCard';
import { AgentDetailDrawer } from './AgentDetailDrawer';
import { DemoDataBadge } from './DemoDataBadge';
import { NeuralExpressive3D } from './NeuralExpressive3D';
import { M3_SPRING_EXPRESSIVE } from '../animations/variants';

interface AgentArchitectureGraphProps {
  health: HealthResponse | null;
  traces: AgentTrace[];
  isDemoData: boolean;
}

const NODE_POSITIONS: Array<{ x: number; y: number }> = [
  { x: 160, y: 120 }, // intake (top-left)
  { x: 450, y: 65 },  // investigation (top-center)
  { x: 740, y: 120 }, // routing (top-right)
  { x: 740, y: 370 }, // coordination (bottom-right)
  { x: 450, y: 425 }, // verification (bottom-center)
  { x: 160, y: 370 }, // escalation (bottom-left)
];

const HUB = { x: 450, y: 245 };

function stateChipStyle(state: AgentVisualState): string {
  if (state === 'Completed') {
    return 'border-[#22C98B]/35 bg-[#22C98B]/15 text-[#52DBA7]';
  }
  if (state === 'Waiting for Input') {
    return 'border-[#FFB547]/35 bg-[#FFB547]/15 text-[#FFC973]';
  }
  return 'border-white/12 bg-white/6 text-[#94A6C8]';
}

export function AgentArchitectureGraph({
  health,
  traces,
  isDemoData,
}: AgentArchitectureGraphProps) {
  const [selected, setSelected] = useState<CoreAgentMeta | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const stateFor = (id: CoreAgentMeta['id']): AgentVisualState => {
    const t = traces.find((x) => x.agent_name === id);
    if (!t) return 'Idle';
    if (t.fallback_used || t.phase === 'UNCERTAINTY') return 'Waiting for Input';
    return 'Completed';
  };

  return (
    <div
      data-neural-stage
      style={{ borderRadius: '28px' }}
      className="m3-glass gradient-border relative rounded-[28px] p-4 sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#00D5FF]" />
            <h3 className="font-display text-base font-semibold text-[#F4F7FC]">
              CIVIX AI Orchestrator — Interactive Agent Topology
            </h3>
            <span className="m3-glass-pill rounded-full border border-[#00D5FF]/30 bg-[#00D5FF]/10 px-2.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-[#4CE1FF] uppercase">
              Neural Expressive · 3D
            </span>
          </div>
          <p className="mt-1 text-xs text-[#94A6C8]">
            Click any connected agent node to inspect purpose, responsibilities, backend model configuration, and trace logs.
          </p>
        </div>
        {isDemoData && <DemoDataBadge label="OFFLINE" />}
      </div>

      <div className="relative mx-auto aspect-[900/490] w-full max-w-5xl select-none">
        {/* Ambient Compact 3D Neural Expressive Centerpiece */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 aspect-square h-[88%] max-h-[310px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full"
        >
          <NeuralExpressive3D variant="compact" />
        </div>

        <svg
          viewBox="0 0 900 490"
          className="relative z-[1] h-full w-full"
          aria-label="Multi-agent architecture graph"
        >
          <defs>
            <radialGradient id="hubGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#00D5FF" stopOpacity="0.22" />
              <stop offset="55%" stopColor="#855BFF" stopOpacity="0.09" />
              <stop offset="100%" stopColor="#080F1F" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Orbit rings */}
          <circle cx={HUB.x} cy={HUB.y} r="185" fill="none" stroke="rgba(148,166,200,0.08)" strokeDasharray="5 6" />
          <circle cx={HUB.x} cy={HUB.y} r="118" fill="none" stroke="rgba(0,213,255,0.1)" />
          <circle cx={HUB.x} cy={HUB.y} r="140" fill="url(#hubGlow)" />

          {/* Agent-to-agent sequence ring */}
          <path
            d={`M ${NODE_POSITIONS.map((p) => `${p.x} ${p.y}`).join(' L ')} Z`}
            fill="none"
            stroke="rgba(148,166,200,0.14)"
            strokeWidth="1.5"
            strokeDasharray="6 8"
          />

          {/* Animated spoke links to hub */}
          {CORE_AGENTS.map((agent, idx) => {
            const p = NODE_POSITIONS[idx];
            const isHighlighted = hoveredId === agent.id || selected?.id === agent.id;
            return (
              <g key={agent.id}>
                <line
                  x1={HUB.x}
                  y1={HUB.y}
                  x2={p.x}
                  y2={p.y}
                  stroke={agent.accent}
                  strokeOpacity={isHighlighted ? 0.8 : 0.25}
                  strokeWidth={isHighlighted ? 3 : 1.8}
                />
                <line
                  x1={HUB.x}
                  y1={HUB.y}
                  x2={p.x}
                  y2={p.y}
                  stroke={agent.accent}
                  strokeWidth="2.5"
                  strokeDasharray="8 12"
                  className="animate-flow-dash"
                  strokeOpacity={isHighlighted ? 1 : 0.68}
                />
              </g>
            );
          })}
        </svg>

        {/* Central Hub Overlay Badge */}
        <div className="m3-glass-elevated pointer-events-none absolute top-1/2 left-1/2 z-[2] flex h-[108px] w-[108px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border border-[#00D5FF]/50 bg-[#080F1F]/68 text-center shadow-[0_0_46px_rgba(0,213,255,0.28)] sm:h-[138px] sm:w-[138px]">
          <span className="absolute top-2.5 h-2 w-2 animate-ping rounded-full bg-[#00D5FF]" />
          <p className="font-mono text-[8px] font-semibold tracking-widest text-[#00D5FF] uppercase sm:text-[9px]">
            Central Hub
          </p>
          <p className="mt-0.5 font-display text-[11px] font-bold leading-tight text-[#F4F7FC] sm:text-sm">
            CIVIX AI
            <br />
            ORCHESTRATOR
          </p>
          <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-[#FFB547]/35 bg-[#FFB547]/15 px-2 py-0.5 font-mono text-[7px] text-[#FFC973] sm:text-[9px]">
            <ShieldAlert className="h-2.5 w-2.5" /> Official Lock
          </span>
        </div>

        {/* Clickable M3 Expressive Frosted Squircle Agent Nodes */}
        {CORE_AGENTS.map((agent, idx) => {
          const p = NODE_POSITIONS[idx];
          const leftPct = (p.x / 900) * 100;
          const topPct = (p.y / 490) * 100;
          const state = stateFor(agent.id);
          const isSelected = selected?.id === agent.id;

          return (
            <motion.button
              key={agent.id}
              type="button"
              onMouseEnter={() => setHoveredId(agent.id)}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => setSelected(agent)}
              whileHover={{ scale: 1.07, y: -2 }}
              whileTap={{ scale: 0.96 }}
              transition={M3_SPRING_EXPRESSIVE}
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                borderColor: isSelected ? agent.accent : `${agent.accent}66`,
              }}
              className="m3-glass-elevated m3-shape-morph absolute z-[3] flex w-[112px] -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-[24px] border px-2 py-2.5 text-center shadow-xl sm:w-[158px] sm:px-3 sm:py-3"
            >
              <div
                className="flex h-8 w-8 items-center justify-center rounded-2xl border border-white/12 sm:h-10 sm:w-10"
                style={{ backgroundColor: `${agent.accent}24`, color: agent.accent }}
              >
                <AgentIcon id={agent.id} className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <p className="mt-1.5 font-display text-[10px] font-semibold text-[#F4F7FC] sm:text-xs">
                {agent.label}
              </p>
              <span
                className={`mt-1 hidden rounded-full border px-2 py-0.5 font-mono text-[9px] sm:inline-flex ${stateChipStyle(
                  state,
                )}`}
              >
                {state}
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* Expandable M3 Expressive frosted agent cards below */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CORE_AGENTS.map((agent) => {
          const state = stateFor(agent.id);
          return (
            <motion.button
              key={agent.id}
              type="button"
              whileHover={{ y: -3, scale: 1.01 }}
              whileTap={{ scale: 0.985 }}
              transition={M3_SPRING_EXPRESSIVE}
              onClick={() => setSelected(agent)}
              className="m3-glass m3-shape-morph group flex items-start gap-3 rounded-[24px] border border-white/10 p-4 text-left transition hover:border-white/25"
            >
              <div
                className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/12"
                style={{ backgroundColor: `${agent.accent}20`, color: agent.accent }}
              >
                <AgentIcon id={agent.id} className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <p className="font-display text-xs font-semibold text-[#F4F7FC] transition-colors group-hover:text-[#00D5FF]">
                    {agent.label}
                  </p>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[9px] ${stateChipStyle(
                      state,
                    )}`}
                  >
                    {state}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-[#94A6C8]">{agent.purpose}</p>
                <p className="mt-1.5 truncate font-mono text-[10px] text-[#4CE1FF]">
                  {health ? health.models[agent.modelKey] : 'Model: /api/health pending'}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>

      <AgentDetailDrawer
        agent={selected}
        state={selected ? stateFor(selected.id) : 'Idle'}
        health={health}
        traces={traces}
        isDemoData={isDemoData}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
