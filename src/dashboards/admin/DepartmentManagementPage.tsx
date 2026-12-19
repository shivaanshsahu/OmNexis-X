import { Building2, Clock, Mail, Users } from 'lucide-react';
import { useGrievances } from '../../hooks/useGrievances';
import { DEPARTMENTS } from '../../utils/status';
import { LoadingState } from '../../components/LoadingState';

export function DepartmentManagementPage() {
  const { grievances, loading } = useGrievances();

  if (loading) return <LoadingState cards={4} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Department Management</h1>
        <p className="mt-1 text-xs text-[#94A6C8]">
          All 7 municipal units mapped in the deterministic ownership matrix, live workload, and SLA targets.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {DEPARTMENTS.map((d) => {
          const deptCases = grievances.filter((g) => g.department === d.id);
          const resolved = deptCases.filter((g) => g.status === 'CLOSED' || g.status === 'VERIFIED_RESOLVED').length;
          const pct = deptCases.length > 0 ? Math.round((resolved / deptCases.length) * 100) : 0;

          return (
            <div key={d.id} className="glass-panel relative overflow-hidden rounded-2xl p-5">
              <div className="absolute inset-x-0 top-0 h-[2px]" style={{ background: `linear-gradient(90deg, ${d.accentColor}, transparent)` }} />
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10" style={{ backgroundColor: `${d.accentColor}1C`, color: d.accentColor }}>
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#F4F7FC]">{d.name}</h3>
                    <p className="font-mono text-[10px] text-[#94A6C8]">{d.id}</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-[#080F1F]/65 p-2.5">
                  <p className="font-display text-lg font-bold text-[#F4F7FC]">{deptCases.length}</p>
                  <p className="text-[10px] text-[#94A6C8]">Cases</p>
                </div>
                <div className="rounded-xl bg-[#080F1F]/65 p-2.5">
                  <p className="font-display text-lg font-bold text-[#22C98B]">{resolved}</p>
                  <p className="text-[10px] text-[#94A6C8]">Closed</p>
                </div>
                <div className="rounded-xl bg-[#080F1F]/65 p-2.5">
                  <p className="font-display text-lg font-bold text-[#00D5FF]">{d.activeCrews}</p>
                  <p className="text-[10px] text-[#94A6C8]">Crews</p>
                </div>
              </div>

              <div className="mt-4">
                <div className="mb-1 flex justify-between text-[11px] text-[#94A6C8]">
                  <span>Resolution Progress</span>
                  <span className="font-mono text-[#F4F7FC]">{pct}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: d.accentColor }} />
                </div>
              </div>

              <div className="mt-4 space-y-1.5 border-t border-white/10 pt-3 text-[11px] text-[#94A6C8]">
                <p className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5 text-[#855BFF]" /> {d.leadOfficer}</p>
                <p className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-[#FFB547]" /> SLA Target: {d.slaHours}h</p>
                <p className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5 text-[#16D6B0]" /> {d.contactEmail}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
