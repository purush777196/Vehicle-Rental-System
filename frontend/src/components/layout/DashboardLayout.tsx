import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import * as LucideIcons from 'lucide-react';
import {
  Bell,
  Check,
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
  Trash2,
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
import {
  CUSTOMER_NOTIFICATION_CATEGORY_META,
  filterCustomerNotifications,
  notificationService,
} from '../../services/notificationService';
import { ENV } from '../../config/env';
import { formatDateTime } from '../../utils/formatters';
import { toast } from 'sonner';

function renderNavIcon(iconName: string) {
  const IconComp = (LucideIcons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[iconName];
  return IconComp ? <IconComp className="h-4 w-4 shrink-0" /> : <LucideIcons.Circle className="h-4 w-4 shrink-0" />;
}

export const DashboardLayout: React.FC<{ role: UserRole }> = ({ role }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState<'ALL' | 'UNREAD' | 'READ'>('ALL');
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const { theme, toggleTheme, currentUser, sidebarCollapsed, setSidebarCollapsed, globalSearchQuery, setGlobalSearchQuery, logout } =
    useAppStore();
  const { notifications, resetDemoData } = useMockRepository();
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = DASHBOARD_NAVIGATION[role];
  const roleDef = ROLE_DEFINITIONS[role];
  const scopedNotifications =
    role === 'CUSTOMER'
      ? filterCustomerNotifications(notifications, currentUser?.id)
      : notifications;
  const unreadCount = scopedNotifications.filter((n) => !n.read).length;
  const filteredDropdownNotifications = scopedNotifications.filter((n) => {
    if (notifFilter === 'UNREAD') return !n.read;
    if (notifFilter === 'READ') return n.read;
    return true;
  });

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
                aria-label={`Notifications (${unreadCount} unread)`}
                aria-expanded={notifOpen}
                className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span
                    data-testid="notification-unread-badge"
                    className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center leading-none"
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] sm:w-96 max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] shadow-elevated z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        Notifications ({unreadCount} unread)
                      </span>
                      <button
                        type="button"
                        disabled={unreadCount === 0}
                        onClick={() => {
                          void notificationService.markAllRead(role === 'CUSTOMER' ? 'CUSTOMER' : undefined);
                          toast.success('All notifications marked as read');
                        }}
                        className="text-xs font-semibold text-[#2563EB] hover:underline disabled:opacity-40 disabled:no-underline"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl">
                      {(['ALL', 'UNREAD', 'READ'] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setNotifFilter(tab)}
                          className={`flex-1 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                            notifFilter === tab
                              ? 'bg-white dark:bg-[#0F172A] text-[#2563EB] shadow-sm'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {tab === 'ALL'
                            ? `All (${scopedNotifications.length})`
                            : tab === 'UNREAD'
                              ? `Unread (${unreadCount})`
                              : `Read (${scopedNotifications.length - unreadCount})`}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredDropdownNotifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                        No {notifFilter === 'ALL' ? '' : notifFilter.toLowerCase() + ' '}notifications to show.
                      </div>
                    ) : (
                      filteredDropdownNotifications.slice(0, 8).map((n) => {
                        const meta = CUSTOMER_NOTIFICATION_CATEGORY_META[n.category];
                        return (
                          <div
                            key={n.id}
                            className={`px-4 py-3 space-y-1.5 ${
                              !n.read ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                {!n.read && <span className="h-2 w-2 rounded-full bg-[#2563EB] shrink-0" />}
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${meta.badgeClass}`}>
                                  {meta.label}
                                </span>
                                <span className="text-[10px] text-slate-400">
                                  {formatDateTime(n.createdAt)}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {!n.read && (
                                  <button
                                    type="button"
                                    aria-label={`Mark ${n.title} as read`}
                                    onClick={() => {
                                      void notificationService.markRead(n.id);
                                      toast.success('Notification marked as read');
                                    }}
                                    className="p-1 rounded-lg text-[#2563EB] hover:bg-blue-100 dark:hover:bg-blue-900/40"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  aria-label={`Delete ${n.title}`}
                                  onClick={() => {
                                    void notificationService.deleteNotification(n.id);
                                    toast.success('Notification deleted');
                                  }}
                                  className="p-1 rounded-lg text-slate-400 hover:text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                            <p className="text-xs font-bold text-slate-900 dark:text-white">{n.title}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{n.message}</p>
                          </div>
                        );
                      })
                    )}
                  </div>
                  {role === 'CUSTOMER' && (
                    <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between gap-2 text-xs">
                      <Link
                        to="/customer/notifications"
                        onClick={() => setNotifOpen(false)}
                        className="font-semibold text-[#2563EB] hover:underline"
                      >
                        View All Notifications
                      </Link>
                      <Link
                        to="/customer/notification-preferences"
                        onClick={() => setNotifOpen(false)}
                        className="font-semibold text-slate-600 dark:text-slate-300 hover:text-[#2563EB]"
                      >
                        Preferences
                      </Link>
                    </div>
                  )}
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
