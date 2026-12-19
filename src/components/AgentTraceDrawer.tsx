import { useState } from 'react';
import {
  Building2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  Loader2,
  Square,
  TriangleAlert,
} from 'lucide-react';
import type {
  AgentTrace,
  Grievance,
  ResolutionChecklistItem,
} from '../types/contract';
import { DEPARTMENT_MAP } from '../utils/status';
import { formatDateTime } from '../utils/format';

interface AgentTraceDrawerProps {
  grievance: Grievance;
  traces: AgentTrace[];
  onToggleChecklist: (itemId: string, done: boolean) => Promise<void>;
  checklistBusy?: boolean;
  defaultOpen?: boolean;
}

export function AgentTraceDrawer({
  grievance,
  traces,
  onToggleChecklist,
  checklistBusy = false,
  defaultOpen = false,
}: AgentTraceDrawerProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const ai = grievance.ai_analysis ?? {};
  const checklist: ResolutionChecklistItem[] = Array.isArray(ai.resolution_checklist)
    ? ai.resolution_checklist
    : [];
  const decisions = Array.isArray(ai.agent_decisions) ? ai.agent_decisions : [];
  const completedCount = checklist.filter((i) => i.done).length;
  const deptName = DEPARTMENT_MAP[grievance.department]?.name ?? grievance.department;

  const handleToggle = async (item: ResolutionChecklistItem) => {
    setTogglingId(item.id);
    try {
      await onToggleChecklist(item.id, !item.done);
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="m3-glass overflow-hidden rounded-2xl">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full flex-wrap items-center justify-between gap-2 px-5 py-4 text-left transition hover:bg-white/[0.03]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#00D5FF]/35 bg-[#00D5FF]/12 text-[#00D5FF]">
            <Cpu className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-sm font-semibold text-[#F4F7FC]">
              Multi-Agent Trace &amp; Action Plan
            </h3>
            <p className="truncate text-[11px] text-[#94A6C8]">
              {decisions.length > 0 ? `${decisions.length} agent decision(s)` : `${traces.length} trace event(s)`}
              {ai.sla_hours ? ` · SLA ${ai.sla_hours}h` : ''}
              {checklist.length > 0 ? ` · Checklist ${completedCount}/${checklist.length}` : ''}
            </p>
          </div>
        </div>
        <span className="m3-glass-pill inline-flex items-center gap-1 px-3 py-1 font-mono text-[10px] font-semibold text-[#7BE9FF]">
          {open ? 'Hide Plan' : 'Expand Plan'}
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </span>
      </button>

      {open && (
        <div className="space-y-4 border-t border-white/10 px-5 py-4">
          {/* Assigned Department & SLA Target */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#080F1F]/65 p-3.5 text-xs">
              <p className="flex items-center gap-1.5 font-mono text-[10px] text-[#94A6C8] uppercase">
                <Building2 className="h-3.5 w-3.5 text-[#855BFF]" />
                Assigned Department
              </p>
              <p className="mt-1 font-semibold text-[#F4F7FC]">{deptName}</p>
              {ai.handoff_brief && (
                <p className="mt-1 text-[11px] leading-relaxed text-[#A8B8D8]">
                  {ai.handoff_brief}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-[#080F1F]/65 p-3.5 text-xs">
              <p className="flex items-center gap-1.5 font-mono text-[10px] text-[#94A6C8] uppercase">
                <Clock className="h-3.5 w-3.5 text-[#FFB547]" />
                SLA Target
              </p>
              <p className="mt-1 font-semibold text-[#FFC973]">
                {ai.sla_hours ? `${ai.sla_hours} hours` : '48 hours (standard)'}
                {grievance.due_at ? ` · Due ${formatDateTime(grievance.due_at)}` : ''}
              </p>
              {ai.priority_reasoning && (
                <p className="mt-1 text-[11px] leading-relaxed text-[#A8B8D8]">
                  {ai.priority_reasoning}
                </p>
              )}
            </div>
          </div>

          {/* Interactive Officer Resolution Checklist */}
          {checklist.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-[#080F1F]/55 p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[10px] font-semibold tracking-wider text-[#22C98B] uppercase">
                  Officer Resolution Checklist
                </p>
                <span className="font-mono text-[10px] text-[#94A6C8]">
                  {completedCount} / {checklist.length} completed
                </span>
              </div>
              <div className="space-y-2">
                {checklist.map((item) => {
                  const isBusy = checklistBusy && togglingId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={checklistBusy}
                      onClick={() => void handleToggle(item)}
                      className="flex w-full items-start gap-2.5 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2 text-left text-xs transition hover:border-[#00D5FF]/35 hover:bg-white/[0.06] disabled:opacity-60"
                    >
                      {isBusy ? (
                        <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#00D5FF]" />
                      ) : item.done ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#22C98B]" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#94A6C8]" />
                      )}
                      <span
                        className={
                          item.done
                            ? 'line-through text-[#94A6C8]'
                            : 'text-[#E2EBFA]'
                        }
                      >
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Per-Agent Decisions */}
          {decisions.length > 0 && (
            <div className="space-y-2">
              <p className="font-mono text-[10px] font-semibold tracking-wider text-[#00D5FF] uppercase">
                Per-Agent Decisions
              </p>
              <div className="grid gap-2.5 md:grid-cols-2">
                {decisions.map((d, idx) => (
                  <div
                    key={`${d.agent}-${idx}`}
                    className="rounded-xl border border-white/10 bg-[#080F1F]/65 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-mono text-[10px] font-semibold text-[#7BE9FF] uppercase">
                        {d.agent}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {d.fallback_used && (
                          <span className="rounded bg-[#FFB547]/20 px-1.5 py-0.5 font-mono text-[9px] text-[#FFC973]">
                            Fallback
                          </span>
                        )}
                        {typeof d.confidence_score === 'number' && (
                          <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] text-[#C6D3EA]">
                            {Math.round(d.confidence_score * 100)}%
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="mt-1 font-semibold text-[#F4F7FC]">{d.decision}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#A8B8D8]">{d.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Compact Live Trace Feed */}
          {traces.length > 0 && (
            <div className="space-y-2">
              <p className="font-mono text-[10px] font-semibold tracking-wider text-[#94A6C8] uppercase">
                Latest Execution Traces ({Math.min(traces.length, 6)} of {traces.length})
              </p>
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {traces.slice(-6).reverse().map((tr) => (
                  <div
                    key={tr.id}
                    className="rounded-xl border border-white/8 bg-[#080F1F]/60 px-3 py-2 text-[11px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="font-semibold text-[#4CE1FF]">
                        {tr.agent_name} · {tr.phase}
                      </span>
                      <span className="text-[#94A6C8]">
                        {tr.endpoint_type}
                        {tr.latency_ms ? ` · ${tr.latency_ms}ms` : ''}
                        {tr.fallback_used ? ' · fallback' : ''}
                      </span>
                    </div>
                    <p className="mt-1 text-[#C6D3EA]">{tr.summary}</p>
                    {tr.uncertainty_note && (
                      <p className="mt-1 flex items-start gap-1 text-[10px] text-[#FFE0A6]">
                        <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0 text-[#FFB547]" />
                        <span>{tr.uncertainty_note}</span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
