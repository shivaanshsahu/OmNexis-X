import { useState } from 'react';
import { Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export function CitizenSettingsPage() {
  const { session, updateProfile } = useAuth();
  const { notify } = useToast();
  const [name, setName] = useState(session?.name ?? '');
  const [phone, setPhone] = useState(session?.phone ?? '');
  const [ward, setWard] = useState(session?.ward ?? 'Ward 12');
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [disputeAlerts, setDisputeAlerts] = useState(true);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ name: name.trim() || session?.name, phone: phone.trim(), ward });
    notify({ type: 'success', title: 'Profile Updated', message: 'Saved locally for this session.' });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Profile & Settings</h1>
        <p className="mt-1 text-xs text-[#94A6C8]">Manage contact details and notification preferences.</p>
      </div>

      <form onSubmit={save} className="glass-panel space-y-4 rounded-2xl p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-[#C6D3EA]">Full Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-sm text-[#F4F7FC]" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#C6D3EA]">Email (read-only)</label>
            <input disabled value={session?.email ?? ''} className="w-full rounded-xl border border-white/10 bg-[#080F1F]/50 px-3.5 py-2.5 text-sm text-[#94A6C8]" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#C6D3EA]">Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-sm text-[#F4F7FC]" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#C6D3EA]">Primary Ward</label>
            <input value={ward} onChange={(e) => setWard(e.target.value)} className="w-full rounded-xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-sm text-[#F4F7FC]" />
          </div>
        </div>

        <div className="space-y-2.5 border-t border-white/10 pt-4 text-xs text-[#C6D3EA]">
          <label className="flex items-center gap-2.5"><input type="checkbox" checked={emailAlerts} onChange={(e) => setEmailAlerts(e.target.checked)} className="accent-[#00D5FF]" /> Email updates when case status transitions</label>
          <label className="flex items-center gap-2.5"><input type="checkbox" checked={disputeAlerts} onChange={(e) => setDisputeAlerts(e.target.checked)} className="accent-[#00D5FF]" /> Immediate alerts on Official Approval or dispute updates</label>
        </div>

        <button type="submit" className="btn-gradient-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white">
          <Save className="h-4 w-4" /> Save Preferences
        </button>
      </form>
    </div>
  );
}
