import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AppNotification,
  AuditLog,
  Booking,
  BookingStatus,
  Branch,
  Coupon,
  CustomerProfile,
  FaqItem,
  FleetTransferRequest,
  InspectionRecord,
  MaintenanceRecord,
  PaymentTransaction,
  SparePart,
  StaffMember,
  SupportTicket,
  TicketStatus,
  Vehicle,
  VehicleOwner,
  VehicleReview,
  VehicleStatus,
} from '../types/domain';
import {
  SEED_AUDIT_LOGS,
  SEED_BOOKINGS,
  SEED_BRANCHES,
  SEED_COUPONS,
  SEED_CUSTOMERS,
  SEED_FAQS,
  SEED_INSPECTIONS,
  SEED_MAINTENANCE,
  SEED_NOTIFICATIONS,
  SEED_OWNERS,
  SEED_PAYMENTS,
  SEED_REVIEWS,
  SEED_SPARE_PARTS,
  SEED_STAFF,
  SEED_TICKETS,
  SEED_TRANSFERS,
  SEED_VEHICLES,
} from './seedData';
import {
  calculateCancellationBreakdown,
  isCustomerBookingCancellable,
} from '../utils/cancellationPolicy';
import { formatINR } from '../utils/formatters';

/**
 * Validated booking lifecycle transitions.
 * NOTE: In production, state transitions and concurrency locking MUST be enforced
 * server-side by Spring Boot + PostgreSQL (e.g., optimistic locking / SELECT FOR UPDATE).
 */
export const VALID_BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED', 'REJECTED'],
  CONFIRMED: ['READY_FOR_PICKUP', 'ACTIVE', 'CANCELLED', 'NO_SHOW'],
  READY_FOR_PICKUP: ['ACTIVE', 'CANCELLED', 'NO_SHOW'],
  ACTIVE: ['RETURN_PENDING', 'COMPLETED'],
  RETURN_PENDING: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  REJECTED: [],
  NO_SHOW: [],
};

export interface MockRepositoryState {
  branches: Branch[];
  vehicles: Vehicle[];
  customers: CustomerProfile[];
  owners: VehicleOwner[];
  staff: StaffMember[];
  bookings: Booking[];
  payments: PaymentTransaction[];
  inspections: InspectionRecord[];
  maintenance: MaintenanceRecord[];
  spareParts: SparePart[];
  tickets: SupportTicket[];
  reviews: VehicleReview[];
  notifications: AppNotification[];
  coupons: Coupon[];
  transfers: FleetTransferRequest[];
  auditLogs: AuditLog[];
  faqs: FaqItem[];
  favoriteVehicleIds: string[];
  compareVehicleIds: string[];
  recentlyViewedIds: string[];
  platformCommissionPercent: number;

  // Actions
  resetDemoData: () => void;
  toggleFavorite: (vehicleId: string) => void;
  setFavoriteVehicleIds: (vehicleIds: string[]) => void;
  toggleCompare: (vehicleId: string) => void;
  clearCompare: () => void;
  recordRecentlyViewed: (vehicleId: string) => void;

  // Vehicle & Fleet actions
  addVehicle: (vehicle: Vehicle) => void;
  updateVehicle: (vehicleId: string, patch: Partial<Vehicle>) => void;
  setVehicleStatus: (vehicleId: string, status: VehicleStatus) => void;
  archiveVehicle: (vehicleId: string, archived: boolean) => void;
  addTransferRequest: (transfer: FleetTransferRequest) => void;
  updateTransferStatus: (transferId: string, status: FleetTransferRequest['status']) => void;

  // Booking & Operations actions
  checkVehicleAvailability: (vehicleId: string, pickupIso: string, returnIso: string, excludeBookingId?: string) => { available: boolean; conflictRef?: string };
  createBooking: (booking: Booking) => { ok: boolean; error?: string };
  cancelBooking: (params: {
    bookingId: string;
    customerId: string;
    actor: string;
    reason: string;
    remarks?: string;
  }) => { ok: boolean; booking?: Booking; error?: string };
  transitionBookingStatus: (bookingId: string, nextStatus: BookingStatus, actor: string, note: string) => { ok: boolean; error?: string };
  requestBookingExtension: (bookingId: string, newReturnIso: string) => void;
  resolveExtensionRequest: (bookingId: string, approved: boolean, actor: string) => void;
  addInspection: (inspection: InspectionRecord) => void;

  // Finance actions
  addPayment: (payment: PaymentTransaction) => void;
  updatePaymentStatus: (paymentId: string, status: PaymentTransaction['status']) => void;

  // Maintenance actions
  addMaintenance: (record: MaintenanceRecord) => void;
  updateMaintenance: (id: string, patch: Partial<MaintenanceRecord>) => void;

  // Support actions
  addTicket: (ticket: SupportTicket) => void;
  updateTicketStatus: (ticketId: string, status: TicketStatus) => void;
  addTicketMessage: (ticketId: string, senderName: string, senderRole: 'CUSTOMER' | 'SUPPORT' | 'INTERNAL_NOTE', message: string) => void;

  // Reviews & Notifications & Admin
  addReview: (review: VehicleReview) => void;
  replyToReview: (reviewId: string, reply: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addNotification: (notif: AppNotification) => void;
  addCustomer: (customer: CustomerProfile) => void;
  updateCustomer: (id: string, patch: Partial<CustomerProfile>) => void;
  updateOwner: (id: string, patch: Partial<VehicleOwner>) => void;
  addCoupon: (coupon: Coupon) => void;
  toggleCoupon: (couponId: string) => void;
  setCommissionRate: (percent: number) => void;
  addAuditLog: (log: Omit<AuditLog, 'id' | 'timestamp'>) => void;
}

const INITIAL_DATA = {
  branches: SEED_BRANCHES,
  vehicles: SEED_VEHICLES,
  customers: SEED_CUSTOMERS,
  owners: SEED_OWNERS,
  staff: SEED_STAFF,
  bookings: SEED_BOOKINGS,
  payments: SEED_PAYMENTS,
  inspections: SEED_INSPECTIONS,
  maintenance: SEED_MAINTENANCE,
  spareParts: SEED_SPARE_PARTS,
  tickets: SEED_TICKETS,
  reviews: SEED_REVIEWS,
  notifications: SEED_NOTIFICATIONS,
  coupons: SEED_COUPONS,
  transfers: SEED_TRANSFERS,
  auditLogs: SEED_AUDIT_LOGS,
  faqs: SEED_FAQS,
  favoriteVehicleIds: ['veh-001', 'veh-003', 'veh-007'],
  compareVehicleIds: ['veh-001', 'veh-002'],
  recentlyViewedIds: ['veh-001', 'veh-003', 'veh-005'],
  platformCommissionPercent: 15,
};

export const useMockRepository = create<MockRepositoryState>()(
  persist(
    (set, get) => ({
      ...INITIAL_DATA,

      resetDemoData: () => set({ ...INITIAL_DATA }),

      toggleFavorite: (vehicleId) =>
        set((state) => {
          const exists = state.favoriteVehicleIds.includes(vehicleId);
          return {
            favoriteVehicleIds: exists
              ? state.favoriteVehicleIds.filter((id) => id !== vehicleId)
              : Array.from(new Set([vehicleId, ...state.favoriteVehicleIds])),
          };
        }),

      setFavoriteVehicleIds: (vehicleIds) =>
        set({ favoriteVehicleIds: Array.from(new Set(vehicleIds)) }),

      toggleCompare: (vehicleId) =>
        set((state) => {
          const deduped = Array.from(new Set(state.compareVehicleIds));
          if (deduped.includes(vehicleId)) {
            return { compareVehicleIds: deduped.filter((id) => id !== vehicleId) };
          }
          if (deduped.length >= 4) {
            return { compareVehicleIds: deduped };
          }
          return { compareVehicleIds: [...deduped, vehicleId] };
        }),

      clearCompare: () => set({ compareVehicleIds: [] }),

      recordRecentlyViewed: (vehicleId) =>
        set((state) => ({
          recentlyViewedIds: [vehicleId, ...state.recentlyViewedIds.filter((id) => id !== vehicleId)].slice(0, 8),
        })),

      addVehicle: (vehicle) =>
        set((state) => ({
          vehicles: [vehicle, ...state.vehicles],
          auditLogs: [
            {
              id: `aud-${Date.now()}`,
              actorName: vehicle.ownerName,
              actorRole: 'VEHICLE_OWNER',
              action: 'ADD_VEHICLE',
              entityType: 'Vehicle',
              entityId: vehicle.id,
              timestamp: new Date().toISOString(),
              details: `Added ${vehicle.name} (${vehicle.registrationNumber})`,
            },
            ...state.auditLogs,
          ],
        })),

      updateVehicle: (vehicleId, patch) =>
        set((state) => ({
          vehicles: state.vehicles.map((v) => (v.id === vehicleId ? { ...v, ...patch } : v)),
        })),

      setVehicleStatus: (vehicleId, status) =>
        set((state) => ({
          vehicles: state.vehicles.map((v) => (v.id === vehicleId ? { ...v, status } : v)),
        })),

      archiveVehicle: (vehicleId, archived) =>
        set((state) => ({
          vehicles: state.vehicles.map((v) =>
            v.id === vehicleId ? { ...v, archived, status: archived ? 'INACTIVE' : 'AVAILABLE' } : v
          ),
        })),

      addTransferRequest: (transfer) =>
        set((state) => ({ transfers: [transfer, ...state.transfers] })),

      updateTransferStatus: (transferId, status) =>
        set((state) => ({
          transfers: state.transfers.map((t) => (t.id === transferId ? { ...t, status } : t)),
        })),

      checkVehicleAvailability: (vehicleId, pickupIso, returnIso, excludeBookingId) => {
        const state = get();
        const vehicle = state.vehicles.find((v) => v.id === vehicleId);
        if (!vehicle || vehicle.archived || vehicle.status === 'MAINTENANCE' || vehicle.status === 'INACTIVE') {
          return { available: false, conflictRef: 'VEHICLE_UNAVAILABLE' };
        }
        const start = new Date(pickupIso).getTime();
        const end = new Date(returnIso).getTime();
        const activeStatuses: BookingStatus[] = ['PENDING', 'CONFIRMED', 'READY_FOR_PICKUP', 'ACTIVE', 'RETURN_PENDING'];
        const conflict = state.bookings.find((b) => {
          if (b.id === excludeBookingId) return false;
          if (b.vehicleId !== vehicleId) return false;
          if (!activeStatuses.includes(b.status)) return false;
          const bStart = new Date(b.pickupDate).getTime();
          const bEnd = new Date(b.returnDate).getTime();
          return start < bEnd && end > bStart;
        });
        return conflict ? { available: false, conflictRef: conflict.referenceCode } : { available: true };
      },

      createBooking: (booking) => {
        const duplicate = get().bookings.find(
          (b) =>
            b.vehicleId === booking.vehicleId &&
            b.customerId === booking.customerId &&
            b.pickupDate === booking.pickupDate &&
            b.returnDate === booking.returnDate &&
            b.status !== 'CANCELLED' &&
            b.status !== 'REJECTED'
        );
        if (duplicate) {
          return {
            ok: false,
            error: `Duplicate booking detected (${duplicate.referenceCode}).`,
          };
        }

        const check = get().checkVehicleAvailability(booking.vehicleId, booking.pickupDate, booking.returnDate);
        if (!check.available && !booking.waitlisted) {
          return {
            ok: false,
            error: `Vehicle has an overlapping reservation (${check.conflictRef}). Server-side concurrency lock required in production.`,
          };
        }
        set((state) => ({
          bookings: [booking, ...state.bookings],
          customers: state.customers.map((c) =>
            c.id === booking.customerId
              ? {
                  ...c,
                  totalBookings: c.totalBookings + 1,
                  totalSpend: c.totalSpend + booking.totalAmount,
                }
              : c
          ),
          vehicles: state.vehicles.map((v) =>
            v.id === booking.vehicleId && !booking.waitlisted ? { ...v, status: 'RESERVED' } : v
          ),
          notifications: [
            {
              id: `notif-${Date.now()}`,
              title: 'New Booking Created',
              message: `${booking.referenceCode} for ${booking.vehicleName} submitted by ${booking.customerName}.`,
              category: 'BOOKING',
              targetRole: 'ALL',
              read: false,
              createdAt: new Date().toISOString(),
            },
            ...state.notifications,
          ],
        }));
        return { ok: true };
      },

      cancelBooking: ({ bookingId, customerId, actor, reason, remarks }) => {
        const booking = get().bookings.find((b) => b.id === bookingId);
        if (!booking) return { ok: false, error: 'Booking not found.' };
        if (booking.customerId !== customerId) {
          return { ok: false, error: 'You are not authorized to cancel this booking.' };
        }
        if (booking.status === 'CANCELLED') {
          return { ok: false, error: 'This booking has already been cancelled.' };
        }
        if (!isCustomerBookingCancellable(booking)) {
          return {
            ok: false,
            error: `Bookings in ${booking.status} status cannot be cancelled. Only PENDING or CONFIRMED bookings are eligible.`,
          };
        }
        if (!reason.trim()) {
          return { ok: false, error: 'Please select a cancellation reason.' };
        }

        const breakdown = calculateCancellationBreakdown(booking);
        const now = new Date().toISOString();
        const trimmedRemarks = remarks?.trim() || undefined;
        const noteText = trimmedRemarks ? `${reason.trim()} — ${trimmedRemarks}` : reason.trim();

        const updatedBooking: Booking = {
          ...booking,
          status: 'CANCELLED',
          paymentStatus: booking.paymentStatus === 'PAID' ? 'REFUNDED' : booking.paymentStatus,
          cancellationReason: reason.trim(),
          cancellationRemarks: trimmedRemarks,
          cancelledAt: now,
          cancellationFeeAmount: breakdown.cancellationFee,
          refundAmount: breakdown.estimatedRefund,
          timeline: [
            ...booking.timeline,
            {
              status: 'CANCELLED',
              timestamp: now,
              actor,
              note: `Cancelled (${noteText}). Refund estimate: ${formatINR(breakdown.estimatedRefund)}.`,
            },
          ],
        };

        set((state) => ({
          bookings: state.bookings.map((b) => (b.id === bookingId ? updatedBooking : b)),
          customers: state.customers.map((c) =>
            c.id === booking.customerId
              ? {
                  ...c,
                  totalSpend: Math.max(0, c.totalSpend - breakdown.estimatedRefund),
                }
              : c
          ),
          vehicles: state.vehicles.map((v) =>
            v.id === booking.vehicleId && v.status === 'RESERVED'
              ? { ...v, status: 'AVAILABLE' }
              : v
          ),
          notifications: [
            {
              id: `notif-${Date.now()}`,
              title: 'Booking Cancelled',
              message: `${booking.referenceCode} for ${booking.vehicleName} was cancelled (${reason.trim()}). Estimated refund: ${formatINR(breakdown.estimatedRefund)}.`,
              category: 'BOOKING',
              targetRole: 'ALL',
              read: false,
              createdAt: now,
            },
            ...state.notifications,
          ],
          auditLogs: [
            {
              id: `aud-${Date.now()}`,
              actorName: actor,
              actorRole: 'CUSTOMER',
              action: 'BOOKING_CANCELLED',
              entityType: 'Booking',
              entityId: booking.referenceCode,
              timestamp: now,
              details: noteText,
            },
            ...state.auditLogs,
          ],
        }));

        return { ok: true, booking: updatedBooking };
      },

      transitionBookingStatus: (bookingId, nextStatus, actor, note) => {
        const booking = get().bookings.find((b) => b.id === bookingId);
        if (!booking) return { ok: false, error: 'Booking not found.' };
        const allowed = VALID_BOOKING_TRANSITIONS[booking.status] ?? [];
        if (!allowed.includes(nextStatus)) {
          return {
            ok: false,
            error: `Invalid status transition from ${booking.status} to ${nextStatus}.`,
          };
        }
        const now = new Date().toISOString();
        set((state) => ({
          bookings: state.bookings.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  status: nextStatus,
                  paymentStatus:
                    nextStatus === 'CANCELLED' && b.paymentStatus === 'PAID'
                      ? 'REFUNDED'
                      : b.paymentStatus,
                  timeline: [...b.timeline, { status: nextStatus, timestamp: now, actor, note }],
                }
              : b
          ),
          vehicles: state.vehicles.map((v) => {
            if (v.id !== booking.vehicleId) return v;
            if (nextStatus === 'ACTIVE') return { ...v, status: 'RENTED' };
            if (nextStatus === 'CONFIRMED' || nextStatus === 'READY_FOR_PICKUP') return { ...v, status: 'RESERVED' };
            if (nextStatus === 'COMPLETED' || nextStatus === 'CANCELLED' || nextStatus === 'REJECTED' || nextStatus === 'NO_SHOW') {
              return { ...v, status: 'AVAILABLE', totalTrips: nextStatus === 'COMPLETED' ? v.totalTrips + 1 : v.totalTrips };
            }
            return v;
          }),
          auditLogs: [
            {
              id: `aud-${Date.now()}`,
              actorName: actor,
              actorRole: 'STAFF_OR_USER',
              action: `BOOKING_${nextStatus}`,
              entityType: 'Booking',
              entityId: booking.referenceCode,
              timestamp: now,
              details: note,
            },
            ...state.auditLogs,
          ],
        }));
        return { ok: true };
      },

      requestBookingExtension: (bookingId, newReturnIso) =>
        set((state) => ({
          bookings: state.bookings.map((b) =>
            b.id === bookingId
              ? { ...b, extensionRequestedTo: newReturnIso, extensionStatus: 'PENDING' }
              : b
          ),
        })),

      resolveExtensionRequest: (bookingId, approved, actor) =>
        set((state) => ({
          bookings: state.bookings.map((b) => {
            if (b.id !== bookingId) return b;
            return {
              ...b,
              returnDate: approved && b.extensionRequestedTo ? b.extensionRequestedTo : b.returnDate,
              extensionStatus: approved ? 'APPROVED' : 'REJECTED',
              timeline: [
                ...b.timeline,
                {
                  status: b.status,
                  timestamp: new Date().toISOString(),
                  actor,
                  note: approved ? 'Rental extension approved' : 'Rental extension declined',
                },
              ],
            };
          }),
        })),

      addInspection: (inspection) =>
        set((state) => ({
          inspections: [inspection, ...state.inspections],
          vehicles: state.vehicles.map((v) =>
            v.id === inspection.vehicleId
              ? { ...v, odometerKm: inspection.odometerKm, fuelLevelPercent: inspection.fuelLevelPercent }
              : v
          ),
        })),

      addPayment: (payment) =>
        set((state) => ({
          payments: [payment, ...state.payments],
          bookings: state.bookings.map((b) =>
            b.id === payment.bookingId && payment.type === 'RENTAL_PAYMENT' && payment.status === 'SUCCESS'
              ? { ...b, paymentStatus: 'PAID' }
              : b
          ),
        })),

      updatePaymentStatus: (paymentId, status) =>
        set((state) => ({
          payments: state.payments.map((p) => (p.id === paymentId ? { ...p, status } : p)),
        })),

      addMaintenance: (record) =>
        set((state) => ({
          maintenance: [record, ...state.maintenance],
          vehicles: state.vehicles.map((v) =>
            v.id === record.vehicleId && (record.status === 'IN_PROGRESS' || record.status === 'EMERGENCY')
              ? { ...v, status: 'MAINTENANCE' }
              : v
          ),
        })),

      updateMaintenance: (id, patch) =>
        set((state) => {
          const target = state.maintenance.find((m) => m.id === id);
          return {
            maintenance: state.maintenance.map((m) => (m.id === id ? { ...m, ...patch } : m)),
            vehicles: state.vehicles.map((v) => {
              if (!target || v.id !== target.vehicleId) return v;
              if (patch.status === 'COMPLETED') return { ...v, status: 'AVAILABLE', healthScore: Math.min(100, v.healthScore + 12) };
              if (patch.status === 'IN_PROGRESS' || patch.status === 'EMERGENCY') return { ...v, status: 'MAINTENANCE' };
              return v;
            }),
          };
        }),

      addTicket: (ticket) => set((state) => ({ tickets: [ticket, ...state.tickets] })),

      updateTicketStatus: (ticketId, status) =>
        set((state) => ({
          tickets: state.tickets.map((t) =>
            t.id === ticketId ? { ...t, status, updatedAt: new Date().toISOString() } : t
          ),
        })),

      addTicketMessage: (ticketId, senderName, senderRole, message) =>
        set((state) => ({
          tickets: state.tickets.map((t) =>
            t.id === ticketId
              ? {
                  ...t,
                  updatedAt: new Date().toISOString(),
                  messages: [
                    ...t.messages,
                    { id: `msg-${Date.now()}`, senderName, senderRole, message, timestamp: new Date().toISOString() },
                  ],
                }
              : t
          ),
        })),

      addReview: (review) =>
        set((state) => ({
          reviews: [review, ...state.reviews],
          vehicles: state.vehicles.map((v) =>
            v.id === review.vehicleId
              ? {
                  ...v,
                  reviewCount: v.reviewCount + 1,
                  rating: Number(((v.rating * v.reviewCount + review.rating) / (v.reviewCount + 1)).toFixed(1)),
                }
              : v
          ),
        })),

      replyToReview: (reviewId, reply) =>
        set((state) => ({
          reviews: state.reviews.map((r) => (r.id === reviewId ? { ...r, ownerReply: reply } : r)),
        })),

      markNotificationRead: (id) =>
        set((state) => ({
          notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),

      markAllNotificationsRead: () =>
        set((state) => ({
          notifications: state.notifications.map((n) => ({ ...n, read: true })),
        })),

      addNotification: (notif) =>
        set((state) => ({ notifications: [notif, ...state.notifications] })),

      addCustomer: (customer) =>
        set((state) => ({
          customers: [customer, ...state.customers],
        })),

      updateCustomer: (id, patch) =>
        set((state) => ({
          customers: state.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        })),

      updateOwner: (id, patch) =>
        set((state) => ({
          owners: state.owners.map((o) => (o.id === id ? { ...o, ...patch } : o)),
        })),

      addCoupon: (coupon) => set((state) => ({ coupons: [coupon, ...state.coupons] })),

      toggleCoupon: (couponId) =>
        set((state) => ({
          coupons: state.coupons.map((c) => (c.id === couponId ? { ...c, active: !c.active } : c)),
        })),

      setCommissionRate: (percent) => set({ platformCommissionPercent: percent }),

      addAuditLog: (log) =>
        set((state) => ({
          auditLogs: [
            { ...log, id: `aud-${Date.now()}`, timestamp: new Date().toISOString() },
            ...state.auditLogs,
          ],
        })),
    }),
    {
      name: 'drivesphere-demo-repo-v1',
      partialize: (state) => ({
        vehicles: state.vehicles,
        customers: state.customers,
        owners: state.owners,
        bookings: state.bookings,
        payments: state.payments,
        inspections: state.inspections,
        maintenance: state.maintenance,
        tickets: state.tickets,
        reviews: state.reviews,
        notifications: state.notifications,
        coupons: state.coupons,
        transfers: state.transfers,
        auditLogs: state.auditLogs,
        favoriteVehicleIds: state.favoriteVehicleIds,
        compareVehicleIds: state.compareVehicleIds,
        recentlyViewedIds: state.recentlyViewedIds,
        platformCommissionPercent: state.platformCommissionPercent,
      }),
    }
  )
);
