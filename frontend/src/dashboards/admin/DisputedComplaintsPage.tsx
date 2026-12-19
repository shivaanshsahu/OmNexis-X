import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, MessageSquareWarning } from 'lucide-react';
import { useDataSource } from '../../context/DataSourceContext';
import { fetchAllDisputes } from '../../services/civicService';
import type { Dispute } from '../../types/contract';
import { formatDateTime } from '../../utils/format';
import { EmptyState } from '../../components/EmptyState';
import { DemoDataBadge } from '../../components/DemoDataBadge';

export function DisputedComplaintsPage() {
  const { dataVersion } = useDataSource();
  const [disputes, setDisputes] = useState<Dispute[]>([]);

  useEffect(() => {
    void fetchAllDisputes().then(setDisputes).catch(() => setDisputes([]));
  }, [dataVersion]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Disputed Complaints</h1>
          <p className="mt-1 text-xs text-[#94A6C8]">
            Immutable dispute ledger preserving prior conclusions, geo_check mismatches, and official resolution notes.
          </p>
        </div>
      </div>

      {disputes.length === 0 ? (
        <EmptyState title="No Disputes Recorded" description="Counter-evidence challenges and department rejections appear here immutably." />
      ) : (
        <div className="space-y-4">
          {disputes.map((d) => (
            <div key={d.id} className="glass-panel rounded-2xl border border-[#FF5B6E]/30 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                <div className="flex flex-wrap items-center gap-2">
                  <MessageSquareWarning className="h-4 w-4 text-[#FF5B6E]" />
                  <span className="font-bold text-[#FF8C9A]">{d.id}</span>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-[#F4F7FC]">{d.dispute_type}</span>
                  <span className="rounded bg-[#FFB547]/15 px-2 py-0.5 text-[#FFC973]">{d.status}</span>
                </div>
                <span className="text-[#94A6C8]">{formatDateTime(d.created_at)}</span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-[#F4F7FC]">{d.summary}</p>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {d.previous_conclusion && (
                  <div className="rounded-xl bg-[#080F1F]/65 p-3 text-[11px] text-[#94A6C8]">
                    <p className="font-mono text-[9px] uppercase text-[#C6D3EA]">Previous Conclusion (Preserved)</p>
                    <p className="mt-1">{d.previous_conclusion}</p>
                  </div>
                )}
                {d.revised_conclusion && (
                  <div className="rounded-xl border border-[#FFB547]/25 bg-[#FFB547]/8 p-3 text-[11px] text-[#FFE0A6]">
                    <p className="font-mono text-[9px] uppercase text-[#FFB547]">Revised Assessment</p>
                    <p className="mt-1">{d.revised_conclusion}</p>
                  </div>
                )}
              </div>
              {d.geo_comparison_json && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#00D5FF]/10 px-3 py-1.5 font-mono text-[10px] text-[#4CE1FF]">
                  <Compass className="h-3.5 w-3.5" />
                  {JSON.stringify(d.geo_comparison_json)}
                </div>
              )}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
                <span className="text-[#94A6C8]">
                  Triggered by <strong>{d.triggered_by_role}</strong> · Case <strong>{d.grievance_id}</strong>
                </span>
                <Link to={`/admin/complaints/${d.grievance_id}`} className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-semibold text-white">
                  Review & Decide <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
