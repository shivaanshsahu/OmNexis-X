import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Lock,
  Loader2,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDataSource } from '../context/DataSourceContext';
import { BrandLogo } from '../components/BrandLogo';
import { LiveApiBadge, DemoDataBadge } from '../components/DemoDataBadge';
import { M3_SPRING_EXPRESSIVE } from '../animations/variants';

export function LoginPage() {
  const { login } = useAuth();
  const { backendOnline } = useDataSource();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const from = (location.state as { from?: string } | null)?.from;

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
        message: `Signed in as ${session.role.replace('_', ' ')} (verified by backend).`,
      });
      const defaultHome =
        session.role === 'CITIZEN'
          ? '/citizen'
          : session.role === 'DEPARTMENT_OFFICIAL'
            ? '/department'
            : '/admin';
      const target =
        from && from !== '/login' && from !== '/register' && from.startsWith(defaultHome)
          ? from
          : defaultHome;
      navigate(target, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed. Check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-5xl items-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid w-full items-center gap-10 lg:grid-cols-12">
        {/* Left: Honest Platform Summary */}
        <div className="lg:col-span-6">
          <BrandLogo />
          <h1 className="mt-6 font-display text-3xl font-bold leading-tight text-[#F4F7FC] sm:text-4xl">
            Authenticated Civic Command & Reporting.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#94A6C8]">
            Sign in with your verified Citizen, Department Official, or Authorised Administrator
            account. All sessions and permissions are strictly enforced server-side with salted
            cryptographic verification and signed Bearer tokens.
          </p>

          <div className="m3-glass mt-6 space-y-3 rounded-[24px] p-5 text-xs text-[#C6D3EA]">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#22C98B]" />
              <div>
                <p className="font-semibold text-[#F4F7FC]">Authorised Official Security</p>
                <p className="mt-0.5 text-[11px] text-[#94A6C8]">
                  Role routing is determined exclusively by the FastAPI backend response — never by
                  client-side role toggles.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-white/10 pt-3">
              <span className="font-mono text-[10px] text-[#94A6C8] uppercase">Backend Status</span>
              {backendOnline ? <LiveApiBadge /> : <DemoDataBadge label="OFFLINE" />}
            </div>
          </div>
        </div>

        {/* Right: Real Credential Login Form */}
        <div className="lg:col-span-6">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={M3_SPRING_EXPRESSIVE}
            className="m3-glass-elevated gradient-border w-full rounded-[32px] p-6 sm:p-8"
            style={{ borderRadius: '32px' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold text-[#F4F7FC]">Sign In</h2>
              {backendOnline ? <LiveApiBadge /> : <DemoDataBadge label="OFFLINE" />}
            </div>
            <p className="mt-1 text-xs text-[#94A6C8]">
              Use your Administrator username or registered Citizen/Official email.
            </p>

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4" noValidate>
              <div>
                <label htmlFor="login-identifier" className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">
                  Username or Email
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3.5 z-10 h-4 w-4 -translate-y-1/2 text-[#94A6C8]" />
                  <input
                    id="login-identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Username or email address"
                    className="w-full rounded-2xl border border-white/15 bg-[#080F1F]/70 py-3 pr-4 pl-10 text-sm text-[#F4F7FC] placeholder-[#7E92B8] backdrop-blur-sm outline-none transition focus:border-[#00D5FF]/65 focus:bg-[#080F1F]/90"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 z-10 h-4 w-4 -translate-y-1/2 text-[#94A6C8]" />
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-2xl border border-white/15 bg-[#080F1F]/70 py-3 pr-4 pl-10 text-sm text-[#F4F7FC] placeholder-[#7E92B8] backdrop-blur-sm outline-none transition focus:border-[#00D5FF]/65 focus:bg-[#080F1F]/90"
                  />
                </div>
              </div>

              {error && (
                <p className="rounded-2xl border border-[#FF5B6E]/35 bg-[#FF5B6E]/12 px-3.5 py-2.5 text-xs text-[#FFB0B9]">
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
                {submitting ? 'Authenticating...' : 'Sign In'}
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </motion.button>
            </form>

            <p className="mt-6 text-center text-xs text-[#94A6C8]">
              New resident?{' '}
              <Link to="/register" className="font-semibold text-[#00D5FF] hover:underline">
                Register a Citizen Account
              </Link>
            </p>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
