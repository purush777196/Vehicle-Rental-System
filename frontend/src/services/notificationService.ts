import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import type {
  AppNotification,
  CustomerNotificationPreferences,
  NotificationCategory,
} from '../types/domain';
import { apiClient } from './apiClient';
import { syncDashboardFromBackend } from './backendSync';

export const DEFAULT_CUSTOMER_NOTIFICATION_PREFERENCES: CustomerNotificationPreferences = {
  emailEnabled: true,
  smsEnabled: true,
  inAppEnabled: true,
  categories: {
    bookingUpdates: true,
    paymentUpdates: true,
    cancellationUpdates: true,
    reschedulingUpdates: true,
    extensionUpdates: true,
    vehicleReminders: true,
    promotionalOffers: true,
  },
};

export const CUSTOMER_NOTIFICATION_CATEGORY_META: Record<
  NotificationCategory,
  { label: string; badgeClass: string }
> = {
  BOOKING: {
    label: 'Booking Update',
    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  },
  PAYMENT: {
    label: 'Payment Update',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  },
  CANCELLATION: {
    label: 'Cancellation Update',
    badgeClass: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
  },
  RESCHEDULING: {
    label: 'Rescheduling Update',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  },
  EXTENSION: {
    label: 'Rental Extension',
    badgeClass: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300',
  },
  VEHICLE_REMINDER: {
    label: 'Vehicle Reminder',
    badgeClass: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300',
  },
  PROMOTION: {
    label: 'Promotional Offer',
    badgeClass: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
  },
  MAINTENANCE: {
    label: 'Maintenance',
    badgeClass: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300',
  },
  SYSTEM: {
    label: 'System Notice',
    badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  SUPPORT: {
    label: 'Support Update',
    badgeClass: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  },
  ALERT: {
    label: 'Alert',
    badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  },
};

export function filterCustomerNotifications(
  notifications: AppNotification[],
  customerId?: string
): AppNotification[] {
  const activeId = customerId || useAppStore.getState().currentUser?.id || 'cust-01';
  return notifications.filter((n) => {
    const roleMatch = n.targetRole === 'ALL' || n.targetRole === 'CUSTOMER';
    const customerMatch = !n.customerId || n.customerId === activeId;
    return roleMatch && customerMatch;
  });
}

function resolveCustomerId(customerId?: string): string {
  const { customers } = useMockRepository.getState();
  const activeUserId = customerId || useAppStore.getState().currentUser?.id;
  const matched =
    (activeUserId && customers.find((c) => c.id === activeUserId)) ||
    customers.find((c) => c.id === 'cust-01') ||
    customers[0];
  return matched?.id || 'cust-01';
}

/**
 * Notification & Customer Notification Preferences Service.
 *
 * Backend Integration Status:
 * - Pending Java Spring Boot endpoints:
 *   GET    /api/notifications
 *   PATCH  /api/notifications/{id}/read
 *   PATCH  /api/notifications/read-all
 *   DELETE /api/notifications/{id}
 *   GET    /api/customers/me/notification-preferences
 *   PUT    /api/customers/me/notification-preferences
 * - Currently operates against the shared Zustand mock repository when VITE_USE_MOCK_API=true.
 */
export const notificationService = {
  async list(): Promise<AppNotification[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<AppNotification[]>('/notifications');
      return data;
    }
    return useMockRepository.getState().notifications;
  },

  async listForCustomer(customerId?: string): Promise<AppNotification[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<AppNotification[]>('/notifications');
      return data;
    }
    return filterCustomerNotifications(useMockRepository.getState().notifications, customerId);
  },

  async markRead(id: string): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.patch(`/notifications/${id}/read`);
      useMockRepository.getState().markNotificationRead(id);
      return;
    }
    useMockRepository.getState().markNotificationRead(id);
  },

  async markAllRead(targetRole?: string): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.patch('/notifications/read-all');
      useMockRepository.getState().markAllNotificationsRead(targetRole);
      return;
    }
    useMockRepository.getState().markAllNotificationsRead(targetRole);
  },

  async deleteNotification(id: string): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.delete(`/notifications/${id}`);
      useMockRepository.getState().deleteNotification(id);
      return;
    }
    useMockRepository.getState().deleteNotification(id);
  },

  async getCustomerPreferences(customerId?: string): Promise<CustomerNotificationPreferences> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<CustomerNotificationPreferences>(
        '/customers/me/notification-preferences'
      );
      return data;
    }
    const targetId = resolveCustomerId(customerId);
    const customer = useMockRepository.getState().customers.find((c) => c.id === targetId);
    return customer?.notificationPreferences || DEFAULT_CUSTOMER_NOTIFICATION_PREFERENCES;
  },

  async saveCustomerPreferences(
    preferences: CustomerNotificationPreferences,
    customerId?: string
  ): Promise<CustomerNotificationPreferences> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.put<CustomerNotificationPreferences>(
        '/customers/me/notification-preferences',
        preferences
      );
      await syncDashboardFromBackend();
      return data;
    }
    const targetId = resolveCustomerId(customerId);
    const saved: CustomerNotificationPreferences = {
      ...preferences,
      updatedAt: new Date().toISOString(),
    };
    useMockRepository.getState().updateCustomerNotificationPreferences(targetId, saved);
    return saved;
  },
};
