import { useState } from 'react';
import { Link } from 'react-router-dom';
import { GitBranch, ArrowRightLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDataSource } from '../../context/DataSourceContext';
import { useToast } from '../../context/ToastContext';
import { useGrievances } from '../../hooks/useGrievances';
import { submitAdminDecision } from '../../services/civicService';
import type { Department } from '../../types/contract';
import { CATEGORY_OPTIONS, DEPARTMENTS, DEPARTMENT_MAP } from '../../utils/status';
import { formatConfidence } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';

export function ComplaintRoutingPage() {
  const { session } = useAuth();
  const { bumpDataVersion } = useDataSource();
  const { notify } = useToast();
  const { grievances } = useGrievances();

  const [reassignId, setReassignId] = useState<string | null>(null);
  const [targetDept, setTargetDept] = useState<Department>('stormwater_drainage');
  const [rationale, setRationale] = useState('');

  const handleReassign = async () => {
    if (!reassignId || !rationale.trim()) return;
    try {
      await submitAdminDecision(reassignId, {
        actor_id: session?.userId ?? 'admin-ward-12',
        actor_role: 'ADMINISTRATOR',
        action: 'REASSIGN_DEPT',
        rationale: rationale.trim(),
        target_department: targetDept,
      });
      setReassignId(null);
      setRationale('');
      bumpDataVersion();
      notify({ type: 'success', title: 'Case Reassigned', message: `Moved ${reassignId} to ${targetDept}.` });
    } catch (err) {
      notify({ type: 'error', title: 'Reassignment Failed', message: err instanceof Error ? err.message : 'Error' });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Complaint Routing & Ownership Matrix</h1>
        <p className="mt-1 text-xs text-[#94A6C8]">
          Deterministic <code>department_router</code> mappings paired with live confidence scores and official reassignment controls.
        </p>
      </div>

      <div className="glass-panel rounded-2xl p-5">
        <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-semibold text-[#F4F7FC]">
          <GitBranch className="h-4 w-4 text-[#855BFF]" />
          Deterministic Ownership Matrix
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORY_OPTIONS.map((c) => (
            <div key={c.value} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#080F1F]/65 px-3.5 py-2.5 text-xs">
              <span className="font-mono text-[11px] text-[#C6D3EA]">{c.value}</span>
              <span className="rounded bg-[#855BFF]/18 px-2 py-0.5 text-[10px] font-semibold text-[#AE91FF]">
                {DEPARTMENT_MAP[c.dept]?.shortName ?? c.dept}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="glass-panel overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-[#080F1F]/60 font-mono text-[10px] tracking-wider text-[#94A6C8] uppercase">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Routing Key</th>
                <th className="px-4 py-3">Assigned Dept</th>
                <th className="px-4 py-3">Side / Gate</th>
                <th className="px-4 py-3">Confidence</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Override</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {grievances.map((g) => (
                <tr key={g.id} className="hover:bg-white/4">
                  <td className="px-4 py-3 font-mono font-semibold text-[#00D5FF]"><Link to={`/admin/complaints/${g.id}`} className="hover:underline">{g.id}</Link></td>
                  <td className="px-4 py-3 font-mono text-[10px] text-[#94A6C8]">{g.routing_matrix_key ?? `${g.category}:${g.department}`}</td>
                  <td className="px-4 py-3 font-medium text-[#F4F7FC]">{DEPARTMENT_MAP[g.department]?.name ?? g.department}</td>
                  <td className="px-4 py-3 font-mono text-[10px] text-[#C6D3EA]">{g.side_of_road}{g.gate_label ? ` · ${g.gate_label}` : ''}</td>
                  <td className="px-4 py-3 font-mono text-[#4CE1FF]">{formatConfidence(g.confidence_score)}</td>
                  <td className="px-4 py-3"><StatusBadge status={g.status} /></td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setReassignId(g.id);
                        setTargetDept(g.department);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-medium text-[#C6D3EA] hover:border-[#00D5FF]/40 hover:text-white"
                    >
                      <ArrowRightLeft className="h-3 w-3" /> Reassign
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(reassignId)}
        onClose={() => setReassignId(null)}
        title={`Reassign ${reassignId ?? ''}`}
        subtitle="Recorded as REASSIGN_DEPT official decision in audit_logs."
        footer={
          <>
            <button type="button" onClick={() => setReassignId(null)} className="rounded-xl border border-white/15 px-4 py-2 text-xs text-[#C6D3EA]">Cancel</button>
            <button type="button" disabled={!rationale.trim()} onClick={() => void handleReassign()} className="btn-gradient-primary rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
              Confirm Reassignment
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <select value={targetDept} onChange={(e) => setTargetDept(e.target.value as Department)} className="w-full rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]">
            {DEPARTMENTS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <textarea rows={3} value={rationale} onChange={(e) => setRationale(e.target.value)} placeholder="Mandatory rationale for department reassignment..." className="w-full rounded-xl border border-white/15 bg-[#080F1F] p-3 text-sm text-[#F4F7FC]" />
        </div>
      </Modal>
    </div>
  );
}
