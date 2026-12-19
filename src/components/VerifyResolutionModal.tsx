import { useEffect, useState } from 'react';
import { Loader2, ShieldCheck, Trash2, UploadCloud } from 'lucide-react';
import type { Grievance, SideOfRoad } from '../types/contract';
import { compressImageFile, formatByteSize } from '../utils/imageCompression';
import { validateMediaFile } from '../utils/mediaValidation';
import { Modal } from './Modal';

interface VerifyResolutionModalProps {
  open: boolean;
  onClose: () => void;
  grievance: Grievance;
  officialId: string;
  onSubmit: (formData: FormData) => Promise<void>;
  busy?: boolean;
}

export function VerifyResolutionModal({
  open,
  onClose,
  grievance,
  officialId,
  onSubmit,
  busy = false,
}: VerifyResolutionModalProps) {
  const [note, setNote] = useState('');
  const [side, setSide] = useState<SideOfRoad>(
    grievance.side_of_road === 'UNCERTAIN' ? 'NORTH' : grievance.side_of_road,
  );
  const [gate, setGate] = useState(grievance.gate_label ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [compressMeta, setCompressMeta] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSide(grievance.side_of_road === 'UNCERTAIN' ? 'NORTH' : grievance.side_of_road);
    setGate(grievance.gate_label ?? '');
  }, [open, grievance.side_of_road, grievance.gate_label]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleFileChange = async (picked: File | null) => {
    setFileError(null);
    setCompressMeta(null);
    if (!picked) {
      setFile(null);
      return;
    }
    const check = validateMediaFile(picked);
    if (check.error && check.kind === 'video') {
      setFileError(check.error);
      return;
    }
    if (check.kind === 'image') {
      const comp = await compressImageFile(picked, 1024, 0.78);
      setFile(comp.file);
      setCompressMeta(
        comp.wasCompressed
          ? `${formatByteSize(comp.originalBytes)} → ${formatByteSize(comp.compressedBytes)}`
          : formatByteSize(comp.compressedBytes),
      );
      return;
    }
    setFile(picked);
    setCompressMeta(formatByteSize(picked.size));
  };

  const handleConfirm = async () => {
    if (!note.trim()) return;
    const fd = new FormData();
    fd.append('official_id', officialId);
    fd.append('note', note.trim());
    fd.append('side_of_road', side);
    fd.append('gate_label', gate.trim());
    if (file) {
      const isVid =
        file.type?.startsWith('video/') || /\.(mp4|webm|mov|m4v|mkv)$/i.test(file.name);
      fd.append(isVid ? 'video' : 'photo', file);
    }
    await onSubmit(fd);
    setNote('');
    setFile(null);
    setCompressMeta(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Verify Resolution with AI"
      subtitle="Runs the Vision Verification Agent on your note and optional proof photo. Moves to Pending Verification — Official Approval lock stays active."
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="m3-glass-pill px-4 py-2 text-xs text-[#C6D3EA]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || !note.trim()}
            onClick={() => void handleConfirm()}
            className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
            Run AI Verification
          </button>
        </>
      }
    >
      <div className="space-y-3.5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#C6D3EA]">Road Side</label>
            <select
              value={side}
              onChange={(e) => setSide(e.target.value as SideOfRoad)}
              className="w-full rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]"
            >
              {['NORTH', 'SOUTH', 'EAST', 'WEST', 'SIDE_A', 'SIDE_B', 'UNCERTAIN'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#C6D3EA]">Gate / Landmark</label>
            <input
              value={gate}
              onChange={(e) => setGate(e.target.value)}
              placeholder="e.g., North Gate Drain A"
              className="w-full rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-[#C6D3EA]">
            Resolution Note *
          </label>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Describe work completed at this location before official sign-off..."
            className="w-full rounded-xl border border-white/15 bg-[#080F1F] p-3 text-sm text-[#F4F7FC] outline-none focus:border-[#00D5FF]"
          />
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#22C98B]/40 bg-[#080F1F]/65 px-4 py-5 text-center transition hover:bg-[#22C98B]/10">
          <UploadCloud className="mb-1.5 h-5 w-5 text-[#22C98B]" />
          <span className="text-xs font-semibold text-[#F4F7FC]">
            {file ? file.name : 'Attach Proof Photo (optional, auto-compressed ≤ 1 MB)'}
          </span>
          <span className="mt-0.5 text-[11px] text-[#94A6C8]">
            JPG, PNG, or WebP resized cleanly on your device
          </span>
          <input
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={(e) => {
              void handleFileChange(e.target.files?.[0] ?? null);
              e.target.value = '';
            }}
          />
        </label>

        {fileError && (
          <p className="rounded-xl border border-[#FF5B6E]/35 bg-[#FF5B6E]/10 px-3 py-2 text-xs text-[#FF8C9A]">
            {fileError}
          </p>
        )}

        {previewUrl && file && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080F1F]/70 p-2.5">
            <div className="flex min-w-0 items-center gap-3">
              {file.type?.startsWith('image/') ? (
                <img
                  src={previewUrl}
                  alt="Proof preview"
                  className="h-12 w-12 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-white/10 font-mono text-[9px] text-[#C6D3EA]">
                  VIDEO
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#F4F7FC]">{file.name}</p>
                {compressMeta && (
                  <p className="font-mono text-[10px] text-[#52DBA7]">{compressMeta}</p>
                )}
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
      </div>
    </Modal>
  );
}
