import { RefreshCw, Server, KeyRound } from 'lucide-react';
import { useDataSource } from '../../context/DataSourceContext';
import { API_BASE_URL } from '../../services/config';
import { isFirebaseConfigured } from '../../services/firebase';
import {
  ConnectionStatusBadge,
  FirebaseStatusBadge,
} from '../../components/ConnectionStatusBadge';

export function SystemSettingsPage() {
  const { backendOnline, checkingHealth, health, lastError, refreshHealth } = useDataSource();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">System Settings</h1>
          <p className="mt-1 text-xs text-[#94A6C8]">
            Live FastAPI health status, database dialect, zero-secret key pool readiness, and active NVIDIA NIM model registry.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ConnectionStatusBadge online={backendOnline} />
          <FirebaseStatusBadge configured={Boolean(health?.firebase_configured ?? isFirebaseConfigured)} />
        </div>
      </div>

      <div className="m3-glass rounded-[28px] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F4F7FC]">Backend Endpoint</h2>
            <p className="mt-0.5 text-xs text-[#94A6C8]">
              Connected API: <code className="text-[#00D5FF]">{API_BASE_URL}</code>
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refreshHealth()}
            className="btn-gradient-primary inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
            Probe /api/health
          </button>
        </div>
      </div>

      <div className="m3-glass rounded-[28px] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#F4F7FC]">
            <Server className="h-4 w-4 text-[#00D5FF]" />
            Live Backend Health Status
          </h2>
          <span className={`font-mono text-xs font-semibold ${backendOnline ? 'text-[#22C98B]' : 'text-[#FF8C9A]'}`}>
            {backendOnline ? 'ONLINE' : 'OFFLINE'}
          </span>
        </div>

        {health ? (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl bg-[#080F1F]/65 p-4 text-xs space-y-1.5">
              <p className="font-mono text-[10px] text-[#94A6C8] uppercase">Active Database Backend</p>
              <p className="font-mono font-semibold text-[#4CE1FF]">
                {health.db_backend ?? health.database_dialect} ({health.database_dialect})
              </p>
              <p className="mt-2 font-mono text-[10px] text-[#94A6C8] uppercase">Firebase & Media Limits</p>
              <p className="font-mono text-[11px] text-[#C6D3EA]">
                Backend Firebase:{' '}
                <strong className={health.firebase_configured ? 'text-[#22C98B]' : 'text-[#FFB547]'}>
                  {String(Boolean(health.firebase_configured))}
                </strong>
                {' · '}Client SDK:{' '}
                <strong className={isFirebaseConfigured ? 'text-[#22C98B]' : 'text-[#FFB547]'}>
                  {String(isFirebaseConfigured)}
                </strong>
              </p>
              <p className="font-mono text-[11px] text-[#C6D3EA]">
                Max Image: <strong>{health.max_image_upload_mb ?? 10} MB</strong> · Max Video:{' '}
                <strong>{health.max_video_upload_mb ?? 50} MB</strong>
              </p>
              <p className="mt-3 font-mono text-[10px] text-[#94A6C8] uppercase flex items-center gap-1">
                <KeyRound className="h-3 w-3" /> Key Pool Readiness (Booleans Only)
              </p>
              <div className="grid grid-cols-2 gap-1 font-mono text-[11px] pt-1">
                {Object.entries(health.nvidia_keys_configured).map(([k, v]) => (
                  <span key={k} className="text-[#C6D3EA]">
                    {k}: <strong className={v ? 'text-[#22C98B]' : 'text-[#FFB547]'}>{String(v)}</strong>
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-[#080F1F]/65 p-4 text-xs space-y-1.5">
              <p className="font-mono text-[10px] text-[#94A6C8] uppercase">Configured Runtime Models</p>
              {Object.entries(health.models).map(([k, v]) => (
                <p key={k} className="font-mono text-[11px] text-[#C6D3EA]">
                  {k}: <span className="text-[#4CE1FF]">{v}</span>
                </p>
              ))}
            </div>
          </div>
        ) : (
          <p className="rounded-2xl border border-[#FF5B6E]/30 bg-[#FF5B6E]/10 p-4 text-xs text-[#FFB7C0]">
            Backend did not respond ({lastError ?? 'no response'}). Start the FastAPI server at{' '}
            <code>{API_BASE_URL}</code> to load real database & NVIDIA NIM configuration.
          </p>
        )}
      </div>
    </div>
  );
}
