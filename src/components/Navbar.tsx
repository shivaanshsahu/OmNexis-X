import { useRef, useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, LogOut, Menu, Search, ChevronDown } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDataSource } from '../context/DataSourceContext';
import { useTheme } from '../context/ThemeContext';
import { M3_SPRING_EFFECTS } from '../animations/variants';
import { apiClient } from '../services/api';
import type { NotificationItem } from '../types/ui';
import { ConnectionStatusBadge } from './ConnectionStatusBadge';
import { NotificationPanel } from './NotificationPanel';
import { ThemeToggle } from './ThemeToggle';
import { cn } from '../utils/cn';

interface NavbarProps {
  onOpenMobileMenu: () => void;
}

export function Navbar({ onOpenMobileMenu }: NavbarProps) {
  const { session, logout } = useAuth();
  const { backendOnline, dataVersion } = useDataSource();
  const { isDark } = useTheme();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const loadNotifications = useCallback(async () => {
    if (!session || !backendOnline) {
      setNotifications([]);
      return;
    }
    try {
      const list = await apiClient.listNotifications();
      setNotifications(list);
    } catch {
      setNotifications([]);
    }
  }, [session, backendOnline]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications, dataVersion]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  if (!session) return null;

  const rolePrefix =
    session.role === 'CITIZEN'
      ? '/citizen'
      : session.role === 'DEPARTMENT_OFFICIAL'
        ? '/department'
        : '/admin';

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const target = `${rolePrefix}/complaints${query.trim() ? `?search=${encodeURIComponent(query.trim())}` : ''}`;
    navigate(target);
  };

  return (
    <header
      className={cn(
        'sticky top-0 z-40 border-b backdrop-blur-md transition-colors duration-200',
        isDark
          ? 'border-white/10 bg-[#080F1F]/84'
          : 'border-slate-200/90 bg-white/88 shadow-[0_1px_2px_rgba(15,23,42,0.03)]',
      )}
    >
      <div className="relative flex h-16 items-center justify-between gap-2.5 px-4 sm:gap-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className={cn(
              'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors lg:hidden',
              isDark
                ? 'border-white/12 bg-white/[0.04] text-[#C6D3EA] hover:bg-white/10 hover:text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900',
            )}
          >
            <Menu className="h-5 w-5" />
          </button>

          <form onSubmit={handleSearch} className="relative hidden max-w-md flex-1 sm:block">
            <Search
              className={cn(
                'pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2',
                isDark ? 'text-[#8DA0BF]' : 'text-slate-400',
              )}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search complaints, IDs, landmarks..."
              className={cn(
                'w-full rounded-lg border py-2 pr-3.5 pl-10 text-xs outline-none transition',
                isDark
                  ? 'border-white/12 bg-[#0F1B33]/80 text-[#F4F7FC] placeholder-[#8DA0BF] hover:border-white/22 focus:border-[#3B82F6]/65 focus:ring-2 focus:ring-[#3B82F6]/20'
                  : 'border-slate-200 bg-slate-50/90 text-slate-900 placeholder-slate-400 hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15',
              )}
            />
          </form>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          {session.role !== 'CITIZEN' && (
            <>
              <Link
                to="/architecture"
                className={cn(
                  'hidden items-center rounded-lg px-3 py-1.5 text-xs font-medium transition-colors md:inline-flex',
                  isDark
                    ? 'text-[#B4C3DC] hover:bg-white/[0.06] hover:text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                )}
              >
                AI Topology
              </Link>
              <ConnectionStatusBadge online={backendOnline} />
            </>
          )}

          {session.role === 'CITIZEN' && (
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/');
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors',
                isDark
                  ? 'border-white/12 bg-white/[0.04] text-[#C6D3EA] hover:border-rose-400/40 hover:bg-rose-500/12 hover:text-rose-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700',
              )}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          )}

          <ThemeToggle compact />

          {/* Notifications */}
          <div ref={notifRef} className="sm:relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen(false);
                setNotifOpen((o) => !o);
              }}
              aria-label="Notifications"
              aria-expanded={notifOpen}
              className={cn(
                'relative inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors',
                isDark
                  ? 'border-white/12 bg-white/[0.04] text-[#C6D3EA] hover:border-white/25 hover:text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900',
              )}
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[9px] font-bold text-white shadow-xs">
                  {unreadCount}
                </span>
              )}
            </button>

            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={M3_SPRING_EFFECTS}
                  className={cn(
                    'absolute top-full right-3 left-3 mt-2 overflow-hidden rounded-2xl border shadow-xl sm:top-auto sm:left-auto sm:right-0 sm:mt-2.5 sm:w-96',
                    isDark
                      ? 'border-white/14 bg-[#0F1B33] shadow-black/60'
                      : 'border-slate-200 bg-white shadow-slate-900/12',
                  )}
                >
                  <NotificationPanel
                    items={notifications}
                    compact
                    rolePrefix={rolePrefix}
                    onMarkRead={(id) => {
                      void apiClient.markNotificationRead(id).then(() => loadNotifications());
                    }}
                    onMarkAllRead={() => {
                      void apiClient.markAllNotificationsRead().then(() => loadNotifications());
                    }}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Profile */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen(false);
                setProfileOpen((o) => !o);
              }}
              aria-expanded={profileOpen}
              className={cn(
                'flex items-center gap-2 rounded-lg border py-1 pr-2 pl-1 transition-colors sm:pr-2.5',
                isDark
                  ? 'border-white/12 bg-white/[0.04] hover:border-white/25 hover:bg-white/[0.08]'
                  : 'border-slate-200 bg-white hover:bg-slate-50',
              )}
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-[#1D4ED8] to-[#0F766E] font-display text-[11px] font-bold text-white">
                {session.name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div className="hidden text-left leading-tight md:block">
                <p
                  className={cn(
                    'max-w-[130px] truncate text-xs font-semibold',
                    isDark ? 'text-[#F4F7FC]' : 'text-slate-900',
                  )}
                >
                  {session.name}
                </p>
                <p
                  className={cn(
                    'font-mono text-[9px] uppercase',
                    isDark ? 'text-[#8DA0BF]' : 'text-slate-500',
                  )}
                >
                  {session.role.replace('_', ' ')}
                </p>
              </div>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 transition-transform',
                  isDark ? 'text-[#8DA0BF]' : 'text-slate-400',
                  profileOpen && 'rotate-180',
                )}
              />
            </button>

            <AnimatePresence>
              {profileOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={M3_SPRING_EFFECTS}
                  className={cn(
                    'absolute right-0 mt-2.5 w-60 overflow-hidden rounded-2xl border p-2 shadow-xl',
                    isDark
                      ? 'border-white/14 bg-[#0F1B33] shadow-black/60'
                      : 'border-slate-200 bg-white shadow-slate-900/12',
                  )}
                >
                  <div
                    className={cn(
                      'border-b px-3 py-2.5',
                      isDark ? 'border-white/10' : 'border-slate-100',
                    )}
                  >
                    <p
                      className={cn(
                        'text-xs font-semibold',
                        isDark ? 'text-[#F4F7FC]' : 'text-slate-900',
                      )}
                    >
                      {session.name}
                    </p>
                    <p
                      className={cn(
                        'truncate font-mono text-[10px]',
                        isDark ? 'text-[#8DA0BF]' : 'text-slate-500',
                      )}
                    >
                      @{session.username} · {session.role.replace('_', ' ')}
                    </p>
                  </div>

                  <div className="pt-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        navigate('/');
                      }}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors',
                        isDark
                          ? 'text-rose-300 hover:bg-rose-500/15'
                          : 'text-rose-700 hover:bg-rose-50',
                      )}
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
}
