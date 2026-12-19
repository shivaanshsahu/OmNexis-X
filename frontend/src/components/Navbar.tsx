import { useRef, useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, LogOut, Menu, Search, ChevronDown } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDataSource } from '../context/DataSourceContext';
import { M3_SPRING_EFFECTS } from '../animations/variants';
import { apiClient } from '../services/api';
import type { NotificationItem } from '../types/ui';
import { DemoDataBadge, LiveApiBadge } from './DemoDataBadge';
import { ThemeToggle } from './ThemeToggle';
import { NotificationPanel } from './NotificationPanel';

interface NavbarProps {
  onOpenMobileMenu: () => void;
}

export function Navbar({ onOpenMobileMenu }: NavbarProps) {
  const { session, logout } = useAuth();
  const { backendOnline, dataVersion } = useDataSource();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const loadNotifications = useCallback(async () => {
    if (!session || !backendOnline) return;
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
    <header className="pointer-events-none sticky top-0 z-40 px-3 pt-3 sm:px-5 lg:px-6">
      <div className="pointer-events-auto m3-glass-elevated relative flex h-16 items-center justify-between gap-2.5 rounded-[24px] border border-white/14 px-3.5 sm:gap-3 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="m3-glass-pill inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#C6D3EA] hover:text-white active:scale-95 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <form onSubmit={handleSearch} className="relative hidden max-w-md flex-1 sm:block">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A6C8]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search complaints, IDs, landmarks..."
              className="w-full rounded-full border border-white/14 bg-[#080F1F]/55 py-2.5 pr-4 pl-10 text-xs text-[#F4F7FC] placeholder-[#94A6C8] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.08)] backdrop-blur-md outline-none transition hover:border-white/24 focus:border-[#00D5FF]/55 focus:bg-[#080F1F]/78 focus:shadow-[0_0_0_3px_rgba(0,213,255,0.14)]"
            />
          </form>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <Link
            to="/architecture"
            className="hidden items-center rounded-full border border-transparent px-3.5 py-1.5 text-xs font-medium text-[#A8B9D6] transition hover:border-white/12 hover:bg-white/[0.06] hover:text-[#00D5FF] md:inline-flex"
          >
            AI Topology
          </Link>

          {backendOnline ? <LiveApiBadge /> : <DemoDataBadge label="OFFLINE" />}
          <ThemeToggle />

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
              className="m3-glass-pill relative inline-flex h-10 w-10 items-center justify-center rounded-full text-[#C6D3EA] hover:text-[#F4F7FC] active:scale-95"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF5B6E] px-1 font-mono text-[9px] font-bold text-white shadow-[0_0_12px_rgba(255,91,110,0.65)]">
                  {unreadCount}
                </span>
              )}
            </button>

            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={M3_SPRING_EFFECTS}
                  className="m3-glass-elevated absolute top-[calc(100%+10px)] right-0 left-0 overflow-hidden rounded-[24px] border border-white/16 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.9)] sm:top-auto sm:left-auto sm:mt-3 sm:w-96"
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

          {/* Profile / Role Switcher */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen(false);
                setProfileOpen((o) => !o);
              }}
              aria-expanded={profileOpen}
              className="m3-glass-pill flex items-center gap-2 rounded-full py-1 pr-2.5 pl-1 active:scale-[0.98] sm:pr-3"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#3478F6] via-[#00A8E8] to-[#855BFF] font-display text-xs font-bold text-white shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.3)] ring-1 ring-white/15">
                {session.name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div className="hidden text-left leading-tight md:block">
                <p className="max-w-[130px] truncate text-xs font-semibold text-[#F4F7FC]">
                  {session.name}
                </p>
                <p className="font-mono text-[9px] text-[#94A6C8]">
                  {session.role.replace('_', ' ')}
                </p>
              </div>
              <ChevronDown className={`h-3.5 w-3.5 text-[#94A6C8] transition-transform ${profileOpen ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {profileOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={M3_SPRING_EFFECTS}
                  className="m3-glass-elevated absolute right-0 mt-3 w-64 overflow-hidden rounded-[24px] border border-white/16 p-2.5 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.9)]"
                >
                  <div className="border-b border-white/10 px-3 py-2.5">
                    <p className="text-xs font-semibold text-[#F4F7FC]">{session.name}</p>
                    <p className="truncate font-mono text-[10px] text-[#94A6C8]">
                      @{session.username} · {session.role.replace('_', ' ')}
                    </p>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        navigate('/');
                      }}
                      className="flex w-full items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-[#FF8C9A] transition hover:bg-[#FF5B6E]/15"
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
