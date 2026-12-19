import { useState } from 'react';
import { ChevronDown, ChevronUp, MapPin, Compass, AlertTriangle, ImageOff } from 'lucide-react';
import type { EvidenceUpload } from '../types/contract';
import { apiClient } from '../services/api';
import { formatCoords, formatDateTime } from '../utils/format';
import { DemoDataBadge } from './DemoDataBadge';

const roleBadgeStyles: Record<string, string> = {
  RESIDENT_INITIAL: 'border-[#00D5FF]/40 bg-[#00D5FF]/15 text-[#4CE1FF]',
  DEPT_PROGRESS: 'border-[#3478F6]/40 bg-[#3478F6]/15 text-[#72A7FF]',
  DEPT_COMPLETION: 'border-[#22C98B]/40 bg-[#22C98B]/15 text-[#52DBA7]',
  RESIDENT_DISPUTE: 'border-[#FF5B6E]/45 bg-[#FF5B6E]/15 text-[#FF8C9A]',
  OFFICIAL_INSPECTION: 'border-[#FFB547]/40 bg-[#FFB547]/15 text-[#FFC973]',
};

export function EvidenceCompare({
  evidence,
  isDemoData,
}: {
  evidence: EvidenceUpload[];
  isDemoData: boolean;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (evidence.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#080F1F]/40 px-4 py-8 text-center">
        <ImageOff className="mb-2 h-6 w-6 text-[#94A6C8]" />
        <p className="text-xs font-medium text-[#C6D3EA]">No photo evidence uploaded yet.</p>
        <p className="mt-0.5 text-[11px] text-[#94A6C8]">
          Uploads from citizens, department crews, or official inspections appear here side-by-side.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {evidence.map((item) => {
        const imgSrc =
          item.preview_url ||
          (!isDemoData && !item.file_path.startsWith('demo://')
            ? apiClient.getEvidenceFileUrl(item.id)
            : undefined);
        const isOpen = expandedId === item.id;
        const analysis = item.ai_analysis_json ?? {};

        return (
          <div
            key={item.id}
            className="flex flex-col overflow-hidden rounded-xl border border-white/12 bg-[#080F1F]/65"
          >
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#101D35]">
              {imgSrc ? (
                <img
                  src={imgSrc}
                  alt={item.caption}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs text-[#94A6C8]">
                  Attachment: {item.file_path}
                </div>
              )}
              <span
                className={`absolute top-2.5 left-2.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold backdrop-blur-md ${
                  roleBadgeStyles[item.role] ?? 'border-white/20 bg-black/60 text-white'
                }`}
              >
                {item.role}
              </span>
              {isDemoData && (
                <DemoDataBadge label="DEMO" className="absolute top-2.5 right-2.5 backdrop-blur-md" />
              )}
            </div>

            <div className="flex flex-1 flex-col p-3.5">
              <p className="text-xs font-medium leading-relaxed text-[#F4F7FC]">{item.caption}</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5 font-mono text-[10px] text-[#94A6C8]">
                <span className="inline-flex items-center gap-1 rounded bg-white/5 px-1.5 py-0.5">
                  <Compass className="h-3 w-3 text-[#00D5FF]" />
                  {item.side_of_road}
                </span>
                {item.gate_label && (
                  <span className="inline-flex items-center gap-1 rounded bg-white/5 px-1.5 py-0.5 text-[#C6D3EA]">
                    {item.gate_label}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded bg-white/5 px-1.5 py-0.5">
                  <MapPin className="h-3 w-3 text-[#16D6B0]" />
                  {formatCoords(item.latitude, item.longitude)}
                </span>
              </div>

              <p className="mt-2 text-[11px] text-[#94A6C8]">
                By {item.uploader_name} · {formatDateTime(item.uploaded_at)}
              </p>

              {(item.raw_reasoning_excerpt || Object.keys(analysis).length > 0) && (
                <div className="mt-3 border-t border-white/10 pt-2.5">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : item.id)}
                    className="flex w-full items-center justify-between text-[11px] font-medium text-[#00D5FF] hover:text-[#4CE1FF]"
                  >
                    <span>
                      Analysis Details{' '}
                      {item.analysis_model_id ? `(${item.analysis_model_id})` : '(Pending Live Model)'}
                    </span>
                    {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>
                  {isOpen && (
                    <div className="mt-2 space-y-2 text-[11px]">
                      {item.raw_reasoning_excerpt && (
                        <div className="flex items-start gap-1.5 rounded-lg bg-[#FFB547]/10 p-2 text-[#FFE0A6]">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FFB547]" />
                          <span>{item.raw_reasoning_excerpt}</span>
                        </div>
                      )}
                      <pre className="max-h-40 overflow-auto rounded-lg bg-[#050A14] p-2 font-mono text-[10px] text-[#94A6C8]">
                        {JSON.stringify(analysis, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
