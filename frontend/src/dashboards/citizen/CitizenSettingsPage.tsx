import { useState } from 'react';
import { CheckCircle2, Loader2, MailCheck, Save, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';
import { isValidIndianMobile, isValidIndianPin } from '../../data/india';
import {
  IndianLocationSelector,
  type IndianLocationValue,
} from '../../components/IndianLocationSelector';
import { cn } from '../../utils/cn';

export function CitizenSettingsPage() {
  const { session, saveProfile, resendVerificationEmail } = useAuth();
  const { notify } = useToast();
  const { isDark } = useTheme();

  const [name, setName] = useState(session?.name ?? '');
  const [phone, setPhone] = useState(session?.phone ?? '');
  const [address, setAddress] = useState(session?.residential_address ?? '');
  const [pinCode, setPinCode] = useState(session?.pin_code ?? '');
  const [location, setLocation] = useState<IndianLocationValue>({
    state: session?.state ?? '',
    district: session?.district ?? '',
    city: session?.city ?? '',
    municipal_authority: session?.municipal_authority ?? '',
    authority_id: '',
    ward_number: session?.ward_number ?? '',
    ward_name: session?.ward_name ?? '',
  });
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [disputeAlerts, setDisputeAlerts] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const labelClass = cn(
    'mb-1.5 block text-xs font-medium',
    isDark ? 'text-[#C6D3EA]' : 'text-slate-700',
  );
  const inputClass = cn(
    'w-full rounded-2xl border px-3.5 py-2.5 text-sm outline-none transition',
    isDark
      ? 'border-white/15 bg-[#080F1F]/75 text-[#F4F7FC] placeholder-[#7E92B8] focus:border-[#38BDF8]/70'
      : 'border-slate-300 bg-white text-slate-900 placeholder-slate-400 focus:border-blue-600',
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phone.trim() && !isValidIndianMobile(phone)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (pinCode.trim() && !isValidIndianPin(pinCode)) {
      setError('Enter a valid 6-digit Indian PIN code.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const wardLabel =
        location.ward_number && location.ward_name
          ? `Ward ${location.ward_number} — ${location.ward_name}`
          : location.ward_number
            ? `Ward ${location.ward_number}`
            : location.ward_name || session?.ward || undefined;

      await saveProfile({
        full_name: name.trim() || session?.name,
        phone: phone.trim() || null,
        state: location.state || null,
        district: location.district || null,
        city: location.city || null,
        municipal_authority: location.municipal_authority || null,
        ward_number: location.ward_number || null,
        ward_name: location.ward_name || null,
        ward: wardLabel || null,
        residential_address: address.trim() || null,
        pin_code: pinCode.trim() || null,
      });

      notify({
        type: 'success',
        title: 'Profile Saved',
        message: 'Your contact details, Indian municipal authority, and ward info are now saved.',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleResendVerification = async () => {
    setResending(true);
    try {
      await resendVerificationEmail();
      notify({
        type: 'success',
        title: 'Verification Email Sent',
        message: 'Check your inbox to verify your email address.',
      });
    } catch (err) {
      notify({
        type: 'error',
        title: 'Could Not Send Email',
        message: err instanceof Error ? err.message : 'Try again shortly.',
      });
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className={cn('font-display text-2xl font-bold', isDark ? 'text-[#F4F7FC]' : 'text-slate-900')}>
          Profile & Settings
        </h1>
        <p className={cn('mt-1 text-xs', isDark ? 'text-[#94A6C8]' : 'text-slate-600')}>
          Manage your verified contact details, Indian municipal location, ward, and notification preferences.
        </p>
      </div>

      {/* Email Verification Status Banner */}
      {session?.firebase_uid && (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs',
            session.email_verified
              ? isDark
                ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-100'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : isDark
                ? 'border-amber-400/30 bg-amber-500/10 text-amber-100'
                : 'border-amber-200 bg-amber-50 text-amber-900',
          )}
        >
          <div className="flex items-center gap-2.5">
            {session.email_verified ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-500" />
            )}
            <span>
              {session.email_verified
                ? `Email verified (${session.email})`
                : `Your email (${session.email}) is not verified yet.`}
            </span>
          </div>
          {!session.email_verified && (
            <button
              type="button"
              disabled={resending}
              onClick={() => void handleResendVerification()}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold transition hover:bg-amber-500/25 disabled:opacity-60"
            >
              {resending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MailCheck className="h-3.5 w-3.5" />}
              Resend Verification
            </button>
          )}
        </div>
      )}

      <form onSubmit={(e) => void handleSave(e)} className="glass-panel space-y-6 rounded-2xl p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-name" className={labelClass}>Full Name</label>
            <input
              id="set-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="set-email" className={labelClass}>Email (read-only)</label>
            <input
              id="set-email"
              disabled
              value={session?.email ?? ''}
              className={cn(inputClass, 'cursor-not-allowed opacity-65')}
            />
          </div>
          <div>
            <label htmlFor="set-phone" className={labelClass}>Mobile Number (India)</label>
            <input
              id="set-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="set-pin" className={labelClass}>PIN Code</label>
            <input
              id="set-pin"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pinCode}
              onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="e.g., 400001"
              className={cn(inputClass, 'font-mono')}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="set-address" className={labelClass}>Complete Residential Address</label>
            <textarea
              id="set-address"
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Flat / House No., Building, Street, Landmark"
              className={inputClass}
            />
          </div>
        </div>

        <div className={cn('border-t pt-5', isDark ? 'border-white/10' : 'border-slate-200')}>
          <IndianLocationSelector value={location} onChange={setLocation} />
        </div>

        <div className={cn('space-y-2.5 border-t pt-4 text-xs', isDark ? 'border-white/10 text-[#C6D3EA]' : 'border-slate-200 text-slate-700')}>
          <label className="flex items-center gap-2.5">
            <input type="checkbox" checked={emailAlerts} onChange={(e) => setEmailAlerts(e.target.checked)} className="accent-blue-600" />
            Email updates when case status transitions
          </label>
          <label className="flex items-center gap-2.5">
            <input type="checkbox" checked={disputeAlerts} onChange={(e) => setDisputeAlerts(e.target.checked)} className="accent-blue-600" />
            Immediate alerts on Official Approval or dispute updates
          </label>
        </div>

        {error && (
          <p className="rounded-xl border border-rose-300/60 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-500">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="btn-gradient-primary inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? 'Saving...' : 'Save Profile & Location'}
        </button>
      </form>
    </div>
  );
}
