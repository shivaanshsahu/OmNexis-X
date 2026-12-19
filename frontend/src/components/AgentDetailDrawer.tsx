import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Shield, X, ArrowRightLeft, Cpu, TriangleAlert } from 'lucide-react';
import type { AgentTrace, HealthResponse } from '../types/contract';
import type { AgentVisualState, CoreAgentMeta } from '../types/ui';
import { drawerRightVariants, modalBackdropVariants } from '../animations/variants';
import { formatDateTime } from '../utils/format';
import { AgentIcon } from './AgentCard';
import { DemoDataBadge } from './DemoDataBadge';

interface AgentDetailDrawerProps {
  agent: CoreAgentMeta | null;
  state?: AgentVisualState;
  health: HealthResponse | null;
  traces: AgentTrace[];
  isDemoData: boolean;
  onClose: () => void;
}

export function AgentDetailDrawer({
  agent,
  state = 'Idle',
  health,
  traces,
  isDemoData,
  onClose,
}: AgentDetailDrawerProps) {
  useEffect(() => {
    if (!agent) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [agent, onClose]);

  const modelPrimary = agent && health ? health.models[agent.modelKey] : null;
  const modelSecondary =
    agent && agent.secondaryModelKey && health ? health.models[agent.secondaryModelKey] : null;
  const relevantTraces = agent ? traces.filter((t) => t.agent_name === agent.id).slice(0, 8) : [];

  return createPortal(
    <AnimatePresence>
      {agent && (
        <div className="fixed inset-0 z-[120] flex justify-end">
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={onClose}
            className="absolute inset-0 bg-[#030712]/70 backdrop-blur-md"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={`${agent.label} details`}
            variants={drawerRightVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="m3-glass-elevated relative z-10 flex h-full w-full max-w-lg flex-col overflow-hidden rounded-l-[32px] border-l border-white/18"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-8 left-0 w-px bg-gradient-to-b from-transparent via-white/30 to-transparent"
            />
            <div className="flex items-start justify-between gap-3 border-b border-white/10 px-6 py-5">
              <div className="flex items-center gap-3.5">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.22)]"
                  style={{ backgroundColor: `${agent.accent}22`, color: agent.accent }}
                >
                  <AgentIcon id={agent.id} className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#F4F7FC]">{agent.label}</h3>
                  <p className="font-mono text-[11px] text-[#A8B8D8]">
                    Status: <span className="text-[#F4F7FC]">{state}</span> · {agent.endpointType}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close agent drawer"
                className="m3-glass-pill rounded-full border border-white/12 bg-white/5 p-2 text-[#C6D3EA] transition hover:border-white/25 hover:bg-white/12 hover:text-[#F4F7FC]"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <div>
                <h4 className="text-[11px] font-semibold tracking-wider text-[#94A6C8] uppercase">
                  Purpose
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed text-[#D6E1F5]">{agent.purpose}</p>
              </div>

              <div className="rounded-[22px] border border-white/12 bg-[#080F1F]/60 p-4 backdrop-blur-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4F7FC]">
                    <Cpu className="h-4 w-4 text-[#00D5FF]" />
                    Backend Model Configuration
                  </span>
                  {!health && <DemoDataBadge label="UNCONNECTED" />}
                </div>
                {health ? (
                  <div className="mt-2.5 space-y-1.5 font-mono text-[11px] text-[#4CE1FF]">
                    <p>Primary: {modelPrimary}</p>
                    {modelSecondary && <p>Secondary: {modelSecondary}</p>}
                  </div>
                ) : (
                  <p className="mt-2 text-xs leading-relaxed text-[#FFE0A6]">
                    Model IDs are read dynamically from <code>GET /api/health</code> — never assumed.
                    Connect the FastAPI backend to display live configured runtime models.
                  </p>
                )}
                <p className="mt-2.5 flex items-start gap-1.5 text-[11px] text-[#A8B8D8]">
                  <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FFB547]" />
                  Fallback: {agent.fallbackRule}
                </p>
              </div>

              <div>
                <h4 className="text-[11px] font-semibold tracking-wider text-[#94A6C8] uppercase">
                  Assigned Responsibilities
                </h4>
                <ul className="mt-2 space-y-1.5">
                  {agent.responsibilities.map((r, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-[#D6E1F5]">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: agent.accent }}
                      />
                      {r}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-[22px] border border-white/12 bg-[#080F1F]/55 p-3.5 backdrop-blur-sm">
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#F4F7FC]">
                    <ArrowRightLeft className="h-3.5 w-3.5 text-[#00D5FF]" />
                    Input Data
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {agent.inputSchema.map((k) => (
                      <span key={k} className="rounded-full border border-white/10 bg-white/6 px-2.5 py-0.5 font-mono text-[10px] text-[#D6E1F5]">
                        {k}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="rounded-[22px] border border-white/12 bg-[#080F1F]/55 p-3.5 backdrop-blur-sm">
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#F4F7FC]">
                    <ArrowRightLeft className="h-3.5 w-3.5 text-[#22C98B]" />
                    Output Data
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {agent.outputSchema.map((k) => (
                      <span key={k} className="rounded-full border border-white/10 bg-white/6 px-2.5 py-0.5 font-mono text-[10px] text-[#D6E1F5]">
                        {k}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-[22px] border border-[#22C98B]/32 bg-[#22C98B]/10 p-4 text-xs text-[#C6F6E4]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#5EE3B2]">
                  <Shield className="h-4 w-4" /> Deterministic Symbolic Guard
                </span>
                <p className="mt-1 text-[11px] text-[#D6E1F5]">{agent.symbolicGuard}</p>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-[11px] font-semibold tracking-wider text-[#94A6C8] uppercase">
                    Recent Execution Logs
                  </h4>
                  {isDemoData && <DemoDataBadge label="OFFLINE" />}
                </div>
                {relevantTraces.length === 0 ? (
                  <p className="rounded-[22px] border border-dashed border-white/15 p-4 text-center text-xs text-[#94A6C8]">
                    No execution trace rows recorded for this agent yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {relevantTraces.map((tr) => (
                      <div key={tr.id} className="rounded-[20px] border border-white/12 bg-[#080F1F]/60 p-3.5 backdrop-blur-sm">
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#94A6C8]">
                          <span className="text-[#4CE1FF]">{tr.phase} · {tr.grievance_id}</span>
                          <span>{formatDateTime(tr.created_at)}</span>
                        </div>
                        <p className="mt-1.5 text-xs text-[#D6E1F5]">{tr.summary}</p>
                        {tr.fallback_used && (
                          <span className="mt-2 inline-block rounded-full border border-[#FFB547]/30 bg-[#FFB547]/15 px-2.5 py-0.5 font-mono text-[10px] text-[#FFD28A]">
                            fallback_used: true ({tr.endpoint_type})
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
