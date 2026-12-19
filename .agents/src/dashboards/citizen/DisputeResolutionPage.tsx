import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, MessageSquareWarning, Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDataSource } from '../../context/DataSourceContext';
import { useToast } from '../../context/ToastContext';
import { useGrievances } from '../../hooks/useGrievances';
import { fetchAllDisputes, submitDispute } from '../../services/civicService';
import type { Dispute, SideOfRoad } from '../../types/contract';
import { formatDateTime } from '../../utils/format';

export function DisputeResolutionPage() {
  const { session } = useAuth();
  const { dataVersion, bumpDataVersion } = useDataSource();
  const { notify } = useToast();
  const { grievances } = useGrievances();

  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [grievanceId, setGrievanceId] = useState('');
  const [side, setSide] = useState<SideOfRoad>('SOUTH');
  const [gate, setGate] = useState('');
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void fetchAllDisputes().then(setDisputes).catch(() => setDisputes([]));
  }, [dataVersion]);

  useEffect(() => {
    if (!grievanceId && grievances.length > 0) {
      const open = grievances.find((g) => g.status !== 'CLOSED');
      if (open) setGrievanceId(open.id);
    }
  }, [grievances, grievanceId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grievanceId || text.trim().length < 10) {
      notify({
        type: 'error',
        title: 'Incomplete Dispute',
        message: 'Select a case and describe why it remains unresolved.',
      });
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      if (session?.userId) fd.append('citizen_id', session.userId);
      fd.append('citizen_name', session?.name ?? 'Citizen');
      fd.append('description', text.trim());
      fd.append('side_of_road', side);
      fd.append('gate_label', gate.trim());
      if (file) {
        const isVid =
          file.type?.startsWith('video/') || /\.(mp4|webm|mov|m4v|mkv)$/i.test(file.name);
        fd.append(isVid ? 'video' : 'photo', file);
      }
      await submitDispute(grievanceId, fd);
      setText('');
      setGate('');
      setFile(null);
      bumpDataVersion();
      notify({
        type: 'warning',
        title: 'Dispute Filed',
        message: 'Prior conclusions preserved immutably; escalated to Official Review.',
      });
    } catch (err) {
      notify({
        type: 'error',
        title: 'Dispute Failed',
        message: err instanceof Error ? err.message : 'Error',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Dispute Resolution</h1>
          <p className="mt-1 text-xs text-[#94A6C8]">
            Challenge a premature or partial resolution with counter-evidence. Prior records are never erased.
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="glass-panel space-y-4 rounded-2xl p-6 lg:col-span-5">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#F4F7FC]">
            <MessageSquareWarning className="h-4 w-4 text-[#FF5B6E]" />
            File New Dispute
          </h2>
          <div>
            <label className="mb-1 block text-xs text-[#C6D3EA]">Target Complaint</label>
            <select
              value={grievanceId}
              onChange={(e) => setGrievanceId(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2.5 text-xs text-[#F4F7FC]"
            >
              {grievances
                .filter((g) => g.status !== 'CLOSED')
                .map((g) => (
                  <option key={g.id} value={g.id}>
                    #{g.id.slice(0, 8).toUpperCase()} — {g.title.slice(0, 36)}
                  </option>
                ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={side}
              onChange={(e) => setSide(e.target.value as SideOfRoad)}
              className="rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]"
            >
              {['SOUTH', 'NORTH', 'EAST', 'WEST', 'SIDE_A', 'SIDE_B', 'UNCERTAIN'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <input
              value={gate}
              onChange={(e) => setGate(e.target.value)}
              placeholder="Gate / landmark"
              className="rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]"
            />
          </div>
          <textarea
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Describe counter-evidence (e.g., opposite-side drain remains flooded)..."
            className="w-full rounded-xl border border-white/15 bg-[#080F1F] p-3 text-xs text-[#F4F7FC]"
          />
          <input
            type="file"
            accept="image/*,video/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-[#94A6C8]"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-rose-600 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Submit Counter-Evidence Dispute
          </button>
        </form>

        <div className="space-y-3 lg:col-span-7">
          <h2 className="font-display text-base font-semibold text-[#F4F7FC]">
            Your Dispute History ({disputes.length})
          </h2>
          {disputes.map((d) => (
            <div key={d.id} className="glass-panel rounded-2xl border border-[#FF5B6E]/25 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#FF8C9A]">#{d.id.slice(0, 8).toUpperCase()}</span>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-[#F4F7FC]">
                    {d.dispute_type.replace(/_/g, ' ')}
                  </span>
                  <span className="rounded bg-[#FFB547]/15 px-2 py-0.5 text-[#FFC973]">
                    {d.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <span className="text-[#94A6C8]">{formatDateTime(d.created_at)}</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#C6D3EA]">{d.summary}</p>
              <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px]">
                <span className="text-[#94A6C8]">Review request logged</span>
                <Link
                  to={`/citizen/complaints/${d.grievance_id}`}
                  className="font-semibold text-[#00D5FF] hover:underline"
                >
                  Open #{d.grievance_id.slice(0, 8).toUpperCase()}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
