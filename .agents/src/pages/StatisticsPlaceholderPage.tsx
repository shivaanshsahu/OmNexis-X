import { Link } from 'react-router-dom';
import { ArrowLeft, BarChart3, Clock } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { cn } from '../utils/cn';

interface StatisticsPlaceholderPageProps {
  scope: 'department' | 'admin';
}

export function StatisticsPlaceholderPage({ scope }: StatisticsPlaceholderPageProps) {
  const { isDark } = useTheme();
  const isAdmin = scope === 'admin';
  const backPath = isAdmin ? '/admin/complaints' : '/department/complaints';
  const backLabel = isAdmin ? 'Back to All Complaints' : 'Back to Assigned Queue';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-semibold tracking-wider uppercase',
              isDark
                ? 'border-sky-400/35 bg-sky-500/15 text-sky-300'
                : 'border-blue-200 bg-blue-50 text-blue-700',
            )}
          >
            <Clock className="h-3 w-3" />
            Reserved · Coming Soon
          </span>
          <h1
            className={cn(
              'mt-3 font-display text-3xl font-bold',
              isDark ? 'text-[#F4F7FC]' : 'text-slate-900',
            )}
          >
            {isAdmin ? 'Platform Statistics' : 'Department Statistics'}
          </h1>
          <p
            className={cn(
              'mt-1.5 text-sm leading-relaxed',
              isDark ? 'text-[#94A6C8]' : 'text-slate-600',
            )}
          >
            This navigation slot is reserved for the upcoming live statistics dashboard. Role-based
            access for Officers and Administrators is active; charts and breakdowns will be added in
            the next stage without changing access rules.
          </p>
        </div>
      </div>

      <div className="m3-glass rounded-[28px] p-8 text-center">
        <div
          className={cn(
            'mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border',
            isDark
              ? 'border-sky-400/30 bg-sky-500/12 text-sky-300'
              : 'border-blue-200 bg-blue-50 text-blue-700',
          )}
        >
          <BarChart3 className="h-7 w-7" />
        </div>
        <h2
          className={cn(
            'mt-4 font-display text-lg font-semibold',
            isDark ? 'text-[#F4F7FC]' : 'text-slate-900',
          )}
        >
          No statistics displayed yet
        </h2>
        <p
          className={cn(
            'mx-auto mt-1.5 max-w-md text-xs leading-relaxed',
            isDark ? 'text-[#94A6C8]' : 'text-slate-600',
          )}
        >
          Live PostgreSQL aggregations, department response times, and resolution trends will appear
          here once Stage 2 is built. Regular users and logged-out visitors cannot access this page.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to={backPath}
            className="btn-gradient-primary inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
