import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Loader2, Siren } from 'lucide-react';
import { apiClient } from '../services/api';
import { useDataSource } from '../context/DataSourceContext';
import { useToast } from '../context/ToastContext';
import type { EscalationSweepResponse } from '../types/contract';
import { Modal } from './Modal';
import { PriorityBadge } from './PriorityBadge';

interface EscalationSweepButtonProps {
  rolePrefix: '/admin' | '/department';
  onSweepComplete?: (escalatedIds: string[], response: EscalationSweepResponse) => void;
  className?: string;
}

export function EscalationSweepButton({
  rolePrefix,
  onSweepComplete,
  className,
}: EscalationSweepButtonProps) {
  const { bumpDataVersion } = useDataSource();
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<EscalationSweepResponse | null>(null);

  const handleRun = async () => {
    setBusy(true);
    try {
      const res = await apiClient.runEscalationSweep();
      setResult(res);
      const ids = res.escalated_cases.map((c) => c.id);
      if (ids.length > 0) {
        bumpDataVersion();
        notify({
          type: 'warning',
          title: `Auto-Escalation Sweep: ${res.escalated_count} Escalated`,
          message: `Scanned ${res.scanned_count} active case(s). Highlighted newly flagged tickets.`,
        });
      } else {
        notify({
          type: 'success',
          title: 'Auto-Escalation Sweep Complete',
          message: `Scanned ${res.scanned_count} active case(s); no new escalations required.`,
        });
      }
      onSweepComplete?.(ids, res);
    } catch (err) {
      notify({
        type: 'error',
        title: 'Escalation Sweep Failed',
        message: err instanceof Error ? err.message : 'Unable to run sweep.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => void handleRun()}
        className={
          className ??
          'inline-flex items-center gap-1.5 rounded-full border border-[#FF5B6E]/40 bg-[#FF5B6E]/14 px-4 py-2 text-xs font-semibold text-[#FF99A6] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.12)] transition hover:bg-[#FF5B6E]/24 hover:text-white disabled:opacity-55'
        }
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Siren className="h-3.5 w-3.5" />}
        {busy ? 'Sweeping...' : 'AI Auto-Escalation Sweep'}
      </button>

      <Modal
        open={Boolean(result)}
        onClose={() => setResult(null)}
        title="AI Auto-Escalation Sweep Results"
        subtitle={
          result
            ? `Scanned ${result.scanned_count} active case(s) · ${result.escalated_count} newly escalated · Official Lock remains active on all tickets.`
            : undefined
        }
        size="lg"
        footer={
          <button
            type="button"
            onClick={() => setResult(null)}
            className="btn-gradient-primary rounded-full px-5 py-2 text-xs font-semibold text-white"
          >
            Done
          </button>
        }
      >
        {result && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border border-white/10 bg-[#080F1F]/65 p-3">
                <p className="font-mono text-[10px] text-[#94A6C8] uppercase">Scanned</p>
                <p className="mt-1 font-display text-xl font-bold text-[#F4F7FC]">
                  {result.scanned_count}
                </p>
              </div>
              <div className="rounded-xl border border-[#FF5B6E]/35 bg-[#FF5B6E]/10 p-3">
                <p className="font-mono text-[10px] text-[#FF99A6] uppercase">Escalated</p>
                <p className="mt-1 font-display text-xl font-bold text-[#FF8C9A]">
                  {result.escalated_count}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#080F1F]/65 p-3">
                <p className="font-mono text-[10px] text-[#94A6C8] uppercase">Queued Next</p>
                <p className="mt-1 font-display text-xl font-bold text-[#FFC973]">
                  {result.skipped_count}
                </p>
              </div>
            </div>

            {result.escalated_cases.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-[#080F1F]/55 py-6 text-center text-xs text-[#94A6C8]">
                No SLA breaches, stale high-priority assignments, or flagged images required new escalation.
              </p>
            ) : (
              <div className="space-y-2.5">
                {result.escalated_cases.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-[#FF5B6E]/35 bg-[#FF5B6E]/8 p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[#FF5B6E]/20 px-2 py-0.5 font-mono text-[10px] font-bold text-[#FF99A6]">
                          NEW ESCALATION
                        </span>
                        <span className="font-mono text-[10px] text-[#4CE1FF]">
                          {c.id.slice(0, 12)}
                        </span>
                        <PriorityBadge
                          priority={
                            (['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(c.priority)
                              ? c.priority
                              : 'MEDIUM') as 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
                          }
                        />
                      </div>
                      <Link
                        to={`${rolePrefix}/complaints/${c.id}`}
                        onClick={() => setResult(null)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#3478F6]/22 px-3 py-1 text-[10px] font-semibold text-[#8DB9FF] hover:bg-[#3478F6]/38"
                      >
                        Inspect <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                    <p className="mt-1.5 font-semibold text-[#F4F7FC]">{c.title}</p>
                    <p className="mt-1 text-[11px] text-[#FFE0A6]">
                      Reasons: {c.reasons.join(' · ')}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#C6D3EA]">{c.brief}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
