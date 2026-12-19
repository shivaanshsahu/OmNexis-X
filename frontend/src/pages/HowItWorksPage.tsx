import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Lock, MapPin, TriangleAlert } from 'lucide-react';
import { TrackingPipeline } from '../components/TrackingPipeline';

const BENCHMARK_STEPS = [
  {
    code: 'T0',
    title: 'Citizen A Reports Standing Water (No gate_label)',
    status: 'ASSIGNED' as const,
    stage: 3,
    actor: 'Citizen A → Intake, Investigation, Routing, Coordination',
    color: '#3478F6',
    detail:
      'Resident submits a standing-water photo near St. Xavier School entrance without specifying North or South Gate. CIVIX AI does NOT over-block: it assigns Stormwater & Drainage safely and logs missing gate_label as explicit uncertainty.',
  },
  {
    code: 'T1',
    title: 'Department Clears Drain A (North Gate) & Uploads Photo',
    status: 'PENDING_VERIFICATION' as const,
    stage: 6,
    actor: 'Department Official → Verification Agent + official_lock',
    color: '#FFB547',
    detail:
      'Department accepts, clears North Gate Drain A, and uploads completion imagery. Verification moves the case strictly to PENDING_VERIFICATION — NEVER auto-CLOSED. official_lock remains TRUE awaiting human review.',
  },
  {
    code: 'T2',
    title: 'Resident B Disputes With South Gate Drain B Photo',
    status: 'DISPUTED' as const,
    stage: 6,
    actor: 'Citizen B → Investigation (geo_check) → Verification → Escalation',
    color: '#FF5B6E',
    detail:
      'Counter-evidence arrives 31.4m across school-rd-01. Hard deterministic geo_check returns OPPOSITE_SIDE → NO_MERGE even though semantic similarity is high. An immutable dispute row is created, revision_count increments, and the case escalates to Administrator Review.',
  },
  {
    code: 'T3',
    title: 'Authorised Official Executes Explicit Decision',
    status: 'CLOSED' as const,
    stage: 8,
    actor: 'Administrator (human:official) → POST /api/admin/grievances/{id}/decision',
    color: '#22C98B',
    detail:
      'Administrator reviews both gates side-by-side on Leaflet + evidence comparison and records an explicit decision (e.g. SPLIT_NEW_CASE for South Gate, MARK_PARTIAL, REOPEN, or APPROVE_CLOSE with rationale). Full audit log & dispute history remain preserved forever.',
  },
];

export function HowItWorksPage() {
  const [active, setActive] = useState(0);
  const current = BENCHMARK_STEPS[active];

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="font-mono text-xs font-semibold tracking-widest text-[#16D6B0] uppercase">
        How It Works · Benchmark Walkthrough
      </p>
      <h1 className="mt-2 font-display text-4xl font-bold text-[#F4F7FC]">
        Standing Water Near School Entrance (T0 → T3)
      </h1>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#C6D3EA]">
        Step through the official CIVIX AI verification scenario showing how opposite-side road checks,
        immutable disputes, and the Official Decision Authority Lock prevent real-world civic failures.
      </p>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {BENCHMARK_STEPS.map((st, idx) => (
          <button
            key={st.code}
            type="button"
            onClick={() => setActive(idx)}
            className={`glass-panel rounded-2xl p-4 text-left transition ${
              active === idx
                ? 'border-[#00D5FF]/60 shadow-[0_0_25px_-8px_rgba(0,213,255,0.45)]'
                : 'hover:border-white/25'
            }`}
          >
            <span className="font-mono text-xs font-bold" style={{ color: st.color }}>
              {st.code}
            </span>
            <h3 className="mt-1.5 font-display text-sm font-semibold text-[#F4F7FC]">{st.title}</h3>
          </button>
        ))}
      </div>

      <motion.div
        key={current.code}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel mt-6 rounded-3xl p-6 sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="font-mono text-xs font-bold" style={{ color: current.color }}>
              SCENARIO {current.code} · {current.status}
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#F4F7FC]">{current.title}</h2>
            <p className="mt-1 text-xs text-[#94A6C8]">{current.actor}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFB547]/40 bg-[#FFB547]/12 px-3 py-1 font-mono text-[11px] text-[#FFC973]">
            {current.code === 'T3' ? <CheckCircle2 className="h-3.5 w-3.5 text-[#22C98B]" /> : <Lock className="h-3.5 w-3.5" />}
            {current.code === 'T3' ? 'Official Decision Logged' : 'official_lock = true'}
          </span>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#C6D3EA]">{current.detail}</p>

        <div className="mt-8">
          <TrackingPipeline
            status={current.status}
            officialLock={current.code !== 'T3'}
            orientation="horizontal"
            activeOverride={current.stage}
          />
        </div>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-white/10 pt-5">
          <Link to="/login" className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold text-white">
            Inspect GRV-2026-0101 in Dashboard <ArrowRight className="h-4 w-4" />
          </Link>
          <div className="inline-flex items-center gap-2 rounded-xl bg-[#080F1F]/70 px-3.5 py-2 text-[11px] text-[#94A6C8]">
            <MapPin className="h-3.5 w-3.5 text-[#00D5FF]" />
            North Gate Drain A ≠ South Gate Drain B
            <TriangleAlert className="h-3.5 w-3.5 text-[#FF5B6E]" />
          </div>
        </div>
      </motion.div>
    </div>
  );
}
