import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ScrollText } from 'lucide-react';
import { useDataSource } from '../../context/DataSourceContext';
import { fetchAllAuditLogs } from '../../services/civicService';
import type { AuditLog } from '../../types/contract';
import { formatDateTime } from '../../utils/format';
import { DemoDataBadge } from '../../components/DemoDataBadge';

export function AuditLogsPage() {
  const { dataVersion } = useDataSource();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  useEffect(() => {
    void fetchAllAuditLogs().then(setLogs).catch(() => setLogs([]));
  }, [dataVersion]);

  const filtered = logs.filter((l) => {
    if (roleFilter && l.actor_role !== roleFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        l.grievance_id.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.actor_id.toLowerCase().includes(q) ||
        (l.rationale ?? '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold text-[#F4F7FC]">
            <ScrollText className="h-6 w-6 text-[#00D5FF]" />
            Append-Only Audit Logs
          </h1>
          <p className="mt-1 text-xs text-[#94A6C8]">
            Immutable record of every citizen action, department update, system guard block, and Authorised Official decision.
          </p>
        </div>
      </div>

      <div className="glass-panel flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A6C8]" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search case ID, actor, action, rationale..." className="w-full rounded-xl border border-white/12 bg-[#080F1F]/80 py-2 pr-3 pl-9 text-xs text-[#F4F7FC]" />
        </div>
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="rounded-xl border border-white/12 bg-[#080F1F]/80 px-3 py-2 text-xs text-[#F4F7FC]">
          <option value="">All Actor Roles</option>
          <option value="CITIZEN">CITIZEN</option>
          <option value="DEPARTMENT_OFFICIAL">DEPARTMENT_OFFICIAL</option>
          <option value="ADMINISTRATOR">ADMINISTRATOR</option>
          <option value="SYSTEM_GUARD">SYSTEM_GUARD</option>
        </select>
      </div>

      <div className="glass-panel overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-[#080F1F]/60 font-mono text-[10px] tracking-wider text-[#94A6C8] uppercase">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Case</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Transition</th>
                <th className="px-4 py-3">Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.map((l) => (
                <tr key={l.id} className="hover:bg-white/4">
                  <td className="px-4 py-3 font-mono text-[10px] text-[#94A6C8] whitespace-nowrap">{formatDateTime(l.created_at)}</td>
                  <td className="px-4 py-3 font-mono whitespace-nowrap">
                    <Link to={`/admin/complaints/${l.grievance_id}`} className="text-[#00D5FF] hover:underline">{l.grievance_id}</Link>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#F4F7FC] whitespace-nowrap">{l.actor_id}</td>
                  <td className="px-4 py-3 font-mono text-[10px] text-[#C6D3EA] whitespace-nowrap">{l.actor_role}</td>
                  <td className="px-4 py-3 font-semibold text-[#F4F7FC] whitespace-nowrap">{l.action}</td>
                  <td className="px-4 py-3 font-mono text-[10px] text-[#4CE1FF] whitespace-nowrap">
                    {l.from_status ?? '—'} → {l.to_status ?? '—'}
                  </td>
                  <td className="max-w-[300px] px-4 py-3 text-[#C6D3EA]">{l.rationale ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
