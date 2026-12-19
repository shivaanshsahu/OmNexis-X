import { Shield, KeyRound, Server, AlertTriangle } from 'lucide-react';
import { AgentArchitectureGraph } from '../components/AgentArchitectureGraph';
import { useDataSource } from '../context/DataSourceContext';
import { CORE_AGENTS } from '../utils/status';
import { DemoDataBadge, LiveApiBadge } from '../components/DemoDataBadge';

const SYMBOLIC_GUARDS = [
  { name: 'geo_check', desc: 'Haversine distance + road-centerline signed-offset & landmark check. ALWAYS overrides semantic similarity.' },
  { name: 'department_router', desc: 'Deterministic ownership matrix mapping category & asset hints to municipal departments.' },
  { name: 'duplicate_guard', desc: 'Anti-blind-merge gate combining geo_check, time window, embeddings/rerank, and visual evidence.' },
  { name: 'state_machine', desc: 'Strict allowed lifecycle transition validator guarding every status mutation.' },
  { name: 'official_lock', desc: 'Hard authorisation lock blocking auto-closure until explicit Administrator sign-off.' },
  { name: 'audit_logger', desc: 'Append-only ledger recording human and guard decisions in audit_logs.' },
];

export function ArchitecturePage() {
  const { health, backendOnline } = useDataSource();
  const isDemoActive = !backendOnline;
  const traces: never[] = [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs font-semibold tracking-widest text-[#00D5FF] uppercase">
            Multi-Agent Architecture
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold text-[#F4F7FC]">
            CIVIX AI Orchestrator & Routing Matrix
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#94A6C8]">
            Model IDs are read dynamically from backend <code>GET /api/health</code>. Never assumed
            or hardcoded as live runtime state.
          </p>
        </div>
        {backendOnline ? <LiveApiBadge /> : <DemoDataBadge label="BACKEND OFFLINE" />}
      </div>

      <AgentArchitectureGraph health={health} traces={traces} isDemoData={isDemoActive} />

      {/* Backend-configured routing table */}
      <div className="glass-panel mt-8 overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-[#00D5FF]" />
            <h2 className="font-display text-base font-semibold text-[#F4F7FC]">
              Runtime Model Configuration (Source: /api/health)
            </h2>
          </div>
          {!health && (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#FFC973]">
              <AlertTriangle className="h-3.5 w-3.5" />
              Connect backend to load live model IDs
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-[#080F1F]/55 font-mono text-[10px] tracking-wider text-[#94A6C8] uppercase">
              <tr>
                <th className="px-5 py-3">Agent</th>
                <th className="px-5 py-3">Endpoint Type</th>
                <th className="px-5 py-3">Configured Model ID</th>
                <th className="px-5 py-3">Fallback Policy</th>
                <th className="px-5 py-3">Key Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {CORE_AGENTS.map((a) => {
                const liveModel = health ? health.models[a.modelKey] : null;
                const keyReady = health
                  ? a.id === 'investigation'
                    ? health.nvidia_keys_configured.retrieval
                    : a.id === 'routing'
                      ? health.nvidia_keys_configured.routing
                      : a.id === 'verification'
                        ? health.nvidia_keys_configured.vision
                        : health.nvidia_keys_configured.intake
                  : null;
                return (
                  <tr key={a.id} className="hover:bg-white/4">
                    <td className="px-5 py-3.5 font-semibold text-[#F4F7FC]" style={{ color: a.accent }}>
                      {a.label}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-[#C6D3EA]">
                      {a.endpointType}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-[#4CE1FF]">
                      {liveModel ?? 'Unconfigured (awaiting /api/health)'}
                    </td>
                    <td className="px-5 py-3.5 text-[#94A6C8]">{a.fallbackRule}</td>
                    <td className="px-5 py-3.5">
                      {keyReady === null ? (
                        <span className="font-mono text-[10px] text-[#94A6C8]">Unknown</span>
                      ) : keyReady ? (
                        <span className="rounded-full bg-[#22C98B]/15 px-2 py-0.5 font-mono text-[10px] text-[#52DBA7]">
                          Ready
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#FFB547]/15 px-2 py-0.5 font-mono text-[10px] text-[#FFC973]">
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
        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-3 flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[#FFB547]" />
            <h3 className="font-display text-base font-semibold text-[#F4F7FC]">
              Zero-Secret Key Resolution
            </h3>
          </div>
          <ol className="list-decimal space-y-2 pl-4 text-xs leading-relaxed text-[#C6D3EA]">
            <li>Role-specific environment key</li>
            <li>Comma-separated backup key pool (round-robin rotation on HTTP 429 / timeout)</li>
            <li>Global fallback default key</li>
          </ol>
          <p className="mt-3 text-[11px] text-[#94A6C8]">
            Frontend never reads, stores, or logs API secrets. Traces expose only masked <code>key_alias</code>.
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-6 lg:col-span-2">
          <div className="mb-4 flex items-center gap-2">
            <Shield className="h-5 w-5 text-[#22C98B]" />
            <h3 className="font-display text-base font-semibold text-[#F4F7FC]">
              Six Deterministic Symbolic Guards (FastAPI Python)
            </h3>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {SYMBOLIC_GUARDS.map((g) => (
              <div key={g.name} className="rounded-xl border border-white/10 bg-[#080F1F]/65 p-3">
                <p className="font-mono text-xs font-semibold text-[#00D5FF]">{g.name}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#94A6C8]">{g.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
