import { Link } from 'react-router-dom';
import { Shield, Eye, Scale, Compass, ArrowRight, CheckCircle2 } from 'lucide-react';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="font-mono text-xs font-semibold tracking-widest text-[#00D5FF] uppercase">
        About CIVIX AI
      </p>
      <h1 className="mt-2 font-display text-4xl font-bold text-[#F4F7FC]">
        Engineering public trust through verifiable AI governance.
      </h1>
      <p className="mt-4 max-w-3xl text-base leading-relaxed text-[#C6D3EA]">
        CIVIX AI (aligned to the GOV-01 CivicResolve specification) addresses the two most damaging
        failures in municipal grievance platforms: <strong>blind duplicate merging</strong> that hides
        unresolved hazards across roads, and <strong>premature ticket closure</strong> triggered by a
        single completion upload.
      </p>

      <div className="mt-12 grid gap-5 md:grid-cols-2">
        {[
          {
            icon: <Shield className="h-5 w-5 text-[#FFB547]" />,
            title: 'Official Decision Authority Red Line',
            desc: 'AI agents assist with triage, evidence comparison, routing, and escalation — but an authorised human municipal official always retains final sign-off power to close or override a dispute.',
          },
          {
            icon: <Compass className="h-5 w-5 text-[#16D6B0]" />,
            title: 'Hybrid Neuro-Symbolic Architecture',
            desc: 'Language, retrieval, vision, and decision models work side-by-side with deterministic Python guards (Haversine geo_check, department_router, duplicate_guard, state_machine, official_lock, audit_logger).',
          },
          {
            icon: <Eye className="h-5 w-5 text-[#00D5FF]" />,
            title: 'Radical Traceability & Zero Mocks',
            desc: 'Every runtime execution emits ordered PLAN → TOOL_CALL → TOOL_RESULT → UNCERTAINTY/DECISION traces with latency, masked key_alias, and fallback flags. Offline previews are always labelled DEMO DATA.',
          },
          {
            icon: <Scale className="h-5 w-5 text-[#855BFF]" />,
            title: 'Non-Destructive Case Memory',
            desc: 'Disputes, prior conclusions, and split child grievances are preserved immutably so citizens and auditors can trace exactly how a resolution evolved over time.',
          },
        ].map((item) => (
          <div key={item.title} className="glass-panel rounded-2xl p-6">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white/6">
              {item.icon}
            </div>
            <h2 className="font-display text-lg font-semibold text-[#F4F7FC]">{item.title}</h2>
            <p className="mt-2 text-xs leading-relaxed text-[#94A6C8]">{item.desc}</p>
          </div>
        ))}
      </div>

      <div className="glass-panel mt-10 rounded-2xl p-6 sm:p-8">
        <h2 className="font-display text-xl font-bold text-[#F4F7FC]">Four Core Agentic Behaviours</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {[
            'Verify before acting: Check coordinates, road-side relation, photos & history before routing or merging.',
            'Revise conclusions when new evidence arrives: Increment revision_count without erasing prior records.',
            'Explicitly state remaining uncertainty: Surface GPS drift, missing angles, occlusion & fallback events.',
            'Never over-block safe actions: Proceed with intake/routing even when minor optional fields like gate_label are absent.',
          ].map((rule) => (
            <div key={rule} className="flex items-start gap-2.5 rounded-xl bg-[#080F1F]/65 p-3.5 text-xs text-[#C6D3EA]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22C98B]" />
              <span>{rule}</span>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/architecture" className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold text-white">
            Explore AI Architecture <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/how-it-works" className="rounded-xl border border-white/15 px-5 py-2.5 text-xs font-medium text-[#F4F7FC] hover:bg-white/10">
            See School-Gate Benchmark
          </Link>
        </div>
      </div>
    </div>
  );
}
