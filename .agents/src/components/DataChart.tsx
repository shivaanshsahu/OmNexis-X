import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../context/ThemeContext';
import { cn } from '../utils/cn';

interface ChartSeries {
  key: string;
  name: string;
  color: string;
}

interface DataChartProps {
  title: string;
  subtitle?: string;
  type: 'line' | 'area' | 'bar' | 'donut';
  data: Array<Record<string, unknown>>;
  xKey?: string;
  valueKey?: string;
  nameKey?: string;
  series?: ChartSeries[];
  height?: number;
  className?: string;
}

function GlassTooltip({
  active,
  payload,
  label,
  isDark,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number | string; color?: string }>;
  label?: string;
  isDark: boolean;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div
      className={cn(
        'rounded-2xl border px-3.5 py-2.5 text-xs shadow-xl backdrop-blur-md',
        isDark
          ? 'border-white/15 bg-[#0F1B33]/95 text-[#F4F7FC]'
          : 'border-slate-200 bg-white/95 text-slate-900',
      )}
    >
      {label && (
        <p
          className={cn(
            'mb-1.5 font-mono text-[10px] font-semibold',
            isDark ? 'text-slate-400' : 'text-slate-500',
          )}
        >
          {label}
        </p>
      )}
      <div className="space-y-1.5">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span
              className={cn(
                'flex items-center gap-1.5',
                isDark ? 'text-slate-200' : 'text-slate-600',
              )}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color ?? '#1D4ED8' }}
              />
              {entry.name}
            </span>
            <span
              className={cn(
                'font-mono font-semibold',
                isDark ? 'text-white' : 'text-slate-900',
              )}
            >
              {entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DataChart({
  title,
  subtitle,
  type,
  data,
  xKey = 'name',
  valueKey = 'value',
  nameKey = 'name',
  series = [],
  height = 260,
  className,
}: DataChartProps) {
  const { isDark } = useTheme();
  const gridStroke = isDark ? 'rgba(148,166,200,0.12)' : 'rgba(100,116,139,0.18)';
  const tickColor = isDark ? '#94A6C8' : '#475569';
  const legendColor = isDark ? '#C6D3EA' : '#334155';
  const pieStroke = isDark ? 'rgba(8,15,31,0.85)' : '#FFFFFF';
  const cursorFill = isDark ? 'rgba(59,130,246,0.1)' : 'rgba(29,78,216,0.07)';

  return (
    <div className={cn('m3-glass relative overflow-hidden rounded-[24px] p-5 sm:p-6', className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-[var(--ink-primary)]">{title}</h3>
          {subtitle && (
            <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{subtitle}</p>
          )}
        </div>
      </div>

      <div style={{ width: '100%', height: type === 'donut' ? Math.max(height - 56, 180) : height }}>
        <ResponsiveContainer width="100%" height="100%">
          {type === 'line' ? (
            <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis dataKey={xKey} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip content={<GlassTooltip isDark={isDark} />} />
              <Legend wrapperStyle={{ fontSize: 11, color: legendColor }} />
              {series.map((s) => (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.name}
                  stroke={s.color}
                  strokeWidth={2.2}
                  dot={{ r: 3, fill: s.color, strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              ))}
            </LineChart>
          ) : type === 'area' ? (
            <AreaChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <defs>
                {series.map((s) => (
                  <linearGradient key={s.key} id={`grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={s.color} stopOpacity={isDark ? 0.32 : 0.22} />
                    <stop offset="95%" stopColor={s.color} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis dataKey={xKey} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip content={<GlassTooltip isDark={isDark} />} />
              <Legend wrapperStyle={{ fontSize: 11, color: legendColor }} />
              {series.map((s) => (
                <Area
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.name}
                  stroke={s.color}
                  strokeWidth={2}
                  fill={`url(#grad-${s.key})`}
                />
              ))}
            </AreaChart>
          ) : type === 'bar' ? (
            <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis dataKey={xKey} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip content={<GlassTooltip isDark={isDark} />} cursor={{ fill: cursorFill }} />
              {series.length > 0 ? (
                <>
                  <Legend wrapperStyle={{ fontSize: 11, color: legendColor }} />
                  {series.map((s) => (
                    <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[10, 10, 2, 2]} maxBarSize={36} />
                  ))}
                </>
              ) : (
                <Bar dataKey={valueKey} name="Count" radius={[10, 10, 2, 2]} maxBarSize={42}>
                  {data.map((entry, idx) => (
                    <Cell key={idx} fill={String(entry.color ?? '#1D4ED8')} />
                  ))}
                </Bar>
              )}
            </BarChart>
          ) : (
            <PieChart>
              <Pie
                data={data}
                dataKey={valueKey}
                nameKey={nameKey}
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={80}
                paddingAngle={4}
                cornerRadius={6}
                stroke={pieStroke}
                strokeWidth={2}
              >
                {data.map((entry, idx) => (
                  <Cell key={idx} fill={String(entry.color ?? '#1D4ED8')} />
                ))}
              </Pie>
              <Tooltip content={<GlassTooltip isDark={isDark} />} />
            </PieChart>
          )}
        </ResponsiveContainer>
      </div>

      {type === 'donut' && data.length > 0 && (
        <ul className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-2 border-t border-[var(--border-subtle)] pt-3">
          {data.map((entry, idx) => {
            const label = String(entry[nameKey] ?? entry.name ?? `Item ${idx + 1}`);
            const val = entry[valueKey];
            const color = String(entry.color ?? '#1D4ED8');
            return (
              <li
                key={`${label}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2.5 py-0.5 text-[11px] text-[var(--ink-secondary)]"
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <span>{label}</span>
                {val !== undefined && val !== null && (
                  <span className="font-mono text-[10px] font-semibold text-[var(--ink-primary)]">
                    {String(val)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
