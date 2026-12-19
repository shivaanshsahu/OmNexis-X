import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { CountUpNumber } from '../animations/CountUpNumber';
import { M3_SPRING_EXPRESSIVE } from '../animations/variants';
import { cn } from '../utils/cn';

interface StatCardProps {
  label: string;
  value: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  delta?: string;
  deltaPositive?: boolean;
  subtitle?: string;
  icon: ReactNode;
  accent?: string;
  sparkline?: number[];
  onClick?: () => void;
  className?: string;
}

export function StatCard({
  label,
  value,
  suffix = '',
  prefix = '',
  decimals = 0,
  delta,
  deltaPositive = true,
  subtitle,
  icon,
  accent = '#00D5FF',
  sparkline,
  onClick,
  className,
}: StatCardProps) {
  const maxSpark = sparkline ? Math.max(...sparkline, 1) : 1;
  const points = sparkline
    ? sparkline
        .map((v, i) => {
          const x = (i / Math.max(sparkline.length - 1, 1)) * 100;
          const y = 26 - (v / maxSpark) * 22;
          return `${x},${y}`;
        })
        .join(' ')
    : '';

  return (
    <motion.div
      whileHover={{ y: -4, scale: 1.01 }}
      whileTap={{ scale: 0.985 }}
      transition={M3_SPRING_EXPRESSIVE}
      onClick={onClick}
      className={cn(
        'm3-glass m3-shape-morph group relative overflow-hidden rounded-[26px] p-5 transition-colors hover:border-white/25 hover:rounded-[30px]',
        onClick && 'cursor-pointer',
        className,
      )}
    >
      {/* Top specular glass highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent"
      />
      {/* Top accent line */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] opacity-80 transition-opacity group-hover:opacity-100"
        style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }}
      />
      {/* Subtle radial corner glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full opacity-22 blur-2xl transition-opacity group-hover:opacity-38"
        style={{ background: accent }}
      />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-[var(--ink-muted)]">{label}</p>
          <div className="mt-2 font-display text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
            <CountUpNumber value={value} decimals={decimals} prefix={prefix} suffix={suffix} />
          </div>
        </div>
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-subtle)] transition-transform duration-300 group-hover:scale-105"
          style={{ backgroundColor: `${accent}18`, color: accent }}
        >
          {icon}
        </div>
      </div>

      <div className="mt-3.5 flex items-end justify-between gap-2">
        <div className="min-w-0">
          {delta && (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                deltaPositive
                  ? 'border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-[#52DBA7]'
                  : 'border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-[#FF8C9A]',
              )}
            >
              {deltaPositive ? (
                <ArrowUpRight className="h-3.5 w-3.5" />
              ) : (
                <ArrowDownRight className="h-3.5 w-3.5" />
              )}
              {delta}
            </span>
          )}
          {subtitle && <p className="mt-1 truncate text-[11px] text-[var(--ink-muted)]">{subtitle}</p>}
        </div>

        {sparkline && sparkline.length > 1 && (
          <svg viewBox="0 0 100 30" className="h-7 w-20 shrink-0 overflow-visible" aria-hidden="true">
            <polyline
              fill="none"
              stroke={accent}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={points}
              opacity="0.9"
            />
          </svg>
        )}
      </div>
    </motion.div>
  );
}
