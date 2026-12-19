import { Shield, KeyRound, Server, AlertTriangle } from 'lucide-react';
import { AgentArchitectureGraph } from '../components/AgentArchitectureGraph';
import { ConnectionStatusBadge } from '../components/ConnectionStatusBadge';
import { useDataSource } from '../context/DataSourceContext';
import { useTheme } from '../context/ThemeContext';
import { CORE_AGENTS } from '../utils/status';

const SYMBOLIC_GUARDS = [
  { name: 'Location Boundary Check', desc: 'Measures exact distance and checks road-side / landmark separation. Always overrides text similarity.' },
  { name: 'Department Routing Matrix', desc: 'Consistent rule table mapping complaint categories and asset clues to the responsible municipal department.' },
  { name: 'Duplicate Prevention Gate', desc: 'Prevents accidental blind merges by combining distance checks, time windows, search matching, and photos.' },
  { name: 'Workflow Transition Guard', desc: 'Validates every status change so complaints move only through approved lifecycle stages.' },
  { name: 'Official Closure Lock', desc: 'Blocks automatic closure until an authorised municipal administrator gives explicit approval.' },
  { name: 'Append-Only Audit Ledger', desc: 'Permanently records every official action, decision rationale, and system safeguard event.' },
];

export function ArchitecturePage() {
  const { health, backendOnline } = useDataSource();
  const { isDark } = useTheme();
  const traces: never[] = [];

  const inkPrimary = isDark ? 'text-[#F4F7FC]' : 'text-slate-900';
  const inkSecondary = isDark ? 'text-[#C6D3EA]' : 'text-slate-600';
  const inkMuted = isDark ? 'text-[#94A6C8]' : 'text-slate-500';
  const cardSurface = isDark
    ? 'glass-panel border border-white/10'
    : 'border border-slate-200 bg-white shadow-[0_8px_24px_-14px_rgba(15,23,42,0.12)]';

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p
            className={`font-mono text-xs font-semibold tracking-widest uppercase ${
              isDark ? 'text-[#4CE1FF]' : 'text-blue-700'
            }`}
          >
            Multi-Agent Architecture
          </p>
          <h1 className={`mt-2 font-display text-4xl font-bold ${inkPrimary}`}>
            CIVIX AI Orchestrator & Routing Matrix
          </h1>
          <p className={`mt-2 max-w-2xl text-sm ${inkSecondary}`}>
            Active AI model details are fetched directly from the live backend health service. Nothing
            is hardcoded or shown as active while offline.
          </p>
        </div>
        <ConnectionStatusBadge online={backendOnline} />
      </div>

      <AgentArchitectureGraph
        health={health}
        traces={traces}
        backendOnline={backendOnline}
      />

      {/* Backend-configured routing table */}
      <div className={`mt-8 overflow-hidden rounded-[24px] ${cardSurface}`}>
        <div
          className={`flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4 ${
            isDark ? 'border-white/10' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <Server className={`h-4 w-4 ${isDark ? 'text-[#00D5FF]' : 'text-blue-700'}`} />
            <h2 className={`font-display text-base font-semibold ${inkPrimary}`}>
              Runtime Model Configuration (Source: /api/health)
            </h2>
          </div>
          {!health && (
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                isDark ? 'text-[#FFC973]' : 'text-amber-700'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Connect backend to load live model IDs
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead
              className={`border-b font-mono text-[10px] tracking-wider uppercase ${
                isDark
                  ? 'border-white/10 bg-[#080F1F]/55 text-[#94A6C8]'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              <tr>
                <th className="px-5 py-3">Agent</th>
                <th className="px-5 py-3">Endpoint Type</th>
                <th className="px-5 py-3">Configured Model ID</th>
                <th className="px-5 py-3">Fallback Policy</th>
                <th className="px-5 py-3">Key Status</th>
              </tr>
            </thead>
            <tbody className={isDark ? 'divide-y divide-white/5' : 'divide-y divide-slate-100'}>
              {CORE_AGENTS.map((a) => {
                const liveModel = health?.models ? health.models[a.modelKey] : null;
                const keyReady = health?.nvidia_keys_configured
                  ? a.id === 'investigation'
                    ? health.nvidia_keys_configured.retrieval
                    : a.id === 'routing'
                      ? health.nvidia_keys_configured.routing
                      : a.id === 'verification'
                        ? health.nvidia_keys_configured.vision
                        : health.nvidia_keys_configured.intake
                  : null;
                return (
                  <tr key={a.id} className={isDark ? 'hover:bg-white/4' : 'hover:bg-slate-50/80'}>
                    <td className="px-5 py-3.5 font-semibold" style={{ color: a.accent }}>
                      {a.label}
                    </td>
                    <td className={`px-5 py-3.5 font-mono text-[11px] ${inkSecondary}`}>
                      {a.endpointType}
                    </td>
                    <td
                      className={`px-5 py-3.5 font-mono text-[11px] ${
                        isDark ? 'text-[#4CE1FF]' : 'text-blue-700'
                      }`}
                    >
                      {liveModel ?? 'Unconfigured (awaiting /api/health)'}
                    </td>
                    <td className={`px-5 py-3.5 ${inkMuted}`}>{a.fallbackRule}</td>
                    <td className="px-5 py-3.5">
                      {keyReady === null ? (
                        <span className={`font-mono text-[10px] ${inkMuted}`}>Unknown</span>
                      ) : keyReady ? (
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium ${
                            isDark
                              ? 'bg-[#22C98B]/15 text-[#52DBA7]'
                              : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                          }`}
                        >
                          Ready
                        </span>
                      ) : (
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium ${
                            isDark
                              ? 'bg-[#FFB547]/15 text-[#FFC973]'
                              : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                          }`}
                        >
                          Pool/Default
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Key Resolution & Symbolic Guardrails */}
      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className={`rounded-[24px] p-6 ${cardSurface}`}>
          <div className="mb-3 flex items-center gap-2">
            <KeyRound className={`h-5 w-5 ${isDark ? 'text-[#FFB547]' : 'text-amber-600'}`} />
            <h3 className={`font-display text-base font-semibold ${inkPrimary}`}>
              Zero-Secret Key Resolution
            </h3>
          </div>
          <ol className={`list-decimal space-y-2 pl-4 text-xs leading-relaxed ${inkSecondary}`}>
            <li>Role-specific environment key</li>
            <li>Comma-separated backup key pool (round-robin rotation on HTTP 429 / timeout)</li>
            <li>Global fallback default key</li>
          </ol>
          <p className={`mt-3 text-[11px] ${inkMuted}`}>
            The frontend never reads, stores, or logs API secrets. Activity logs show only a masked key label.
          </p>
        </div>

        <div className={`rounded-[24px] p-6 lg:col-span-2 ${cardSurface}`}>
          <div className="mb-4 flex items-center gap-2">
            <Shield className={`h-5 w-5 ${isDark ? 'text-[#22C98B]' : 'text-emerald-700'}`} />
            <h3 className={`font-display text-base font-semibold ${inkPrimary}`}>
              Six Deterministic Symbolic Guards (Server-Side)
            </h3>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {SYMBOLIC_GUARDS.map((g) => (
              <div
                key={g.name}
                className={`rounded-xl border p-3.5 ${
                  isDark
                    ? 'border-white/10 bg-[#080F1F]/65'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <p
                  className={`font-mono text-xs font-semibold ${
                    isDark ? 'text-[#4CE1FF]' : 'text-blue-700'
                  }`}
                >
                  {g.name}
                </p>
                <p className={`mt-1 text-[11px] leading-relaxed ${inkSecondary}`}>{g.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
