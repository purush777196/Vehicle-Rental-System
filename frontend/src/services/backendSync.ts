import { create } from 'zustand';
import { ENV } from '../config/env';
import type { UserRole } from '../config/roles';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import type {
  AppNotification,
  AuditLog,
  Booking,
  Branch,
  Coupon,
  CustomerInvoice,
  CustomerProfile,
  FaqItem,
  FleetTransferRequest,
  InspectionRecord,
  LoyaltyReward,
  LoyaltyTransaction,
  MaintenanceRecord,
  PaymentTransaction,
  RedeemedRewardVoucher,
  SavedAddress,
  StaffMember,
  SupportTicket,
  Vehicle,
  VehicleOwner,
  VehicleReview,
} from '../types/domain';
import { apiClient } from './apiClient';

// Keep the authenticated snapshot separate from the public vehicle catalog.
export const useOwnerOverview = create<{
  user: ReturnType<typeof useAppStore.getState>['currentUser'];
  data?: { owner: VehicleOwner; vehicles: Vehicle[]; bookings: Booking[]; payments: PaymentTransaction[] };
  failed?: boolean;
}>(() => ({ user: null }));

let activeSyncPromise: Promise<void> | null = null;

export async function syncPublicCatalogFromBackend(): Promise<void> {
  if (ENV.USE_MOCK_API) return;
  const [vehiclesRes, branchesRes, couponsRes, faqsRes] = await Promise.allSettled([
    apiClient.get<Vehicle[]>('/vehicles'),
    apiClient.get<Branch[]>('/fleet/branches'),
    apiClient.get<Coupon[]>('/promotions/coupons'),
    apiClient.get<FaqItem[]>('/faqs'),
  ]);

  useMockRepository.setState((prev) => ({
    vehicles: vehiclesRes.status === 'fulfilled' ? vehiclesRes.value.data : prev.vehicles,
    branches: branchesRes.status === 'fulfilled' ? branchesRes.value.data : prev.branches,
    coupons: couponsRes.status === 'fulfilled' ? couponsRes.value.data : prev.coupons,
    faqs: faqsRes.status === 'fulfilled' ? faqsRes.value.data : prev.faqs,
  }));
}

export async function syncDashboardFromBackend(explicitRole?: UserRole): Promise<void> {
  if (ENV.USE_MOCK_API) return;
  const currentUser = useAppStore.getState().currentUser;
  const role = explicitRole ?? currentUser?.role;
  if (!role) {
    await syncPublicCatalogFromBackend();
    return;
  }

  if (activeSyncPromise) {
    await activeSyncPromise;
  }

  activeSyncPromise = (async () => {
    try {
      await syncPublicCatalogFromBackend();

      if (role === 'CUSTOMER') {
        const [
          meRes,
          bookingsRes,
          paymentsRes,
          invoicesRes,
          addressesRes,
          favoritesRes,
          recentRes,
          loyaltyRes,
          ticketsRes,
          notifRes,
          reviewsRes,
          couponUsageRes,
        ] = await Promise.allSettled([
          apiClient.get<CustomerProfile>('/customers/me'),
          apiClient.get<Booking[]>('/customers/me/bookings'),
          apiClient.get<PaymentTransaction[]>('/customers/me/payments'),
          apiClient.get<CustomerInvoice[]>('/customers/me/invoices'),
          apiClient.get<SavedAddress[]>('/customers/me/addresses'),
          apiClient.get<Vehicle[]>('/customers/me/favorites'),
          apiClient.get<Vehicle[]>('/customers/me/recently-viewed'),
          apiClient.get<{
            transactions: LoyaltyTransaction[];
            rewards: LoyaltyReward[];
            vouchers: RedeemedRewardVoucher[];
          }>('/customers/me/loyalty'),
          apiClient.get<SupportTicket[]>('/support/tickets/my'),
          apiClient.get<AppNotification[]>('/notifications'),
          apiClient.get<VehicleReview[]>('/customers/me/reviews'),
          apiClient.get('/customers/me/coupons/history'),
        ]);

        useMockRepository.setState((prev) => ({
          customers: meRes.status === 'fulfilled' ? [meRes.value.data] : prev.customers,
          bookings: bookingsRes.status === 'fulfilled' ? bookingsRes.value.data : prev.bookings,
          payments: paymentsRes.status === 'fulfilled' ? paymentsRes.value.data : prev.payments,
          invoices: invoicesRes.status === 'fulfilled' ? invoicesRes.value.data : prev.invoices,
          savedAddresses:
            addressesRes.status === 'fulfilled' ? addressesRes.value.data : prev.savedAddresses,
          favoriteVehicleIds:
            favoritesRes.status === 'fulfilled'
              ? favoritesRes.value.data.map((v) => v.id)
              : prev.favoriteVehicleIds,
          recentlyViewedIds:
            recentRes.status === 'fulfilled'
              ? recentRes.value.data.map((v) => v.id)
              : prev.recentlyViewedIds,
          loyaltyTransactions:
            loyaltyRes.status === 'fulfilled'
              ? loyaltyRes.value.data.transactions
              : prev.loyaltyTransactions,
          loyaltyRewards:
            loyaltyRes.status === 'fulfilled' ? loyaltyRes.value.data.rewards : prev.loyaltyRewards,
          redeemedRewards:
            loyaltyRes.status === 'fulfilled' ? loyaltyRes.value.data.vouchers : prev.redeemedRewards,
          tickets: ticketsRes.status === 'fulfilled' ? ticketsRes.value.data : prev.tickets,
          notifications: notifRes.status === 'fulfilled' ? notifRes.value.data : prev.notifications,
          reviews: reviewsRes.status === 'fulfilled' ? reviewsRes.value.data : prev.reviews,
          couponUsages:
            couponUsageRes.status === 'fulfilled' ? couponUsageRes.value.data : prev.couponUsages,
        }));
        return;
      }

      if (role === 'VEHICLE_OWNER') {
        useOwnerOverview.setState({ user: currentUser, data: undefined, failed: false });
        const ownerRes = await apiClient.get<VehicleOwner>('/owners/me/profile');
        const owner = ownerRes.data;
        const [vehRes, bkgRes, payRes, maintRes, notifRes] = await Promise.allSettled([
          apiClient.get<Vehicle[]>(`/owners/${owner.id}/vehicles`),
          apiClient.get<Booking[]>('/bookings'),
          apiClient.get<PaymentTransaction[]>('/payments'),
          apiClient.get<MaintenanceRecord[]>('/maintenance'),
          apiClient.get<AppNotification[]>('/notifications'),
        ]);

        if (useAppStore.getState().currentUser !== currentUser) return;
        if (vehRes.status === 'fulfilled' && bkgRes.status === 'fulfilled') {
          useOwnerOverview.setState({ data: {
            owner, vehicles: vehRes.value.data, bookings: bkgRes.value.data,
            payments: payRes.status === 'fulfilled' ? payRes.value.data : [],
          } });
        } else {
          useOwnerOverview.setState({ failed: true });
        }
        useMockRepository.setState((prev) => ({
          owners: [owner],
          vehicles: vehRes.status === 'fulfilled' ? vehRes.value.data : prev.vehicles,
          bookings: bkgRes.status === 'fulfilled' ? bkgRes.value.data : prev.bookings,
          payments: payRes.status === 'fulfilled' ? payRes.value.data : prev.payments,
          maintenance: maintRes.status === 'fulfilled' ? maintRes.value.data : prev.maintenance,
          notifications: notifRes.status === 'fulfilled' ? notifRes.value.data : prev.notifications,
        }));
        return;
      }

      // Staff & Admin dashboards share full operational visibility according to server permissions
      const [
        vehRes,
        bkgRes,
        custRes,
        ownRes,
        payRes,
        invRes,
        maintRes,
        inspRes,
        trfRes,
        tktRes,
        notifRes,
        auditRes,
        staffRes,
        settingsRes,
      ] = await Promise.allSettled([
        apiClient.get<Vehicle[]>('/vehicles', { params: { includeAll: true } }),
        apiClient.get<Booking[]>('/bookings'),
        apiClient.get<CustomerProfile[]>('/customers'),
        apiClient.get<VehicleOwner[]>('/owners'),
        apiClient.get<PaymentTransaction[]>('/payments'),
        apiClient.get<CustomerInvoice[]>('/invoices'),
        apiClient.get<MaintenanceRecord[]>('/maintenance'),
        apiClient.get<InspectionRecord[]>('/inspections'),
        apiClient.get<FleetTransferRequest[]>('/fleet/transfers'),
        apiClient.get<SupportTicket[]>('/support/tickets'),
        apiClient.get<AppNotification[]>('/notifications'),
        role === 'SUPER_ADMIN'
          ? apiClient.get<AuditLog[]>('/admin/audit-logs')
          : Promise.reject(new Error('skip')),
        role === 'SUPER_ADMIN' || role === 'FLEET_MANAGER' || role === 'OPERATIONS_STAFF'
          ? apiClient.get<StaffMember[]>('/admin/staff')
          : Promise.reject(new Error('skip')),
        role === 'SUPER_ADMIN'
          ? apiClient.get<Record<string, string>>('/admin/settings')
          : Promise.reject(new Error('skip')),
      ]);

      useMockRepository.setState((prev) => ({
        vehicles: vehRes.status === 'fulfilled' ? vehRes.value.data : prev.vehicles,
        bookings: bkgRes.status === 'fulfilled' ? bkgRes.value.data : prev.bookings,
        customers: custRes.status === 'fulfilled' ? custRes.value.data : prev.customers,
        owners: ownRes.status === 'fulfilled' ? ownRes.value.data : prev.owners,
        payments: payRes.status === 'fulfilled' ? payRes.value.data : prev.payments,
        invoices: invRes.status === 'fulfilled' ? invRes.value.data : prev.invoices,
        maintenance: maintRes.status === 'fulfilled' ? maintRes.value.data : prev.maintenance,
        inspections: inspRes.status === 'fulfilled' ? inspRes.value.data : prev.inspections,
        transfers: trfRes.status === 'fulfilled' ? trfRes.value.data : prev.transfers,
        tickets: tktRes.status === 'fulfilled' ? tktRes.value.data : prev.tickets,
        notifications: notifRes.status === 'fulfilled' ? notifRes.value.data : prev.notifications,
        auditLogs: auditRes.status === 'fulfilled' ? auditRes.value.data : prev.auditLogs,
        staff: staffRes.status === 'fulfilled' ? staffRes.value.data : prev.staff,
        platformCommissionPercent:
          settingsRes.status === 'fulfilled' && settingsRes.value.data.PLATFORM_COMMISSION_PERCENT
            ? Number(settingsRes.value.data.PLATFORM_COMMISSION_PERCENT)
            : prev.platformCommissionPercent,
      }));
    } catch (error) {
      if (role !== 'VEHICLE_OWNER') throw error;
      if (useAppStore.getState().currentUser === currentUser) {
        useOwnerOverview.setState({ user: currentUser, failed: true, data: undefined });
      }
    } finally {
      activeSyncPromise = null;
    }
  })();

  await activeSyncPromise;
}
