import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { M3_SPRING_EXPRESSIVE } from '../animations/variants';

export function RegisterPage() {
  const { register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [ward, setWard] = useState('Ward 12');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength =
    password.length === 0
      ? 0
      : password.length < 6
        ? 1
        : /[A-Z]/.test(password) && /\d/.test(password) && password.length >= 8
          ? 3
          : 2;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Full name is required.');
    if (!email.includes('@')) return setError('Enter a valid email address.');
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    if (password !== confirmPassword) return setError('Passwords do not match.');
    if (!accepted) return setError('Please accept the civic transparency & privacy terms.');

    setError(null);
    setSubmitting(true);
    try {
      await register({
        full_name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        ward,
        password,
      });
      notify({
        type: 'success',
        title: 'Citizen Account Created',
        message: 'Welcome to CIVIX AI. Your account is now persisted in the database.',
      });
      navigate('/citizen', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={M3_SPRING_EXPRESSIVE}
        className="m3-glass-elevated gradient-border rounded-[32px] p-6 sm:p-8"
        style={{ borderRadius: '32px' }}
      >
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Citizen Registration</h1>
          <p className="mt-1 text-xs text-[#94A6C8]">
            Create a verified resident account to submit live camera, voice, and GPS grievances.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 grid gap-4 sm:grid-cols-2" noValidate>
          <div className="sm:col-span-2">
            <label htmlFor="reg-name" className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">Full Name *</label>
            <input
              id="reg-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Priya Kulkarni"
              className="w-full rounded-2xl border border-white/15 bg-[#080F1F]/70 px-4 py-2.5 text-sm text-[#F4F7FC] outline-none transition focus:border-[#00D5FF]/65"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">Email Address *</label>
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="priya@example.org"
              className="w-full rounded-2xl border border-white/15 bg-[#080F1F]/70 px-4 py-2.5 text-sm text-[#F4F7FC] outline-none transition focus:border-[#00D5FF]/65"
            />
          </div>

          <div>
            <label htmlFor="reg-phone" className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">Phone (Optional)</label>
            <input
              id="reg-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98XXX XXXXX"
              className="w-full rounded-2xl border border-white/15 bg-[#080F1F]/70 px-4 py-2.5 text-sm text-[#F4F7FC] outline-none transition focus:border-[#00D5FF]/65"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="reg-ward" className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">Primary Ward / Zone</label>
            <select
              id="reg-ward"
              value={ward}
              onChange={(e) => setWard(e.target.value)}
              className="w-full rounded-2xl border border-white/15 bg-[#080F1F]/70 px-4 py-2.5 text-sm text-[#F4F7FC] outline-none transition focus:border-[#00D5FF]/65"
            >
              {['Ward 1', 'Ward 2', 'Ward 3', 'Ward 4', 'Ward 5', 'Ward 6', 'Ward 7', 'Ward 8', 'Ward 9', 'Ward 10', 'Ward 11', 'Ward 12', 'Ward 14'].map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">Password *</label>
            <input
              id="reg-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 6 characters"
              className="w-full rounded-2xl border border-white/15 bg-[#080F1F]/70 px-4 py-2.5 text-sm text-[#F4F7FC] outline-none transition focus:border-[#00D5FF]/65"
            />
            <div className="mt-2 flex gap-1.5">
              {[1, 2, 3].map((lvl) => (
                <span
                  key={lvl}
                  className={`h-1.5 flex-1 rounded-full transition ${
                    strength >= lvl
                      ? lvl === 1
                        ? 'bg-[#FF5B6E]'
                        : lvl === 2
                          ? 'bg-[#FFB547]'
                          : 'bg-[#22C98B]'
                      : 'bg-white/12'
                  }`}
                />
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="reg-confirm" className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">Confirm Password *</label>
            <input
              id="reg-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="w-full rounded-2xl border border-white/15 bg-[#080F1F]/70 px-4 py-2.5 text-sm text-[#F4F7FC] outline-none transition focus:border-[#00D5FF]/65"
            />
          </div>

          <label className="m3-glass flex cursor-pointer items-start gap-3 rounded-2xl p-3.5 text-xs text-[#C6D3EA] sm:col-span-2">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-0.5 accent-[#00D5FF]"
            />
            <span>
              I understand that submitted civic grievances and evidence enter an immutable audit ledger and that Authorised Official sign-off is required to close any case.
            </span>
          </label>

          {error && (
            <p className="rounded-2xl border border-[#FF5B6E]/35 bg-[#FF5B6E]/12 px-3.5 py-2.5 text-xs text-[#FFB0B9] sm:col-span-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-gradient-primary flex items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-2"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            {submitting ? 'Creating Account...' : 'Create Citizen Account'}
            {!submitting && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#94A6C8]">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[#00D5FF] hover:underline">
            Sign In
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
