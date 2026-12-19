import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, ArrowRight } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { M3_SPRING_EFFECTS, M3_SPRING_SPATIAL } from '../animations/variants';
import { BrandLogo } from './BrandLogo';

const PUBLIC_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'About', to: '/about' },
  { label: 'How It Works', to: '/how-it-works' },
  { label: 'AI Architecture', to: '/architecture' },
];

export function PublicNavbar() {
  const { pathname } = useLocation();
  const { session } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardHref = session
    ? session.role === 'CITIZEN'
      ? '/citizen'
      : session.role === 'DEPARTMENT_OFFICIAL'
        ? '/department'
        : '/admin'
    : '/login';

  return (
    <header className="pointer-events-none sticky top-0 z-50 px-3 pt-3 sm:px-6 lg:px-8">
      <div className="pointer-events-auto mx-auto max-w-7xl">
        <div className="m3-glass-elevated m3-shape-morph flex h-16 items-center justify-between gap-4 rounded-[28px] border border-white/15 px-4 sm:px-5 md:h-[62px] md:rounded-full lg:px-6">
          <Link to="/" className="shrink-0">
            <BrandLogo />
          </Link>

          <nav
            className="hidden items-center gap-1 rounded-full border border-white/10 bg-[#080F1F]/35 p-1 backdrop-blur-md md:flex"
            aria-label="Primary navigation"
          >
            {PUBLIC_LINKS.map((link) => {
              const active = pathname === link.to;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`relative rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'text-[#F4F7FC]'
                      : 'text-[#C6D3EA] hover:bg-white/[0.07] hover:text-[#F4F7FC]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="publicNavActivePill"
                      transition={M3_SPRING_SPATIAL}
                      className="absolute inset-0 rounded-full border border-[#00D5FF]/35 bg-gradient-to-r from-[#3478F6]/30 via-[#00D5FF]/18 to-[#855BFF]/24 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.22),0_6px_18px_-8px_rgba(0,213,255,0.55)]"
                    />
                  )}
                  <span className="relative z-10">{link.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <Link
              to="/login"
              className="m3-glass-pill rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-[#E2EBFA] transition hover:border-white/30 hover:text-white"
            >
              Login
            </Link>
            <motion.div
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              transition={M3_SPRING_EFFECTS}
            >
              <Link
                to={session ? dashboardHref : '/register'}
                className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white"
              >
                {session ? 'Open Dashboard' : 'Get Started'}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </motion.div>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
            className="m3-glass-pill inline-flex h-10 w-10 items-center justify-center rounded-full text-[#C6D3EA] hover:text-white active:scale-95 md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={M3_SPRING_SPATIAL}
              className="m3-glass-elevated mt-2.5 overflow-hidden rounded-[28px] border border-white/16 shadow-[0_24px_56px_-18px_rgba(2,8,22,0.92)] md:hidden"
            >
              <div className="space-y-1.5 p-3.5">
                {PUBLIC_LINKS.map((l) => {
                  const active = pathname === l.to;
                  return (
                    <Link
                      key={l.to}
                      to={l.to}
                      onClick={() => setMobileOpen(false)}
                      className={`block rounded-full px-4 py-2.5 text-sm font-medium transition ${
                        active
                          ? 'border border-[#00D5FF]/32 bg-gradient-to-r from-[#3478F6]/28 to-[#00D5FF]/15 text-[#F4F7FC] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                          : 'text-[#C6D3EA] hover:bg-white/[0.08] hover:text-white'
                      }`}
                    >
                      {l.label}
                    </Link>
                  );
                })}
                <div className="mt-3 flex flex-col gap-2 border-t border-white/12 pt-3">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="m3-glass-pill rounded-full border border-white/18 px-4 py-2.5 text-center text-sm font-medium text-white transition hover:border-white/32"
                  >
                    Login
                  </Link>
                  <Link
                    to={session ? dashboardHref : '/register'}
                    onClick={() => setMobileOpen(false)}
                    className="btn-gradient-primary rounded-full px-4 py-2.5 text-center text-sm font-semibold text-white"
                  >
                    {session ? 'Open Dashboard' : 'Citizen Registration'}
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
