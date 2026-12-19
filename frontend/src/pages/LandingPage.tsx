import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  Compass,
  FileCheck2,
  GitBranch,
  Layers,
  Lock,
  Radar,
  Scale,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  TriangleAlert,
  Video,
} from 'lucide-react';
import { CORE_AGENTS, LIFECYCLE_STAGES } from '../utils/status';
import { AgentIcon } from '../components/AgentCard';
import { TrackingPipeline } from '../components/TrackingPipeline';
import { AgentDetailDrawer } from '../components/AgentDetailDrawer';
import { NeuralExpressive3D } from '../components/NeuralExpressive3D';
import { ConnectionStatusBadge } from '../components/ConnectionStatusBadge';
import { useDataSource } from '../context/DataSourceContext';
import { useTheme } from '../context/ThemeContext';
import type { CoreAgentMeta } from '../types/ui';
import {
  fadeUpItem,
  staggerContainer,
  M3_SPRING_EXPRESSIVE,
  M3_SPRING_SPATIAL,
} from '../animations/variants';

const PLATFORM_CAPABILITIES = [
  {
    icon: Layers,
    title: 'Dual-Theme Operations Console',
    desc: 'High-contrast Light and Dark interfaces engineered for municipal command desks, field supervisors, and citizen mobile intake.',
    accentLight: '#1D4ED8',
    accentDark: '#60A5FA',
  },
  {
    icon: Radar,
    title: 'Geospatial Deduplication',
    desc: 'Deterministic road-centerline offset and landmark verification prevents merging distinct incidents reported across opposite curbs.',
    accentLight: '#0284C7',
    accentDark: '#00D5FF',
  },
  {
    icon: Video,
    title: 'Photo & Video Evidence Verification',
    desc: 'Captures live image and video evidence directly from field devices or secure cloud storage with full before/after audit comparison.',
    accentLight: '#0F766E',
    accentDark: '#16D6B0',
  },
  {
    icon: Lock,
    title: 'Mandatory Human Sign-Off',
    desc: 'An authorised municipal official holds exclusive authority to approve closures, split cases, or override disputed resolutions.',
    accentLight: '#B45309',
    accentDark: '#FFB547',
  },
] as const;

export function LandingPage() {
  const { health, backendOnline } = useDataSource();
  const { isDark } = useTheme();
  const [selectedAgent, setSelectedAgent] = useState<CoreAgentMeta | null>(null);
  const [previewStage, setPreviewStage] = useState(6);

  const inkPrimary = isDark ? 'text-[#F4F7FC]' : 'text-slate-900';
  const inkSecondary = isDark ? 'text-[#C6D3EA]' : 'text-slate-600';
  const inkMuted = isDark ? 'text-[#94A6C8]' : 'text-slate-500';
  const cardSurface = isDark
    ? 'border border-white/10 bg-[#101D35]/72'
    : 'border border-slate-200/90 bg-white/92 shadow-[0_8px_28px_-14px_rgba(15,23,42,0.14)]';
  const floatingCardSurface = isDark
    ? 'border bg-[#0C162B]/86 shadow-xl backdrop-blur-md'
    : 'border bg-white/95 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.18)] backdrop-blur-md';
  const pillSurface = isDark
    ? 'border border-white/12 bg-white/6 text-[#C6D3EA]'
    : 'border border-slate-200 bg-white text-slate-700 shadow-sm';
  const accentBlue = isDark ? 'text-[#4CE1FF]' : 'text-blue-700';
  const accentTeal = isDark ? 'text-[#16D6B0]' : 'text-teal-700';
  const accentViolet = isDark ? 'text-[#AE91FF]' : 'text-indigo-700';
  const accentGreen = isDark ? 'text-[#52DBA7]' : 'text-emerald-700';

  return (
    <div className="overflow-x-clip">
      {/* HERO SECTION */}
      <section className="relative mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-6 lg:px-8 lg:pt-16 lg:pb-24">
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
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] font-semibold tracking-wide ${
                isDark
                  ? 'border-[#3B82F6]/35 bg-[#3B82F6]/12 text-[#93C5FD]'
                  : 'border-blue-200 bg-blue-50 text-blue-800'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              CIVIX AI PLATFORM
            </motion.div>

            <motion.h1
              variants={fadeUpItem}
              className={`mt-6 font-display text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-[54px] ${inkPrimary}`}
            >
              From Public Complaints to{' '}
              <span className="text-gradient-civix">Verified Solutions.</span>
            </motion.h1>

            <motion.p
              variants={fadeUpItem}
              className={`mt-5 max-w-xl text-base leading-relaxed ${inkSecondary}`}
            >
              CIVIX AI uses intelligent autonomous agents to investigate, coordinate, track, and
              verify civic grievances—bringing transparency and accountability to public services.
            </motion.p>

            <motion.div variants={fadeUpItem} className="mt-8 flex flex-wrap gap-3">
              <motion.div
                whileHover={{ y: -2, scale: 1.015 }}
                whileTap={{ scale: 0.98 }}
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
                whileHover={{ y: -2, scale: 1.015 }}
                whileTap={{ scale: 0.98 }}
                transition={M3_SPRING_EXPRESSIVE}
              >
                <Link
                  to="/architecture"
                  className={`inline-flex items-center gap-2 rounded-full border px-6 py-3 text-sm font-semibold transition ${
                    isDark
                      ? 'border-[#3B82F6]/40 bg-[#3B82F6]/12 text-[#93C5FD] hover:bg-[#3B82F6]/20'
                      : 'border-blue-200 bg-blue-50/90 text-blue-800 hover:bg-blue-100'
                  }`}
                >
                  Explore Platform Architecture
                </Link>
              </motion.div>
              <motion.div
                whileHover={{ y: -2, scale: 1.015 }}
                whileTap={{ scale: 0.98 }}
                transition={M3_SPRING_EXPRESSIVE}
              >
                <Link
                  to="/login"
                  className={`inline-flex items-center gap-2 rounded-full border px-6 py-3 text-sm font-medium transition ${
                    isDark
                      ? 'border-white/15 bg-white/6 text-[#F4F7FC] hover:bg-white/12'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  Access Console
                </Link>
              </motion.div>
            </motion.div>

            <motion.div
              variants={fadeUpItem}
              className="mt-8 flex flex-wrap items-center gap-2 text-xs"
            >
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 ${pillSurface}`}>
                <Lock className={`h-3.5 w-3.5 ${isDark ? 'text-[#FFB547]' : 'text-amber-600'}`} />
                Official Sign-Off Lock
              </span>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 ${pillSurface}`}>
                <Compass className={`h-3.5 w-3.5 ${accentTeal}`} />
                Road-Side Geo Guard
              </span>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 ${pillSurface}`}>
                <ShieldCheck className={`h-3.5 w-3.5 ${accentGreen}`} />
                Immutable Audit Ledger
              </span>
            </motion.div>
          </motion.div>

          {/* 3D Geospatial Orchestration Showcase */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={M3_SPRING_SPATIAL}
            className="relative lg:col-span-6"
          >
            <div
              data-neural-stage
              style={{ borderRadius: '28px' }}
              className={`relative rounded-[28px] p-4 sm:p-5 ${
                isDark
                  ? 'm3-glass border border-white/12 shadow-[0_24px_60px_-28px_rgba(2,6,23,0.85)]'
                  : 'border border-slate-200/90 bg-white/95 shadow-[0_24px_56px_-28px_rgba(15,23,42,0.2)]'
              }`}
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 rounded-[28px] ${
                  isDark
                    ? 'bg-[radial-gradient(circle_at_50%_52%,rgba(59,130,246,0.16),rgba(109,40,217,0.08)_44%,transparent_72%)]'
                    : 'bg-[radial-gradient(circle_at_50%_52%,rgba(29,78,216,0.07),rgba(15,118,110,0.04)_44%,transparent_72%)]'
                }`}
              />

              <div className="relative z-10 mb-3 flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-semibold tracking-wider uppercase ${
                    isDark
                      ? 'border-white/14 bg-white/6 text-[#C6D3EA]'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isDark ? 'bg-[#38BDF8]' : 'bg-blue-600'
                    }`}
                  />
                  Multi-Agent Orchestration
                </span>
                <ConnectionStatusBadge online={backendOnline} />
              </div>

              <div className="relative z-10 w-full sm:h-[420px] lg:h-[440px]">
                {/* 3D Earth Globe Centerpiece */}
                <div className="relative h-[250px] w-full overflow-hidden rounded-[22px] sm:h-full sm:rounded-[24px]">
                  <NeuralExpressive3D variant="hero" />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center sm:bottom-3 sm:hidden xl:flex"
                  >
                    <span
                      className={`rounded-full border px-3 py-0.5 font-mono text-[9px] tracking-widest uppercase ${
                        isDark
                          ? 'border-white/12 bg-[#080F1F]/70 text-[#94A6C8]'
                          : 'border-slate-200 bg-white/90 text-slate-600 shadow-sm'
                      }`}
                    >
                      Spatial Core
                    </span>
                  </div>
                </div>

                {/* Four framing governance cards: stacked on < sm mobile, positioned around globe on sm+ */}
                <div className="mt-4 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 sm:contents">
                  {/* Card 1 */}
                  <motion.div
                    animate={{ y: [0, -6, 0] }}
                    transition={{ duration: 5.4, repeat: Infinity, ease: 'easeInOut' }}
                    whileHover={{ scale: 1.02, y: -3 }}
                    className={`rounded-[20px] p-3 sm:absolute sm:top-2 sm:left-2 sm:z-20 sm:w-[168px] ${floatingCardSurface} ${
                      isDark ? 'border-blue-400/35' : 'border-blue-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 font-mono text-[9px] font-semibold">
                      <span className={isDark ? 'text-blue-300' : 'text-blue-700'}>STAGE 01</span>
                      <span
                        className={`rounded-full px-2 py-0.5 ${
                          isDark ? 'bg-sky-500/15 text-sky-300' : 'bg-blue-50 text-blue-700'
                        }`}
                      >
                        INTAKE
                      </span>
                    </div>
                    <p className={`mt-1.5 text-[11px] font-semibold leading-tight ${inkPrimary}`}>
                      Non-Blocking Case Structuring
                    </p>
                    <p className={`mt-1 text-[10px] ${inkMuted}`}>
                      Logs omitted metadata explicitly
                    </p>
                  </motion.div>

                  {/* Card 2 */}
                  <motion.div
                    animate={{ y: [0, 6, 0] }}
                    transition={{ duration: 4.9, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
                    whileHover={{ scale: 1.02, y: -3 }}
                    className={`rounded-[20px] p-3 sm:absolute sm:top-2 sm:right-2 sm:z-20 sm:w-[172px] ${floatingCardSurface} ${
                      isDark ? 'border-rose-400/35' : 'border-rose-200'
                    }`}
                  >
                    <div
                      className={`flex items-center gap-1.5 font-mono text-[9px] font-semibold ${
                        isDark ? 'text-rose-300' : 'text-rose-700'
                      }`}
                    >
                      <TriangleAlert className="h-3 w-3 shrink-0" /> NO_MERGE GUARD
                    </div>
                    <p className={`mt-1.5 text-[11px] font-semibold ${inkPrimary}`}>
                      Opposite-Side Protection
                    </p>
                    <p className={`mt-0.5 text-[10px] ${inkMuted}`}>
                      Geo checks override text match
                    </p>
                  </motion.div>

                  {/* Card 3 */}
                  <motion.div
                    animate={{ y: [0, -5, 0] }}
                    transition={{ duration: 5.8, repeat: Infinity, ease: 'easeInOut', delay: 1.1 }}
                    whileHover={{ scale: 1.02, y: -3 }}
                    className={`rounded-[20px] p-3 sm:absolute sm:bottom-2 sm:left-2 sm:z-20 sm:w-[184px] ${floatingCardSurface} ${
                      isDark ? 'border-amber-400/35' : 'border-amber-200'
                    }`}
                  >
                    <div
                      className={`flex items-center gap-1.5 font-mono text-[9px] font-semibold ${
                        isDark ? 'text-amber-300' : 'text-amber-700'
                      }`}
                    >
                      <Lock className="h-3 w-3 shrink-0" /> OFFICIAL REVIEW LOCK
                    </div>
                    <p className={`mt-1.5 text-[11px] font-semibold ${inkPrimary}`}>
                      Awaiting Human Sign-Off
                    </p>
                    <p className={`mt-0.5 text-[10px] ${inkMuted}`}>
                      AI cannot force-close tickets
                    </p>
                  </motion.div>

                  {/* Card 4 */}
                  <motion.div
                    animate={{ y: [0, 5, 0] }}
                    transition={{ duration: 4.6, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
                    whileHover={{ scale: 1.02, y: -3 }}
                    className={`rounded-[20px] p-3 sm:absolute sm:bottom-2 sm:right-2 sm:z-20 sm:w-[168px] ${floatingCardSurface} ${
                      isDark ? 'border-emerald-400/35' : 'border-emerald-200'
                    }`}
                  >
                    <div
                      className={`flex items-center gap-1.5 font-mono text-[9px] font-semibold ${
                        isDark ? 'text-emerald-300' : 'text-emerald-700'
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3 shrink-0" /> AUDIT VERIFIED
                    </div>
                    <p className={`mt-1.5 text-[11px] font-semibold ${inkPrimary}`}>
                      Append-Only Ledger
                    </p>
                    <p className={`mt-0.5 text-[10px] ${inkMuted}`}>
                      Full trace & dispute history
                    </p>
                  </motion.div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* PLATFORM OVERVIEW */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className={`font-mono text-xs font-semibold tracking-widest uppercase ${accentBlue}`}>
            Platform Overview
          </p>
          <h2 className={`mt-2 font-display text-3xl font-bold ${inkPrimary}`}>
            Built to eliminate blind merges and premature closures.
          </h2>
          <p className={`mt-3 text-sm leading-relaxed ${inkSecondary}`}>
            Legacy service portals collapse separate incidents into a single ticket and close work
            orders on an unverified photo. CIVIX AI pairs specialised autonomous agents with
            deterministic Python policy checks so every state transition remains auditable.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: Radar,
              title: 'Spatial-First Deduplication',
              desc: 'Road-centerline signed-offset and landmark verification override semantic text similarity so opposite-side hazards remain tracked independently.',
              accent: isDark ? '#00D5FF' : '#0284C7',
            },
            {
              icon: FileCheck2,
              title: 'Before & After Evidence Audit',
              desc: 'Evaluates resident submissions, department completion photos or video, and dispute counter-evidence—explicitly surfacing occlusion and uncertainty.',
              accent: isDark ? '#22C98B' : '#047857',
            },
            {
              icon: Scale,
              title: 'Mandatory Human Authority',
              desc: 'An authorised municipal official always retains final decision authority. Neither automated confidence nor uploads can bypass the official approval lock.',
              accent: isDark ? '#FFB547' : '#B45309',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.title}
                whileHover={{ y: -4 }}
                transition={M3_SPRING_EXPRESSIVE}
                className={`relative overflow-hidden rounded-[24px] p-6 ${cardSurface}`}
              >
                <div
                  className="absolute inset-x-0 top-0 h-[2px]"
                  style={{ background: `linear-gradient(90deg, ${card.accent}, transparent)` }}
                />
                <div
                  className={`mb-4 flex h-11 w-11 items-center justify-center rounded-2xl border ${
                    isDark ? 'border-white/10 bg-[#080F1F]/70' : 'border-slate-200 bg-slate-50'
                  }`}
                  style={{ color: card.accent }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className={`font-display text-lg font-semibold ${inkPrimary}`}>{card.title}</h3>
                <p className={`mt-2 text-xs leading-relaxed ${inkSecondary}`}>{card.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={`font-mono text-xs font-semibold tracking-widest uppercase ${accentTeal}`}>
              Operating Workflow
            </p>
            <h2 className={`mt-2 font-display text-3xl font-bold ${inkPrimary}`}>
              Four accountable stages from report to official sign-off
            </h2>
          </div>
          <Link
            to="/how-it-works"
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
              isDark
                ? 'border-white/15 bg-white/6 text-[#4CE1FF] hover:bg-white/12'
                : 'border-slate-200 bg-white text-blue-700 shadow-sm hover:bg-slate-50'
            }`}
          >
            View workflow walkthrough <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: '01',
              title: 'Non-Blocking Intake',
              desc: 'Citizens submit issues with optional photo or video, GPS pin, and landmark. Missing minor fields are recorded as uncertainty instead of rejected.',
              color: isDark ? '#60A5FA' : '#1D4ED8',
            },
            {
              step: '02',
              title: 'Investigate & Route',
              desc: 'Smart search combined with road-side location checks blocks accidental duplicate merges while assigning the accountable municipal unit.',
              color: isDark ? '#00D5FF' : '#0284C7',
            },
            {
              step: '03',
              title: 'Execute & Challenge',
              desc: 'Departments accept, reject with written rationale, or upload completion evidence. Citizens can confirm or file immutable counter-evidence disputes.',
              color: isDark ? '#AE91FF' : '#6D28D9',
            },
            {
              step: '04',
              title: 'Verify & Official Lock',
              desc: 'Verification checks evidence contradictions and escalates risk. Only explicit Authorised Official approval closes the record.',
              color: isDark ? '#52DBA7' : '#047857',
            },
          ].map((s) => (
            <motion.div
              key={s.step}
              whileHover={{ y: -3 }}
              transition={M3_SPRING_EXPRESSIVE}
              className={`rounded-[22px] p-5 ${cardSurface}`}
            >
              <span
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full border font-mono text-xs font-bold ${
                  isDark ? 'border-white/12 bg-[#080F1F]/65' : 'border-slate-200 bg-slate-50'
                }`}
                style={{ color: s.color }}
              >
                {s.step}
              </span>
              <h3 className={`mt-3.5 font-display text-base font-semibold ${inkPrimary}`}>{s.title}</h3>
              <p className={`mt-1.5 text-xs leading-relaxed ${inkSecondary}`}>{s.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* SIX SPECIALISED AI AGENTS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={`font-mono text-xs font-semibold tracking-widest uppercase ${accentViolet}`}>
              Six Specialised AI Agents
            </p>
            <h2 className={`mt-2 font-display text-3xl font-bold ${inkPrimary}`}>
              Coordinated intelligence, governed by deterministic rules
            </h2>
          </div>
          <Link
            to="/architecture"
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
              isDark
                ? 'border-white/15 bg-white/6 text-[#AE91FF] hover:bg-white/12'
                : 'border-slate-200 bg-white text-indigo-700 shadow-sm hover:bg-slate-50'
            }`}
          >
            Open orchestration topology <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CORE_AGENTS.map((agent) => (
            <motion.button
              key={agent.id}
              type="button"
              whileHover={{ y: -4 }}
              whileTap={{ scale: 0.99 }}
              transition={M3_SPRING_EXPRESSIVE}
              onClick={() => setSelectedAgent(agent)}
              className={`group relative flex flex-col overflow-hidden rounded-[22px] p-5 text-left transition ${cardSurface} ${
                isDark ? 'hover:border-white/25' : 'hover:border-slate-300'
              }`}
            >
              <div
                className="absolute inset-x-0 top-0 h-[2px]"
                style={{ background: `linear-gradient(90deg, ${agent.accent}, transparent)` }}
              />
              <div className="flex items-center gap-3">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-2xl border border-black/5"
                  style={{ backgroundColor: `${agent.accent}1A`, color: agent.accent }}
                >
                  <AgentIcon id={agent.id} className="h-5 w-5" />
                </div>
                <div>
                  <h3 className={`font-display text-base font-semibold transition-colors ${inkPrimary}`}>
                    {agent.label}
                  </h3>
                  <span
                    className={`mt-0.5 inline-flex rounded-full border px-2 py-0.5 font-mono text-[9px] ${
                      isDark
                        ? 'border-white/10 bg-white/5 text-[#94A6C8]'
                        : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    {agent.endpointType}
                  </span>
                </div>
              </div>
              <p className={`mt-3 text-xs leading-relaxed ${inkSecondary}`}>{agent.purpose}</p>
              <div
                className="mt-4 flex items-center justify-between border-t pt-3 text-[11px] font-semibold"
                style={{
                  borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
                  color: agent.accent,
                }}
              >
                <span>Inspect agent contract</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* COMPLAINT LIFECYCLE */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className={`rounded-[26px] p-6 sm:p-8 ${cardSurface}`}>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className={`font-mono text-xs font-semibold tracking-widest uppercase ${accentBlue}`}>
                Case Lifecycle
              </p>
              <h2 className={`mt-1 font-display text-2xl font-bold ${inkPrimary}`}>
                End-to-End Accountability Pipeline
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {LIFECYCLE_STAGES.map((st, idx) => (
                <motion.button
                  key={st.key}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={M3_SPRING_EXPRESSIVE}
                  onClick={() => setPreviewStage(idx)}
                  aria-label={`View stage ${idx + 1}: ${st.label}`}
                  className={`h-8 w-8 rounded-full font-mono text-[11px] transition ${
                    previewStage === idx
                      ? isDark
                        ? 'bg-[#3B82F6] font-semibold text-white shadow-sm'
                        : 'bg-blue-700 font-semibold text-white shadow-sm'
                      : isDark
                        ? 'border border-white/12 bg-white/5 text-[#94A6C8] hover:bg-white/12 hover:text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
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

          <div
            className={`mt-6 rounded-2xl border px-4 py-3 text-xs ${
              isDark
                ? 'border-white/10 bg-[#080F1F]/65 text-[#C6D3EA]'
                : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            <strong className={accentBlue}>
              Stage {previewStage + 1} — {LIFECYCLE_STAGES[previewStage].label}:
            </strong>{' '}
            {LIFECYCLE_STAGES[previewStage].desc}
          </div>
        </div>
      </section>

      {/* PLATFORM CAPABILITY MATRIX (NO HARDCODED FAKE KPI COUNTS) */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className={`font-mono text-xs font-semibold tracking-widest uppercase ${accentGreen}`}>
              Enterprise Capabilities
            </p>
            <h2 className={`mt-1 font-display text-3xl font-bold ${inkPrimary}`}>
              Operational readiness for public-sector teams
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <ConnectionStatusBadge online={backendOnline} />
          </div>
        </div>

        <p className={`mb-6 text-xs ${inkMuted}`}>
          {health
            ? `Connected to live backend (${health.db_backend ?? 'sqlite'}). Operational metrics are served exclusively inside authenticated role dashboards.`
            : 'Connect API for live operational metrics. No fabricated telemetry or placeholder KPI counts are displayed on this page.'}
        </p>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PLATFORM_CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            const color = isDark ? cap.accentDark : cap.accentLight;
            return (
              <motion.div
                key={cap.title}
                whileHover={{ y: -3 }}
                transition={M3_SPRING_EXPRESSIVE}
                className={`rounded-[22px] p-5 ${cardSurface}`}
              >
                <div
                  className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl border ${
                    isDark ? 'border-white/10 bg-[#080F1F]/65' : 'border-slate-200 bg-slate-50'
                  }`}
                  style={{ color }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className={`font-display text-sm font-semibold ${inkPrimary}`}>{cap.title}</h3>
                <p className={`mt-1.5 text-xs leading-relaxed ${inkSecondary}`}>{cap.desc}</p>
              </motion.div>
            );
          })}
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {[
            {
              icon: GitBranch,
              color: isDark ? '#AE91FF' : '#6D28D9',
              title: 'Zero Silent Overwrites',
              text: 'When counter-evidence arrives, revision_count increments and prior conclusions stay preserved inside append-only dispute records.',
            },
            {
              icon: Building2,
              color: isDark ? '#FFB547' : '#B45309',
              title: 'Explicit Uncertainty Reporting',
              text: 'GPS drift, missing camera angles, lighting glare, or fallback cosine retrieval are surfaced directly instead of masked behind false confidence.',
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <motion.div
                key={f.title}
                whileHover={{ y: -3 }}
                transition={M3_SPRING_EXPRESSIVE}
                className={`flex items-start gap-4 rounded-[22px] p-5 ${cardSurface}`}
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border ${
                    isDark ? 'border-white/10 bg-white/6' : 'border-slate-200 bg-slate-50'
                  }`}
                  style={{ color: f.color }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className={`font-display text-base font-semibold ${inkPrimary}`}>{f.title}</h3>
                  <p className={`mt-1 text-xs leading-relaxed ${inkSecondary}`}>{f.text}</p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="mx-auto max-w-7xl px-4 pt-6 pb-20 sm:px-6 lg:px-8">
        <div
          style={{ borderRadius: '28px' }}
          className={`rounded-[28px] px-6 py-12 text-center sm:px-12 ${
            isDark
              ? 'm3-glass-elevated border border-white/12'
              : 'border border-slate-200 bg-white shadow-[0_20px_50px_-24px_rgba(15,23,42,0.16)]'
          }`}
        >
          <p className={`font-mono text-xs font-semibold tracking-widest uppercase ${accentBlue}`}>
            Ready to Deploy
          </p>
          <h2 className={`mx-auto mt-3 max-w-2xl font-display text-3xl font-bold sm:text-4xl ${inkPrimary}`}>
            Bring verifiable accountability to municipal service operations.
          </h2>
          <p className={`mx-auto mt-3 max-w-xl text-sm ${inkSecondary}`}>
            Sign in to the Citizen Portal, Department Operations workspace, or Administrator Command
            Centre backed by live FastAPI orchestration and optional Firebase storage.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <motion.div
              whileHover={{ y: -2, scale: 1.015 }}
              whileTap={{ scale: 0.98 }}
              transition={M3_SPRING_EXPRESSIVE}
            >
              <Link
                to="/login"
                className="btn-gradient-primary inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-semibold text-white"
              >
                Open Operations Console <ArrowRight className="h-4 w-4" />
              </Link>
            </motion.div>
            <motion.div
              whileHover={{ y: -2, scale: 1.015 }}
              whileTap={{ scale: 0.98 }}
              transition={M3_SPRING_EXPRESSIVE}
            >
              <Link
                to="/architecture"
                className={`inline-flex items-center rounded-full border px-7 py-3 text-sm font-medium transition ${
                  isDark
                    ? 'border-white/18 bg-white/6 text-[#F4F7FC] hover:bg-white/12'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                Review AI Architecture
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      <AgentDetailDrawer
        agent={selectedAgent}
        health={health}
        traces={[]}
        onClose={() => setSelectedAgent(null)}
      />
    </div>
  );
}
