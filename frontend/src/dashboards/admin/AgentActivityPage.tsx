import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Filter } from 'lucide-react';
import { useDataSource } from '../../context/DataSourceContext';
import { fetchAllTraces } from '../../services/civicService';
import type { AgentTrace } from '../../types/contract';
import { formatDateTime } from '../../utils/format';
import { AgentArchitectureGraph } from '../../components/AgentArchitectureGraph';
import { DemoDataBadge } from '../../components/DemoDataBadge';

export function AgentActivityPage() {
  const { health, dataVersion } = useDataSource();
  const [traces, setTraces] = useState<AgentTrace[]>([]);
  const [agentFilter, setAgentFilter] = useState('');
  const [onlyFallback, setOnlyFallback] = useState(false);

  useEffect(() => {
    void fetchAllTraces().then(setTraces).catch(() => setTraces([]));
  }, [dataVersion]);

  const filtered = traces.filter((t) => {
    if (agentFilter && t.agent_name !== agentFilter) return false;
    if (onlyFallback && !t.fallback_used) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">AI Agent Activity</h1>
          <p className="mt-1 text-xs text-[#94A6C8]">
            Interactive multi-agent topology and append-only execution traces with masked key aliases.
          </p>
        </div>
      </div>

      <AgentArchitectureGraph health={health} traces={traces} isDemoData={false} />

      <div className="glass-panel overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F7FC]">
            <Filter className="h-4 w-4 text-[#00D5FF]" />
            Structured Trace Explorer ({filtered.length})
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select value={agentFilter} onChange={(e) => setAgentFilter(e.target.value)} className="rounded-xl border border-white/15 bg-[#080F1F] px-3 py-1.5 text-xs text-[#F4F7FC]">
              <option value="">All Agents</option>
              {['intake', 'investigation', 'routing', 'coordination', 'verification', 'escalation', 'human:official'].map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#C6D3EA]">
              <input type="checkbox" checked={onlyFallback} onChange={(e) => setOnlyFallback(e.target.checked)} className="accent-[#FFB547]" />
              Fallback Only
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-[#080F1F]/60 font-mono text-[10px] tracking-wider text-[#94A6C8] uppercase">
              <tr>
                <th className="px-4 py-3">Case</th>
                <th className="px-4 py-3">Agent</th>
                <th className="px-4 py-3">Phase</th>
                <th className="px-4 py-3">Endpoint</th>
                <th className="px-4 py-3">Key Alias</th>
                <th className="px-4 py-3">Summary</th>
                <th className="px-4 py-3">Latency</th>
                <th className="px-4 py-3">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.map((tr) => (
                <tr key={tr.id} className="hover:bg-white/4">
                  <td className="px-4 py-3 font-mono whitespace-nowrap">
                    <Link to={`/admin/complaints/${tr.grievance_id}`} className="text-[#00D5FF] hover:underline">
                      {tr.grievance_id}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#F4F7FC] whitespace-nowrap">{tr.agent_name}</td>
                  <td className="px-4 py-3 font-mono text-[10px] text-[#4CE1FF] whitespace-nowrap">{tr.phase}</td>
                  <td className="px-4 py-3 font-mono text-[10px] text-[#C6D3EA] whitespace-nowrap">
                    {tr.endpoint_type}
                    {tr.fallback_used && <span className="ml-1.5 rounded bg-[#FFB547]/20 px-1 text-[#FFC973]">FB</span>}
                  </td>
                  <td className="px-4 py-3 font-mono text-[10px] text-[#94A6C8] whitespace-nowrap">{tr.key_alias}</td>
                  <td className="max-w-[300px] px-4 py-3 text-[#C6D3EA]">{tr.summary}</td>
                  <td className="px-4 py-3 font-mono text-[10px] text-[#94A6C8] whitespace-nowrap">{tr.latency_ms ? `${tr.latency_ms}ms` : '—'}</td>
                  <td className="px-4 py-3 font-mono text-[10px] text-[#94A6C8] whitespace-nowrap">{formatDateTime(tr.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
