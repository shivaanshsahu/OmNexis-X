import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  FileCheck2,
  Lock,
  Radar,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { EmailLoginForm } from '../components/EmailLoginForm';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { fadeUpItem, staggerContainer, M3_SPRING_EXPRESSIVE } from '../animations/variants';

export function LandingPage() {
  const { session } = useAuth();
  const { isDark } = useTheme();

  const inkPrimary = isDark ? 'text-[#F4F7FC]' : 'text-slate-900';
  const inkSecondary = isDark ? 'text-[#C6D3EA]' : 'text-slate-600';
  const cardSurface = isDark
    ? 'border border-white/10 bg-[#101D35]/72'
    : 'border border-slate-200/90 bg-white/92 shadow-[0_8px_28px_-14px_rgba(15,23,42,0.14)]';
  const pillSurface = isDark
    ? 'border border-white/12 bg-white/6 text-[#C6D3EA]'
    : 'border border-slate-200 bg-white text-slate-700 shadow-sm';
  const accentBlue = isDark ? 'text-[#4CE1FF]' : 'text-blue-700';
  const accentTeal = isDark ? 'text-[#16D6B0]' : 'text-teal-700';
  const accentGreen = isDark ? 'text-[#52DBA7]' : 'text-emerald-700';

  const dashboardHref = session
    ? session.role === 'CITIZEN'
      ? '/citizen'
      : session.role === 'DEPARTMENT_OFFICIAL'
        ? '/department'
        : '/admin'
    : '/login';

  const roleLabel =
    session?.role === 'CITIZEN'
      ? 'Citizen Portal'
      : session?.role === 'DEPARTMENT_OFFICIAL'
        ? 'Officer Workspace'
        : 'Admin Command Centre';

  return (
    <div className="overflow-x-clip">
      {/* HERO + EMAIL LOGIN */}
      <section className="relative mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-6 lg:px-8 lg:pt-16 lg:pb-20">
        <div className="grid items-center gap-12 lg:grid-cols-12">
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
              Report local civic issues, follow clear status updates, and rely on location-aware
              review backed by accountable municipal officials before any complaint is closed.
            </motion.p>

            <motion.div variants={fadeUpItem} className="mt-8 flex flex-wrap gap-3">
              {session ? (
                <Link
                  to={dashboardHref}
                  className="btn-gradient-primary inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white"
                >
                  Open {roleLabel}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <a
                  href="#login"
                  className="btn-gradient-primary inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white"
                >
                  Sign In to Get Started
                  <ArrowRight className="h-4 w-4" />
                </a>
              )}
              <Link
                to="/how-it-works"
                className={`inline-flex items-center gap-2 rounded-full border px-6 py-3 text-sm font-medium transition ${
                  isDark
                    ? 'border-white/15 bg-white/6 text-[#F4F7FC] hover:bg-white/12'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                How It Works
              </Link>
            </motion.div>

            <motion.div
              variants={fadeUpItem}
              className="mt-8 flex flex-wrap items-center gap-2 text-xs"
            >
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 ${pillSurface}`}>
                <Lock className={`h-3.5 w-3.5 ${isDark ? 'text-[#FFB547]' : 'text-amber-600'}`} />
                Official Sign-Off Required
              </span>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 ${pillSurface}`}>
                <Compass className={`h-3.5 w-3.5 ${accentTeal}`} />
                Location-Aware Review
              </span>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 ${pillSurface}`}>
                <ShieldCheck className={`h-3.5 w-3.5 ${accentGreen}`} />
                Private &amp; Role-Scoped
              </span>
            </motion.div>
          </motion.div>

          {/* Right: Inline Email Login Card (Guest) or Quick Return Card (Logged In) */}
          <div id="login" className="scroll-mt-24 lg:col-span-6">
            {session ? (
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                className="m3-glass-elevated gradient-border rounded-[32px] p-7 sm:p-8"
                style={{ borderRadius: '32px' }}
              >
                <div className="flex items-center gap-2.5 text-emerald-500">
                  <CheckCircle2 className="h-6 w-6" />
                  <span className="font-mono text-xs font-semibold tracking-wider uppercase">
                    Signed In
                  </span>
                </div>
                <h2 className={`mt-4 font-display text-2xl font-bold ${inkPrimary}`}>
                  Welcome back, {session.name}
                </h2>
                <p className={`mt-2 text-sm leading-relaxed ${inkSecondary}`}>
                  You are signed in as <strong>{session.email}</strong> with access to the{' '}
                  <strong>{roleLabel}</strong>.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    to={dashboardHref}
                    className="btn-gradient-primary inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white"
                  >
                    Open {roleLabel}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </motion.div>
            ) : (
              <EmailLoginForm
                compact
                title="Enter CivicResolve"
                subtitle="Use your email address to sign in and access your role dashboard — no password or OTP needed."
              />
            )}
          </div>
        </div>
      </section>

      {/* BRIEF PLATFORM OVERVIEW */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className={`font-mono text-xs font-semibold tracking-widest uppercase ${accentBlue}`}>
            Platform Overview
          </p>
          <h2 className={`mt-2 font-display text-3xl font-bold ${inkPrimary}`}>
            Built to prevent lost reports and premature closures.
          </h2>
          <p className={`mt-3 text-sm leading-relaxed ${inkSecondary}`}>
            CivicResolve helps residents report issues accurately, supports field staff with clear
            routing and verification workflows, and ensures every resolution is reviewed by an
            authorised municipal official.
          </p>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: Radar,
              title: 'Location-First Accuracy',
              desc: 'Street-side coordinates and optional landmarks keep separate incidents from being mistakenly merged together.',
              accent: isDark ? '#00D5FF' : '#0284C7',
            },
            {
              icon: FileCheck2,
              title: 'Clear Progress & Evidence',
              desc: 'Submit photos or notes easily and follow transparent status updates from submission through resolution.',
              accent: isDark ? '#22C98B' : '#047857',
            },
            {
              icon: Scale,
              title: 'Mandatory Human Sign-Off',
              desc: 'Automated assistance never closes a complaint on its own. An authorised official always retains final approval.',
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

      {/* SIMPLE 4-STEP WORKFLOW */}
      <section className="mx-auto max-w-7xl px-4 pt-8 pb-20 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={`font-mono text-xs font-semibold tracking-widest uppercase ${accentTeal}`}>
              How It Works
            </p>
            <h2 className={`mt-2 font-display text-3xl font-bold ${inkPrimary}`}>
              Four clear steps from report to resolution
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
            View walkthrough <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: '01',
              title: 'Submit Your Issue',
              desc: 'Sign in with email, describe the problem, and attach optional location or photo details.',
              color: isDark ? '#60A5FA' : '#1D4ED8',
            },
            {
              step: '02',
              title: 'Department Routing',
              desc: 'Your complaint is categorized and routed to the right municipal team.',
              color: isDark ? '#00D5FF' : '#0284C7',
            },
            {
              step: '03',
              title: 'Track & Review',
              desc: 'Follow real-time progress updates and share feedback if the issue is only partly fixed.',
              color: isDark ? '#AE91FF' : '#6D28D9',
            },
            {
              step: '04',
              title: 'Official Verification',
              desc: 'An authorised municipal official verifies the fix and approves closure.',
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
    </div>
  );
}
