import { useCallback, useEffect, useState } from 'react';
import { UserPlus, ShieldCheck, RefreshCw, Pencil } from 'lucide-react';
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

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<ApiUser['role']>('DEPARTMENT_OFFICIAL');
  const [department, setDepartment] = useState<Department>('stormwater_drainage');
  const [ward, setWard] = useState('All Wards');
  const [busy, setBusy] = useState(false);

  const [editingUser, setEditingUser] = useState<ApiUser | null>(null);
  const [editRole, setEditRole] = useState<ApiUser['role']>('CITIZEN');
  const [editDepartment, setEditDepartment] = useState<Department | ''>('');
  const [editStatus, setEditStatus] = useState<ApiUser['status']>('ACTIVE');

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
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || fullName.trim().length < 2) {
      notify({
        type: 'error',
        title: 'Invalid User Details',
        message: 'A valid email address and full name (2+ chars) are required.',
      });
      return;
    }
    setBusy(true);
    try {
      await apiClient.createUser({
        full_name: fullName.trim(),
        email: cleanEmail,
        role,
        department: role === 'DEPARTMENT_OFFICIAL' ? department : undefined,
        ward: ward.trim() || undefined,
      });
      setModalOpen(false);
      setFullName('');
      setEmail('');
      notify({ type: 'success', title: 'User Created', message: 'Passwordless test-run account saved in Neon Postgres.' });
      await load();
    } catch (err) {
      notify({ type: 'error', title: 'Create Failed', message: err instanceof Error ? err.message : 'Error' });
    } finally {
      setBusy(false);
    }
  };

  const openEdit = (u: ApiUser) => {
    setEditingUser(u);
    setEditRole(u.role);
    setEditDepartment(u.department ?? '');
    setEditStatus(u.status);
  };

  const handleSaveEdit = async () => {
    if (!editingUser) return;
    setBusy(true);
    try {
      await apiClient.updateUser(editingUser.id, {
        role: editRole,
        department: editRole === 'DEPARTMENT_OFFICIAL' ? (editDepartment || null) : null,
        status: editStatus,
      });
      setEditingUser(null);
      notify({
        type: 'success',
        title: 'User Updated',
        message: 'Role and department scope updated in Neon Postgres.',
      });
      await load();
    } catch (err) {
      notify({ type: 'error', title: 'Update Failed', message: err instanceof Error ? err.message : 'Error' });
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
                <th className="px-4 py-3 text-right">Actions</th>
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
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openEdit(u)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-[#C6D3EA] transition hover:border-[#00D5FF]/45 hover:text-white"
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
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
        title="Create Test-Run User Account"
        subtitle="Passwordless email account persisted directly in Neon Postgres."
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
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address *" className="rounded-2xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-xs text-[#F4F7FC]" />
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full name *" className="rounded-2xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-xs text-[#F4F7FC]" />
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

      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={`Edit Role & Scope — ${editingUser?.full_name ?? ''}`}
        subtitle={editingUser?.email ?? undefined}
        footer={
          <>
            <button type="button" onClick={() => setEditingUser(null)} className="m3-glass-pill px-4 py-2 text-xs text-[#C6D3EA]">
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSaveEdit()}
              className="btn-gradient-primary rounded-full px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              Save Changes
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] text-[#94A6C8]">Role</label>
              <select
                value={editRole}
                onChange={(e) => setEditRole(e.target.value as ApiUser['role'])}
                className="w-full rounded-2xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-xs text-[#F4F7FC]"
              >
                <option value="CITIZEN">Citizen</option>
                <option value="DEPARTMENT_OFFICIAL">Department Official</option>
                <option value="ADMINISTRATOR">Administrator</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[#94A6C8]">Account Status</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as ApiUser['status'])}
                className="w-full rounded-2xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-xs text-[#F4F7FC]"
              >
                <option value="ACTIVE">Active</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </div>
          </div>
          {editRole === 'DEPARTMENT_OFFICIAL' && (
            <div>
              <label className="mb-1 block text-[11px] text-[#94A6C8]">
                Assigned Department (leave blank to allow viewing all departments)
              </label>
              <select
                value={editDepartment}
                onChange={(e) => setEditDepartment(e.target.value as Department | '')}
                className="w-full rounded-2xl border border-white/15 bg-[#080F1F] px-3.5 py-2.5 text-xs text-[#F4F7FC]"
              >
                <option value="">All Departments (Unassigned)</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
