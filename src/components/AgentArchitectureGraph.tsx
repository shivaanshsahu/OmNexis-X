import { useState } from 'react';
import { motion } from 'framer-motion';
import { Network, ShieldAlert } from 'lucide-react';
import type { AgentTrace, HealthResponse } from '../types/contract';
import type { AgentVisualState, CoreAgentMeta } from '../types/ui';
import { CORE_AGENTS } from '../utils/status';
import { AgentIcon } from './AgentCard';
import { AgentDetailDrawer } from './AgentDetailDrawer';
import { ConnectionStatusBadge } from './ConnectionStatusBadge';
import { NeuralExpressive3D } from './NeuralExpressive3D';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { M3_SPRING_EXPRESSIVE } from '../animations/variants';

interface AgentArchitectureGraphProps {
  health: HealthResponse | null;
  traces: AgentTrace[];
  backendOnline?: boolean;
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

function stateChipStyle(state: AgentVisualState, isDark: boolean): string {
  if (state === 'Completed') {
    return isDark
      ? 'border-[#22C98B]/35 bg-[#22C98B]/15 text-[#52DBA7]'
      : 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }
  if (state === 'Waiting for Input') {
    return isDark
      ? 'border-[#FFB547]/35 bg-[#FFB547]/15 text-[#FFC973]'
      : 'border-amber-200 bg-amber-50 text-amber-800';
  }
  return isDark
    ? 'border-white/12 bg-white/6 text-[#94A6C8]'
    : 'border-slate-200 bg-slate-100 text-slate-600';
}

export function AgentArchitectureGraph({
  health,
  traces,
  backendOnline = false,
}: AgentArchitectureGraphProps) {
  const { isDark } = useTheme();
  const { session } = useAuth();
  const [selected, setSelected] = useState<CoreAgentMeta | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const stateFor = (id: CoreAgentMeta['id']): AgentVisualState => {
    const t = traces.find((x) => x.agent_name === id);
    if (!t) return 'Idle';
    if (t.fallback_used || t.phase === 'UNCERTAINTY') return 'Waiting for Input';
    return 'Completed';
  };

  const inkPrimary = isDark ? 'text-[#F4F7FC]' : 'text-slate-900';
  const inkMuted = isDark ? 'text-[#94A6C8]' : 'text-slate-500';
  const ringStroke = isDark ? 'rgba(148,166,200,0.14)' : 'rgba(100,116,139,0.22)';
  const innerRingStroke = isDark ? 'rgba(0,213,255,0.14)' : 'rgba(29,78,216,0.2)';

  return (
    <div
      data-neural-stage
      style={{ borderRadius: '28px' }}
      className={`relative rounded-[28px] p-4 sm:p-6 ${
        isDark
          ? 'm3-glass border border-white/12 shadow-[0_24px_60px_-28px_rgba(2,6,23,0.85)]'
          : 'border border-slate-200 bg-white shadow-[0_18px_46px_-26px_rgba(15,23,42,0.16)]'
      }`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Network className={`h-4 w-4 ${isDark ? 'text-[#00D5FF]' : 'text-blue-700'}`} />
            <h3 className={`font-display text-base font-semibold ${inkPrimary}`}>
              Orchestration Topology
            </h3>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${
                isDark
                  ? 'border-white/12 bg-white/6 text-[#94A6C8]'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              {!backendOnline
                ? 'Backend offline — no trace data'
                : health?.database_ready === false
                  ? 'API online — DATABASE_URL not configured'
                  : session
                    ? 'Synced to live /api/traces'
                    : 'API ready — sign in for /api/traces'}
            </span>
          </div>
          <p className={`mt-1 text-xs ${inkMuted}`}>
            Select any agent node to inspect purpose, responsibilities, backend model configuration,
            and runtime trace logs.
          </p>
        </div>
        <ConnectionStatusBadge online={backendOnline} />
      </div>

      <div className="relative mx-auto aspect-[900/490] w-full max-w-5xl select-none">
        {/* Ambient Compact 3D Earth Globe Centerpiece */}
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
              <stop
                offset="0%"
                stopColor={isDark ? '#00D5FF' : '#1D4ED8'}
                stopOpacity={isDark ? '0.2' : '0.09'}
              />
              <stop
                offset="58%"
                stopColor={isDark ? '#855BFF' : '#4F46E5'}
                stopOpacity={isDark ? '0.08' : '0.04'}
              />
              <stop offset="100%" stopColor={isDark ? '#080F1F' : '#FFFFFF'} stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Orbit rings */}
          <circle cx={HUB.x} cy={HUB.y} r="185" fill="none" stroke={ringStroke} strokeDasharray="5 6" />
          <circle cx={HUB.x} cy={HUB.y} r="118" fill="none" stroke={innerRingStroke} />
          <circle cx={HUB.x} cy={HUB.y} r="140" fill="url(#hubGlow)" />

          {/* Agent-to-agent sequence ring */}
          <path
            d={`M ${NODE_POSITIONS.map((p) => `${p.x} ${p.y}`).join(' L ')} Z`}
            fill="none"
            stroke={ringStroke}
            strokeWidth="1.5"
            strokeDasharray="6 8"
          />

          {/* Spoke links to hub */}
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
                  strokeOpacity={isHighlighted ? 0.85 : isDark ? 0.28 : 0.35}
                  strokeWidth={isHighlighted ? 3 : 1.8}
                />
                <line
                  x1={HUB.x}
                  y1={HUB.y}
                  x2={p.x}
                  y2={p.y}
                  stroke={agent.accent}
                  strokeWidth="2.2"
                  strokeDasharray="8 12"
                  className="animate-flow-dash"
                  strokeOpacity={isHighlighted ? 1 : isDark ? 0.65 : 0.72}
                />
              </g>
            );
          })}
        </svg>

        {/* Central Hub Overlay Badge */}
        <div
          className={`pointer-events-none absolute top-1/2 left-1/2 z-[2] flex h-[108px] w-[108px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border text-center backdrop-blur-md sm:h-[138px] sm:w-[138px] ${
            isDark
              ? 'border-[#38BDF8]/45 bg-[#080F1F]/78 shadow-[0_0_40px_rgba(0,213,255,0.22)]'
              : 'border-blue-300 bg-white/90 shadow-[0_12px_30px_-10px_rgba(29,78,216,0.25)]'
          }`}
        >
          <p
            className={`font-mono text-[8px] font-semibold tracking-widest uppercase sm:text-[9px] ${
              isDark ? 'text-[#4CE1FF]' : 'text-blue-700'
            }`}
          >
            Central Hub
          </p>
          <p className={`mt-0.5 font-display text-[11px] font-bold leading-tight sm:text-sm ${inkPrimary}`}>
            CIVIX AI
            <br />
            ORCHESTRATOR
          </p>
          <span
            className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[7px] font-medium sm:text-[9px] ${
              isDark
                ? 'border-[#FFB547]/35 bg-[#FFB547]/15 text-[#FFC973]'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            <ShieldAlert className="h-2.5 w-2.5" /> Official Lock
          </span>
        </div>

        {/* Clickable Agent Nodes */}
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
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.97 }}
              transition={M3_SPRING_EXPRESSIVE}
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                borderColor: isSelected ? agent.accent : `${agent.accent}${isDark ? '66' : '80'}`,
              }}
              className={`absolute z-[3] flex w-[112px] -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-[22px] border px-2 py-2.5 text-center backdrop-blur-md sm:w-[158px] sm:px-3 sm:py-3 ${
                isDark
                  ? 'bg-[#0C162B]/88 shadow-xl'
                  : 'bg-white/95 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.18)]'
              }`}
            >
              <div
                className="flex h-8 w-8 items-center justify-center rounded-2xl border border-black/5 sm:h-10 sm:w-10"
                style={{ backgroundColor: `${agent.accent}1E`, color: agent.accent }}
              >
                <AgentIcon id={agent.id} className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <p className={`mt-1.5 font-display text-[10px] font-semibold sm:text-xs ${inkPrimary}`}>
                {agent.label}
              </p>
              <span
                className={`mt-1 hidden rounded-full border px-2 py-0.5 font-mono text-[9px] sm:inline-flex ${stateChipStyle(
                  state,
                  isDark,
                )}`}
              >
                {state}
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* Expandable agent cards below */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CORE_AGENTS.map((agent) => {
          const state = stateFor(agent.id);
          return (
            <motion.button
              key={agent.id}
              type="button"
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.99 }}
              transition={M3_SPRING_EXPRESSIVE}
              onClick={() => setSelected(agent)}
              className={`group flex items-start gap-3 rounded-[20px] border p-4 text-left transition ${
                isDark
                  ? 'border-white/10 bg-[#101D35]/65 hover:border-white/25'
                  : 'border-slate-200 bg-slate-50/75 hover:border-slate-300 hover:bg-white'
              }`}
            >
              <div
                className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-black/5"
                style={{ backgroundColor: `${agent.accent}1E`, color: agent.accent }}
              >
                <AgentIcon id={agent.id} className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <p className={`font-display text-xs font-semibold ${inkPrimary}`}>
                    {agent.label}
                  </p>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[9px] ${stateChipStyle(
                      state,
                      isDark,
                    )}`}
                  >
                    {state}
                  </span>
                </div>
                <p className={`mt-1 line-clamp-2 text-[11px] ${inkMuted}`}>{agent.purpose}</p>
                <p
                  className={`mt-1.5 truncate font-mono text-[10px] ${
                    isDark ? 'text-[#4CE1FF]' : 'text-blue-700'
                  }`}
                >
                  {health?.models ? health.models[agent.modelKey] : 'Model: /api/health pending'}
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
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
