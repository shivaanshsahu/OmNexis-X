import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, ArrowRight, LogOut } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { M3_SPRING_SPATIAL } from '../animations/variants';
import { BrandLogo } from './BrandLogo';
import { ThemeToggle } from './ThemeToggle';
import { cn } from '../utils/cn';

const BASE_PUBLIC_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'About', to: '/about' },
  { label: 'How It Works', to: '/how-it-works' },
];

export function PublicNavbar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { session, logout } = useAuth();
  const { isDark } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isStaff = session?.role === 'DEPARTMENT_OFFICIAL' || session?.role === 'ADMINISTRATOR';
  const navLinks = isStaff
    ? [...BASE_PUBLIC_LINKS, { label: 'AI Architecture', to: '/architecture' }]
    : BASE_PUBLIC_LINKS;

  const dashboardHref = session
    ? session.role === 'CITIZEN'
      ? '/citizen'
      : session.role === 'DEPARTMENT_OFFICIAL'
        ? '/department'
        : '/admin'
    : '/login';

  return (
    <header
      className={cn(
        'sticky top-0 z-50 border-b backdrop-blur-md transition-colors duration-200',
        isDark
          ? 'border-white/10 bg-[#080F1F]/84'
          : 'border-slate-200/90 bg-white/88 shadow-[0_1px_2px_rgba(15,23,42,0.04)]',
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/" onClick={() => setMobileOpen(false)} className="shrink-0">
          <BrandLogo />
        </Link>

        <nav
          className={cn(
            'hidden items-center gap-1 rounded-xl border p-1 lg:flex',
            isDark
              ? 'border-white/10 bg-[#0F1B33]/70'
              : 'border-slate-200/80 bg-slate-100/75',
          )}
          aria-label="Primary navigation"
        >
          {navLinks.map((link) => {
            const active = pathname === link.to;
            return (
              <Link
                key={link.to}
                to={link.to}
                className={cn(
                  'relative whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? isDark
                      ? 'text-white'
                      : 'text-blue-700'
                    : isDark
                      ? 'text-[#B4C3DC] hover:text-white'
                      : 'text-slate-600 hover:text-slate-900',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="publicNavActivePill"
                    transition={M3_SPRING_SPATIAL}
                    className={cn(
                      'absolute inset-0 rounded-lg border',
                      isDark
                        ? 'border-[#3B82F6]/40 bg-[#3B82F6]/18 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
                        : 'border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06)]',
                    )}
                  />
                )}
                <span className="relative z-10">{link.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="hidden shrink-0 items-center gap-2.5 lg:flex">
          <ThemeToggle />
          {session ? (
            <>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                className={cn(
                  'inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors',
                  isDark
                    ? 'border-white/15 bg-white/[0.03] text-[#E2EBFA] hover:border-rose-400/40 hover:bg-rose-500/12 hover:text-rose-200'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700',
                )}
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
              <Link
                to={dashboardHref}
                className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1E40AF] active:scale-[0.99]"
              >
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </>
          ) : (
            <Link
              to="/login"
              className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1E40AF] active:scale-[0.99]"
            >
              Sign In
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <ThemeToggle compact />
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
            className={cn(
              'inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors',
              isDark
                ? 'border-white/15 bg-white/[0.04] text-[#D8E2F2] hover:bg-white/10 hover:text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900',
            )}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'overflow-hidden border-t lg:hidden',
              isDark
                ? 'border-white/10 bg-[#0B1528]/98'
                : 'border-slate-200 bg-white/98',
            )}
          >
            <div className="space-y-1 px-4 py-3.5">
              {navLinks.map((l) => {
                const active = pathname === l.to;
                return (
                  <Link
                    key={l.to}
                    to={l.to}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'block rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors',
                      active
                        ? isDark
                          ? 'bg-[#3B82F6]/18 text-white'
                          : 'bg-blue-50 text-blue-700'
                        : isDark
                          ? 'text-[#C6D3EA] hover:bg-white/[0.06] hover:text-white'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
                    )}
                  >
                    {l.label}
                  </Link>
                );
              })}
              <div
                className={cn(
                  'mt-3 flex flex-col gap-2 border-t pt-3',
                  isDark ? 'border-white/10' : 'border-slate-200',
                )}
              >
                {session ? (
                  <>
                    <Link
                      to={dashboardHref}
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF]"
                    >
                      Open Dashboard
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        logout();
                        navigate('/');
                      }}
                      className={cn(
                        'rounded-lg border px-4 py-2.5 text-center text-sm font-medium transition-colors',
                        isDark
                          ? 'border-rose-400/35 text-rose-200 hover:bg-rose-500/12'
                          : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100',
                      )}
                    >
                      Logout
                    </button>
                  </>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF]"
                  >
                    Sign In
                  </Link>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
