import { AlertTriangle, CheckCircle2, HelpCircle, ImageOff, ShieldAlert } from 'lucide-react';
import { cn } from '../utils/cn';

interface ImageVerificationBadgeProps {
  status?: string | null;
  label?: string | null;
  confidenceScore?: number | null;
  audience?: 'citizen' | 'staff';
  className?: string;
}

const STYLE_MAP: Record<
  string,
  { fallbackLabel: string; citizenLabel: string; classes: string; icon: typeof CheckCircle2 }
> = {
  LIKELY_GENUINE: {
    fallbackLabel: 'Likely Genuine',
    citizenLabel: 'Photo Verified',
    classes: 'border-[#22C98B]/40 bg-[#22C98B]/14 text-[#52DBA7]',
    icon: CheckCircle2,
  },
  SUSPICIOUS: {
    fallbackLabel: 'Suspicious',
    citizenLabel: 'Needs Review',
    classes: 'border-[#FF5B6E]/45 bg-[#FF5B6E]/15 text-[#FF8C9A]',
    icon: ShieldAlert,
  },
  IRRELEVANT: {
    fallbackLabel: 'Irrelevant',
    citizenLabel: 'Unclear Match',
    classes: 'border-[#FFB547]/45 bg-[#FFB547]/15 text-[#FFC973]',
    icon: AlertTriangle,
  },
  UNCERTAIN: {
    fallbackLabel: 'Uncertain',
    citizenLabel: 'Pending Review',
    classes: 'border-[#855BFF]/40 bg-[#855BFF]/14 text-[#B9A2FF]',
    icon: HelpCircle,
  },
  NO_PHOTO: {
    fallbackLabel: 'No Photo',
    citizenLabel: 'No Photo',
    classes: 'border-white/15 bg-white/5 text-[#94A6C8]',
    icon: ImageOff,
  },
};

export function normalizeImageStatusKey(status?: string | null): string {
  const raw = String(status || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  if (!raw) return 'UNCERTAIN';
  if (raw.includes('GENUINE') || raw === 'AUTHENTIC' || raw === 'VERIFIED') return 'LIKELY_GENUINE';
  if (raw.includes('SUSPIC')) return 'SUSPICIOUS';
  if (raw.includes('IRRELEV') || raw.includes('UNRELATED')) return 'IRRELEVANT';
  if (raw.includes('NO_PHOTO')) return 'NO_PHOTO';
  return 'UNCERTAIN';
}

export function ImageVerificationBadge({
  status,
  label,
  confidenceScore,
  audience = 'staff',
  className,
}: ImageVerificationBadgeProps) {
  const key = normalizeImageStatusKey(status);
  const meta = STYLE_MAP[key] ?? STYLE_MAP.UNCERTAIN;
  const Icon = meta.icon;
  const displayLabel =
    audience === 'citizen'
      ? meta.citizenLabel
      : label?.trim() || meta.fallbackLabel;
  const showConf =
    audience === 'staff' &&
    typeof confidenceScore === 'number' &&
    Number.isFinite(confidenceScore) &&
    key !== 'NO_PHOTO';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide whitespace-nowrap',
        meta.classes,
        className,
      )}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{displayLabel}</span>
      {showConf && <span>· {Math.round(confidenceScore * 100)}%</span>}
    </span>
  );
}
