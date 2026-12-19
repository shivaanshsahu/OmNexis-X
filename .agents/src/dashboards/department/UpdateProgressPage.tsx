import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Loader2, Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDataSource } from '../../context/DataSourceContext';
import { useToast } from '../../context/ToastContext';
import { useGrievances } from '../../hooks/useGrievances';
import { submitProgress } from '../../services/civicService';
import type { SideOfRoad } from '../../types/contract';

export function UpdateProgressPage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { session } = useAuth();
  const { bumpDataVersion } = useDataSource();
  const { notify } = useToast();
  const { grievances } = useGrievances();

  const eligible = grievances.filter((g) => g.status === 'ASSIGNED' || g.status === 'IN_PROGRESS');
  const [selectedId, setSelectedId] = useState(id ?? '');
  const [note, setNote] = useState('');
  const [side, setSide] = useState<SideOfRoad>('NORTH');
  const [gate, setGate] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!selectedId && eligible.length > 0) setSelectedId(eligible[0].id);
  }, [eligible, selectedId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !note.trim()) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('official_id', session?.userId ?? 'dept-official');
      fd.append('note', note.trim());
      fd.append('side_of_road', side);
      if (gate.trim()) fd.append('gate_label', gate.trim());
      if (file) fd.append('photo', file);
      await submitProgress(selectedId, fd);
      bumpDataVersion();
      notify({ type: 'success', title: 'Progress Update Saved', message: `Logged on ${selectedId}.` });
      navigate(`/department/complaints/${selectedId}`);
    } catch (err) {
      notify({ type: 'error', title: 'Update Failed', message: err instanceof Error ? err.message : 'Error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Update Field Progress</h1>
        <p className="mt-1 text-xs text-[#94A6C8]">
          Attach crew milestones and optional DEPT_PROGRESS imagery to the immutable case timeline.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="glass-panel space-y-4 rounded-2xl p-6">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">Select Case</label>
          <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="w-full rounded-xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-sm text-[#F4F7FC]">
            {eligible.map((g) => (
              <option key={g.id} value={g.id}>{g.id} — {g.title}</option>
            ))}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">Road Side</label>
            <select value={side} onChange={(e) => setSide(e.target.value as SideOfRoad)} className="w-full rounded-xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-xs text-[#F4F7FC]">
              {['NORTH', 'SOUTH', 'EAST', 'WEST', 'SIDE_A', 'SIDE_B', 'UNCERTAIN'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">Gate / Landmark</label>
            <input value={gate} onChange={(e) => setGate(e.target.value)} placeholder="e.g., Drain A / Pillar #14" className="w-full rounded-xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-xs text-[#F4F7FC]" />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">Progress Note *</label>
          <textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Crew arrived, cleared inlet grating, flushing stormwater line..." className="w-full rounded-xl border border-white/15 bg-[#080F1F] p-3.5 text-sm text-[#F4F7FC]" />
        </div>

        <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-xs text-[#94A6C8]" />

        <button type="submit" disabled={busy || !note.trim()} className="btn-gradient-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Save Progress Update
        </button>
      </form>
    </div>
  );
}
