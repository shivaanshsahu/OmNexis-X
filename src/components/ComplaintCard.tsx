import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Lock, MapPin, MessageSquareWarning, Building2, Clock } from 'lucide-react';
import { M3_SPRING_EXPRESSIVE } from '../animations/variants';
import type { Grievance } from '../types/contract';
import { DEPARTMENT_MAP, formatCategory } from '../utils/status';
import { formatRelativeTime } from '../utils/format';
import { StatusBadge } from './StatusBadge';
import { PriorityBadge } from './PriorityBadge';
import { ImageVerificationBadge } from './ImageVerificationBadge';

interface ComplaintCardProps {
  grievance: Grievance;
  detailsTo: string;
  trackTo?: string;
  audience?: 'citizen' | 'staff';
  highlighted?: boolean;
}

export function ComplaintCard({
  grievance,
  detailsTo,
  trackTo,
  audience = 'staff',
  highlighted = false,
}: ComplaintCardProps) {
  const dept = DEPARTMENT_MAP[grievance.department];
  const isCitizen = audience === 'citizen';
  const displayId = isCitizen ? `#${grievance.id.slice(0, 8).toUpperCase()}` : grievance.id;
  const ai = grievance.ai_analysis ?? {};
  const imgStatus =
    ai.image_verification_status ?? ai.image_verification?.status ?? null;
  const imgLabel =
    ai.image_verification_label ?? ai.image_verification?.label ?? null;
  const imgConf =
    typeof ai.image_verification?.confidence_score === 'number'
      ? ai.image_verification.confidence_score
      : null;
  const citizenSummary = ai.citizen_update || ai.summary || null;

  return (
    <motion.div
      whileHover={{ y: -4, scale: 1.008 }}
      whileTap={{ scale: 0.985 }}
      transition={M3_SPRING_EXPRESSIVE}
      className={`m3-glass m3-shape-morph group relative flex flex-col justify-between overflow-hidden rounded-[26px] p-5 transition-colors hover:rounded-[30px] ${
        highlighted
          ? 'border-[#FF5B6E]/60 shadow-[0_0_0_1px_rgba(255,91,110,0.35)]'
          : 'hover:border-[#00D5FF]/35'
      }`}
    >
      {/* Crisp top specular rim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/28 to-transparent"
      />
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-[#00D5FF]/25 bg-[#00D5FF]/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#4CE1FF]">
              {displayId}
            </span>
            {!isCitizen && grievance.official_lock && (
              <span
                title="Official decision lock active — requires human official sign-off to close"
                className="inline-flex items-center gap-1 rounded-full border border-[#FFB547]/35 bg-[#FFB547]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#FFD28A]"
              >
                <Lock className="h-2.5 w-2.5" /> LOCK
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {grievance.priority && <PriorityBadge priority={grievance.priority} />}
            <StatusBadge status={grievance.status} />
          </div>
        </div>

        <Link to={detailsTo} className="mt-3.5 block">
          <h3 className="font-display text-base font-semibold leading-snug text-[#F4F7FC] transition-colors group-hover:text-[#4CE1FF]">
            {grievance.title}
          </h3>
        </Link>

        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#A8B8D8]">
          {grievance.description}
        </p>

        {(highlighted || imgStatus) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {highlighted && (
              <span className="rounded-full border border-[#FF5B6E]/45 bg-[#FF5B6E]/18 px-2 py-0.5 font-mono text-[9px] font-bold text-[#FF99A6] uppercase">
                New Escalation
              </span>
            )}
            {imgStatus && (
              <ImageVerificationBadge
                status={imgStatus}
                label={imgLabel}
                confidenceScore={isCitizen ? null : imgConf}
                audience={isCitizen ? 'citizen' : 'staff'}
              />
            )}
          </div>
        )}

        {isCitizen && citizenSummary && (
          <div className="mt-3 rounded-xl border border-[#00D5FF]/22 bg-[#00D5FF]/8 px-3 py-2 text-[11px] leading-relaxed text-[#C6D3EA]">
            <span className="font-mono text-[9px] font-semibold text-[#4CE1FF] uppercase">
              Next Step ·{' '}
            </span>
            {citizenSummary}
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-[#C6D3EA]">
          <span className="inline-flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 text-[#A78BFA]" />
            {dept?.shortName ?? grievance.department}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#22D3B8]" />
            {grievance.gate_label || grievance.location_label || formatCategory(grievance.category)}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#94A6C8]">
            <Clock className="h-3.5 w-3.5" />
            {formatRelativeTime(grievance.updated_at)}
          </span>
        </div>

        {grievance.has_open_dispute && (
          <div className="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-[#FF5B6E]/35 bg-[#FF5B6E]/12 px-3 py-1 text-[11px] font-medium text-[#FF99A6]">
            <MessageSquareWarning className="h-3.5 w-3.5" />
            Open dispute under review
          </div>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/10 pt-3.5">
        <span className="text-[11px] font-medium text-[#94A6C8]">{formatCategory(grievance.category)}</span>
        <div className="flex items-center gap-2">
          {trackTo && (
            <Link
              to={trackTo}
              className="m3-glass-pill rounded-full border border-white/15 px-3 py-1.5 text-[11px] font-medium text-[#D6E1F5] transition hover:border-[#00D5FF]/45 hover:text-[#F4F7FC]"
            >
              Track
            </Link>
          )}
          <Link
            to={detailsTo}
            className="inline-flex items-center gap-1 rounded-full border border-[#3478F6]/40 bg-[#3478F6]/22 px-3.5 py-1.5 text-[11px] font-semibold text-[#8DB9FF] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.16)] transition hover:bg-[#3478F6]/38 hover:text-white"
          >
            Details
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </motion.div>
  );
}
