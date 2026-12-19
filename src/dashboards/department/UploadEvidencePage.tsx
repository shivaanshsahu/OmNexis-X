import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2, ShieldAlert, Trash2, UploadCloud } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDataSource } from '../../context/DataSourceContext';
import { useToast } from '../../context/ToastContext';
import { useGrievances } from '../../hooks/useGrievances';
import { submitCompletionEvidence } from '../../services/civicService';
import { compressImageFile, formatByteSize } from '../../utils/imageCompression';
import type { SideOfRoad } from '../../types/contract';

export function UploadEvidencePage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { session } = useAuth();
  const { bumpDataVersion } = useDataSource();
  const { notify } = useToast();
  const { grievances } = useGrievances();

  const eligible = grievances.filter((g) => g.status === 'ASSIGNED' || g.status === 'IN_PROGRESS' || g.status === 'PARTIALLY_RESOLVED');
  const [selectedId, setSelectedId] = useState(id ?? '');
  const [side, setSide] = useState<SideOfRoad>('NORTH');
  const [gate, setGate] = useState('');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [compressMeta, setCompressMeta] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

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
      fd.append('gate_label', gate.trim());
      if (file) fd.append('photo', file);
      await submitCompletionEvidence(selectedId, fd);
      bumpDataVersion();
      notify({
        type: 'success',
        title: 'Submitted for Verification',
        message: 'Case moved to Pending Verification. Official review lock remains active.',
      });
      navigate(`/department/complaints/${selectedId}`);
    } catch (err) {
      notify({ type: 'error', title: 'Upload Failed', message: err instanceof Error ? err.message : 'Error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Upload Resolution Evidence</h1>
        <p className="mt-1 text-xs text-[#94A6C8]">
          Specify the exact road side and landmark photographed so Verification Agent can prevent partial closures.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-[#FFB547]/40 bg-[#FFB547]/10 p-4 text-xs text-[#FFE0A6]">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#FFB547]" />
        <p>
          <strong>Mandatory Red Line:</strong> Uploading completion evidence moves the grievance to{' '}
          <strong>Pending Verification</strong> — never directly to <strong>Closed</strong>. Authorised Official
          sign-off is always required.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="glass-panel space-y-4 rounded-2xl p-6">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">Target Complaint</label>
          <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="w-full rounded-xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-sm text-[#F4F7FC]">
            {eligible.map((g) => (
              <option key={g.id} value={g.id}>{g.id} — {g.title}</option>
            ))}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">Exact Side of Road *</label>
            <select value={side} onChange={(e) => setSide(e.target.value as SideOfRoad)} className="w-full rounded-xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-xs text-[#F4F7FC]">
              {['NORTH', 'SOUTH', 'EAST', 'WEST', 'SIDE_A', 'SIDE_B', 'UNCERTAIN'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">Gate / Landmark Captured</label>
            <input value={gate} onChange={(e) => setGate(e.target.value)} placeholder="e.g., North Gate (Drain A)" className="w-full rounded-xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-xs text-[#F4F7FC]" />
          </div>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#22C98B]/40 bg-[#080F1F]/65 px-4 py-8 text-center transition hover:bg-[#22C98B]/8">
          <UploadCloud className="mb-2 h-7 w-7 text-[#22C98B]" />
          <span className="text-xs font-semibold text-[#F4F7FC]">{file ? file.name : 'Select Completion Photo'}</span>
          <span className="mt-1 text-[11px] text-[#94A6C8]">Auto-resized to max 1024px (under 1 MB) · include clear landmarks</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const picked = e.target.files?.[0] ?? null;
              e.target.value = '';
              if (!picked) return;
              void compressImageFile(picked, 1024, 0.78).then((res) => {
                setFile(res.file);
                setCompressMeta(
                  res.wasCompressed
                    ? `Compressed ${formatByteSize(res.originalBytes)} → ${formatByteSize(res.compressedBytes)}`
                    : formatByteSize(res.compressedBytes),
                );
              });
            }}
          />
        </label>

        {previewUrl && file && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080F1F]/70 p-2.5">
            <div className="flex min-w-0 items-center gap-3">
              <img src={previewUrl} alt="Completion preview" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#F4F7FC]">{file.name}</p>
                {compressMeta && <p className="font-mono text-[10px] text-[#52DBA7]">{compressMeta}</p>}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setCompressMeta(null);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#FF5B6E]/35 bg-[#FF5B6E]/12 px-2.5 py-1 text-[11px] font-medium text-[#FF8C9A]"
            >
              <Trash2 className="h-3 w-3" /> Remove
            </button>
          </div>
        )}

        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Summarize completed work and any remaining unverified adjacent areas..." className="w-full rounded-xl border border-white/15 bg-[#080F1F] p-3.5 text-sm text-[#F4F7FC]" />

        <button type="submit" disabled={busy || !note.trim()} className="btn-gradient-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
          Submit for Verification
        </button>
      </form>
    </div>
  );
}
