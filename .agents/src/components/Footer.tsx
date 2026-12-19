import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BrandLogo } from './BrandLogo';
import { cn } from '../utils/cn';

export function Footer() {
  const { isDark } = useTheme();
  const { session } = useAuth();
  const isStaff = session?.role === 'DEPARTMENT_OFFICIAL' || session?.role === 'ADMINISTRATOR';
  const dashboardHref = session
    ? session.role === 'CITIZEN'
      ? '/citizen'
      : session.role === 'DEPARTMENT_OFFICIAL'
        ? '/department'
        : '/admin'
    : '/login';

  return (
    <footer
      className={cn(
        'relative z-10 border-t transition-colors duration-200',
        isDark
          ? 'border-white/10 bg-[#0A1324]'
          : 'border-slate-200 bg-white',
      )}
    >
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <BrandLogo />
            <p
              className={cn(
                'mt-4 max-w-md text-xs leading-relaxed',
                isDark ? 'text-[#9EB0CE]' : 'text-slate-600',
              )}
            >
              CIVIX AI — Autonomous Civic Operations &amp; Verification Platform. Multi-agent triage,
              geospatial deduplication, photo and video evidence workflows, and auditable municipal
              governance with mandatory human approval.
            </p>
            <div
              className={cn(
                'mt-5 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium',
                isDark
                  ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700',
              )}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              Authorised Official Approval Enforced
            </div>
          </div>

          <div>
            <h4
              className={cn(
                'font-display text-xs font-semibold tracking-wider uppercase',
                isDark ? 'text-[#F4F7FC]' : 'text-slate-900',
              )}
            >
              Platform
            </h4>
            <ul
              className={cn(
                'mt-3 space-y-2 text-xs',
                isDark ? 'text-[#9EB0CE]' : 'text-slate-600',
              )}
            >
              <li>
                <Link to="/" className={cn('transition-colors', isDark ? 'hover:text-white' : 'hover:text-blue-700')}>
                  Home
                </Link>
              </li>
              <li>
                <Link to="/about" className={cn('transition-colors', isDark ? 'hover:text-white' : 'hover:text-blue-700')}>
                  About CIVIX AI
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className={cn('transition-colors', isDark ? 'hover:text-white' : 'hover:text-blue-700')}>
                  How It Works
                </Link>
              </li>
              {isStaff && (
                <li>
                  <Link to="/architecture" className={cn('transition-colors', isDark ? 'hover:text-white' : 'hover:text-blue-700')}>
                    AI Agent Architecture
                  </Link>
                </li>
              )}
            </ul>
          </div>

          <div>
            <h4
              className={cn(
                'font-display text-xs font-semibold tracking-wider uppercase',
                isDark ? 'text-[#F4F7FC]' : 'text-slate-900',
              )}
            >
              Access
            </h4>
            <ul
              className={cn(
                'mt-3 space-y-2 text-xs',
                isDark ? 'text-[#9EB0CE]' : 'text-slate-600',
              )}
            >
              {session ? (
                <li>
                  <Link to={dashboardHref} className={cn('transition-colors', isDark ? 'hover:text-white' : 'hover:text-blue-700')}>
                    Open My Dashboard
                  </Link>
                </li>
              ) : (
                <li>
                  <Link to="/login" className={cn('transition-colors', isDark ? 'hover:text-white' : 'hover:text-blue-700')}>
                    Sign In with Email
                  </Link>
                </li>
              )}
              {isStaff && (
                <li>
                  <Link to="/architecture" className={cn('transition-colors', isDark ? 'hover:text-white' : 'hover:text-blue-700')}>
                    System Architecture
                  </Link>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div
          className={cn(
            'mt-10 flex flex-wrap items-center justify-between gap-3 border-t pt-6 text-[11px]',
            isDark
              ? 'border-white/10 text-[#8DA0BF]'
              : 'border-slate-200 text-slate-500',
          )}
        >
          <p>&copy; {new Date().getFullYear()} CIVIX AI. All rights reserved.</p>
          {isStaff && (
            <p
              className={cn(
                'rounded-full border px-3 py-1 font-mono text-[10px]',
                isDark
                  ? 'border-white/10 bg-white/[0.03] text-[#9EB0CE]'
                  : 'border-slate-200 bg-slate-50 text-slate-600',
              )}
            >
              Live API telemetry via /api/health
            </p>
          )}
        </div>
      </div>
    </footer>
  );
}
