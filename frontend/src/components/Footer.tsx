import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export function Footer() {
  return (
    <footer className="m3-glass relative mt-6 overflow-hidden rounded-t-[32px] border-t border-white/14">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#00D5FF]/45 to-transparent"
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <BrandLogo />
            <p className="mt-4 max-w-md text-xs leading-relaxed text-[#A8B9D6]">
              CIVIX AI is an autonomous civic grievance verification and dispute-resolution platform
              pairing multi-agent orchestration with deterministic geographic and governance guardrails.
              Aligned to the CivicResolve (GOV-01) specification.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#22C98B]/38 bg-[#22C98B]/12 px-3.5 py-1.5 text-[11px] font-medium text-[#52DBA7] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.14)] backdrop-blur-md">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              Authorised Official Approval Red Line Enforced
            </div>
          </div>

          <div>
            <h4 className="font-display text-xs font-semibold tracking-wider text-[#F4F7FC] uppercase">
              Platform
            </h4>
            <ul className="mt-3 space-y-2 text-xs text-[#A8B9D6]">
              <li><Link to="/" className="transition-colors hover:text-[#00D5FF]">Landing Page</Link></li>
              <li><Link to="/about" className="transition-colors hover:text-[#00D5FF]">About CIVIX AI</Link></li>
              <li><Link to="/how-it-works" className="transition-colors hover:text-[#00D5FF]">How It Works</Link></li>
              <li><Link to="/architecture" className="transition-colors hover:text-[#00D5FF]">AI Agent Architecture</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-xs font-semibold tracking-wider text-[#F4F7FC] uppercase">
              Role Portals
            </h4>
            <ul className="mt-3 space-y-2 text-xs text-[#A8B9D6]">
              <li><Link to="/register" className="transition-colors hover:text-[#00D5FF]">Citizen Registration</Link></li>
              <li><Link to="/login" className="transition-colors hover:text-[#00D5FF]">Citizen Dashboard</Link></li>
              <li><Link to="/login" className="transition-colors hover:text-[#00D5FF]">Department Operations</Link></li>
              <li><Link to="/login" className="transition-colors hover:text-[#00D5FF]">Admin Command Centre</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-[11px] text-[#94A6C8]">
          <p>&copy; {new Date().getFullYear()} CIVIX AI · GOV-01 Civic Accountability Platform.</p>
          <p className="m3-glass-pill rounded-full border border-white/10 px-3 py-1 font-mono text-[10px]">
            No fabricated AI telemetry · Model registry loaded from backend /api/health
          </p>
        </div>
      </div>
    </footer>
  );
}
