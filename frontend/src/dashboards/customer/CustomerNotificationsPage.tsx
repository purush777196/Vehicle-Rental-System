import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Settings,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMockRepository } from '../../mocks/mockRepository';
import { useAppStore } from '../../store/appStore';
import {
  CUSTOMER_NOTIFICATION_CATEGORY_META,
  filterCustomerNotifications,
  notificationService,
} from '../../services/notificationService';
import type { NotificationCategory } from '../../types/domain';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Tabs } from '../../components/ui/Tabs';
import { EmptyState } from '../../components/ui/EmptyState';
import { cn, formatDateTime } from '../../utils/formatters';

type ReadFilter = 'ALL' | 'UNREAD' | 'READ';

const CUSTOMER_CATEGORY_FILTERS: Array<{ value: NotificationCategory | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All Categories' },
  { value: 'BOOKING', label: 'Booking Updates' },
  { value: 'PAYMENT', label: 'Payment Updates' },
  { value: 'CANCELLATION', label: 'Cancellation Updates' },
  { value: 'RESCHEDULING', label: 'Rescheduling Updates' },
  { value: 'EXTENSION', label: 'Rental Extension Updates' },
  { value: 'VEHICLE_REMINDER', label: 'Vehicle Reminders' },
  { value: 'PROMOTION', label: 'Promotional Offers' },
];

export const CustomerNotificationsPage: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const notifications = useMockRepository((s) => s.notifications);
  const [readFilter, setReadFilter] = useState<ReadFilter>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<NotificationCategory | 'ALL'>('ALL');

  const customerNotifications = useMemo(
    () => filterCustomerNotifications(notifications, currentUser?.id),
    [notifications, currentUser?.id]
  );

  const unreadCount = useMemo(
    () => customerNotifications.filter((n) => !n.read).length,
    [customerNotifications]
  );
  const readCount = customerNotifications.length - unreadCount;

  const filtered = useMemo(() => {
    return customerNotifications.filter((n) => {
      if (readFilter === 'UNREAD' && n.read) return false;
      if (readFilter === 'READ' && !n.read) return false;
      if (categoryFilter !== 'ALL' && n.category !== categoryFilter) return false;
      return true;
    });
  }, [customerNotifications, readFilter, categoryFilter]);

  const handleMarkRead = async (id: string) => {
    await notificationService.markRead(id);
    toast.success('Notification marked as read');
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    await notificationService.markAllRead('CUSTOMER');
    toast.success('All notifications marked as read');
  };

  const handleDelete = async (id: string) => {
    await notificationService.deleteNotification(id);
    toast.success('Notification deleted');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notification Center"
        subtitle={`${unreadCount} unread notification${unreadCount === 1 ? '' : 's'} • Stay updated on bookings, payments, reminders, and offers.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={unreadCount === 0}
              leftIcon={<CheckCheck className="h-4 w-4" />}
              onClick={() => void handleMarkAllRead()}
            >
              Mark All as Read
            </Button>
            <Link to="/customer/notification-preferences">
              <Button size="sm" leftIcon={<Settings className="h-4 w-4" />}>
                Preferences
              </Button>
            </Link>
          </div>
        }
      />

      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <Tabs
            items={[
              { id: 'ALL', label: 'All', count: customerNotifications.length },
              { id: 'UNREAD', label: 'Unread', count: unreadCount },
              { id: 'READ', label: 'Read', count: readCount },
            ]}
            activeId={readFilter}
            onChange={(id) => setReadFilter(id as ReadFilter)}
          />

          <div className="w-full sm:w-64">
            <label htmlFor="customer-notif-category" className="sr-only">
              Filter by notification category
            </label>
            <select
              id="customer-notif-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as NotificationCategory | 'ALL')}
              className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              {CUSTOMER_CATEGORY_FILTERS.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={readFilter === 'UNREAD' ? <BellOff className="h-6 w-6" /> : <Bell className="h-6 w-6" />}
            title={
              readFilter === 'UNREAD'
                ? 'All caught up!'
                : readFilter === 'READ'
                  ? 'No read notifications yet'
                  : 'No notifications found'
            }
            description={
              categoryFilter !== 'ALL' || readFilter !== 'ALL'
                ? 'Try clearing your active filters to see all customer updates.'
                : 'New booking, payment, and vehicle reminder updates will appear here.'
            }
            actionLabel={categoryFilter !== 'ALL' || readFilter !== 'ALL' ? 'Show All Notifications' : undefined}
            onAction={
              categoryFilter !== 'ALL' || readFilter !== 'ALL'
                ? () => {
                    setReadFilter('ALL');
                    setCategoryFilter('ALL');
                  }
                : undefined
            }
          />
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {filtered.map((item) => {
              const meta = CUSTOMER_NOTIFICATION_CATEGORY_META[item.category];
              return (
                <article
                  key={item.id}
                  className={cn(
                    'p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 transition-colors',
                    !item.read
                      ? 'bg-blue-50/50 dark:bg-blue-950/20'
                      : 'bg-white dark:bg-[#0F172A]'
                  )}
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!item.read && (
                        <span
                          className="h-2.5 w-2.5 rounded-full bg-[#2563EB] shrink-0"
                          aria-label="Unread notification"
                        />
                      )}
                      <span className={cn('px-2.5 py-0.5 rounded-full text-[11px] font-semibold', meta.badgeClass)}>
                        {meta.label}
                      </span>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide',
                          item.read
                            ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            : 'bg-blue-100 text-[#2563EB] dark:bg-blue-900/40 dark:text-blue-300'
                        )}
                      >
                        {item.read ? 'Read' : 'Unread'}
                      </span>
                      <time
                        dateTime={item.createdAt}
                        className="text-xs text-slate-500 dark:text-slate-400"
                      >
                        {formatDateTime(item.createdAt)}
                      </time>
                    </div>

                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.message}
                    </p>
                    {item.actionPath && (
                      <Link
                        to={item.actionPath}
                        className="inline-block text-xs font-semibold text-[#2563EB] hover:underline pt-1"
                      >
                        View details →
                      </Link>
                    )}
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                    {!item.read && (
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<Check className="h-3.5 w-3.5" />}
                        onClick={() => void handleMarkRead(item.id)}
                      >
                        Mark as Read
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete ${item.title}`}
                      className="text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30"
                      leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                      onClick={() => void handleDelete(item.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
