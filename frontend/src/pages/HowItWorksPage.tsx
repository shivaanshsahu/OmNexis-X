import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, FileText, Lock, MapPin, TriangleAlert } from 'lucide-react';
import { TrackingPipeline } from '../components/TrackingPipeline';
import { useTheme } from '../context/ThemeContext';

const WORKFLOW_STEPS = [
  {
    code: 'T0',
    title: 'Resident Reports Standing Water (No gate_label)',
    status: 'ASSIGNED' as const,
    stage: 3,
    actor: 'Citizen -> Intake, Investigation, Routing, Coordination',
    colorDark: '#60A5FA',
    colorLight: '#1D4ED8',
    detail:
      'A resident submits standing-water evidence near a school corridor without specifying North or South Gate. CIVIX AI proceeds with non-blocking intake, routes the ticket safely to Stormwater & Drainage, and logs missing gate_label as explicit uncertainty.',
  },
  {
    code: 'T1',
    title: 'Department Clears North Gate Drain & Uploads Media',
    status: 'PENDING_VERIFICATION' as const,
    stage: 6,
    actor: 'Department Official -> Verification Agent + official_lock',
    colorDark: '#FFB547',
    colorLight: '#B45309',
    detail:
      'The assigned field team clears the North Gate drain and uploads completion photo or video evidence. Verification transitions the ticket strictly to PENDING_VERIFICATION — never auto-CLOSED. official_lock remains TRUE awaiting human review.',
  },
  {
    code: 'T2',
    title: 'Resident Disputes With Opposite-Side Counter-Evidence',
    status: 'DISPUTED' as const,
    stage: 6,
    actor: 'Citizen -> Investigation (geo_check) -> Verification -> Escalation',
    colorDark: '#FF5B6E',
    colorLight: '#BE123C',
    detail:
      'Counter-evidence is submitted across the road centerline. Deterministic geo_check evaluates OPPOSITE_SIDE -> NO_MERGE even when semantic text similarity is high. An immutable dispute record is appended, revision_count increments, and the case escalates to Administrator Review.',
  },
  {
    code: 'T3',
    title: 'Authorised Official Records Explicit Decision',
    status: 'CLOSED' as const,
    stage: 8,
    actor: 'Administrator (human:official) -> POST /api/admin/grievances/{id}/decision',
    colorDark: '#22C98B',
    colorLight: '#047857',
    detail:
      'An authorised administrator reviews both curb locations side by side with map pins and evidence media, then records an explicit decision (SPLIT_NEW_CASE, MARK_PARTIAL, REOPEN, or APPROVE_CLOSE) with written rationale. Audit logs and disputes remain immutable.',
  },
];

export function HowItWorksPage() {
  const { isDark } = useTheme();
  const [active, setActive] = useState(0);
  const current = WORKFLOW_STEPS[active];
  const currentColor = isDark ? current.colorDark : current.colorLight;

  const inkPrimary = isDark ? 'text-[#F4F7FC]' : 'text-slate-900';
  const inkSecondary = isDark ? 'text-[#C6D3EA]' : 'text-slate-600';
  const inkMuted = isDark ? 'text-[#94A6C8]' : 'text-slate-500';
  const cardSurface = isDark
    ? 'glass-panel border border-white/10'
    : 'border border-slate-200 bg-white shadow-[0_8px_24px_-14px_rgba(15,23,42,0.12)]';

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center gap-2.5">
        <p
          className={`font-mono text-xs font-semibold tracking-widest uppercase ${
            isDark ? 'text-[#16D6B0]' : 'text-teal-700'
          }`}
        >
          Example Workflow Scenario
        </p>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${
            isDark
              ? 'border-white/12 bg-white/6 text-[#94A6C8]'
              : 'border-slate-200 bg-slate-100 text-slate-600'
          }`}
        >
          <FileText className="h-3 w-3" /> Workflow Documentation
        </span>
      </div>
      <h1 className={`mt-2 font-display text-4xl font-bold ${inkPrimary}`}>
        Opposite-Side Municipal Drainage Dispute (T0 -&gt; T3)
      </h1>
      <p className={`mt-3 max-w-3xl text-sm leading-relaxed ${inkSecondary}`}>
        Illustrative operational walkthrough documenting how geospatial centerline checks,
        immutable disputes, and the Official Decision Authority Lock prevent silent duplicate merges
        and premature closures. This page is product documentation and not live backend case data.
      </p>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {WORKFLOW_STEPS.map((st, idx) => {
          const stColor = isDark ? st.colorDark : st.colorLight;
          const isSelected = active === idx;
          return (
            <button
              key={st.code}
              type="button"
              onClick={() => setActive(idx)}
              className={`rounded-2xl p-4 text-left transition ${cardSurface} ${
                isSelected
                  ? isDark
                    ? 'border-[#3B82F6]/65 bg-[#101D35]/90 ring-1 ring-[#3B82F6]/35'
                    : 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600/20'
                  : isDark
                    ? 'hover:border-white/25'
                    : 'hover:border-slate-300'
              }`}
            >
              <span className="font-mono text-xs font-bold" style={{ color: stColor }}>
                {st.code}
              </span>
              <h3 className={`mt-1.5 font-display text-sm font-semibold ${inkPrimary}`}>
                {st.title}
              </h3>
            </button>
          );
        })}
      </div>

      <motion.div
        key={current.code}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={`mt-6 rounded-[26px] p-6 sm:p-8 ${cardSurface}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="font-mono text-xs font-bold" style={{ color: currentColor }}>
              STEP {current.code} · {current.status}
            </span>
            <h2 className={`mt-1 font-display text-2xl font-bold ${inkPrimary}`}>
              {current.title}
            </h2>
            <p className={`mt-1 text-xs ${inkMuted}`}>{current.actor}</p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-medium ${
              current.code === 'T3'
                ? isDark
                  ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-300'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : isDark
                  ? 'border-amber-400/35 bg-amber-500/12 text-amber-300'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            {current.code === 'T3' ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )}
            {current.code === 'T3' ? 'Official Decision Logged' : 'official_lock = true'}
          </span>
        </div>

        <p className={`mt-4 text-sm leading-relaxed ${inkSecondary}`}>{current.detail}</p>

        <div className="mt-8">
          <TrackingPipeline
            status={current.status}
            officialLock={current.code !== 'T3'}
            orientation="horizontal"
            activeOverride={current.stage}
          />
        </div>

        <div
          className={`mt-6 flex flex-wrap items-center gap-3 border-t pt-5 ${
            isDark ? 'border-white/10' : 'border-slate-200'
          }`}
        >
          <Link
            to="/login"
            className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold text-white"
          >
            Open Operations Console <ArrowRight className="h-4 w-4" />
          </Link>
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] ${
              isDark
                ? 'border-white/10 bg-[#080F1F]/70 text-[#94A6C8]'
                : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            <MapPin className={`h-3.5 w-3.5 ${isDark ? 'text-[#00D5FF]' : 'text-blue-600'}`} />
            North Gate Drain != South Gate Drain
            <TriangleAlert
              className={`h-3.5 w-3.5 ${isDark ? 'text-[#FF5B6E]' : 'text-rose-600'}`}
            />
          </div>
        </div>
      </motion.div>
    </div>
  );
}
