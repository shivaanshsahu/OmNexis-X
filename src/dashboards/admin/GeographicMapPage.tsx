import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, ArrowRight, Compass } from 'lucide-react';
import { useGrievances } from '../../hooks/useGrievances';
import type { Department, Grievance, GrievanceStatus } from '../../types/contract';
import { DEPARTMENTS } from '../../utils/status';
import { MapView } from '../../components/MapView';
import { StatusBadge } from '../../components/StatusBadge';
import { PriorityBadge } from '../../components/PriorityBadge';

export function GeographicMapPage() {
  const [status, setStatus] = useState<GrievanceStatus | ''>('');
  const [department, setDepartment] = useState<Department | ''>('');
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showRoadRef, setShowRoadRef] = useState(true);
  const [selected, setSelected] = useState<Grievance | null>(null);

  const { grievances } = useGrievances({ status, department });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Geographic Complaint Map</h1>
          <p className="mt-1 text-xs text-[#94A6C8]">
            Ward-level spatial intelligence, density heatmap, and school-road North/South gate centerline overlay.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select value={department} onChange={(e) => setDepartment(e.target.value as Department | '')} className="rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]">
            <option value="">All Departments</option>
            {DEPARTMENTS.map((d) => <option key={d.id} value={d.id}>{d.shortName}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value as GrievanceStatus | '')} className="rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]">
            <option value="">All Statuses</option>
            {['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_VERIFICATION', 'PARTIALLY_RESOLVED', 'DISPUTED', 'ESCALATED', 'CLOSED'].map((s) => (
              <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium ${
              showHeatmap ? 'border-[#FF5B6E]/45 bg-[#FF5B6E]/15 text-[#FF8C9A]' : 'border-white/15 text-[#C6D3EA]'
            }`}
          >
            <Flame className="h-3.5 w-3.5" /> Heatmap
          </button>
          <button
            type="button"
            onClick={() => setShowRoadRef((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium ${
              showRoadRef ? 'border-[#00D5FF]/45 bg-[#00D5FF]/15 text-[#4CE1FF]' : 'border-white/15 text-[#C6D3EA]'
            }`}
          >
            <Compass className="h-3.5 w-3.5" /> Road Centerline
          </button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-12">
        <div className="xl:col-span-9">
          <MapView
            grievances={grievances}
            selectedId={selected?.id}
            showHeatmap={showHeatmap}
            roadReference={null}
            onSelectGrievance={setSelected}
            heightClass="h-[600px]"
          />
        </div>

        <div className="glass-panel flex flex-col rounded-2xl p-5 xl:col-span-3">
          <h2 className="font-display text-sm font-semibold text-[#F4F7FC]">
            {selected ? 'Selected Case' : `Mapped Cases (${grievances.length})`}
          </h2>

          {selected ? (
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#00D5FF]">{selected.id}</span>
                <PriorityBadge priority={selected.priority} />
              </div>
              <StatusBadge status={selected.status} pulse />
              <h3 className="font-display text-base font-semibold text-[#F4F7FC]">{selected.title}</h3>
              <p className="text-xs leading-relaxed text-[#94A6C8]">{selected.description}</p>
              <div className="rounded-xl bg-[#080F1F]/65 p-3 font-mono text-[10px] text-[#C6D3EA] space-y-1">
                <p>Side: {selected.side_of_road}</p>
                <p>Gate: {selected.gate_label ?? 'Omitted'}</p>
                <p>Lat/Lng: {selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)}</p>
              </div>
              <Link to={`/admin/complaints/${selected.id}`} className="btn-gradient-primary inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold text-white">
                Open Full Case <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <button type="button" onClick={() => setSelected(null)} className="w-full rounded-xl border border-white/15 py-2 text-xs text-[#94A6C8] hover:text-white">
                Show All List
              </button>
            </div>
          ) : (
            <div className="mt-3 flex-1 space-y-2 overflow-y-auto max-h-[530px] pr-1">
              {grievances.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelected(g)}
                  className="w-full rounded-xl border border-white/10 bg-[#080F1F]/60 p-3 text-left transition hover:border-[#00D5FF]/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] text-[#00D5FF]">{g.id}</span>
                    <StatusBadge status={g.status} />
                  </div>
                  <p className="mt-1 line-clamp-1 text-xs font-medium text-[#F4F7FC]">{g.title}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
