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
import { DemoDataBadge } from './DemoDataBadge';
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
  isDemoData?: boolean;
  className?: string;
}

function GlassTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number | string; color?: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="m3-glass-elevated rounded-[18px] border border-white/18 px-4 py-3 text-xs shadow-2xl">
      {label && <p className="mb-1.5 font-mono text-[10px] font-semibold text-[#A8B8D8]">{label}</p>}
      <div className="space-y-1.5">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[#D6E1F5]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color ?? '#00D5FF' }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-[#F4F7FC]">{entry.value}</span>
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
  isDemoData = false,
  className,
}: DataChartProps) {
  return (
    <div className={cn('m3-glass relative overflow-hidden rounded-[26px] p-5 sm:p-6', className)}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
      />
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-[#F4F7FC]">{title}</h3>
          {subtitle && <p className="mt-0.5 text-[11px] text-[#A8B8D8]">{subtitle}</p>}
        </div>
        {isDemoData && <DemoDataBadge />}
      </div>

      <div style={{ width: '100%', height: type === 'donut' ? Math.max(height - 56, 180) : height }}>
        <ResponsiveContainer width="100%" height="100%">
          {type === 'line' ? (
            <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,166,200,0.1)" vertical={false} />
              <XAxis dataKey={xKey} tick={{ fill: '#94A6C8', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#94A6C8', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip content={<GlassTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11, color: '#C6D3EA' }} />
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
                    <stop offset="5%" stopColor={s.color} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={s.color} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,166,200,0.1)" vertical={false} />
              <XAxis dataKey={xKey} tick={{ fill: '#94A6C8', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#94A6C8', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip content={<GlassTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11, color: '#C6D3EA' }} />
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
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,166,200,0.1)" vertical={false} />
              <XAxis dataKey={xKey} tick={{ fill: '#94A6C8', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#94A6C8', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip content={<GlassTooltip />} cursor={{ fill: 'rgba(52,120,246,0.08)' }} />
              {series.length > 0 ? (
                <>
                  <Legend wrapperStyle={{ fontSize: 11, color: '#C6D3EA' }} />
                  {series.map((s) => (
                    <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[10, 10, 2, 2]} maxBarSize={36} />
                  ))}
                </>
              ) : (
                <Bar dataKey={valueKey} name="Count" radius={[10, 10, 2, 2]} maxBarSize={42}>
                  {data.map((entry, idx) => (
                    <Cell key={idx} fill={String(entry.color ?? '#3478F6')} />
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
                stroke="rgba(8,15,31,0.8)"
                strokeWidth={2}
              >
                {data.map((entry, idx) => (
                  <Cell key={idx} fill={String(entry.color ?? '#00D5FF')} />
                ))}
              </Pie>
              <Tooltip content={<GlassTooltip />} />
            </PieChart>
          )}
        </ResponsiveContainer>
      </div>

      {type === 'donut' && data.length > 0 && (
        <ul className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 border-t border-white/8 pt-3">
          {data.map((entry, idx) => {
            const label = String(entry[nameKey] ?? entry.name ?? `Item ${idx + 1}`);
            const val = entry[valueKey];
            const color = String(entry.color ?? '#00D5FF');
            return (
              <li
                key={`${label}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-[#D6E1F5]"
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <span>{label}</span>
                {val !== undefined && val !== null && (
                  <span className="font-mono text-[10px] font-semibold text-[#F4F7FC]">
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
