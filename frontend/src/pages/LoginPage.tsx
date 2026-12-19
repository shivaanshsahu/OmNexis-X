import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mail,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDataSource } from '../context/DataSourceContext';
import { useTheme } from '../context/ThemeContext';
import { isFirebaseConfigured } from '../services/firebase';
import { BrandLogo } from '../components/BrandLogo';
import { ConnectionStatusBadge } from '../components/ConnectionStatusBadge';
import { PasswordInput } from '../components/PasswordInput';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { M3_SPRING_EXPRESSIVE } from '../animations/variants';
import { cn } from '../utils/cn';

export function LoginPage() {
  const { login, loginWithGoogle, sendPasswordReset } = useAuth();
  const { backendOnline } = useDataSource();
  const { notify } = useToast();
  const { isDark } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSending, setResetSending] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const from = (location.state as { from?: string } | null)?.from;

  const routeAfterAuth = (role: string) => {
    const defaultHome =
      role === 'CITIZEN'
        ? '/citizen'
        : role === 'DEPARTMENT_OFFICIAL'
          ? '/department'
          : '/admin';
    const target =
      from && from !== '/login' && from !== '/register' && from.startsWith(defaultHome)
        ? from
        : defaultHome;
    navigate(target, { replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setError('Please enter your username or email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const session = await login(identifier.trim(), password);
      notify({
        type: 'success',
        title: `Welcome, ${session.name}`,
        message: `Signed in as ${session.role.replace('_', ' ')}.`,
      });
      routeAfterAuth(session.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed. Check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const session = await loginWithGoogle();
      notify({
        type: 'success',
        title: `Welcome, ${session.name}`,
        message: 'Authenticated with Google Sign-In.',
      });
      routeAfterAuth(session.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail.trim())) {
      setResetError('Enter a valid registered email address.');
      return;
    }
    setResetError(null);
    setResetSending(true);
    try {
      await sendPasswordReset(resetEmail.trim());
      setResetDone(true);
      notify({
        type: 'success',
        title: 'Password Reset Sent',
        message: 'Check your email inbox for the password reset link.',
      });
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setResetSending(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-5xl items-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid w-full items-center gap-10 lg:grid-cols-12">
        {/* Left: Platform Summary */}
        <div className="lg:col-span-6">
          <BrandLogo />
          <h1
            className={cn(
              'mt-6 font-display text-3xl font-bold leading-tight sm:text-4xl',
              isDark ? 'text-[#F4F7FC]' : 'text-slate-900',
            )}
          >
            Authenticated Civic Command & Reporting.
          </h1>
          <p className={cn('mt-3 text-sm leading-relaxed', isDark ? 'text-[#94A6C8]' : 'text-slate-600')}>
            Sign in with your verified Citizen, Department Official, or Authorised Administrator
            account. Citizens can sign in with Google or email/password via Firebase Authentication.
          </p>

          <div className="m3-glass mt-6 space-y-3 rounded-[24px] p-5 text-xs">
            <div className="flex items-start gap-3">
              <ShieldCheck className={cn('mt-0.5 h-5 w-5 shrink-0', isDark ? 'text-[#22C98B]' : 'text-emerald-600')} />
              <div>
                <p className={cn('font-semibold', isDark ? 'text-[#F4F7FC]' : 'text-slate-900')}>
                  Authorised Official Security
                </p>
                <p className={cn('mt-0.5 text-[11px]', isDark ? 'text-[#94A6C8]' : 'text-slate-600')}>
                  Role permissions and official closure approvals are enforced strictly server-side —
                  never by client-side role toggles.
                </p>
              </div>
            </div>
            <div
              className={cn(
                'flex items-center justify-between border-t pt-3',
                isDark ? 'border-white/10' : 'border-slate-200',
              )}
            >
              <span className={cn('font-mono text-[10px] uppercase', isDark ? 'text-[#94A6C8]' : 'text-slate-500')}>
                Backend Status
              </span>
              <ConnectionStatusBadge online={backendOnline} />
            </div>
          </div>
        </div>

        {/* Right: Sign In Form */}
        <div className="lg:col-span-6">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={M3_SPRING_EXPRESSIVE}
            className="m3-glass-elevated gradient-border w-full rounded-[32px] p-6 sm:p-8"
            style={{ borderRadius: '32px' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className={cn('font-display text-2xl font-bold', isDark ? 'text-[#F4F7FC]' : 'text-slate-900')}>
                Sign In
              </h2>
              <ConnectionStatusBadge online={backendOnline} />
            </div>
            <p className={cn('mt-1 text-xs', isDark ? 'text-[#94A6C8]' : 'text-slate-600')}>
              Use Google, your Citizen email, or your Administrator username.
            </p>

            {isFirebaseConfigured && (
              <div className="mt-5 space-y-4">
                <GoogleSignInButton
                  onClick={() => void handleGoogleLogin()}
                  loading={googleLoading}
                  disabled={submitting}
                />
                <div className="relative flex items-center justify-center">
                  <span className={cn('w-full border-t', isDark ? 'border-white/10' : 'border-slate-200')} />
                  <span
                    className={cn(
                      'absolute px-3 text-[11px] font-medium uppercase tracking-wider',
                      isDark ? 'bg-[#0D182E] text-[#94A6C8]' : 'bg-white text-slate-400',
                    )}
                  >
                    or with email / username
                  </span>
                </div>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="login-identifier"
                  className={cn('mb-1.5 block text-xs font-medium', isDark ? 'text-[#C6D3EA]' : 'text-slate-700')}
                >
                  Username or Email
                </label>
                <div className="relative">
                  <User
                    className={cn(
                      'pointer-events-none absolute top-1/2 left-3.5 z-10 h-4 w-4 -translate-y-1/2',
                      isDark ? 'text-[#94A6C8]' : 'text-slate-400',
                    )}
                  />
                  <input
                    id="login-identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Username or email address"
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
                <PasswordInput
                  id="login-password"
                  label="Password"
                  value={password}
                  onChange={setPassword}
                  autoComplete="current-password"
                />
                {isFirebaseConfigured && (
                  <div className="mt-1.5 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setResetEmail(identifier.includes('@') ? identifier.trim() : '');
                        setResetDone(false);
                        setResetError(null);
                        setForgotOpen(true);
                      }}
                      className={cn(
                        'text-[11px] font-medium hover:underline',
                        isDark ? 'text-[#38BDF8]' : 'text-blue-600',
                      )}
                    >
                      Forgot password?
                    </button>
                  </div>
                )}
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
                disabled={submitting || googleLoading}
                whileTap={{ scale: 0.985 }}
                className="btn-gradient-primary flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {submitting ? 'Authenticating...' : 'Sign In'}
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </motion.button>
            </form>

            <p className={cn('mt-6 text-center text-xs', isDark ? 'text-[#94A6C8]' : 'text-slate-600')}>
              New resident?{' '}
              <Link
                to="/register"
                className={cn('font-semibold hover:underline', isDark ? 'text-[#38BDF8]' : 'text-blue-600')}
              >
                Register a Citizen Account
              </Link>
            </p>
          </motion.div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      <AnimatePresence>
        {forgotOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
            onClick={() => setForgotOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              onClick={(e) => e.stopPropagation()}
              className={cn(
                'w-full max-w-md rounded-3xl border p-6 shadow-2xl',
                isDark ? 'border-white/15 bg-[#0D182E] text-[#F4F7FC]' : 'border-slate-200 bg-white text-slate-900',
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-bold">Reset Password</h3>
                  <p className={cn('mt-1 text-xs', isDark ? 'text-[#94A6C8]' : 'text-slate-600')}>
                    We will send a password reset link to your Firebase-registered email address.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  aria-label="Close modal"
                  className={cn('rounded-full p-1', isDark ? 'hover:bg-white/10' : 'hover:bg-slate-100')}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {resetDone ? (
                <div
                  className={cn(
                    'mt-5 flex items-start gap-2.5 rounded-2xl border p-4 text-xs',
                    isDark ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-100' : 'border-emerald-200 bg-emerald-50 text-emerald-900',
                  )}
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  <span>Reset email sent to <strong>{resetEmail}</strong>. Check your inbox (and spam folder).</span>
                </div>
              ) : (
                <form onSubmit={(e) => void handlePasswordReset(e)} className="mt-5 space-y-4">
                  <div className="relative">
                    <Mail className={cn('pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2', isDark ? 'text-[#94A6C8]' : 'text-slate-400')} />
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="you@example.com"
                      className={cn(
                        'w-full rounded-2xl border py-2.5 pr-4 pl-10 text-sm outline-none transition',
                        isDark
                          ? 'border-white/15 bg-[#080F1F]/75 text-[#F4F7FC] placeholder-[#7E92B8] focus:border-[#38BDF8]/70'
                          : 'border-slate-300 bg-white text-slate-900 placeholder-slate-400 focus:border-blue-600',
                      )}
                    />
                  </div>
                  {resetError && <p className="text-xs text-rose-500">{resetError}</p>}
                  <button
                    type="submit"
                    disabled={resetSending}
                    className="btn-gradient-primary flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {resetSending && <Loader2 className="h-4 w-4 animate-spin" />}
                    {resetSending ? 'Sending...' : 'Send Reset Link'}
                  </button>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
