import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileCheck2,
  FilePlus2,
  FileText,
  GitBranch,
  LayoutDashboard,
  Map,
  MessageSquareWarning,
  Radar,
  ScrollText,
  Settings,
  ShieldCheck,
  Siren,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { M3_SPRING_SPATIAL } from '../animations/variants';
import type { AuthSession } from '../types/ui';
import { BrandLogo } from './BrandLogo';
import { cn } from '../utils/cn';

export interface NavItem {
  label: string;
  to: string;
  icon: ReactNode;
  badge?: number;
  badgeText?: string;
}

export function getNavItemsForRole(role: AuthSession['role']): NavItem[] {
  if (role === 'CITIZEN') {
    return [
      { label: 'Overview', to: '/citizen', icon: <LayoutDashboard className="h-4 w-4" /> },
      { label: 'Submit Complaint', to: '/citizen/submit', icon: <FilePlus2 className="h-4 w-4" /> },
      { label: 'My Complaints', to: '/citizen/complaints', icon: <FileText className="h-4 w-4" /> },
      { label: 'Track Complaint', to: '/citizen/track', icon: <Radar className="h-4 w-4" /> },
      { label: 'Notifications', to: '/citizen/notifications', icon: <Bell className="h-4 w-4" /> },
      { label: 'Dispute Resolution', to: '/citizen/disputes', icon: <MessageSquareWarning className="h-4 w-4" /> },
      { label: 'Profile & Settings', to: '/citizen/settings', icon: <Settings className="h-4 w-4" /> },
    ];
  }
  if (role === 'DEPARTMENT_OFFICIAL') {
    return [
      { label: 'Dept Overview', to: '/department', icon: <LayoutDashboard className="h-4 w-4" /> },
      { label: 'Assigned Cases', to: '/department/complaints', icon: <FileText className="h-4 w-4" /> },
      { label: 'Update Progress', to: '/department/progress', icon: <Activity className="h-4 w-4" /> },
      { label: 'Upload Evidence', to: '/department/evidence', icon: <UploadCloud className="h-4 w-4" /> },
      { label: 'Pending Verification', to: '/department/verification', icon: <CheckSquare className="h-4 w-4" /> },
      { label: 'Performance', to: '/department/performance', icon: <BarChart3 className="h-4 w-4" /> },
      { label: 'Statistics', to: '/department/statistics', icon: <BarChart3 className="h-4 w-4" />, badgeText: 'Live' },
      { label: 'Notifications', to: '/department/notifications', icon: <Bell className="h-4 w-4" /> },
    ];
  }
  return [
    { label: 'Command Centre', to: '/admin', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'All Complaints', to: '/admin/complaints', icon: <FileText className="h-4 w-4" /> },
    { label: 'AI Agent Activity', to: '/admin/agents', icon: <Cpu className="h-4 w-4" /> },
    { label: 'Departments', to: '/admin/departments', icon: <Building2 className="h-4 w-4" /> },
    { label: 'Complaint Routing', to: '/admin/routing', icon: <GitBranch className="h-4 w-4" /> },
    { label: 'Evidence Verify', to: '/admin/verification', icon: <FileCheck2 className="h-4 w-4" /> },
    { label: 'Disputed Cases', to: '/admin/disputes', icon: <MessageSquareWarning className="h-4 w-4" /> },
    { label: 'Escalated Cases', to: '/admin/escalations', icon: <Siren className="h-4 w-4" /> },
    { label: 'Complaint Map', to: '/admin/map', icon: <Map className="h-4 w-4" /> },
    { label: 'Analytics & Reports', to: '/admin/analytics', icon: <BarChart3 className="h-4 w-4" /> },
    { label: 'Statistics', to: '/admin/statistics', icon: <BarChart3 className="h-4 w-4" />, badgeText: 'Live' },
    { label: 'Audit Logs', to: '/admin/audit-logs', icon: <ScrollText className="h-4 w-4" /> },
    { label: 'User Management', to: '/admin/users', icon: <Users className="h-4 w-4" /> },
    { label: 'System Settings', to: '/admin/settings', icon: <Settings className="h-4 w-4" /> },
  ];
}

interface SidebarProps {
  role: AuthSession['role'];
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function SidebarContent({
  role,
  collapsed,
  onToggleCollapse,
  onNavigate,
  layoutId = 'sidebarActiveRail',
}: {
  role: AuthSession['role'];
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
  layoutId?: string;
}) {
  const { pathname } = useLocation();
  const { isDark } = useTheme();
  const items = getNavItemsForRole(role);
  const rootPath = role === 'CITIZEN' ? '/citizen' : role === 'DEPARTMENT_OFFICIAL' ? '/department' : '/admin';

  const roleBadge =
    role === 'ADMINISTRATOR'
      ? {
          label: 'ADMIN HQ',
          color: isDark
            ? 'border-[#3B82F6]/35 bg-[#3B82F6]/14 text-[#93C5FD]'
            : 'border-blue-200 bg-blue-50 text-blue-700',
        }
      : role === 'DEPARTMENT_OFFICIAL'
        ? {
            label: 'DEPT OPS',
            color: isDark
              ? 'border-teal-400/35 bg-teal-400/12 text-teal-300'
              : 'border-teal-200 bg-teal-50 text-teal-700',
          }
        : {
            label: 'CITIZEN',
            color: isDark
              ? 'border-indigo-400/35 bg-indigo-400/14 text-indigo-300'
              : 'border-indigo-200 bg-indigo-50 text-indigo-700',
          };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className={cn(
          'flex shrink-0 border-b',
          isDark ? 'border-white/10' : 'border-slate-200/90',
          collapsed
            ? 'flex-col items-center gap-2.5 px-2 py-3.5'
            : 'h-16 items-center justify-between gap-2 px-4',
        )}
      >
        <Link to="/" onClick={onNavigate} className={cn('min-w-0', !onToggleCollapse && 'pr-9')}>
          <BrandLogo compact={collapsed} />
        </Link>
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors lg:inline-flex',
              isDark
                ? 'border-white/12 bg-white/[0.04] text-[#9EB0CE] hover:bg-white/10 hover:text-white'
                : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-900',
            )}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      {!collapsed && (
        <div className="px-4 pt-4 pb-1">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider',
              roleBadge.color,
            )}
          >
            <ShieldCheck className="h-3 w-3 shrink-0" />
            {roleBadge.label}
          </span>
        </div>
      )}

      <nav
        className={cn('flex-1 space-y-0.5 overflow-y-auto py-3', collapsed ? 'px-2.5' : 'px-3')}
        aria-label="Dashboard navigation"
      >
        {items.map((item) => {
          const isActive =
            item.to === rootPath
              ? pathname === rootPath
              : pathname === item.to || pathname.startsWith(`${item.to}/`);

          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
              className={cn(
                'group relative flex items-center gap-3 rounded-xl text-xs font-medium transition-colors',
                collapsed ? 'mx-auto h-10 w-10 justify-center p-0' : 'px-3 py-2.5',
                isActive
                  ? isDark
                    ? 'text-white'
                    : 'text-blue-700'
                  : isDark
                    ? 'text-[#9EB0CE] hover:bg-white/[0.06] hover:text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
              )}
            >
              {isActive && (
                <motion.span
                  layoutId={layoutId}
                  transition={M3_SPRING_SPATIAL}
                  className={cn(
                    'absolute inset-0 rounded-xl border',
                    isDark
                      ? 'border-[#3B82F6]/35 bg-[#3B82F6]/16 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                      : 'border-blue-200/80 bg-blue-50',
                  )}
                />
              )}
              <span
                className={cn(
                  'relative z-10 shrink-0 transition-colors',
                  isActive
                    ? isDark
                      ? 'text-[#60A5FA]'
                      : 'text-blue-600'
                    : isDark
                      ? 'text-[#7F93B4] group-hover:text-[#D8E2F2]'
                      : 'text-slate-400 group-hover:text-slate-700',
                )}
              >
                {item.icon}
              </span>
              {!collapsed && (
                <span className="relative z-10 flex min-w-0 flex-1 items-center justify-between gap-2">
                  <span className="truncate">{item.label}</span>
                  {item.badgeText && (
                    <span
                      className={cn(
                        'shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase',
                        isDark
                          ? 'border-sky-400/35 bg-sky-500/15 text-sky-300'
                          : 'border-blue-200 bg-blue-50 text-blue-700',
                      )}
                    >
                      {item.badgeText}
                    </span>
                  )}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {!collapsed && (
        <div
          className={cn(
            'shrink-0 border-t p-3',
            isDark ? 'border-white/10' : 'border-slate-200/90',
          )}
        >
          <div
            className={cn(
              'rounded-xl border p-3 text-[11px]',
              isDark
                ? 'border-white/10 bg-white/[0.04] text-[#9EB0CE]'
                : 'border-slate-200 bg-slate-50 text-slate-600',
            )}
          >
            <p className={cn('font-semibold', isDark ? 'text-[#F4F7FC]' : 'text-slate-900')}>
              {role === 'CITIZEN' ? 'Verified Resolution' : 'Human Authority Red Line'}
            </p>
            <p className="mt-0.5 leading-relaxed">
              {role === 'CITIZEN'
                ? 'Every report is reviewed by municipal staff before closing.'
                : 'No case closes without explicit Official Approval.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export function Sidebar({
  role,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { isDark } = useTheme();

  return (
    <>
      {/* Desktop Collapsible Sidebar Rail */}
      <motion.aside
        animate={{ width: collapsed ? 72 : 252 }}
        transition={M3_SPRING_SPATIAL}
        className={cn(
          'sticky top-0 z-30 hidden h-screen shrink-0 overflow-hidden border-r transition-colors duration-200 lg:flex lg:flex-col',
          isDark
            ? 'border-white/10 bg-[#0B1528]/95'
            : 'border-slate-200/90 bg-white/95',
        )}
      >
        <SidebarContent
          role={role}
          collapsed={collapsed}
          onToggleCollapse={onToggleCollapse}
          layoutId="sidebarActiveRail"
        />
      </motion.aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-[70] lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onCloseMobile}
              className={cn(
                'absolute inset-0 backdrop-blur-xs',
                isDark ? 'bg-[#040814]/75' : 'bg-slate-900/40',
              )}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={M3_SPRING_SPATIAL}
              className={cn(
                'relative z-10 flex h-full w-[min(18rem,calc(100vw-2rem))] flex-col overflow-hidden border-r shadow-2xl',
                isDark
                  ? 'border-white/12 bg-[#0B1528]'
                  : 'border-slate-200 bg-white',
              )}
            >
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className={cn(
                  'absolute top-3.5 right-3.5 z-20 inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors',
                  isDark
                    ? 'border-white/12 bg-white/[0.06] text-[#C6D3EA] hover:bg-white/12 hover:text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                )}
              >
                <X className="h-4 w-4" />
              </button>
              <SidebarContent
                role={role}
                collapsed={false}
                onNavigate={onCloseMobile}
                layoutId="mobileSidebarActiveRail"
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
