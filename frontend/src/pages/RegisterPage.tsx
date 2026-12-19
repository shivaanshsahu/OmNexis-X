import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Home,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import { isFirebaseConfigured } from '../services/firebase';
import {
  isValidIndianMobile,
  isValidIndianPin,
} from '../data/india';
import {
  IndianLocationSelector,
  type IndianLocationValue,
} from '../components/IndianLocationSelector';
import { PasswordInput } from '../components/PasswordInput';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { M3_SPRING_EXPRESSIVE } from '../animations/variants';
import { cn } from '../utils/cn';

const INITIAL_LOCATION: IndianLocationValue = {
  state: '',
  district: '',
  city: '',
  municipal_authority: '',
  authority_id: '',
  ward_number: '',
  ward_name: '',
};

export function RegisterPage() {
  const { register, loginWithGoogle } = useAuth();
  const { notify } = useToast();
  const { isDark } = useTheme();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [location, setLocation] = useState<IndianLocationValue>(INITIAL_LOCATION);
  const [address, setAddress] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [accepted, setAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength =
    password.length === 0
      ? 0
      : password.length < 6
        ? 1
        : /[A-Z]/.test(password) && /\d/.test(password) && password.length >= 8
          ? 3
          : 2;

  const strengthLabel =
    strength === 0 ? '' : strength === 1 ? 'Weak' : strength === 2 ? 'Good' : 'Strong';

  const inputClass = cn(
    'w-full rounded-2xl border py-2.5 pr-4 pl-10 text-sm outline-none transition',
    isDark
      ? 'border-white/15 bg-[#080F1F]/75 text-[#F4F7FC] placeholder-[#7E92B8] focus:border-[#38BDF8]/70 focus:ring-2 focus:ring-[#38BDF8]/20'
      : 'border-slate-300 bg-white text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/15',
  );

  const labelClass = cn(
    'mb-1.5 block text-xs font-medium',
    isDark ? 'text-[#C6D3EA]' : 'text-slate-700',
  );

  const validateStep1 = (): boolean => {
    if (name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return false;
    }
    if (!isValidIndianMobile(mobile)) {
      setError('Enter a valid 10-digit Indian mobile number (e.g., 9876543210 or +91 9876543210).');
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return false;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return false;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return false;
    }
    setError(null);
    return true;
  };

  const handleNext = () => {
    if (validateStep1()) setStep(2);
  };

  const handleGoogleSignUp = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const session = await loginWithGoogle();
      notify({
        type: 'success',
        title: `Welcome, ${session.name}`,
        message: 'Signed in with Google. Please complete your ward & address details in Profile Settings.',
      });
      navigate('/citizen/settings', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      handleNext();
      return;
    }

    if (!validateStep1()) {
      setStep(1);
      return;
    }
    if (!location.state) return setError('Please select your State or Union Territory.');
    if (!location.district) return setError('Please select your District.');
    if (!location.city) return setError('Please select your City or Town.');
    if (!location.municipal_authority) {
      return setError('Please select your Municipal Corporation / Authority.');
    }
    if (address.trim().length < 8) {
      return setError('Please enter your complete residential address.');
    }
    if (!isValidIndianPin(pinCode)) {
      return setError('Enter a valid 6-digit Indian PIN code (e.g., 400001).');
    }
    if (!accepted) {
      return setError('Please accept the civic transparency & privacy terms.');
    }

    setError(null);
    setSubmitting(true);
    try {
      const wardLabel =
        location.ward_number && location.ward_name
          ? `Ward ${location.ward_number} — ${location.ward_name}`
          : location.ward_number
            ? `Ward ${location.ward_number}`
            : location.ward_name || undefined;

      const result = await register({
        full_name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: mobile.trim(),
        password,
        state: location.state,
        district: location.district,
        city: location.city,
        municipal_authority: location.municipal_authority,
        ward_number: location.ward_number || undefined,
        ward_name: location.ward_name || undefined,
        ward: wardLabel,
        residential_address: address.trim(),
        pin_code: pinCode.trim(),
      });

      notify({
        type: 'success',
        title: 'Citizen Account Created',
        message: result.verificationEmailSent
          ? 'Verification email sent! Please check your inbox to verify your email address.'
          : result.firebaseSynced
            ? 'Your account is synced with Firebase and CIVIX AI.'
            : 'Welcome to CIVIX AI. Your account is now registered.',
      });
      navigate('/citizen', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-xs">
        <Link
          to="/"
          className={cn('hover:underline', isDark ? 'text-[#94A6C8]' : 'text-slate-500')}
        >
          Home
        </Link>
        <span className={isDark ? 'text-white/25' : 'text-slate-300'}>/</span>
        <span className={cn('font-medium', isDark ? 'text-[#F4F7FC]' : 'text-slate-900')}>
          Citizen Registration
        </span>
      </nav>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={M3_SPRING_EXPRESSIVE}
        className="m3-glass-elevated gradient-border rounded-[28px] p-6 sm:p-8"
        style={{ borderRadius: '28px' }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
                isDark
                  ? 'border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#7BE9FF]'
                  : 'border-blue-200 bg-blue-50 text-blue-700',
              )}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Verified Citizen Portal
            </span>
            <h1 className={cn('mt-2.5 font-display text-2xl font-bold sm:text-3xl', isDark ? 'text-[#F4F7FC]' : 'text-slate-900')}>
              Create Citizen Account
            </h1>
            <p className={cn('mt-1 text-xs sm:text-sm', isDark ? 'text-[#94A6C8]' : 'text-slate-600')}>
              Register with your verified Indian municipal location to file and track grievances easily.
            </p>
          </div>
        </div>

        {/* Step Indicator */}
        <div className="mt-6 grid grid-cols-2 gap-3">
          {[
            { num: 1, title: 'Account & Contact', desc: 'Name, mobile, email & password' },
            { num: 2, title: 'Location & Ward', desc: 'State, city, authority & PIN' },
          ].map((s) => {
            const active = step === s.num;
            const done = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  if (s.num === 1) setStep(1);
                  else if (validateStep1()) setStep(2);
                }}
                className={cn(
                  'flex items-center gap-3 rounded-2xl border p-3 text-left transition',
                  active
                    ? isDark
                      ? 'border-[#38BDF8]/55 bg-[#38BDF8]/12'
                      : 'border-blue-500/60 bg-blue-50/80'
                    : done
                      ? isDark
                        ? 'border-emerald-400/35 bg-emerald-500/10'
                        : 'border-emerald-200 bg-emerald-50/70'
                      : isDark
                        ? 'border-white/10 bg-white/[0.03]'
                        : 'border-slate-200 bg-slate-50/80',
                )}
              >
                <span
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                    done
                      ? 'bg-emerald-600 text-white'
                      : active
                        ? 'bg-blue-600 text-white'
                        : isDark
                          ? 'bg-white/10 text-[#94A6C8]'
                          : 'bg-slate-200 text-slate-600',
                  )}
                >
                  {done ? <CheckCircle2 className="h-4 w-4" /> : s.num}
                </span>
                <div className="min-w-0">
                  <p className={cn('truncate text-xs font-semibold', isDark ? 'text-[#F4F7FC]' : 'text-slate-900')}>
                    {s.title}
                  </p>
                  <p className={cn('truncate text-[11px]', isDark ? 'text-[#94A6C8]' : 'text-slate-500')}>
                    {s.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Google Quick Signup */}
        {isFirebaseConfigured && step === 1 && (
          <div className="mt-6 space-y-4">
            <GoogleSignInButton
              label="Sign up quickly with Google"
              loading={googleLoading}
              disabled={submitting}
              onClick={() => void handleGoogleSignUp()}
            />
            <div className="relative flex items-center justify-center">
              <span className={cn('w-full border-t', isDark ? 'border-white/10' : 'border-slate-200')} />
              <span
                className={cn(
                  'absolute px-3 text-[11px] font-medium uppercase tracking-wider',
                  isDark ? 'bg-[#0D182E] text-[#94A6C8]' : 'bg-white text-slate-400',
                )}
              >
                or register with email
              </span>
            </div>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-5" noValidate>
          {step === 1 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="reg-name" className={labelClass}>
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className={cn('pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2', isDark ? 'text-[#94A6C8]' : 'text-slate-400')} />
                  <input
                    id="reg-name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Priya Kulkarni"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-mobile" className={labelClass}>
                  Mobile Number (India) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Phone className={cn('pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2', isDark ? 'text-[#94A6C8]' : 'text-slate-400')} />
                  <input
                    id="reg-mobile"
                    type="tel"
                    autoComplete="tel"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="+91 98765 43210"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className={labelClass}>
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Mail className={cn('pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2', isDark ? 'text-[#94A6C8]' : 'text-slate-400')} />
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="priya@example.com"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <PasswordInput
                  id="reg-password"
                  label="Password"
                  required
                  value={password}
                  onChange={setPassword}
                  placeholder="Min 6 characters"
                  autoComplete="new-password"
                />
                {strength > 0 && (
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex flex-1 gap-1.5">
                      {[1, 2, 3].map((lvl) => (
                        <span
                          key={lvl}
                          className={cn(
                            'h-1.5 flex-1 rounded-full transition',
                            strength >= lvl
                              ? lvl === 1
                                ? 'bg-rose-500'
                                : lvl === 2
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              : isDark
                                ? 'bg-white/12'
                                : 'bg-slate-200',
                          )}
                        />
                      ))}
                    </div>
                    <span className={cn('text-[10px] font-medium', isDark ? 'text-[#C6D3EA]' : 'text-slate-600')}>
                      {strengthLabel}
                    </span>
                  </div>
                )}
              </div>

              <PasswordInput
                id="reg-confirm"
                label="Confirm Password"
                required
                value={confirmPassword}
                onChange={setConfirmPassword}
                placeholder="Re-enter password"
                autoComplete="new-password"
              />
            </div>
          ) : (
            <div className="space-y-5">
              <IndianLocationSelector
                value={location}
                onChange={setLocation}
                required
              />

              <div className="grid gap-4 border-t pt-4 sm:grid-cols-3" style={{ borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0' }}>
                <div className="sm:col-span-2">
                  <label htmlFor="reg-address" className={labelClass}>
                    Complete Residential Address <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Home className={cn('pointer-events-none absolute top-3 left-3.5 h-4 w-4', isDark ? 'text-[#94A6C8]' : 'text-slate-400')} />
                    <textarea
                      id="reg-address"
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Flat / House No., Building, Street, Landmark"
                      className={cn(
                        'w-full rounded-2xl border py-2.5 pr-4 pl-10 text-sm outline-none transition',
                        isDark
                          ? 'border-white/15 bg-[#080F1F]/75 text-[#F4F7FC] placeholder-[#7E92B8] focus:border-[#38BDF8]/70'
                          : 'border-slate-300 bg-white text-slate-900 placeholder-slate-400 focus:border-blue-600',
                      )}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-pin" className={labelClass}>
                    PIN Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="reg-pin"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="e.g., 400001"
                    className={cn(
                      'w-full rounded-2xl border px-3.5 py-2.5 font-mono text-sm outline-none transition',
                      isDark
                        ? 'border-white/15 bg-[#080F1F]/75 text-[#F4F7FC] placeholder-[#7E92B8] focus:border-[#38BDF8]/70'
                        : 'border-slate-300 bg-white text-slate-900 placeholder-slate-400 focus:border-blue-600',
                    )}
                  />
                  <p className={cn('mt-1 text-[11px]', isDark ? 'text-[#94A6C8]' : 'text-slate-500')}>
                    6-digit Indian Postal Code
                  </p>
                </div>
              </div>

              <label
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-xs',
                  isDark
                    ? 'border-white/12 bg-white/[0.04] text-[#C6D3EA]'
                    : 'border-slate-200 bg-slate-50 text-slate-700',
                )}
              >
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => setAccepted(e.target.checked)}
                  className="mt-0.5 accent-blue-600"
                />
                <span>
                  I understand that submitted civic grievances and evidence enter an immutable audit ledger and that Authorised Official sign-off is required to close any case.
                </span>
              </label>
            </div>
          )}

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

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            {step === 2 ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep(1);
                }}
                className={cn(
                  'inline-flex items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-sm font-medium transition',
                  isDark
                    ? 'border-white/15 bg-white/[0.04] text-[#E2EBFA] hover:bg-white/10'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
                )}
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={submitting || googleLoading}
              className="btn-gradient-primary inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white disabled:opacity-60 sm:w-auto"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : step === 2 ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : null}
              {step === 1
                ? 'Continue to Location & Ward'
                : submitting
                  ? 'Creating Account...'
                  : 'Create Citizen Account'}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </div>
        </form>

        <p className={cn('mt-6 text-center text-xs', isDark ? 'text-[#94A6C8]' : 'text-slate-600')}>
          Already registered?{' '}
          <Link to="/login" className={cn('font-semibold hover:underline', isDark ? 'text-[#38BDF8]' : 'text-blue-600')}>
            Sign In
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
