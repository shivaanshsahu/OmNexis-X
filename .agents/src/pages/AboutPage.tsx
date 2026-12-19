import { Link } from 'react-router-dom';
import { Shield, Eye, Scale, Compass, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export function AboutPage() {
  const { session } = useAuth();
  const isStaff = session?.role === 'DEPARTMENT_OFFICIAL' || session?.role === 'ADMINISTRATOR';
  const { isDark } = useTheme();
  const inkPrimary = isDark ? 'text-[#F4F7FC]' : 'text-slate-900';
  const inkSecondary = isDark ? 'text-[#C6D3EA]' : 'text-slate-600';
  const cardSurface = isDark
    ? 'glass-panel border border-white/10'
    : 'border border-slate-200 bg-white shadow-[0_8px_24px_-14px_rgba(15,23,42,0.12)]';

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <p
        className={`font-mono text-xs font-semibold tracking-widest uppercase ${
          isDark ? 'text-[#4CE1FF]' : 'text-blue-700'
        }`}
      >
        About CIVIX AI
      </p>
      <h1 className={`mt-2 font-display text-4xl font-bold ${inkPrimary}`}>
        Engineering public trust through verifiable AI governance.
      </h1>
      <p className={`mt-4 max-w-3xl text-base leading-relaxed ${inkSecondary}`}>
        CIVIX AI is a municipal grievance verification and dispute-resolution platform built to
        address two systemic failures in public service operations:{' '}
        <strong className={inkPrimary}>blind duplicate merging</strong> that conceals unresolved
        hazards across road corridors, and{' '}
        <strong className={inkPrimary}>premature case closure</strong> triggered by a single
        unverified completion upload.
      </p>

      <div className="mt-12 grid gap-5 md:grid-cols-2">
        {[
          {
            icon: Shield,
            color: isDark ? '#FFB547' : '#B45309',
            title: 'Official Decision Authority Red Line',
            desc: 'AI agents assist with triage, geospatial deduplication, evidence comparison, routing, and escalation — while an authorised human municipal official always retains final sign-off power to close or override a dispute.',
          },
          {
            icon: Compass,
            color: isDark ? '#16D6B0' : '#0F766E',
            title: 'Hybrid AI & Rule-Based Safeguards',
            desc: 'Language, search, vision, and decision models work alongside strict safety rules: location boundary checks, department routing, duplicate prevention, workflow validation, official closure locks, and permanent audit logging.',
          },
          {
            icon: Eye,
            color: isDark ? '#00D5FF' : '#0284C7',
            title: 'Full Traceability & Strict Live Data',
            desc: 'Every automated review records ordered steps (Plan, Tool Checks, Findings, and Final Recommendation) with response timing and masked key references. When offline, consoles clearly show disconnected status with zero fake records.',
          },
          {
            icon: Scale,
            color: isDark ? '#AE91FF' : '#6D28D9',
            title: 'Non-Destructive Case Memory',
            desc: 'Disputes, prior conclusions, and split child grievances remain preserved in an append-only ledger so citizens and municipal auditors can trace every resolution decision end to end.',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className={`rounded-[22px] p-6 ${cardSurface}`}>
              <div
                className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl border ${
                  isDark ? 'border-white/10 bg-white/6' : 'border-slate-200 bg-slate-50'
                }`}
                style={{ color: item.color }}
              >
                <Icon className="h-5 w-5" />
              </div>
              <h2 className={`font-display text-lg font-semibold ${inkPrimary}`}>{item.title}</h2>
              <p className={`mt-2 text-xs leading-relaxed ${inkSecondary}`}>{item.desc}</p>
            </div>
          );
        })}
      </div>

      <div className={`mt-10 rounded-[24px] p-6 sm:p-8 ${cardSurface}`}>
        <h2 className={`font-display text-xl font-bold ${inkPrimary}`}>
          Four Core Operational Principles
        </h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {[
            'Verify before acting: Check coordinates, road-side relation, evidence media, and history before routing or merging.',
            'Revise conclusions when new evidence arrives: Record every update safely without erasing prior records.',
            'Explicitly state remaining uncertainty: Surface GPS drift, missing angles, occlusion, and lookup fallbacks.',
            'Never over-block safe actions: Proceed with intake and routing even when minor optional details like gate landmarks are omitted.',
          ].map((rule) => (
            <div
              key={rule}
              className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                isDark
                  ? 'border-white/8 bg-[#080F1F]/65 text-[#C6D3EA]'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              <CheckCircle2
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  isDark ? 'text-[#22C98B]' : 'text-emerald-600'
                }`}
              />
              <span>{rule}</span>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          {isStaff ? (
            <Link
              to="/architecture"
              className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold text-white"
            >
              Explore AI Architecture <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <Link
              to={session ? '/citizen' : '/login'}
              className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold text-white"
            >
              {session ? 'Open My Dashboard' : 'Sign In with Email'} <ArrowRight className="h-4 w-4" />
            </Link>
          )}
          <Link
            to="/how-it-works"
            className={`inline-flex items-center rounded-full border px-5 py-2.5 text-xs font-medium transition ${
              isDark
                ? 'border-white/15 bg-white/5 text-[#F4F7FC] hover:bg-white/10'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            View Workflow Walkthrough
          </Link>
        </div>
      </div>
    </div>
  );
}
