import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, FileText, Lock, MapPin, TriangleAlert } from 'lucide-react';
import { TrackingPipeline } from '../components/TrackingPipeline';
import { useTheme } from '../context/ThemeContext';

const WORKFLOW_STEPS = [
  {
    code: 'Stage 1',
    title: 'Resident Reports Standing Water (Optional Landmark Omitted)',
    status: 'ASSIGNED' as const,
    stage: 3,
    actor: 'Citizen → Automated Intake, Investigation, Routing & Coordination',
    colorDark: '#60A5FA',
    colorLight: '#1D4ED8',
    detail:
      'A resident submits standing-water evidence near a school corridor without specifying the North or South Gate. CIVIX AI proceeds smoothly without blocking the complaint, assigns it to Stormwater & Drainage, and notes the missing landmark as an open detail to confirm.',
  },
  {
    code: 'Stage 2',
    title: 'Department Clears North Gate Drain & Uploads Media',
    status: 'PENDING_VERIFICATION' as const,
    stage: 6,
    actor: 'Department Official → Photo Verification & Official Lock',
    colorDark: '#FFB547',
    colorLight: '#B45309',
    detail:
      'The assigned field team clears the North Gate drain and uploads completion photo or video evidence. Verification moves the complaint strictly to Pending Verification — never automatically closed. The case remains locked awaiting authorised human review.',
  },
  {
    code: 'Stage 3',
    title: 'Resident Disputes With Opposite-Side Counter-Evidence',
    status: 'DISPUTED' as const,
    stage: 6,
    actor: 'Citizen → Location Check → Verification → Escalation',
    colorDark: '#FF5B6E',
    colorLight: '#BE123C',
    detail:
      'Counter-evidence is submitted from the opposite side of the road. Our location boundary check detects that the pins are across the road and prevents merging the two issues, even if the descriptions sound similar. A permanent dispute record is added, the revision counter updates, and the case escalates for Administrator Review.',
  },
  {
    code: 'Stage 4',
    title: 'Authorised Official Records Explicit Decision',
    status: 'CLOSED' as const,
    stage: 8,
    actor: 'Authorised Municipal Administrator · Official Sign-Off',
    colorDark: '#22C98B',
    colorLight: '#047857',
    detail:
      'An authorised administrator reviews both locations side by side with map pins and evidence media, then records an explicit decision (Split into New Case, Mark Partially Resolved, Reopen, or Approve & Close) with written rationale. All audit history and disputes remain permanently preserved.',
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
          <FileText className="h-3 w-3" /> Workflow Guide
        </span>
      </div>
      <h1 className={`mt-2 font-display text-4xl font-bold ${inkPrimary}`}>
        Opposite-Side Municipal Drainage Dispute (Stages 1 to 4)
      </h1>
      <p className={`mt-3 max-w-3xl text-sm leading-relaxed ${inkSecondary}`}>
        Illustrative walkthrough showing how road-side location checks, permanent dispute records,
        and mandatory Official Approval prevent accidental duplicate merges and premature closures.
        This page explains the workflow and is not live case data.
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
            <span className="font-mono text-xs font-bold uppercase" style={{ color: currentColor }}>
              {current.code} · {current.status.replace(/_/g, ' ')}
            </span>
            <h2 className={`mt-1 font-display text-2xl font-bold ${inkPrimary}`}>
              {current.title}
            </h2>
            <p className={`mt-1 text-xs ${inkMuted}`}>{current.actor}</p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-medium ${
              current.code === 'Stage 4'
                ? isDark
                  ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-300'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : isDark
                  ? 'border-amber-400/35 bg-amber-500/12 text-amber-300'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            {current.code === 'Stage 4' ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )}
            {current.code === 'Stage 4' ? 'Official Decision Logged' : 'Locked for Official Review'}
          </span>
        </div>

        <p className={`mt-4 text-sm leading-relaxed ${inkSecondary}`}>{current.detail}</p>

        <div className="mt-8">
          <TrackingPipeline
            status={current.status}
            officialLock={current.code !== 'Stage 4'}
            orientation="horizontal"
            activeOverride={current.stage}
          />
        </div>

        <div
          className={`mt-6 flex flex-wrap items-center gap-3 border-t pt-5 ${
            isDark ? 'border-white/10' : 'border-slate-200'
          }`}
        >
          <span className={`inline-flex items-center gap-1.5 text-xs ${inkMuted}`}>
            <MapPin className="h-3.5 w-3.5 text-[#00D5FF]" /> North Gate vs. South Gate separation preserved
          </span>
          <span className={`inline-flex items-center gap-1.5 text-xs ${inkMuted}`}>
            <TriangleAlert className="h-3.5 w-3.5 text-[#FFB547]" /> Permanent dispute &amp; audit trail
          </span>
          <div className="ml-auto flex gap-2">
            {active > 0 && (
              <button
                type="button"
                onClick={() => setActive((a) => a - 1)}
                className={`rounded-full border px-4 py-1.5 text-xs font-medium transition ${
                  isDark
                    ? 'border-white/15 text-[#C6D3EA] hover:bg-white/10'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Previous
              </button>
            )}
            {active < WORKFLOW_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setActive((a) => a + 1)}
                className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white"
              >
                Next Stage <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <Link
                to="/register"
                className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white"
              >
                File a Grievance <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
