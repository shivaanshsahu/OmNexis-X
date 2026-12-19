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
  ShieldAlert,
  Siren,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { M3_SPRING_SPATIAL } from '../animations/variants';
import type { AuthSession } from '../types/ui';
import { BrandLogo } from './BrandLogo';
import { cn } from '../utils/cn';

export interface NavItem {
  label: string;
  to: string;
  icon: ReactNode;
  badge?: number;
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
  const items = getNavItemsForRole(role);
  const rootPath = role === 'CITIZEN' ? '/citizen' : role === 'DEPARTMENT_OFFICIAL' ? '/department' : '/admin';

  const roleBadge =
    role === 'ADMINISTRATOR'
      ? { label: 'ADMIN HQ', color: 'text-[#00D5FF] bg-[#00D5FF]/14 border-[#00D5FF]/32' }
      : role === 'DEPARTMENT_OFFICIAL'
        ? { label: 'DEPT OPS', color: 'text-[#16D6B0] bg-[#16D6B0]/14 border-[#16D6B0]/32' }
        : { label: 'CITIZEN', color: 'text-[#B9A2FF] bg-[#855BFF]/18 border-[#855BFF]/34' };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className={cn(
          'flex shrink-0 border-b border-white/10',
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
            className="m3-glass-pill hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#A8B9D6] hover:text-[#F4F7FC] active:scale-95 lg:inline-flex"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      {!collapsed && (
        <div className="px-4 pt-4 pb-1">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-semibold tracking-wider shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.16)] backdrop-blur-md',
              roleBadge.color,
            )}
          >
            <ShieldAlert className="h-3 w-3 shrink-0" />
            {roleBadge.label}
          </span>
        </div>
      )}

      <nav
        className={cn('flex-1 space-y-1 overflow-y-auto py-3', collapsed ? 'px-2.5' : 'px-3')}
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
                'group m3-shape-morph relative flex items-center gap-3 rounded-full text-xs font-medium transition-colors',
                collapsed ? 'mx-auto h-10 w-10 justify-center p-0' : 'px-3.5 py-2.5',
                isActive
                  ? 'text-[#F4F7FC]'
                  : 'text-[#A8B9D6] hover:bg-white/[0.07] hover:text-[#F4F7FC]',
              )}
            >
              {isActive && (
                <motion.span
                  layoutId={layoutId}
                  transition={M3_SPRING_SPATIAL}
                  className="absolute inset-0 rounded-full border border-[#00D5FF]/32 bg-gradient-to-r from-[#3478F6]/28 via-[#00D5FF]/16 to-[#855BFF]/18 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.22),0_8px_22px_-12px_rgba(0,213,255,0.65)]"
                />
              )}
              <span
                className={cn(
                  'relative z-10 shrink-0 transition-colors',
                  isActive ? 'text-[#00D5FF]' : 'text-[#94A6C8] group-hover:text-[#E2EBFA]',
                )}
              >
                {item.icon}
              </span>
              {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {!collapsed && (
        <div className="shrink-0 border-t border-white/10 p-3">
          <div className="rounded-[20px] border border-white/10 bg-[#080F1F]/50 p-3.5 text-[11px] text-[#A8B9D6] backdrop-blur-md">
            <p className="font-semibold text-[#F4F7FC]">Human Authority Red Line</p>
            <p className="mt-0.5 leading-relaxed">
              No case closes without explicit Official Approval.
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
  return (
    <>
      {/* Desktop Floating Collapsible Sidebar Rail */}
      <motion.aside
        animate={{ width: collapsed ? 80 : 260 }}
        transition={M3_SPRING_SPATIAL}
        className="m3-glass-elevated sticky top-3 m-3 mr-0 hidden h-[calc(100vh-24px)] shrink-0 overflow-hidden rounded-[28px] border border-white/14 lg:flex lg:flex-col"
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
              className="absolute inset-0 bg-[#040814]/82 backdrop-blur-md"
            />
            <motion.aside
              initial={{ x: '-105%', opacity: 0.9 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '-105%', opacity: 0.85 }}
              transition={M3_SPRING_SPATIAL}
              className="relative z-10 m-2 flex h-[calc(100%-16px)] w-[min(18rem,calc(100vw-24px))] flex-col overflow-hidden rounded-[28px] border border-white/16 bg-[#0A1328]/94 shadow-[0_24px_60px_rgba(0,0,0,0.88)] backdrop-blur-2xl"
            >
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="m3-glass-pill absolute top-3.5 right-3.5 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/14 bg-white/[0.06] text-[#C6D3EA] transition hover:bg-white/12 hover:text-white"
              >
                <X className="h-4.5 w-4.5" />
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
