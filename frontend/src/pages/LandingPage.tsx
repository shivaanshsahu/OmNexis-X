import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Compass,
  FileCheck2,
  GitBranch,
  Lock,
  MapPin,
  Radar,
  Scale,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  TriangleAlert,
} from 'lucide-react';
import { CORE_AGENTS, LIFECYCLE_STAGES } from '../utils/status';
import { AgentIcon } from '../components/AgentCard';
import { TrackingPipeline } from '../components/TrackingPipeline';
import { AgentDetailDrawer } from '../components/AgentDetailDrawer';
import { NeuralExpressive3D } from '../components/NeuralExpressive3D';
import { useDataSource } from '../context/DataSourceContext';
import { CountUpNumber } from '../animations/CountUpNumber';
import { DemoDataBadge } from '../components/DemoDataBadge';
import type { CoreAgentMeta } from '../types/ui';
import {
  fadeUpItem,
  staggerContainer,
  M3_SPRING_EXPRESSIVE,
  M3_SPRING_SPATIAL,
} from '../animations/variants';

export function LandingPage() {
  const { health, backendOnline } = useDataSource();
  const [selectedAgent, setSelectedAgent] = useState<CoreAgentMeta | null>(null);
  const [previewStage, setPreviewStage] = useState(6);
  const isDemoActive = !backendOnline;
  const demoTraces: never[] = [];

  return (
    <div className="overflow-x-clip">
      {/* HERO SECTION */}
      <section className="relative mx-auto max-w-7xl px-4 pt-12 pb-20 sm:px-6 lg:px-8 lg:pt-20 lg:pb-28">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Copy Column */}
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="show"
            className="lg:col-span-6"
          >
            <motion.div
              variants={fadeUpItem}
              className="m3-glass-pill inline-flex items-center gap-2 rounded-full border border-[#00D5FF]/35 bg-[#00D5FF]/10 px-4 py-1.5 text-[11px] font-medium text-[#4CE1FF]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Autonomous Multi-Agent Civic Accountability
            </motion.div>

            <motion.h1
              variants={fadeUpItem}
              className="mt-6 font-display text-4xl font-bold leading-[1.08] tracking-tight text-[#F4F7FC] sm:text-5xl lg:text-[56px]"
            >
              From Public Complaints to{' '}
              <span className="text-gradient-civix">Verified Solutions.</span>
            </motion.h1>

            <motion.p
              variants={fadeUpItem}
              className="mt-5 max-w-xl text-base leading-relaxed text-[#C6D3EA]"
            >
              CIVIX AI uses intelligent autonomous agents to investigate, coordinate, track, and
              verify civic grievances—bringing transparency and accountability to public services.
            </motion.p>

            <motion.div variants={fadeUpItem} className="mt-8 flex flex-wrap gap-3">
              <motion.div
                whileHover={{ y: -2, scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={M3_SPRING_EXPRESSIVE}
              >
                <Link
                  to="/register"
                  className="btn-gradient-primary inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white"
                >
                  Report a Grievance
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </motion.div>
              <motion.div
                whileHover={{ y: -2, scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={M3_SPRING_EXPRESSIVE}
              >
                <Link
                  to="/architecture"
                  className="m3-glass-pill inline-flex items-center gap-2 rounded-full border border-[#00D5FF]/35 bg-[#00D5FF]/12 px-6 py-3 text-sm font-semibold text-[#4CE1FF] transition hover:bg-[#00D5FF]/22"
                >
                  Explore AI Platform
                </Link>
              </motion.div>
              <motion.div
                whileHover={{ y: -2, scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={M3_SPRING_EXPRESSIVE}
              >
                <Link
                  to="/login"
                  className="m3-glass-pill inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 py-3 text-sm font-medium text-[#F4F7FC] transition hover:border-white/30 hover:bg-white/12"
                >
                  Access Dashboard
                </Link>
              </motion.div>
            </motion.div>

            <motion.div
              variants={fadeUpItem}
              className="mt-8 flex flex-wrap items-center gap-2.5 text-xs text-[#94A6C8]"
            >
              <span className="m3-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1">
                <Lock className="h-3.5 w-3.5 text-[#FFB547]" />
                Human Official Sign-Off Lock
              </span>
              <span className="m3-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1">
                <Compass className="h-3.5 w-3.5 text-[#16D6B0]" />
                Road-Side Geo Guard
              </span>
              <span className="m3-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1">
                <ShieldCheck className="h-3.5 w-3.5 text-[#22C98B]" />
                Immutable Dispute History
              </span>
            </motion.div>
          </motion.div>

          {/* Animated Ecosystem Showcase — Neural Expressive 3D */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={M3_SPRING_SPATIAL}
            className="relative lg:col-span-6"
          >
            <div
              data-neural-stage
              style={{ borderRadius: '28px' }}
              className="m3-glass gradient-border relative rounded-[28px] p-4 sm:p-5"
            >
              {/* Radial background glow behind WebGL scene */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[28px] bg-[radial-gradient(circle_at_50%_52%,rgba(0,213,255,0.16),rgba(133,91,255,0.08)_42%,transparent_72%)]"
              />

              <div className="relative z-10 mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="m3-glass-pill inline-flex items-center gap-1.5 rounded-full border border-[#00D5FF]/35 bg-[#00D5FF]/12 px-3 py-1 font-mono text-[10px] font-semibold tracking-wider text-[#4CE1FF] uppercase">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#00D5FF] shadow-[0_0_8px_#00D5FF]" />
                    NEURAL EXPRESSIVE · 3D
                  </span>
                </div>
                <DemoDataBadge label="SIMULATED VISUAL" />
              </div>

              <div className="relative z-10 w-full sm:h-[420px] lg:h-[440px]">
                {/* Real-time Three.js WebGL centerpiece */}
                <div className="relative h-[250px] w-full overflow-hidden rounded-[22px] sm:h-full sm:rounded-[24px]">
                  <NeuralExpressive3D variant="hero" />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center sm:bottom-3"
                  >
                    <span className="m3-glass-pill rounded-full px-3 py-0.5 font-mono text-[9px] tracking-widest text-[#94A6C8] uppercase">
                      Live WebGL
                    </span>
                  </div>
                </div>

                {/* Floating cards: stacked responsive grid on < sm mobile, orbital around 3D core on sm+ */}
                <div className="mt-4 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 sm:contents">
                  {/* Floating Complaint Card 1 */}
                  <motion.div
                    animate={{ y: [0, -7, 0] }}
                    transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
                    whileHover={{ scale: 1.03, y: -4 }}
                    className="m3-glass-elevated m3-shape-morph rounded-[22px] border border-[#3478F6]/40 p-3 shadow-xl sm:absolute sm:top-2 sm:left-2 sm:z-20 sm:w-[168px]"
                  >
                    <div className="flex items-center justify-between gap-1 font-mono text-[9px]">
                      <span className="text-[#6CA2FF]">GRV-0101</span>
                      <span className="rounded-full bg-[#00D5FF]/15 px-2 py-0.5 text-[#00D5FF]">
                        INTAKE
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] font-semibold leading-tight text-[#F4F7FC]">
                      Waterlogging at School Entrance
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[10px] text-[#94A6C8]">
                      <MapPin className="h-2.5 w-2.5 shrink-0 text-[#16D6B0]" /> gate_label omitted
                    </p>
                  </motion.div>

                  {/* Floating Geo-Guard Card 2 */}
                  <motion.div
                    animate={{ y: [0, 7, 0] }}
                    transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
                    whileHover={{ scale: 1.03, y: -4 }}
                    className="m3-glass-elevated m3-shape-morph rounded-[22px] border border-[#FF5B6E]/40 p-3 shadow-xl sm:absolute sm:top-2 sm:right-2 sm:z-20 sm:w-[172px]"
                  >
                    <div className="flex items-center gap-1.5 font-mono text-[9px] font-semibold text-[#FF8C9A]">
                      <TriangleAlert className="h-3 w-3 shrink-0" /> NO_MERGE GUARD
                    </div>
                    <p className="mt-1.5 text-[11px] font-semibold text-[#F4F7FC]">
                      OPPOSITE_SIDE · 31.4m
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#94A6C8]">
                      South Gate ≠ North Gate
                    </p>
                  </motion.div>

                  {/* Floating Verification Card 3 */}
                  <motion.div
                    animate={{ y: [0, -6, 0] }}
                    transition={{ duration: 5.8, repeat: Infinity, ease: 'easeInOut', delay: 1.1 }}
                    whileHover={{ scale: 1.03, y: -4 }}
                    className="m3-glass-elevated m3-shape-morph rounded-[22px] border border-[#FFB547]/40 p-3 shadow-xl sm:absolute sm:bottom-2 sm:left-2 sm:z-20 sm:w-[186px]"
                  >
                    <div className="flex items-center gap-1.5 font-mono text-[9px] font-semibold text-[#FFC973]">
                      <Lock className="h-3 w-3 shrink-0" /> OFFICIAL_LOCK = TRUE
                    </div>
                    <p className="mt-1.5 text-[11px] font-semibold text-[#F4F7FC]">
                      Awaiting Human Approval
                    </p>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full w-[78%] rounded-full bg-gradient-to-r from-[#00D5FF] to-[#FFB547]"
                      />
                    </div>
                  </motion.div>

                  {/* Floating Verified Card 4 */}
                  <motion.div
                    animate={{ y: [0, 6, 0] }}
                    transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
                    whileHover={{ scale: 1.03, y: -4 }}
                    className="m3-glass-elevated m3-shape-morph rounded-[22px] border border-[#22C98B]/40 p-3 shadow-xl sm:absolute sm:bottom-2 sm:right-2 sm:z-20 sm:w-[168px]"
                  >
                    <div className="flex items-center gap-1.5 font-mono text-[9px] font-semibold text-[#52DBA7]">
                      <CheckCircle2 className="h-3 w-3 shrink-0" /> AUDIT VERIFIED
                    </div>
                    <p className="mt-1.5 text-[11px] font-semibold text-[#F4F7FC]">
                      Immutable Trace Ledger
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#94A6C8]">
                      Zero blind closures
                    </p>
                  </motion.div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* PLATFORM OVERVIEW */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-semibold tracking-widest text-[#00D5FF] uppercase">
            Platform Overview
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold text-[#F4F7FC]">
            Built to stop blind merges and premature closures.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#94A6C8]">
            Traditional municipal portals collapse distinct complaints into one ticket and close cases
            on a single photo. CIVIX AI pairs specialised AI agents with deterministic Python checks
            so every action stays verifiable and accountable.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: <Radar className="h-6 w-6 text-[#00D5FF]" />,
              title: 'Spatial-First Deduplication',
              desc: 'Road-centerline signed-offset & landmark checks ALWAYS override high text similarity so opposite-side grievances are never silently merged.',
              accent: '#00D5FF',
            },
            {
              icon: <FileCheck2 className="h-6 w-6 text-[#22C98B]" />,
              title: 'Before / After Evidence Audit',
              desc: 'Compares initial resident evidence, department completion photos, and citizen dispute uploads — surfacing occlusion, lighting, and uncertainty honestly.',
              accent: '#22C98B',
            },
            {
              icon: <Scale className="h-6 w-6 text-[#FFB547]" />,
              title: 'Mandatory Human Authority',
              desc: 'An authorised municipal official always retains final decision authority. Neither AI confidence nor completion photos can unlock official_lock.',
              accent: '#FFB547',
            },
          ].map((card) => (
            <motion.div
              key={card.title}
              whileHover={{ y: -5, scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              transition={M3_SPRING_EXPRESSIVE}
              className="m3-glass m3-shape-morph relative overflow-hidden rounded-[28px] p-6"
            >
              <div
                className="absolute inset-x-0 top-0 h-[2px]"
                style={{ background: `linear-gradient(90deg, ${card.accent}, transparent)` }}
              />
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/12 bg-[#080F1F]/65">
                {card.icon}
              </div>
              <h3 className="font-display text-lg font-semibold text-[#F4F7FC]">{card.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#94A6C8]">{card.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-semibold tracking-widest text-[#16D6B0] uppercase">
              How CIVIX AI Works
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold text-[#F4F7FC]">
              Four transparent stages from report to verified sign-off
            </h2>
          </div>
          <Link
            to="/how-it-works"
            className="m3-glass-pill inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-[#00D5FF] transition hover:border-[#00D5FF]/40 hover:bg-[#00D5FF]/12"
          >
            Walk through the school-gate benchmark <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            { step: '01', title: 'Non-Blocking Intake', desc: 'Citizens report issues with optional photo, GPS pin, and landmark. Missing minor fields are logged as uncertainty rather than rejected.', color: '#3478F6' },
            { step: '02', title: 'Investigate & Route', desc: 'Semantic retrieval + hard geo_check prevent blind merges while Routing assigns the right municipal department deterministically.', color: '#00D5FF' },
            { step: '03', title: 'Execute & Challenge', desc: 'Departments accept, reject with reason, or submit completion evidence. Residents can confirm or file counter-evidence disputes immutably.', color: '#855BFF' },
            { step: '04', title: 'Verify & Official Lock', desc: 'Verification checks evidence contradictions and escalates risk. Only explicit Authorised Official approval closes the case.', color: '#22C98B' },
          ].map((s) => (
            <motion.div
              key={s.step}
              whileHover={{ y: -4 }}
              transition={M3_SPRING_EXPRESSIVE}
              className="m3-glass m3-shape-morph rounded-[26px] p-5"
            >
              <span
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/12 bg-[#080F1F]/60 font-mono text-xs font-bold"
                style={{ color: s.color }}
              >
                {s.step}
              </span>
              <h3 className="mt-3.5 font-display text-base font-semibold text-[#F4F7FC]">{s.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#94A6C8]">{s.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* SIX SPECIALISED AI AGENTS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-semibold tracking-widest text-[#855BFF] uppercase">
              Six Specialised AI Agents
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold text-[#F4F7FC]">
              Coordinated intelligence, guarded by hard rules
            </h2>
          </div>
          <Link
            to="/architecture"
            className="m3-glass-pill inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-[#AE91FF] transition hover:border-[#855BFF]/45 hover:bg-[#855BFF]/14"
          >
            Open interactive topology <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CORE_AGENTS.map((agent) => (
            <motion.button
              key={agent.id}
              type="button"
              whileHover={{ y: -5, scale: 1.01 }}
              whileTap={{ scale: 0.985 }}
              transition={M3_SPRING_EXPRESSIVE}
              onClick={() => setSelectedAgent(agent)}
              className="m3-glass m3-shape-morph group relative flex flex-col overflow-hidden rounded-[26px] p-5 text-left transition hover:border-white/25"
            >
              <div
                className="absolute inset-x-0 top-0 h-[2px]"
                style={{ background: `linear-gradient(90deg, ${agent.accent}, transparent)` }}
              />
              <div className="flex items-center gap-3">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/12"
                  style={{ backgroundColor: `${agent.accent}20`, color: agent.accent }}
                >
                  <AgentIcon id={agent.id} className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-semibold text-[#F4F7FC] transition-colors group-hover:text-[#00D5FF]">
                    {agent.label}
                  </h3>
                  <span className="mt-0.5 inline-flex rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[9px] text-[#94A6C8]">
                    {agent.endpointType}
                  </span>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[#94A6C8]">{agent.purpose}</p>
              <div
                className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] font-medium"
                style={{ color: agent.accent }}
              >
                <span>Inspect agent contract</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* COMPLAINT LIFECYCLE ANIMATION */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="m3-glass rounded-[28px] p-6 sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-semibold tracking-widest text-[#00D5FF] uppercase">
                Interactive Lifecycle
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#F4F7FC]">
                9-Stage Accountability Pipeline
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {LIFECYCLE_STAGES.map((st, idx) => (
                <motion.button
                  key={st.key}
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  transition={M3_SPRING_EXPRESSIVE}
                  onClick={() => setPreviewStage(idx)}
                  className={`h-8 w-8 rounded-full font-mono text-[11px] transition ${
                    previewStage === idx
                      ? 'bg-[#00D5FF] font-semibold text-[#080F1F] shadow-[0_0_16px_rgba(0,213,255,0.45)]'
                      : 'm3-glass-pill text-[#94A6C8] hover:bg-white/12 hover:text-white'
                  }`}
                >
                  {idx + 1}
                </motion.button>
              ))}
            </div>
          </div>

          <TrackingPipeline
            status={previewStage === 8 ? 'CLOSED' : 'IN_PROGRESS'}
            officialLock={previewStage < 8}
            orientation="horizontal"
            activeOverride={previewStage}
          />

          <div className="m3-glass-elevated mt-6 rounded-[20px] border border-white/12 px-4 py-3 text-xs text-[#C6D3EA]">
            <strong className="text-[#00D5FF]">
              Stage {previewStage + 1} — {LIFECYCLE_STAGES[previewStage].label}:
            </strong>{' '}
            {LIFECYCLE_STAGES[previewStage].desc}
          </div>
        </div>
      </section>

      {/* REAL-TIME ACCOUNTABILITY & IMPACT STATS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-xs font-semibold tracking-widest text-[#22C98B] uppercase">
              Transparency & Impact
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold text-[#F4F7FC]">
              Measurable public-service accountability
            </h2>
          </div>
          <DemoDataBadge label="DEMO BENCHMARK TARGETS" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Specialised AI Agents', val: 6, suffix: '', color: '#00D5FF', desc: 'Coordinated with Python guards' },
            { label: 'Lifecycle Checkpoints', val: 9, suffix: '', color: '#855BFF', desc: 'Tracked end-to-end visually' },
            { label: 'Autonomous Auto-Closures', val: 0, suffix: '', color: '#22C98B', desc: 'Hard official_lock red line' },
            { label: 'Municipal Departments Mapped', val: 7, suffix: '', color: '#16D6B0', desc: 'Deterministic routing matrix' },
          ].map((item) => (
            <motion.div
              key={item.label}
              whileHover={{ y: -4 }}
              transition={M3_SPRING_EXPRESSIVE}
              className="m3-glass m3-shape-morph rounded-[26px] p-6 text-center"
            >
              <div className="font-display text-4xl font-bold" style={{ color: item.color }}>
                <CountUpNumber value={item.val} suffix={item.suffix} />
              </div>
              <p className="mt-2 text-sm font-semibold text-[#F4F7FC]">{item.label}</p>
              <p className="mt-1 text-xs text-[#94A6C8]">{item.desc}</p>
            </motion.div>
          ))}
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {[
            { icon: <GitBranch className="h-5 w-5 text-[#855BFF]" />, title: 'Zero Silent Overwrites', text: 'When counter-evidence arrives, revision_count increments and prior conclusions stay preserved inside immutable disputes.' },
            { icon: <Lock className="h-5 w-5 text-[#FFB547]" />, title: 'Honest Uncertainty Statements', text: 'GPS drift, missing angles, lighting glare, or fallback cosine retrieval are surfaced explicitly instead of masked behind fake confidence.' },
          ].map((f) => (
            <motion.div
              key={f.title}
              whileHover={{ y: -3 }}
              transition={M3_SPRING_EXPRESSIVE}
              className="m3-glass m3-shape-morph flex items-start gap-4 rounded-[24px] p-5"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/6">
                {f.icon}
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-[#F4F7FC]">{f.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#94A6C8]">{f.text}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="mx-auto max-w-7xl px-4 pt-6 pb-20 sm:px-6 lg:px-8">
        <div
          style={{ borderRadius: '32px' }}
          className="m3-glass-elevated gradient-border rounded-[32px] px-6 py-14 text-center sm:px-12"
        >
          <p className="font-mono text-xs font-semibold tracking-widest text-[#00D5FF] uppercase">
            Ready to Launch
          </p>
          <h2 className="mx-auto mt-3 max-w-2xl font-display text-3xl font-bold text-[#F4F7FC] sm:text-4xl">
            Experience transparent civic grievance resolution today.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-[#C6D3EA]">
            Explore Citizen submission, Department field operations, and the Admin AI Command Centre
            across every stage of accountability.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <motion.div
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              transition={M3_SPRING_EXPRESSIVE}
            >
              <Link
                to="/login"
                className="btn-gradient-primary inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-semibold text-white"
              >
                Launch Interactive Portals <ArrowRight className="h-4 w-4" />
              </Link>
            </motion.div>
            <motion.div
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              transition={M3_SPRING_EXPRESSIVE}
            >
              <Link
                to="/architecture"
                className="m3-glass-pill inline-flex items-center rounded-full border border-white/20 px-7 py-3 text-sm font-medium text-[#F4F7FC] transition hover:bg-white/12"
              >
                View AI Architecture
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      <AgentDetailDrawer
        agent={selectedAgent}
        health={health}
        traces={demoTraces}
        isDemoData={isDemoActive}
        onClose={() => setSelectedAgent(null)}
      />
    </div>
  );
}
