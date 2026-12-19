import { useCallback, useEffect, useState } from 'react';
import { UserPlus, ShieldCheck, RefreshCw } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { apiClient } from '../../services/api';
import type { Department } from '../../types/contract';
import type { ApiUser } from '../../types/ui';
import { DEPARTMENTS, DEPARTMENT_MAP } from '../../utils/status';
import { formatRelativeTime } from '../../utils/format';
import { Modal } from '../../components/Modal';
import { LoadingState } from '../../components/LoadingState';
import { ErrorState } from '../../components/ErrorState';

export function UserManagementPage() {
  const { notify } = useToast();
  const [users, setUsers] = useState<ApiUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<ApiUser['role']>('DEPARTMENT_OFFICIAL');
  const [department, setDepartment] = useState<Department>('stormwater_drainage');
  const [ward, setWard] = useState('All Wards');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setUsers(await apiClient.listUsers());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = roleFilter ? users.filter((u) => u.role === roleFilter) : users;

  const handleAdd = async () => {
    if (username.trim().length < 3 || fullName.trim().length < 2 || password.length < 6) {
      notify({
        type: 'error',
        title: 'Invalid User Details',
        message: 'Username (3+ chars), full name, and password (6+ chars) are required.',
      });
      return;
    }
    setBusy(true);
    try {
      await apiClient.createUser({
        username: username.trim(),
        full_name: fullName.trim(),
        email: email.trim() || undefined,
        password,
        role,
        department: role === 'DEPARTMENT_OFFICIAL' ? department : undefined,
        ward: ward.trim() || undefined,
      });
      setModalOpen(false);
      setUsername('');
      setFullName('');
      setEmail('');
      setPassword('');
      notify({ type: 'success', title: 'User Created', message: 'Real salted scrypt account saved in database.' });
      await load();
    } catch (err) {
      notify({ type: 'error', title: 'Create Failed', message: err instanceof Error ? err.message : 'Error' });
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState variant="table" rows={5} />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">User Management</h1>
          <p className="mt-1 text-xs text-[#94A6C8]">
            Create and manage real Citizen, Department Official, and Administrator accounts persisted in the database.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void load()} className="m3-glass-pill inline-flex items-center gap-1.5 px-3.5 py-2 text-xs text-[#C6D3EA]">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button type="button" onClick={() => setModalOpen(true)} className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white">
            <UserPlus className="h-4 w-4" /> Create Account
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-[#22C98B]/35 bg-[#22C98B]/10 px-4 py-2.5 text-xs text-[#B4F2DA]">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#22C98B]" />
        Backend RBAC enforces authentication and role checks on all admin, department, and citizen write endpoints.
      </div>

      <div className="flex flex-wrap gap-2">
        {['', 'ADMINISTRATOR', 'DEPARTMENT_OFFICIAL', 'CITIZEN'].map((r) => (
          <button
            key={r || 'ALL'}
            type="button"
            onClick={() => setRoleFilter(r)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              roleFilter === r
                ? 'border border-[#00D5FF]/40 bg-[#00D5FF]/18 text-[#00D5FF]'
                : 'border border-white/12 text-[#94A6C8] hover:text-white'
            }`}
          >
            {r ? r.replace('_', ' ') : 'All Roles'}
          </button>
        ))}
      </div>

      <div className="m3-glass overflow-hidden rounded-[26px]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-[#080F1F]/60 font-mono text-[10px] tracking-wider text-[#94A6C8] uppercase">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Username</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Department / Ward</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last Login</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-white/4">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#F4F7FC]">{u.full_name}</p>
                    <p className="font-mono text-[10px] text-[#94A6C8]">{u.email ?? '—'}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#C6D3EA]">{u.username}</td>
                  <td className="px-4 py-3 font-mono text-[10px] text-[#4CE1FF]">{u.role}</td>
                  <td className="px-4 py-3 text-[#C6D3EA]">
                    {u.department ? DEPARTMENT_MAP[u.department]?.shortName : u.ward ?? '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] ${
                      u.status === 'ACTIVE' ? 'bg-[#22C98B]/15 text-[#52DBA7]' : 'bg-[#FF5B6E]/15 text-[#FF8C9A]'
                    }`}>
                      {u.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[10px] text-[#94A6C8]">
                    {u.last_login_at ? formatRelativeTime(u.last_login_at) : 'Never'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Real User Account"
        subtitle="Password is hashed with salted scrypt before saving to SQLAlchemy users table."
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="m3-glass-pill px-4 py-2 text-xs text-[#C6D3EA]">Cancel</button>
            <button type="button" disabled={busy} onClick={() => void handleAdd()} className="btn-gradient-primary rounded-full px-5 py-2 text-xs font-semibold text-white disabled:opacity-50">
              Create Account
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username *" className="rounded-2xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-xs text-[#F4F7FC]" />
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full name *" className="rounded-2xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-xs text-[#F4F7FC]" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email (optional)" className="rounded-2xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-xs text-[#F4F7FC]" />
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (min 6 chars) *" className="rounded-2xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-xs text-[#F4F7FC]" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <select value={role} onChange={(e) => setRole(e.target.value as ApiUser['role'])} className="rounded-2xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-xs text-[#F4F7FC]">
              <option value="DEPARTMENT_OFFICIAL">Department Official</option>
              <option value="CITIZEN">Citizen</option>
              <option value="ADMINISTRATOR">Administrator</option>
            </select>
            <input value={ward} onChange={(e) => setWard(e.target.value)} placeholder="Ward / Zone" className="rounded-2xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-xs text-[#F4F7FC]" />
          </div>
          {role === 'DEPARTMENT_OFFICIAL' && (
            <select value={department} onChange={(e) => setDepartment(e.target.value as Department)} className="w-full rounded-2xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-xs text-[#F4F7FC]">
              {DEPARTMENTS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          )}
        </div>
      </Modal>
    </div>
  );
}
