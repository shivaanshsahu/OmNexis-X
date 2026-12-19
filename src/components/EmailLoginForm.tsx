import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Building2, Loader2, Mail, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDataSource } from '../context/DataSourceContext';
import { useTheme } from '../context/ThemeContext';
import type { ApiUser } from '../types/ui';
import { M3_SPRING_EXPRESSIVE } from '../animations/variants';
import { cn } from '../utils/cn';

const ROLE_OPTIONS: Array<{
  value: ApiUser['role'];
  label: string;
  description: string;
}> = [
  { value: 'CITIZEN', label: 'Regular User (Citizen)', description: 'Submit & track only your own complaints' },
  {
    value: 'DEPARTMENT_OFFICIAL',
    label: 'Officer / Staff',
    description: 'Manage queue, review AI analysis & update status',
  },
  {
    value: 'ADMINISTRATOR',
    label: 'Administrator',
    description: 'Full visibility, user/role overview & official closure sign-off',
  },
];

interface EmailLoginFormProps {
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

export function EmailLoginForm({
  title = 'Sign In with Email',
  subtitle = 'Enter your email address and select a role to continue — no passwords or OTP required.',
  compact = false,
}: EmailLoginFormProps) {
  const { login } = useAuth();
  const { health } = useDataSource();
  const { notify } = useToast();
  const { isDark } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<ApiUser['role']>('CITIZEN');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  const from = (location.state as { from?: string } | null)?.from;

  const routeAfterAuth = (selectedRole: ApiUser['role']) => {
    const defaultHome =
      selectedRole === 'CITIZEN'
        ? '/citizen'
        : selectedRole === 'DEPARTMENT_OFFICIAL'
          ? '/department'
          : '/admin';
    const isStaff = selectedRole === 'DEPARTMENT_OFFICIAL' || selectedRole === 'ADMINISTRATOR';
    const target =
      from &&
      from !== '/' &&
      from !== '/login' &&
      from !== '/register' &&
      (from.startsWith(defaultHome) || (from === '/architecture' && isStaff))
        ? from
        : defaultHome;
    navigate(target, { replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setError('Please enter a valid email address.');
      return;
    }
    submittingRef.current = true;
    setError(null);
    setSubmitting(true);
    try {
      const session = await login(cleaned, role, displayName.trim() || undefined);
      notify({
        type: 'success',
        title: `Welcome, ${session.name}`,
        message: `Signed in as ${
          session.role === 'CITIZEN'
            ? 'Citizen'
            : session.role === 'DEPARTMENT_OFFICIAL'
              ? 'Officer'
              : 'Administrator'
        }.`,
      });
      routeAfterAuth(session.role);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in right now. Please try again shortly.',
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={M3_SPRING_EXPRESSIVE}
      className={cn(
        'm3-glass-elevated gradient-border w-full rounded-[32px]',
        compact ? 'p-5 sm:p-6' : 'p-6 sm:p-8',
      )}
      style={{ borderRadius: '32px' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          className={cn(
            'font-display font-bold',
            compact ? 'text-xl' : 'text-2xl',
            isDark ? 'text-[#F4F7FC]' : 'text-slate-900',
          )}
        >
          {title}
        </h2>
      </div>
      <p className={cn('mt-1 text-xs leading-relaxed', isDark ? 'text-[#94A6C8]' : 'text-slate-600')}>
        {subtitle}
      </p>

      {health && !health.database_ready && (
        <div
          role="status"
          className={cn(
            'mt-4 rounded-2xl border px-3.5 py-2.5 text-xs',
            isDark
              ? 'border-amber-400/35 bg-amber-400/10 text-amber-200'
              : 'border-amber-200 bg-amber-50 text-amber-800',
          )}
        >
          <strong>Database setup pending:</strong> Sign-in requires <code className="font-mono">DATABASE_URL</code> to be connected.
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className={cn(compact ? 'mt-4 space-y-4' : 'mt-6 space-y-5')} noValidate>
        <div>
          <label
            htmlFor="login-email"
            className={cn('mb-1.5 block text-xs font-medium', isDark ? 'text-[#C6D3EA]' : 'text-slate-700')}
          >
            Email Address
          </label>
          <div className="relative">
            <Mail
              className={cn(
                'pointer-events-none absolute top-1/2 left-3.5 z-10 h-4 w-4 -translate-y-1/2',
                isDark ? 'text-[#94A6C8]' : 'text-slate-400',
              )}
            />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={cn(
                'w-full rounded-2xl border py-2.5 pr-4 pl-10 text-sm outline-none transition',
                isDark
                  ? 'border-white/15 bg-[#080F1F]/75 text-[#F4F7FC] placeholder-[#7E92B8] focus:border-[#38BDF8]/70 focus:ring-2 focus:ring-[#38BDF8]/20'
                  : 'border-slate-300 bg-white text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/15',
              )}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="login-name"
            className={cn('mb-1.5 block text-xs font-medium', isDark ? 'text-[#C6D3EA]' : 'text-slate-700')}
          >
            Display Name{' '}
            <span className={cn('font-normal', isDark ? 'text-[#7E92B8]' : 'text-slate-400')}>(optional)</span>
          </label>
          <input
            id="login-name"
            type="text"
            autoComplete="name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Auto-filled from email if blank"
            className={cn(
              'w-full rounded-2xl border px-4 py-2.5 text-sm outline-none transition',
              isDark
                ? 'border-white/15 bg-[#080F1F]/75 text-[#F4F7FC] placeholder-[#7E92B8] focus:border-[#38BDF8]/70 focus:ring-2 focus:ring-[#38BDF8]/20'
                : 'border-slate-300 bg-white text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/15',
            )}
          />
        </div>

        <div>
          <span className={cn('mb-2 block text-xs font-medium', isDark ? 'text-[#C6D3EA]' : 'text-slate-700')}>
            Access Role (Test-Run Switcher)
          </span>
          <div className="grid gap-2">
            {ROLE_OPTIONS.map((opt) => {
              const selected = role === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRole(opt.value)}
                  className={cn(
                    'flex items-start gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition',
                    selected
                      ? isDark
                        ? 'border-[#38BDF8]/70 bg-[#38BDF8]/12 text-[#F4F7FC]'
                        : 'border-blue-600 bg-blue-50 text-slate-900'
                      : isDark
                        ? 'border-white/12 bg-[#080F1F]/55 text-[#C6D3EA] hover:border-white/25'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
                  )}
                >
                  {opt.value === 'DEPARTMENT_OFFICIAL' ? (
                    <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" />
                  ) : opt.value === 'ADMINISTRATOR' ? (
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" />
                  ) : (
                    <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" />
                  )}
                  <div>
                    <p className="text-xs font-semibold">{opt.label}</p>
                    <p className={cn('text-[11px]', isDark ? 'text-[#94A6C8]' : 'text-slate-500')}>
                      {opt.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className={cn(
              'rounded-2xl border px-3.5 py-2.5 text-xs',
              isDark
                ? 'border-rose-400/35 bg-rose-500/12 text-rose-200'
                : 'border-rose-200 bg-rose-50 text-rose-700',
            )}
          >
            {error}
          </p>
        )}

        <motion.button
          type="submit"
          disabled={submitting}
          whileTap={{ scale: 0.985 }}
          className="btn-gradient-primary flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {submitting ? 'Signing In...' : 'Continue'}
          {!submitting && <ArrowRight className="h-4 w-4" />}
        </motion.button>
      </form>
    </motion.div>
  );
}
