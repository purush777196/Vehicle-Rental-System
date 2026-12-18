import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import * as LucideIcons from 'lucide-react';
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { DemoRoleSelector } from '../common/DemoRoleSelector';
import { FloatingCompareBar } from '../common/FloatingCompareBar';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { DASHBOARD_NAVIGATION } from '../../config/navigation';
import { ROLE_DEFINITIONS, type UserRole } from '../../config/roles';
import { useAppStore } from '../../store/appStore';
import { useMockRepository } from '../../mocks/mockRepository';
import { authService } from '../../services/authService';
import { ENV } from '../../config/env';
import { toast } from 'sonner';

function renderNavIcon(iconName: string) {
  const IconComp = (LucideIcons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[iconName];
  return IconComp ? <IconComp className="h-4 w-4 shrink-0" /> : <LucideIcons.Circle className="h-4 w-4 shrink-0" />;
}

export const DashboardLayout: React.FC<{ role: UserRole }> = ({ role }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const { theme, toggleTheme, currentUser, sidebarCollapsed, setSidebarCollapsed, globalSearchQuery, setGlobalSearchQuery, logout } =
    useAppStore();
  const { notifications, markNotificationRead, markAllNotificationsRead, resetDemoData } = useMockRepository();
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = DASHBOARD_NAVIGATION[role];
  const roleDef = ROLE_DEFINITIONS[role];
  const unreadCount = notifications.filter((n) => !n.read).length;

  const segments = location.pathname.split('/').filter(Boolean);

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
        <BrandLogo to="/" compact={sidebarCollapsed} />
        <button
          type="button"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          aria-label="Toggle sidebar width"
          className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      {!sidebarCollapsed && (
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold ${roleDef.badgeColor}`}>
            {roleDef.label}
          </span>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto p-3 space-y-1 scrollbar-thin" aria-label={`${roleDef.label} navigation`}>
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === roleDef.dashboardPath}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#2563EB] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`
            }
          >
            {renderNavIcon(item.iconName)}
            {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-1">
        <Link
          to="/vehicles"
          className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <LucideIcons.Globe className="h-4 w-4 shrink-0" />
          {!sidebarCollapsed && <span>Public Marketplace</span>}
        </Link>
        <button
          type="button"
          onClick={() => {
            resetDemoData();
            toast.success('Demo repository reset to initial seed data');
          }}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-4 w-4 shrink-0" />
          {!sidebarCollapsed && <span>Reset Demo Data</span>}
        </button>
        <button
          type="button"
          onClick={() => setLogoutConfirmOpen(true)}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!sidebarCollapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#080D1A]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] shrink-0 transition-all duration-200 ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-[#0F172A] h-full shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close sidebar"
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-500"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="hidden md:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Link to="/" className="hover:text-[#2563EB]">
                Home
              </Link>
              {segments.map((seg, i) => (
                <React.Fragment key={`${seg}-${i}`}>
                  <ChevronRight className="h-3.5 w-3.5" />
                  <span className={i === segments.length - 1 ? 'font-semibold text-slate-900 dark:text-white capitalize' : 'capitalize'}>
                    {seg.replace(/-/g, ' ')}
                  </span>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative hidden xl:block w-60">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={globalSearchQuery}
                onChange={(e) => setGlobalSearchQuery(e.target.value)}
                placeholder="Quick search..."
                className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>

            <div className="hidden sm:block">
              <DemoRoleSelector compact />
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen(!notifOpen)}
                aria-label="Notifications"
                className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-[#DC2626]" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] shadow-elevated z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      Notifications ({unreadCount} unread)
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.slice(0, 8).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => markNotificationRead(n.id)}
                        className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                          !n.read ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">{n.title}</span>
                          {!n.read && <span className="h-2 w-2 rounded-full bg-[#2563EB]" />}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">{n.message}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Link
              to={role === 'CUSTOMER' ? '/customer/profile' : role === 'SUPER_ADMIN' ? '/admin/settings' : roleDef.dashboardPath}
              className="hidden md:flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800"
            >
              <span className="h-8 w-8 rounded-full bg-[#2563EB] text-white text-xs font-bold flex items-center justify-center">
                {(currentUser?.name || roleDef.demoName).slice(0, 2).toUpperCase()}
              </span>
              <div className="text-left leading-tight">
                <p className="text-xs font-bold text-slate-900 dark:text-white">{currentUser?.name || roleDef.demoName}</p>
                <p className="text-[10px] text-slate-500">{roleDef.shortLabel}</p>
              </div>
              <Settings className="h-3.5 w-3.5 text-slate-400 ml-1" />
            </Link>
          </div>
        </header>

        {/* Demo Caution Banner */}
        {ENV.ENABLE_DEMO_MODE && (
          <div className="bg-amber-50/80 dark:bg-amber-950/30 border-b border-amber-200/80 dark:border-amber-900/50 px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-900 dark:text-amber-200">
            <span>
              <strong>Demo Mode Active:</strong> Frontend state persists locally in your browser. Production RBAC, concurrency locks & payments will be enforced by Java Spring Boot + PostgreSQL.
            </span>
            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(true)}
              className="font-semibold underline"
            >
              Sign Out / Switch Account
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          <Outlet />
        </main>
        {role === 'CUSTOMER' && <FloatingCompareBar />}
      </div>

      <ConfirmDialog
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={() => {
          const isDemo = currentUser?.isDemoUser;
          void authService.logout();
          logout();
          toast.info(isDemo ? 'Signed out of demo session' : 'Signed out successfully');
          navigate('/login', { replace: true });
        }}
        title="Confirm Sign Out"
        description="Are you sure you want to end your current DriveSphere demo session?"
        confirmLabel="Sign Out"
      />
    </div>
  );
};
