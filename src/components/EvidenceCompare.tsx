import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  MapPin,
  Compass,
  AlertTriangle,
  ImageOff,
  Film,
  ExternalLink,
} from 'lucide-react';
import type { EvidenceUpload } from '../types/contract';
import { apiClient } from '../services/api';
import { formatCoords, formatDateTime } from '../utils/format';
import { ImageVerificationBadge } from './ImageVerificationBadge';

const roleBadgeStyles: Record<string, string> = {
  RESIDENT_INITIAL: 'border-[#0284C7]/35 bg-[#0284C7]/12 text-[#0369A1] dark:border-[#00D5FF]/40 dark:bg-[#00D5FF]/15 dark:text-[#4CE1FF]',
  DEPT_PROGRESS: 'border-[#1D4ED8]/35 bg-[#1D4ED8]/12 text-[#1D4ED8] dark:border-[#3478F6]/40 dark:bg-[#3478F6]/15 dark:text-[#72A7FF]',
  DEPT_COMPLETION: 'border-[#059669]/35 bg-[#059669]/12 text-[#047857] dark:border-[#22C98B]/40 dark:bg-[#22C98B]/15 dark:text-[#52DBA7]',
  RESIDENT_DISPUTE: 'border-[#DC2626]/35 bg-[#DC2626]/12 text-[#B91C1C] dark:border-[#FF5B6E]/45 dark:bg-[#FF5B6E]/15 dark:text-[#FF8C9A]',
  OFFICIAL_INSPECTION: 'border-[#D97706]/35 bg-[#D97706]/12 text-[#B45309] dark:border-[#FFB547]/40 dark:bg-[#FFB547]/15 dark:text-[#FFC973]',
};

const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|mkv)(\?|$)/i;

function resolveEvidenceUrl(item: EvidenceUpload): string | undefined {
  if (item.storage_url && /^https?:\/\//i.test(item.storage_url)) {
    return item.storage_url;
  }
  if (item.preview_url) {
    return item.preview_url;
  }
  if (item.file_path && /^https?:\/\//i.test(item.file_path)) {
    return item.file_path;
  }
  if (item.id) {
    return apiClient.getEvidenceFileUrl(item.id);
  }
  return undefined;
}

function isVideoEvidence(item: EvidenceUpload, resolvedUrl?: string): boolean {
  const mime = (item.media_type ?? item.mime_type ?? '').toLowerCase();
  if (mime.startsWith('video/')) return true;
  if (item.file_path && VIDEO_EXT_RE.test(item.file_path)) return true;
  if (resolvedUrl && VIDEO_EXT_RE.test(resolvedUrl)) return true;
  return false;
}

const FRIENDLY_ROLE_LABELS: Record<string, string> = {
  RESIDENT_INITIAL: 'Your Report',
  DEPT_PROGRESS: 'Crew Update',
  DEPT_COMPLETION: 'Completion Photo',
  RESIDENT_DISPUTE: 'Dispute Photo',
  OFFICIAL_INSPECTION: 'Official Review',
};

export function EvidenceCompare({
  evidence,
  showAnalysisDetails = true,
}: {
  evidence: EvidenceUpload[];
  showAnalysisDetails?: boolean;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (evidence.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-muted)] px-4 py-8 text-center">
        <ImageOff className="mb-2 h-6 w-6 text-[var(--ink-muted)]" />
        <p className="text-xs font-medium text-[var(--ink-secondary)]">
          No photo or video evidence uploaded yet.
        </p>
        <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
          Uploads from residents, department crews, or official inspections appear here side-by-side.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {evidence.map((item) => {
        const resolvedUrl = resolveEvidenceUrl(item);
        const video = isVideoEvidence(item, resolvedUrl);
        const isOpen = expandedId === item.id;
        const analysis = item.ai_analysis_json ?? {};

        return (
          <div
            key={item.id}
            className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm"
          >
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-950">
              {resolvedUrl ? (
                video ? (
                  <video
                    controls
                    preload="metadata"
                    className="h-full w-full bg-black/90 object-contain"
                    src={resolvedUrl}
                  />
                ) : (
                  <img
                    src={resolvedUrl}
                    alt={item.caption}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                )
              ) : (
                <div className="flex h-full w-full items-center justify-center px-3 text-center text-xs text-slate-300">
                  Attachment: {item.file_path}
                </div>
              )}
              <span
                className={`pointer-events-none absolute top-2.5 left-2.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold backdrop-blur-md ${
                  roleBadgeStyles[item.role] ?? 'border-white/25 bg-slate-950/75 text-white'
                }`}
              >
                {showAnalysisDetails ? item.role : FRIENDLY_ROLE_LABELS[item.role] ?? 'Attachment'}
              </span>
              {video && (
                <span className="pointer-events-none absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full border border-white/20 bg-slate-950/75 px-2 py-0.5 font-mono text-[10px] font-semibold text-white backdrop-blur-md">
                  <Film className="h-3 w-3" /> VIDEO
                </span>
              )}
            </div>

            <div className="flex flex-1 flex-col p-3.5">
              {showAnalysisDetails &&
                typeof analysis.authenticity_status === 'string' && (
                  <div className="mb-2.5 space-y-1.5">
                    <ImageVerificationBadge
                      status={analysis.authenticity_status}
                      label={
                        typeof analysis.authenticity_label === 'string'
                          ? analysis.authenticity_label
                          : undefined
                      }
                      confidenceScore={
                        typeof analysis.confidence_score === 'number'
                          ? analysis.confidence_score
                          : undefined
                      }
                      audience="staff"
                    />
                    {typeof analysis.match_note === 'string' && (
                      <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
                        {analysis.match_note}
                      </p>
                    )}
                  </div>
                )}
              <p className="text-xs font-medium leading-relaxed text-[var(--ink-primary)]">
                {item.caption}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5 font-mono text-[10px] text-[var(--ink-muted)]">
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2 py-0.5">
                  <Compass className="h-3 w-3 text-[#1D4ED8] dark:text-[#38BDF8]" />
                  {item.side_of_road}
                </span>
                {item.gate_label && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2 py-0.5 text-[var(--ink-secondary)]">
                    {item.gate_label}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2 py-0.5">
                  <MapPin className="h-3 w-3 text-[#0F766E] dark:text-[#16D6B0]" />
                  {formatCoords(item.latitude, item.longitude)}
                </span>
              </div>

              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                <span className="truncate">
                  By {item.uploader_name} · {formatDateTime(item.uploaded_at)}
                </span>
                {item.storage_url && (
                  <a
                    href={item.storage_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 font-medium text-[#1D4ED8] hover:underline dark:text-[#38BDF8]"
                  >
                    Cloud <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              {showAnalysisDetails && (item.raw_reasoning_excerpt || Object.keys(analysis).length > 0) && (
                <div className="mt-3 border-t border-[var(--border-subtle)] pt-2.5">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : item.id)}
                    className="flex w-full items-center justify-between text-[11px] font-medium text-[#1D4ED8] hover:underline dark:text-[#4CE1FF]"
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
                        <div className="flex items-start gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2 text-amber-900 dark:text-amber-200">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                          <span>{item.raw_reasoning_excerpt}</span>
                        </div>
                      )}
                      <pre className="max-h-40 overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-2.5 font-mono text-[10px] text-[var(--ink-secondary)]">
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
