import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { differenceInHours, isValid, parseISO } from 'date-fns';
import type {
  AppNotification,
  AuditLog,
  Booking,
  BookingExtensionRecord,
  BookingRescheduleRecord,
  BookingStatus,
  Branch,
  Coupon,
  CouponUsageRecord,
  CustomerInvoice,
  CustomerNotificationPreferences,
  CustomerProfile,
  CustomerTicketCreatePayload,
  FaqItem,
  FleetTransferRequest,
  InspectionRecord,
  InvoicePaymentStatus,
  LoyaltyReward,
  LoyaltyTransaction,
  MaintenanceRecord,
  PaymentTransaction,
  RedeemedRewardVoucher,
  ReviewCategoryRatings,
  SavedAddress,
  SavedAddressPayload,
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
  SEED_COUPON_USAGES,
  SEED_CUSTOMERS,
  SEED_FAQS,
  SEED_INSPECTIONS,
  SEED_LOYALTY_REWARDS,
  SEED_LOYALTY_TRANSACTIONS,
  SEED_MAINTENANCE,
  SEED_NOTIFICATIONS,
  SEED_OWNERS,
  SEED_PAYMENTS,
  SEED_REDEEMED_REWARDS,
  SEED_REVIEWS,
  SEED_SAVED_ADDRESSES,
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
import {
  calculateBookingPrice,
  calculateExtensionCharges,
  formatRentalDuration,
  validateBookingDates,
} from '../utils/bookingCalculator';
import { formatDateTime, formatINR } from '../utils/formatters';
import { evaluateCouponEligibility } from '../utils/couponUtils';
import {
  calculateEarnedPointsForBooking,
  computePointsSummary,
  evaluateRewardVoucherEligibility,
  validateRewardRedemption,
} from '../utils/loyaltyRules';

export function computeInvoicePaymentMetrics(
  booking: Booking,
  payments: PaymentTransaction[]
): { paidAmount: number; paymentStatus: InvoicePaymentStatus } {
  const chargeTxns = payments.filter(
    (p) =>
      p.bookingId === booking.id &&
      ['RENTAL_PAYMENT', 'LATE_FEE', 'DAMAGE_CHARGE'].includes(p.type)
  );
  if (chargeTxns.length === 0) {
    if (booking.paymentStatus === 'PAID') {
      return { paidAmount: Math.max(0, booking.totalAmount), paymentStatus: 'PAID' };
    }
    return { paidAmount: 0, paymentStatus: 'UNPAID' };
  }

  const paidAmount = chargeTxns
    .filter((p) => p.status === 'SUCCESS')
    .reduce((sum, p) => sum + Math.max(0, p.amount), 0);

  if (paidAmount >= booking.totalAmount && booking.totalAmount > 0) {
    return { paidAmount, paymentStatus: 'PAID' };
  }
  if (paidAmount > 0) {
    return { paidAmount, paymentStatus: 'PARTIALLY_PAID' };
  }
  return { paidAmount: 0, paymentStatus: 'UNPAID' };
}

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
  invoices: CustomerInvoice[];
  inspections: InspectionRecord[];
  maintenance: MaintenanceRecord[];
  spareParts: SparePart[];
  tickets: SupportTicket[];
  reviews: VehicleReview[];
  notifications: AppNotification[];
  coupons: Coupon[];
  couponUsages: CouponUsageRecord[];
  loyaltyRewards: LoyaltyReward[];
  loyaltyTransactions: LoyaltyTransaction[];
  redeemedRewards: RedeemedRewardVoucher[];
  savedAddresses: SavedAddress[];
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
  setRecentlyViewedIds: (vehicleIds: string[]) => void;
  clearRecentlyViewed: () => void;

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
  requestBookingExtension: (params: {
    bookingId: string;
    customerId: string;
    actor: string;
    newReturnDate: string;
    reason: string;
  }) => { ok: boolean; booking?: Booking; error?: string };
  resolveExtensionRequest: (
    bookingId: string,
    approved: boolean,
    actor: string,
    note?: string
  ) => { ok: boolean; booking?: Booking; error?: string };
  requestBookingReschedule: (params: {
    bookingId: string;
    customerId: string;
    actor: string;
    newPickupDate: string;
    newReturnDate: string;
    reason: string;
  }) => { ok: boolean; booking?: Booking; error?: string };
  resolveRescheduleRequest: (
    bookingId: string,
    approved: boolean,
    actor: string,
    note?: string
  ) => { ok: boolean; booking?: Booking; error?: string };
  addInspection: (inspection: InspectionRecord) => void;

  // Finance & Invoice actions
  addPayment: (payment: PaymentTransaction) => void;
  updatePaymentStatus: (paymentId: string, status: PaymentTransaction['status']) => void;
  generateCustomerInvoice: (
    bookingId: string,
    customerId: string
  ) => { ok: boolean; invoice?: CustomerInvoice; alreadyExists?: boolean; error?: string };

  // Maintenance actions
  addMaintenance: (record: MaintenanceRecord) => void;
  updateMaintenance: (id: string, patch: Partial<MaintenanceRecord>) => void;

  // Support actions
  addTicket: (ticket: SupportTicket) => void;
  createCustomerTicket: (params: {
    customerId: string;
    customerName: string;
    payload: CustomerTicketCreatePayload;
  }) => { ok: boolean; ticket?: SupportTicket; error?: string };
  replyToCustomerTicket: (params: {
    ticketId: string;
    customerId: string;
    customerName: string;
    message: string;
  }) => { ok: boolean; ticket?: SupportTicket; error?: string };
  closeCustomerTicket: (params: {
    ticketId: string;
    customerId: string;
    customerName: string;
  }) => { ok: boolean; ticket?: SupportTicket; error?: string };
  updateTicketStatus: (ticketId: string, status: TicketStatus) => void;
  addTicketMessage: (ticketId: string, senderName: string, senderRole: 'CUSTOMER' | 'SUPPORT' | 'INTERNAL_NOTE', message: string) => void;

  // Reviews & Notifications & Admin
  addReview: (review: VehicleReview) => void;
  submitCustomerReview: (params: {
    bookingId: string;
    customerId: string;
    customerName: string;
    rating: number;
    categoryRatings: ReviewCategoryRatings;
    title: string;
    comment: string;
  }) => { ok: boolean; review?: VehicleReview; error?: string };
  updateCustomerReview: (
    reviewId: string,
    customerId: string,
    patch: {
      rating: number;
      categoryRatings: ReviewCategoryRatings;
      title: string;
      comment: string;
    }
  ) => { ok: boolean; review?: VehicleReview; error?: string };
  deleteCustomerReview: (reviewId: string, customerId: string) => { ok: boolean; error?: string };
  replyToReview: (reviewId: string, reply: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (targetRole?: string) => void;
  deleteNotification: (id: string) => void;
  addNotification: (notif: AppNotification) => void;
  updateCustomerNotificationPreferences: (
    customerId: string,
    preferences: CustomerNotificationPreferences
  ) => void;
  addCustomer: (customer: CustomerProfile) => void;
  updateCustomer: (id: string, patch: Partial<CustomerProfile>) => void;
  updateOwner: (id: string, patch: Partial<VehicleOwner>) => void;
  addCoupon: (coupon: Coupon) => void;
  toggleCoupon: (couponId: string) => void;
  awardBookingLoyaltyPoints: (bookingId: string) => { ok: boolean; pointsAwarded: number; error?: string };
  redeemLoyaltyReward: (params: {
    customerId: string;
    rewardId: string;
  }) => { ok: boolean; voucher?: RedeemedRewardVoucher; error?: string };
  addSavedAddress: (params: {
    customerId: string;
    payload: SavedAddressPayload;
  }) => { ok: boolean; address?: SavedAddress; error?: string };
  updateSavedAddress: (params: {
    id: string;
    customerId: string;
    payload: SavedAddressPayload;
  }) => { ok: boolean; address?: SavedAddress; error?: string };
  deleteSavedAddress: (params: { id: string; customerId: string }) => { ok: boolean; error?: string };
  setDefaultSavedAddress: (params: {
    id: string;
    customerId: string;
  }) => { ok: boolean; address?: SavedAddress; error?: string };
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
  invoices: [] as CustomerInvoice[],
  inspections: SEED_INSPECTIONS,
  maintenance: SEED_MAINTENANCE,
  spareParts: SEED_SPARE_PARTS,
  tickets: SEED_TICKETS,
  reviews: SEED_REVIEWS,
  notifications: SEED_NOTIFICATIONS,
  coupons: SEED_COUPONS,
  couponUsages: SEED_COUPON_USAGES,
  loyaltyRewards: SEED_LOYALTY_REWARDS,
  loyaltyTransactions: SEED_LOYALTY_TRANSACTIONS,
  redeemedRewards: SEED_REDEEMED_REWARDS,
  savedAddresses: SEED_SAVED_ADDRESSES,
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
          recentlyViewedIds: [vehicleId, ...state.recentlyViewedIds.filter((id) => id !== vehicleId)].slice(0, 10),
        })),

      setRecentlyViewedIds: (vehicleIds) =>
        set({ recentlyViewedIds: Array.from(new Set(vehicleIds)).slice(0, 10) }),

      clearRecentlyViewed: () => set({ recentlyViewedIds: [] }),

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
            v.id === vehicleId ? { ...v, archived } : v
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
        if (!vehicle || vehicle.archived || vehicle.approvalStatus !== 'APPROVED' || vehicle.status === 'MAINTENANCE' || vehicle.status === 'INACTIVE') {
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
        if (!get().vehicles.some(v => v.id === booking.vehicleId && !v.archived && v.status !== 'INACTIVE' && v.approvalStatus === 'APPROVED')) {
          return { ok: false, error: 'Vehicle is inactive, archived or awaiting approval.' };
        }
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

        let validatedCoupon: Coupon | undefined;
        if (booking.couponCode) {
          const codeUpper = booking.couponCode.trim().toUpperCase();
          const candidate = get().coupons.find((c) => c.code.toUpperCase() === codeUpper);
          const subtotalBeforeDiscount =
            booking.baseAmount + booking.addonsAmount + booking.insuranceAmount;
          const couponCheck = evaluateCouponEligibility(
            candidate,
            {
              code: codeUpper,
              customerId: booking.customerId,
              subtotalBeforeDiscount,
              vehicleCategory: booking.vehicleCategory,
            },
            get().couponUsages
          );
          if (!couponCheck.valid || !couponCheck.coupon) {
            return {
              ok: false,
              error: couponCheck.error || `Invalid coupon ${codeUpper}.`,
            };
          }
          validatedCoupon = couponCheck.coupon;
        }

        let validatedVoucher: RedeemedRewardVoucher | undefined;
        if (booking.rewardVoucherCode) {
          const vCode = booking.rewardVoucherCode.trim().toUpperCase();
          const candidateVoucher = get().redeemedRewards.find(
            (v) => v.voucherCode.toUpperCase() === vCode && v.customerId === booking.customerId
          );
          const subtotalBeforeDiscount =
            booking.baseAmount + booking.addonsAmount + booking.insuranceAmount;
          const voucherCheck = evaluateRewardVoucherEligibility(
            candidateVoucher,
            booking.customerId,
            subtotalBeforeDiscount
          );
          if (!voucherCheck.eligible || !candidateVoucher) {
            return {
              ok: false,
              error: voucherCheck.error || `Invalid reward voucher ${vCode}.`,
            };
          }
          validatedVoucher = candidateVoucher;
        }

        const nowIso = new Date().toISOString();
        set((state) => ({
          bookings: [booking, ...state.bookings],
          redeemedRewards: validatedVoucher
            ? state.redeemedRewards.map((v) =>
                v.id === validatedVoucher.id
                  ? {
                      ...v,
                      status: 'USED',
                      usedBookingId: booking.id,
                      usedBookingRef: booking.referenceCode,
                      usedAt: nowIso,
                    }
                  : v
              )
            : state.redeemedRewards,
          coupons: validatedCoupon
            ? state.coupons.map((c) =>
                c.id === validatedCoupon.id ? { ...c, usageCount: c.usageCount + 1 } : c
              )
            : state.coupons,
          couponUsages: validatedCoupon
            ? [
                {
                  id: `cpn-use-${Date.now()}`,
                  couponId: validatedCoupon.id,
                  couponCode: validatedCoupon.code,
                  customerId: booking.customerId,
                  bookingId: booking.id,
                  bookingRef: booking.referenceCode,
                  discountAmount: booking.discountAmount,
                  originalAmount: booking.totalAmount + booking.discountAmount,
                  finalAmount: booking.totalAmount,
                  usedAt: nowIso,
                },
                ...state.couponUsages,
              ]
            : state.couponUsages,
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
          payments:
            breakdown.estimatedRefund > 0
              ? [
                  {
                    id: `pay-ref-${Date.now()}`,
                    invoiceNumber: `REF-DS-${booking.referenceCode}`,
                    bookingId: booking.id,
                    bookingRef: booking.referenceCode,
                    customerId: booking.customerId,
                    customerName: booking.customerName,
                    ownerId: booking.ownerId,
                    vehicleName: booking.vehicleName,
                    type: 'REFUND',
                    method: 'UPI',
                    amount: breakdown.estimatedRefund,
                    taxAmount: 0,
                    commissionAmount: 0,
                    status: 'REFUNDED',
                    refundAmount: breakdown.estimatedRefund,
                    createdAt: now,
                    referenceId: `SIM-REF-${Date.now()}`,
                    notes: `Simulated refund for ${booking.referenceCode} (${reason.trim()})`,
                  },
                  ...state.payments,
                ]
              : state.payments,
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
        if (['CONFIRMED', 'READY_FOR_PICKUP', 'ACTIVE'].includes(nextStatus) &&
            !get().vehicles.some(v => v.id === booking.vehicleId && !v.archived && v.status !== 'INACTIVE' && v.approvalStatus === 'APPROVED')) {
          return { ok: false, error: 'Vehicle is inactive, archived or awaiting approval.' };
        }
        const allowed = VALID_BOOKING_TRANSITIONS[booking.status] ?? [];
        if (!allowed.includes(nextStatus)) {
          return {
            ok: false,
            error: `Invalid status transition from ${booking.status} to ${nextStatus}.`,
          };
        }
        const now = new Date().toISOString();
        set((state) => {
          const updatedBookings = state.bookings.map((b) =>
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
          );

          const alreadyAwarded = state.loyaltyTransactions.some(
            (t) => t.bookingId === bookingId && t.type === 'EARNED'
          );
          let nextLoyaltyTxns = state.loyaltyTransactions;
          let nextCustomers = state.customers;

          if (nextStatus === 'COMPLETED' && !alreadyAwarded) {
            const customer = state.customers.find((c) => c.id === booking.customerId);
            const currentSummary = computePointsSummary(
              state.loyaltyTransactions,
              booking.customerId
            );
            const tierForRate = customer?.loyaltyTier || currentSummary.currentTier;
            const awardedPts = calculateEarnedPointsForBooking(
              { status: 'COMPLETED', totalAmount: booking.totalAmount },
              tierForRate
            );
            if (awardedPts > 0) {
              const newTxn: LoyaltyTransaction = {
                id: `ltx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                customerId: booking.customerId,
                type: 'EARNED',
                points: awardedPts,
                title: 'Completed Rental Points',
                description: `Earned ${awardedPts} pts for completed trip ${booking.referenceCode} (${booking.vehicleName})`,
                bookingId: booking.id,
                bookingRef: booking.referenceCode,
                createdAt: now,
              };
              nextLoyaltyTxns = [newTxn, ...state.loyaltyTransactions];
              const nextSummary = computePointsSummary(nextLoyaltyTxns, booking.customerId);
              nextCustomers = state.customers.map((c) =>
                c.id === booking.customerId
                  ? { ...c, loyaltyTier: nextSummary.currentTier }
                  : c
              );
            }
          }

          return {
            bookings: updatedBookings,
            customers: nextCustomers,
            loyaltyTransactions: nextLoyaltyTxns,
            vehicles: state.vehicles.map((v) => {
              if (v.id !== booking.vehicleId) return v;
              if (nextStatus === 'ACTIVE') return { ...v, status: 'RENTED' };
              if (nextStatus === 'CONFIRMED' || nextStatus === 'READY_FOR_PICKUP') return { ...v, status: 'RESERVED' };
              if (nextStatus === 'COMPLETED' || nextStatus === 'CANCELLED' || nextStatus === 'REJECTED' || nextStatus === 'NO_SHOW') {
                return { ...v, status: v.status === 'INACTIVE' ? 'INACTIVE' : 'AVAILABLE', totalTrips: nextStatus === 'COMPLETED' ? v.totalTrips + 1 : v.totalTrips };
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
          };
        });
        return { ok: true };
      },

      requestBookingExtension: ({ bookingId, customerId, actor, newReturnDate, reason }) => {
        const state = get();
        const booking = state.bookings.find((b) => b.id === bookingId);
        if (!booking) return { ok: false, error: 'Booking not found.' };
        if (booking.customerId !== customerId) {
          return { ok: false, error: 'You are not authorized to extend this booking.' };
        }
        if (booking.status !== 'ACTIVE') {
          return {
            ok: false,
            error: `Only ACTIVE rentals can be extended. Current status is ${booking.status}.`,
          };
        }
        if (booking.extensionStatus === 'PENDING' || booking.extensionRequest?.status === 'PENDING') {
          return {
            ok: false,
            error: 'An extension request is already pending approval for this booking.',
          };
        }
        if (!reason.trim()) {
          return { ok: false, error: 'Please provide a reason for the rental extension.' };
        }

        const vehicle = state.vehicles.find((v) => v.id === booking.vehicleId);
        if (!vehicle) {
          return { ok: false, error: 'Associated vehicle was not found.' };
        }

        const nextRetDt = new Date(newReturnDate);
        if (Number.isNaN(nextRetDt.getTime())) {
          return { ok: false, error: 'Invalid return date & time.' };
        }
        const nextRetIso = nextRetDt.toISOString();

        const extCalc = calculateExtensionCharges(booking, vehicle, nextRetIso);
        if (!extCalc.valid) {
          return { ok: false, error: extCalc.error || 'Invalid extension duration.' };
        }

        const avail = state.checkVehicleAvailability(
          booking.vehicleId,
          booking.returnDate,
          nextRetIso,
          booking.id
        );
        if (!avail.available) {
          return {
            ok: false,
            error: `Extended period conflicts with existing reservation (${avail.conflictRef || 'unavailable'}).`,
          };
        }

        const startKey = booking.returnDate.slice(0, 10);
        const endKey = nextRetIso.slice(0, 10);
        const blockedConflict = (vehicle.blockedDates || []).find(
          (d) => d.slice(0, 10) >= startKey && d.slice(0, 10) <= endKey
        );
        if (blockedConflict) {
          return { ok: false, error: `Vehicle is owner-blocked on ${blockedConflict}.` };
        }

        const activeMaint = state.maintenance.find(
          (m) =>
            m.vehicleId === booking.vehicleId &&
            ['SCHEDULED', 'IN_PROGRESS', 'OVERDUE', 'EMERGENCY'].includes(m.status) &&
            m.scheduledDate.slice(0, 10) >= startKey &&
            m.scheduledDate.slice(0, 10) <= endKey
        );
        if (activeMaint) {
          return {
            ok: false,
            error: `Extended period conflicts with scheduled maintenance (${activeMaint.type} on ${activeMaint.scheduledDate}).`,
          };
        }

        const nowIso = new Date().toISOString();
        const extRecord: BookingExtensionRecord = {
          id: `ext-${Date.now()}`,
          originalReturnDate: booking.returnDate,
          requestedReturnDate: nextRetIso,
          additionalHours: extCalc.additionalHours,
          additionalDurationLabel: extCalc.additionalDurationLabel,
          originalTotalAmount: booking.totalAmount,
          additionalAmount: extCalc.additionalAmount,
          revisedTotalAmount: extCalc.revisedTotal,
          reason: reason.trim(),
          status: 'PENDING',
          requestedAt: nowIso,
        };

        // Preserve original returnDate & totalAmount until approved
        const updatedBooking: Booking = {
          ...booking,
          extensionRequestedTo: nextRetIso,
          extensionStatus: 'PENDING',
          extensionRequest: extRecord,
          extensionHistory: [extRecord, ...(booking.extensionHistory || [])],
          timeline: [
            ...booking.timeline,
            {
              status: booking.status,
              timestamp: nowIso,
              actor,
              note: `Extension requested to ${formatDateTime(nextRetIso)} (+${extCalc.additionalDurationLabel}, ${formatINR(extCalc.additionalAmount)}) • Reason: ${extRecord.reason}`,
            },
          ],
        };

        set((prev) => ({
          bookings: prev.bookings.map((b) => (b.id === bookingId ? updatedBooking : b)),
          notifications: [
            {
              id: `notif-${Date.now()}`,
              title: 'Rental Extension Requested',
              message: `${booking.referenceCode} extension to ${formatDateTime(nextRetIso)} submitted (+${formatINR(extCalc.additionalAmount)}).`,
              category: 'BOOKING',
              targetRole: 'ALL',
              read: false,
              createdAt: nowIso,
            },
            ...prev.notifications,
          ],
          auditLogs: [
            {
              id: `aud-${Date.now()}`,
              actorName: actor,
              actorRole: 'CUSTOMER',
              action: 'BOOKING_EXTENSION_REQUESTED',
              entityType: 'Booking',
              entityId: booking.referenceCode,
              timestamp: nowIso,
              details: extRecord.reason,
            },
            ...prev.auditLogs,
          ],
        }));

        return { ok: true, booking: updatedBooking };
      },

      resolveExtensionRequest: (bookingId, approved, actor, note) => {
        const state = get();
        const booking = state.bookings.find((b) => b.id === bookingId);
        if (!booking || !booking.extensionRequestedTo) {
          return { ok: false, error: 'Extension request not found.' };
        }
        const pendingStatus = booking.extensionRequest?.status || booking.extensionStatus;
        if (pendingStatus !== 'PENDING') {
          return { ok: false, error: `Extension request is already ${pendingStatus}.` };
        }

        const requestedReturn = booking.extensionRequest?.requestedReturnDate || booking.extensionRequestedTo;
        const nowIso = new Date().toISOString();

        if (!approved) {
          const rejectedRecord: BookingExtensionRecord | null = booking.extensionRequest
            ? {
                ...booking.extensionRequest,
                status: 'REJECTED',
                resolvedAt: nowIso,
                resolvedBy: actor,
                resolutionNote: note?.trim() || 'Declined; original return schedule retained.',
              }
            : null;

          const updatedBooking: Booking = {
            ...booking,
            extensionStatus: 'REJECTED',
            extensionRequest: rejectedRecord,
            extensionHistory: rejectedRecord
              ? (booking.extensionHistory || []).map((item) =>
                  item.id === rejectedRecord.id ? rejectedRecord : item
                )
              : booking.extensionHistory,
            timeline: [
              ...booking.timeline,
              {
                status: booking.status,
                timestamp: nowIso,
                actor,
                note: `Rental extension declined (${rejectedRecord?.resolutionNote || 'rejected'}).`,
              },
            ],
          };

          set((prev) => ({
            bookings: prev.bookings.map((b) => (b.id === bookingId ? updatedBooking : b)),
            notifications: [
              {
                id: `notif-${Date.now()}`,
                title: 'Rental Extension Declined',
                message: `${booking.referenceCode} extension request was declined. Original return date applies.`,
                category: 'BOOKING',
                targetRole: 'ALL',
                read: false,
                createdAt: nowIso,
              },
              ...prev.notifications,
            ],
            auditLogs: [
              {
                id: `aud-${Date.now()}`,
                actorName: actor,
                actorRole: 'STAFF_OR_OWNER',
                action: 'BOOKING_EXTENSION_REJECTED',
                entityType: 'Booking',
                entityId: booking.referenceCode,
                timestamp: nowIso,
                details: rejectedRecord?.resolutionNote || 'Extension declined',
              },
              ...prev.auditLogs,
            ],
          }));

          return { ok: true, booking: updatedBooking };
        }

        // Revalidate availability before approving extension
        const avail = state.checkVehicleAvailability(
          booking.vehicleId,
          booking.returnDate,
          requestedReturn,
          booking.id
        );
        if (!avail.available) {
          return {
            ok: false,
            error: `Cannot approve extension: vehicle has an upcoming conflict (${avail.conflictRef || 'unavailable'}).`,
          };
        }

        const vehicle = state.vehicles.find((v) => v.id === booking.vehicleId);
        const startKey = booking.returnDate.slice(0, 10);
        const endKey = requestedReturn.slice(0, 10);
        if (
          vehicle?.blockedDates?.some(
            (d) => d.slice(0, 10) >= startKey && d.slice(0, 10) <= endKey
          )
        ) {
          return {
            ok: false,
            error: 'Cannot approve extension: extended period overlaps owner-blocked dates.',
          };
        }

        const activeMaint = state.maintenance.find(
          (m) =>
            m.vehicleId === booking.vehicleId &&
            ['SCHEDULED', 'IN_PROGRESS', 'OVERDUE', 'EMERGENCY'].includes(m.status) &&
            m.scheduledDate.slice(0, 10) >= startKey &&
            m.scheduledDate.slice(0, 10) <= endKey
        );
        if (activeMaint) {
          return {
            ok: false,
            error: `Cannot approve extension: conflicts with scheduled maintenance (${activeMaint.type}).`,
          };
        }

        const extCalc = vehicle
          ? calculateExtensionCharges(booking, vehicle, requestedReturn)
          : null;
        const additionalAmount = extCalc?.valid
          ? extCalc.additionalAmount
          : booking.extensionRequest?.additionalAmount ?? 0;
        const revisedTotal = booking.totalAmount + additionalAmount;

        const approvedRecord: BookingExtensionRecord | null = booking.extensionRequest
          ? {
              ...booking.extensionRequest,
              additionalAmount,
              revisedTotalAmount: revisedTotal,
              status: 'APPROVED',
              resolvedAt: nowIso,
              resolvedBy: actor,
              resolutionNote: note?.trim() || 'Availability revalidated and extension approved.',
            }
          : null;

        const updatedBooking: Booking = {
          ...booking,
          returnDate: requestedReturn,
          baseAmount: booking.baseAmount + (extCalc?.quote?.baseAmount ?? 0),
          addonsAmount:
            booking.addonsAmount +
            (extCalc?.quote ? extCalc.quote.addonsAmount + extCalc.quote.additionalDriverAmount : 0),
          insuranceAmount: booking.insuranceAmount + (extCalc?.quote?.insuranceAmount ?? 0),
          taxAmount: booking.taxAmount + (extCalc?.quote?.taxAmount ?? 0),
          totalAmount: revisedTotal,
          extensionStatus: 'APPROVED',
          extensionRequest: approvedRecord,
          extensionHistory: approvedRecord
            ? (booking.extensionHistory || []).map((item) =>
                item.id === approvedRecord.id ? approvedRecord : item
              )
            : booking.extensionHistory,
          timeline: [
            ...booking.timeline,
            {
              status: booking.status,
              timestamp: nowIso,
              actor,
              note: `Rental extension approved to ${formatDateTime(requestedReturn)} (+${formatINR(additionalAmount)})`,
            },
          ],
        };

        set((prev) => ({
          bookings: prev.bookings.map((b) => (b.id === bookingId ? updatedBooking : b)),
          customers: prev.customers.map((c) =>
            c.id === booking.customerId
              ? { ...c, totalSpend: c.totalSpend + additionalAmount }
              : c
          ),
          notifications: [
            {
              id: `notif-${Date.now()}`,
              title: 'Rental Extension Approved',
              message: `${booking.referenceCode} extended to ${formatDateTime(requestedReturn)} (Additional: ${formatINR(additionalAmount)}).`,
              category: 'BOOKING',
              targetRole: 'ALL',
              read: false,
              createdAt: nowIso,
            },
            ...prev.notifications,
          ],
          auditLogs: [
            {
              id: `aud-${Date.now()}`,
              actorName: actor,
              actorRole: 'STAFF_OR_OWNER',
              action: 'BOOKING_EXTENSION_APPROVED',
              entityType: 'Booking',
              entityId: booking.referenceCode,
              timestamp: nowIso,
              details: approvedRecord?.resolutionNote || `Extended to ${requestedReturn}`,
            },
            ...prev.auditLogs,
          ],
        }));

        return { ok: true, booking: updatedBooking };
      },

      requestBookingReschedule: ({ bookingId, customerId, actor, newPickupDate, newReturnDate, reason }) => {
        const state = get();
        const booking = state.bookings.find((b) => b.id === bookingId);
        if (!booking) return { ok: false, error: 'Booking not found.' };
        if (booking.customerId !== customerId) {
          return { ok: false, error: 'You are not authorized to reschedule this booking.' };
        }
        if (!['PENDING', 'CONFIRMED'].includes(booking.status)) {
          return {
            ok: false,
            error: `Bookings in ${booking.status} status cannot be rescheduled. Only PENDING or CONFIRMED bookings are eligible.`,
          };
        }
        const now = new Date();
        if (new Date(booking.pickupDate).getTime() <= now.getTime()) {
          return { ok: false, error: 'Rescheduling is only permitted before the scheduled pickup time.' };
        }
        if (booking.rescheduleRequest?.status === 'PENDING') {
          return {
            ok: false,
            error: 'A rescheduling request is already pending manager review.',
          };
        }
        if (!reason.trim()) {
          return { ok: false, error: 'Please provide a reason for rescheduling.' };
        }

        const startDt = new Date(newPickupDate);
        const endDt = new Date(newReturnDate);
        if (Number.isNaN(startDt.getTime()) || Number.isNaN(endDt.getTime())) {
          return { ok: false, error: 'Invalid pickup or return date format.' };
        }
        if (startDt.getTime() <= now.getTime()) {
          return { ok: false, error: 'New pickup date & time cannot be in the past.' };
        }

        const dateCheck = validateBookingDates(startDt.toISOString(), endDt.toISOString());
        if (!dateCheck.valid) {
          return { ok: false, error: dateCheck.error || 'Invalid rental duration.' };
        }

        const vehicle = state.vehicles.find((v) => v.id === booking.vehicleId);
        if (!vehicle) {
          return { ok: false, error: 'Associated vehicle record was not found.' };
        }

        const avail = state.checkVehicleAvailability(
          booking.vehicleId,
          startDt.toISOString(),
          endDt.toISOString(),
          booking.id
        );
        if (!avail.available) {
          return {
            ok: false,
            error:
              avail.conflictRef === 'VEHICLE_UNAVAILABLE'
                ? 'Vehicle is currently unavailable.'
                : `Selected dates overlap existing reservation (${avail.conflictRef}).`,
          };
        }

        const revisedQuote = calculateBookingPrice({
          vehicle,
          pickupDate: startDt.toISOString(),
          returnDate: endDt.toISOString(),
          durationType: booking.durationType,
          selectedAddonIds: booking.addons,
          addonQuantities: booking.addonQuantities,
          additionalDriver: booking.additionalDriver,
          insurancePlan: booking.insurancePlan,
        });

        const reqTimestamp = now.toISOString();
        const requestRecord: BookingRescheduleRecord = {
          id: `rsch-${Date.now()}`,
          requestedPickupDate: startDt.toISOString(),
          requestedReturnDate: endDt.toISOString(),
          originalPickupDate: booking.pickupDate,
          originalReturnDate: booking.returnDate,
          originalTotalAmount: booking.totalAmount,
          revisedTotalAmount: revisedQuote.totalPayable,
          priceDifference: revisedQuote.totalPayable - booking.totalAmount,
          reason: reason.trim(),
          status: 'PENDING',
          requestedAt: reqTimestamp,
        };

        // Preserve original pickupDate, returnDate, and totalAmount until approval
        const updatedBooking: Booking = {
          ...booking,
          rescheduleRequest: requestRecord,
          rescheduleHistory: [requestRecord, ...(booking.rescheduleHistory || [])],
          timeline: [
            ...booking.timeline,
            {
              status: booking.status,
              timestamp: reqTimestamp,
              actor,
              note: `Reschedule requested (${formatDateTime(requestRecord.requestedPickupDate)} → ${formatDateTime(requestRecord.requestedReturnDate)}) • Reason: ${requestRecord.reason}`,
            },
          ],
        };

        set((prev) => ({
          bookings: prev.bookings.map((b) => (b.id === bookingId ? updatedBooking : b)),
          notifications: [
            {
              id: `notif-${Date.now()}`,
              title: 'Reschedule Request Submitted',
              message: `${booking.referenceCode} reschedule request (${formatDateTime(requestRecord.requestedPickupDate)}) submitted for approval.`,
              category: 'BOOKING',
              targetRole: 'ALL',
              read: false,
              createdAt: reqTimestamp,
            },
            ...prev.notifications,
          ],
          auditLogs: [
            {
              id: `aud-${Date.now()}`,
              actorName: actor,
              actorRole: 'CUSTOMER',
              action: 'BOOKING_RESCHEDULE_REQUESTED',
              entityType: 'Booking',
              entityId: booking.referenceCode,
              timestamp: reqTimestamp,
              details: requestRecord.reason,
            },
            ...prev.auditLogs,
          ],
        }));

        return { ok: true, booking: updatedBooking };
      },

      resolveRescheduleRequest: (bookingId, approved, actor, note) => {
        const state = get();
        const booking = state.bookings.find((b) => b.id === bookingId);
        if (!booking || !booking.rescheduleRequest) {
          return { ok: false, error: 'Rescheduling request not found.' };
        }
        const pendingReq = booking.rescheduleRequest;
        if (pendingReq.status !== 'PENDING') {
          return { ok: false, error: `Rescheduling request is already ${pendingReq.status}.` };
        }

        const nowIso = new Date().toISOString();

        if (!approved) {
          const rejectedReq: BookingRescheduleRecord = {
            ...pendingReq,
            status: 'REJECTED',
            resolvedAt: nowIso,
            resolvedBy: actor,
            resolutionNote: note?.trim() || 'Declined by manager; original dates preserved.',
          };
          const updatedBooking: Booking = {
            ...booking,
            rescheduleRequest: rejectedReq,
            rescheduleHistory: (booking.rescheduleHistory || []).map((item) =>
              item.id === rejectedReq.id ? rejectedReq : item
            ),
            timeline: [
              ...booking.timeline,
              {
                status: booking.status,
                timestamp: nowIso,
                actor,
                note: `Reschedule rejected (${rejectedReq.resolutionNote}). Original schedule preserved.`,
              },
            ],
          };

          set((prev) => ({
            bookings: prev.bookings.map((b) => (b.id === bookingId ? updatedBooking : b)),
            notifications: [
              {
                id: `notif-${Date.now()}`,
                title: 'Reschedule Request Declined',
                message: `${booking.referenceCode} reschedule request was rejected. Your original dates remain active.`,
                category: 'BOOKING',
                targetRole: 'ALL',
                read: false,
                createdAt: nowIso,
              },
              ...prev.notifications,
            ],
            auditLogs: [
              {
                id: `aud-${Date.now()}`,
                actorName: actor,
                actorRole: 'STAFF_OR_OWNER',
                action: 'BOOKING_RESCHEDULE_REJECTED',
                entityType: 'Booking',
                entityId: booking.referenceCode,
                timestamp: nowIso,
                details: rejectedReq.resolutionNote || '',
              },
              ...prev.auditLogs,
            ],
          }));

          return { ok: true, booking: updatedBooking };
        }

        // Revalidate availability before applying approved changes
        const avail = state.checkVehicleAvailability(
          booking.vehicleId,
          pendingReq.requestedPickupDate,
          pendingReq.requestedReturnDate,
          booking.id
        );
        if (!avail.available) {
          return {
            ok: false,
            error: `Cannot approve reschedule: selected period now conflicts (${avail.conflictRef || 'unavailable'}).`,
          };
        }

        const vehicle = state.vehicles.find((v) => v.id === booking.vehicleId);
        const revisedQuote = vehicle
          ? calculateBookingPrice({
              vehicle,
              pickupDate: pendingReq.requestedPickupDate,
              returnDate: pendingReq.requestedReturnDate,
              durationType: booking.durationType,
              selectedAddonIds: booking.addons,
              addonQuantities: booking.addonQuantities,
              additionalDriver: booking.additionalDriver,
              insurancePlan: booking.insurancePlan,
            })
          : null;

        const revisedTotal = revisedQuote?.validDates
          ? revisedQuote.totalPayable
          : pendingReq.revisedTotalAmount;
        const spendDelta = revisedTotal - booking.totalAmount;

        const approvedReq: BookingRescheduleRecord = {
          ...pendingReq,
          status: 'APPROVED',
          revisedTotalAmount: revisedTotal,
          priceDifference: spendDelta,
          resolvedAt: nowIso,
          resolvedBy: actor,
          resolutionNote: note?.trim() || 'Availability revalidated and reschedule approved.',
        };

        const updatedBooking: Booking = {
          ...booking,
          pickupDate: pendingReq.requestedPickupDate,
          returnDate: pendingReq.requestedReturnDate,
          durationUnits: revisedQuote?.durationUnits ?? booking.durationUnits,
          baseAmount: revisedQuote?.baseAmount ?? booking.baseAmount,
          addonsAmount: revisedQuote
            ? revisedQuote.addonsAmount + revisedQuote.additionalDriverAmount
            : booking.addonsAmount,
          insuranceAmount: revisedQuote?.insuranceAmount ?? booking.insuranceAmount,
          discountAmount: revisedQuote?.discountAmount ?? booking.discountAmount,
          taxAmount: revisedQuote?.taxAmount ?? booking.taxAmount,
          totalAmount: revisedTotal,
          rescheduleRequest: approvedReq,
          rescheduleHistory: (booking.rescheduleHistory || []).map((item) =>
            item.id === approvedReq.id ? approvedReq : item
          ),
          timeline: [
            ...booking.timeline,
            {
              status: booking.status,
              timestamp: nowIso,
              actor,
              note: `Reschedule approved (${formatDateTime(approvedReq.requestedPickupDate)} → ${formatDateTime(approvedReq.requestedReturnDate)})`,
            },
          ],
        };

        set((prev) => ({
          bookings: prev.bookings.map((b) => (b.id === bookingId ? updatedBooking : b)),
          customers: prev.customers.map((c) =>
            c.id === booking.customerId
              ? { ...c, totalSpend: Math.max(0, c.totalSpend + spendDelta) }
              : c
          ),
          notifications: [
            {
              id: `notif-${Date.now()}`,
              title: 'Reschedule Approved',
              message: `${booking.referenceCode} updated to ${formatDateTime(approvedReq.requestedPickupDate)} → ${formatDateTime(approvedReq.requestedReturnDate)}.`,
              category: 'BOOKING',
              targetRole: 'ALL',
              read: false,
              createdAt: nowIso,
            },
            ...prev.notifications,
          ],
          auditLogs: [
            {
              id: `aud-${Date.now()}`,
              actorName: actor,
              actorRole: 'STAFF_OR_OWNER',
              action: 'BOOKING_RESCHEDULE_APPROVED',
              entityType: 'Booking',
              entityId: booking.referenceCode,
              timestamp: nowIso,
              details: approvedReq.resolutionNote || '',
            },
            ...prev.auditLogs,
          ],
        }));

        return { ok: true, booking: updatedBooking };
      },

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

      generateCustomerInvoice: (bookingId, customerId) => {
        const state = get();
        const booking = state.bookings.find((b) => b.id === bookingId);
        if (!booking) {
          return { ok: false, error: 'Booking not found.' };
        }
        if (booking.customerId !== customerId) {
          return { ok: false, error: 'You are not authorized to generate an invoice for this booking.' };
        }
        if (booking.status === 'REJECTED') {
          return { ok: false, error: 'Invoices cannot be generated for rejected bookings.' };
        }

        const existing = state.invoices.find((inv) => inv.bookingId === booking.id);
        if (existing) {
          const { paidAmount, paymentStatus } = computeInvoicePaymentMetrics(
            booking,
            state.payments
          );
          return {
            ok: true,
            alreadyExists: true,
            invoice: { ...existing, paidAmount, paymentStatus, totalAmount: booking.totalAmount },
          };
        }

        const existingNumbers = new Set([
          ...state.invoices.map((i) => i.invoiceNumber),
          ...state.payments.map((p) => p.invoiceNumber),
        ]);
        const linkedPayment = state.payments.find(
          (p) => p.bookingId === booking.id && p.type === 'RENTAL_PAYMENT'
        );
        const year = new Date().getFullYear();
        let invoiceNumber =
          linkedPayment?.invoiceNumber &&
          !state.invoices.some((i) => i.invoiceNumber === linkedPayment.invoiceNumber)
            ? linkedPayment.invoiceNumber
            : '';

        if (!invoiceNumber) {
          let attempt = 0;
          do {
            const suffix = String(Math.floor(1000 + Math.random() * 9000));
            const candidate = `INV-DS-${year}-${suffix}`;
            if (!existingNumbers.has(candidate)) {
              invoiceNumber = candidate;
            }
            attempt += 1;
          } while (!invoiceNumber && attempt < 5000);
        }

        const customer = state.customers.find((c) => c.id === booking.customerId);
        const pickup = parseISO(booking.pickupDate);
        const ret = parseISO(booking.returnDate);
        const durationLabel =
          isValid(pickup) && isValid(ret)
            ? formatRentalDuration(Math.max(1, differenceInHours(ret, pickup)))
            : `${booking.durationUnits} (${booking.durationType.toLowerCase()})`;

        const { paidAmount, paymentStatus } = computeInvoicePaymentMetrics(
          booking,
          state.payments
        );

        const extensionAmount =
          booking.extensionHistory
            ?.filter((e) => e.status === 'APPROVED')
            .reduce((s, e) => s + e.additionalAmount, 0) ?? 0;

        const invoice: CustomerInvoice = {
          id: `inv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          invoiceNumber,
          bookingId: booking.id,
          bookingRef: booking.referenceCode,
          customerId: booking.customerId,
          customerName: booking.customerName,
          customerEmail: customer?.email,
          customerPhone: booking.customerPhone,
          customerAddress: customer
            ? [customer.address, customer.city, customer.state, customer.pinCode]
                .filter(Boolean)
                .join(', ')
            : undefined,
          vehicleName: booking.vehicleName,
          vehicleRegistration: booking.vehicleRegistration,
          rentalDurationLabel: durationLabel,
          pickupLocation: booking.pickupLocation,
          returnLocation: booking.returnLocation,
          pickupDate: booking.pickupDate,
          returnDate: booking.returnDate,
          baseAmount: booking.baseAmount,
          addonsAmount: booking.addonsAmount,
          insurancePlan: booking.insurancePlan,
          insuranceAmount: booking.insuranceAmount,
          extensionAmount,
          lateFeeAmount: booking.lateFeeAmount,
          damageChargeAmount: booking.damageChargeAmount,
          discountAmount: booking.discountAmount,
          taxAmount: booking.taxAmount,
          securityDeposit: booking.securityDeposit,
          totalAmount: booking.totalAmount,
          paidAmount,
          paymentStatus,
          issuedAt: new Date().toISOString(),
          isDemo: true,
        };

        set((prev) => ({
          invoices: [invoice, ...prev.invoices],
        }));

        return { ok: true, alreadyExists: false, invoice };
      },

      addMaintenance: (record) =>
        set((state) => ({
          maintenance: [record, ...state.maintenance],
          vehicles: state.vehicles.map((v) =>
            v.id === record.vehicleId && v.status !== 'INACTIVE' && (record.status === 'IN_PROGRESS' || record.status === 'EMERGENCY')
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
              if (!target || v.id !== target.vehicleId || v.status === 'INACTIVE') return v;
              if (patch.status === 'COMPLETED') return { ...v, status: 'AVAILABLE', healthScore: Math.min(100, v.healthScore + 12) };
              if (patch.status === 'IN_PROGRESS' || patch.status === 'EMERGENCY') return { ...v, status: 'MAINTENANCE' };
              return v;
            }),
          };
        }),

      addTicket: (ticket) => set((state) => ({ tickets: [ticket, ...state.tickets] })),

      createCustomerTicket: ({ customerId, customerName, payload }) => {
        const subject = payload.subject.trim();
        const description = payload.description.trim();
        if (subject.length < 5 || subject.length > 120) {
          return { ok: false, error: 'Subject must be between 5 and 120 characters.' };
        }
        if (description.length < 15 || description.length > 1000) {
          return { ok: false, error: 'Description must be between 15 and 1000 characters.' };
        }

        const state = get();
        if (payload.bookingRef) {
          const ownedBooking = state.bookings.find(
            (b) => b.referenceCode === payload.bookingRef && b.customerId === customerId
          );
          if (!ownedBooking) {
            return { ok: false, error: 'Selected booking does not belong to your account.' };
          }
        }

        // Generate guaranteed unique ticket reference
        const existingNumbers = new Set(state.tickets.map((t) => t.ticketNumber));
        let ticketNumber = '';
        let suffix = 8100 + state.tickets.length;
        do {
          ticketNumber = `TKT-${suffix}`;
          suffix += 1;
        } while (existingNumbers.has(ticketNumber));

        const nowIso = new Date().toISOString();
        const slaHours = payload.priority === 'HIGH' ? 12 : payload.priority === 'MEDIUM' ? 24 : 48;
        const slaDueAt = new Date(Date.now() + slaHours * 3600 * 1000).toISOString();

        const ticket: SupportTicket = {
          id: `tkt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          ticketNumber,
          customerId,
          customerName,
          bookingRef: payload.bookingRef || undefined,
          category: payload.category,
          priority: payload.priority,
          status: 'OPEN',
          assignedTo: 'Meera Joshi',
          subject,
          description,
          createdAt: nowIso,
          updatedAt: nowIso,
          slaDueAt,
          messages: [
            {
              id: `msg-${Date.now()}`,
              senderName: customerName,
              senderRole: 'CUSTOMER',
              message: description,
              timestamp: nowIso,
            },
          ],
        };

        set((prev) => ({
          tickets: [ticket, ...prev.tickets],
          notifications: [
            {
              id: `notif-${Date.now()}`,
              title: 'Support Ticket Submitted',
              message: `Ticket ${ticketNumber} (${subject}) has been created and assigned to Support.`,
              category: 'SUPPORT',
              targetRole: 'CUSTOMER',
              customerId,
              read: false,
              createdAt: nowIso,
              actionPath: '/customer/support',
            },
            ...prev.notifications,
          ],
          auditLogs: [
            {
              id: `aud-${Date.now()}`,
              actorName: customerName,
              actorRole: 'CUSTOMER',
              action: 'TICKET_CREATED',
              entityType: 'SupportTicket',
              entityId: ticketNumber,
              timestamp: nowIso,
              details: `${payload.category} • Priority: ${payload.priority}`,
            },
            ...prev.auditLogs,
          ],
        }));

        return { ok: true, ticket };
      },

      replyToCustomerTicket: ({ ticketId, customerId, customerName, message }) => {
        const trimmed = message.trim();
        if (!trimmed) {
          return { ok: false, error: 'Please enter a reply message.' };
        }
        const ticket = get().tickets.find((t) => t.id === ticketId);
        if (!ticket) {
          return { ok: false, error: 'Support ticket not found.' };
        }
        if (ticket.customerId !== customerId) {
          return { ok: false, error: 'You are not authorized to reply to this ticket.' };
        }
        if (ticket.status === 'CLOSED') {
          return { ok: false, error: 'Closed tickets cannot accept new replies.' };
        }

        const nowIso = new Date().toISOString();
        const updatedTicket: SupportTicket = {
          ...ticket,
          updatedAt: nowIso,
          messages: [
            ...ticket.messages,
            {
              id: `msg-${Date.now()}`,
              senderName: customerName,
              senderRole: 'CUSTOMER',
              message: trimmed,
              timestamp: nowIso,
            },
          ],
        };

        set((prev) => ({
          tickets: prev.tickets.map((t) => (t.id === ticketId ? updatedTicket : t)),
        }));

        return { ok: true, ticket: updatedTicket };
      },

      closeCustomerTicket: ({ ticketId, customerId, customerName }) => {
        const ticket = get().tickets.find((t) => t.id === ticketId);
        if (!ticket) {
          return { ok: false, error: 'Support ticket not found.' };
        }
        if (ticket.customerId !== customerId) {
          return { ok: false, error: 'You are not authorized to close this ticket.' };
        }
        if (ticket.status !== 'RESOLVED') {
          return {
            ok: false,
            error: `Only RESOLVED tickets can be closed by the customer. Current status is ${ticket.status}.`,
          };
        }

        const nowIso = new Date().toISOString();
        const updatedTicket: SupportTicket = {
          ...ticket,
          status: 'CLOSED',
          updatedAt: nowIso,
          messages: [
            ...ticket.messages,
            {
              id: `msg-${Date.now()}`,
              senderName: customerName,
              senderRole: 'CUSTOMER',
              message: 'Customer confirmed resolution and closed this ticket.',
              timestamp: nowIso,
            },
          ],
        };

        set((prev) => ({
          tickets: prev.tickets.map((t) => (t.id === ticketId ? updatedTicket : t)),
          auditLogs: [
            {
              id: `aud-${Date.now()}`,
              actorName: customerName,
              actorRole: 'CUSTOMER',
              action: 'TICKET_CLOSED',
              entityType: 'SupportTicket',
              entityId: ticket.ticketNumber,
              timestamp: nowIso,
              details: 'Customer closed resolved ticket',
            },
            ...prev.auditLogs,
          ],
        }));

        return { ok: true, ticket: updatedTicket };
      },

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

      submitCustomerReview: ({ bookingId, customerId, customerName, rating, categoryRatings, title, comment }) => {
        const state = get();
        const booking = state.bookings.find((b) => b.id === bookingId);
        if (!booking) return { ok: false, error: 'Booking not found.' };
        if (booking.customerId !== customerId) {
          return { ok: false, error: 'You are not authorized to review this booking.' };
        }
        if (booking.status !== 'COMPLETED') {
          return { ok: false, error: 'Only completed rentals can be reviewed.' };
        }
        if (state.reviews.some((r) => r.bookingId === bookingId)) {
          return { ok: false, error: 'A review has already been submitted for this booking.' };
        }

        const safeRating = Math.round(rating);
        if (safeRating < 1 || safeRating > 5) {
          return { ok: false, error: 'Overall rating must be between 1 and 5 stars.' };
        }
        const vals = [
          categoryRatings.condition,
          categoryRatings.cleanliness,
          categoryRatings.comfort,
          categoryRatings.serviceQuality,
        ];
        if (vals.some((v) => Math.round(v) < 1 || Math.round(v) > 5)) {
          return { ok: false, error: 'All category ratings must be between 1 and 5 stars.' };
        }

        const trimmedTitle = title.trim();
        const trimmedComment = comment.trim();
        if (trimmedTitle.length < 3 || trimmedTitle.length > 80) {
          return { ok: false, error: 'Review title must be between 3 and 80 characters.' };
        }
        if (trimmedComment.length < 10 || trimmedComment.length > 500) {
          return { ok: false, error: 'Review description must be between 10 and 500 characters.' };
        }

        const nowIso = new Date().toISOString();
        const review: VehicleReview = {
          id: `rev-${Date.now()}`,
          vehicleId: booking.vehicleId,
          vehicleName: booking.vehicleName,
          bookingId: booking.id,
          bookingRef: booking.referenceCode,
          customerId,
          customerName,
          rating: safeRating,
          categoryRatings: {
            condition: Math.round(categoryRatings.condition),
            cleanliness: Math.round(categoryRatings.cleanliness),
            comfort: Math.round(categoryRatings.comfort),
            serviceQuality: Math.round(categoryRatings.serviceQuality),
          },
          title: trimmedTitle,
          comment: trimmedComment,
          verifiedRental: true,
          createdAt: nowIso.slice(0, 10),
        };

        set((prev) => ({
          reviews: [review, ...prev.reviews],
          vehicles: prev.vehicles.map((v) =>
            v.id === review.vehicleId
              ? {
                  ...v,
                  reviewCount: v.reviewCount + 1,
                  rating: Number(
                    Math.max(
                      0,
                      Math.min(5, (v.rating * v.reviewCount + review.rating) / (v.reviewCount + 1))
                    ).toFixed(1)
                  ),
                }
              : v
          ),
          notifications: [
            {
              id: `notif-${Date.now()}`,
              title: 'New Verified Rental Review',
              message: `${customerName} rated ${booking.vehicleName} ${safeRating}/5 stars.`,
              category: 'SYSTEM',
              targetRole: 'ALL',
              read: false,
              createdAt: nowIso,
            },
            ...prev.notifications,
          ],
          auditLogs: [
            {
              id: `aud-${Date.now()}`,
              actorName: customerName,
              actorRole: 'CUSTOMER',
              action: 'REVIEW_SUBMITTED',
              entityType: 'VehicleReview',
              entityId: review.id,
              timestamp: nowIso,
              details: `${booking.vehicleName} (${safeRating}★)`,
            },
            ...prev.auditLogs,
          ],
        }));

        return { ok: true, review };
      },

      updateCustomerReview: (reviewId, customerId, patch) => {
        const state = get();
        const existing = state.reviews.find((r) => r.id === reviewId);
        if (!existing) return { ok: false, error: 'Review not found.' };
        if (existing.customerId !== customerId) {
          return { ok: false, error: 'You can only edit your own reviews.' };
        }

        const safeRating = Math.round(patch.rating);
        if (safeRating < 1 || safeRating > 5) {
          return { ok: false, error: 'Overall rating must be between 1 and 5 stars.' };
        }
        const trimmedTitle = patch.title.trim();
        const trimmedComment = patch.comment.trim();
        if (trimmedTitle.length < 3 || trimmedTitle.length > 80) {
          return { ok: false, error: 'Review title must be between 3 and 80 characters.' };
        }
        if (trimmedComment.length < 10 || trimmedComment.length > 500) {
          return { ok: false, error: 'Review description must be between 10 and 500 characters.' };
        }

        const nowIso = new Date().toISOString();
        const updatedReview: VehicleReview = {
          ...existing,
          rating: safeRating,
          categoryRatings: {
            condition: Math.round(patch.categoryRatings.condition),
            cleanliness: Math.round(patch.categoryRatings.cleanliness),
            comfort: Math.round(patch.categoryRatings.comfort),
            serviceQuality: Math.round(patch.categoryRatings.serviceQuality),
          },
          title: trimmedTitle,
          comment: trimmedComment,
          updatedAt: nowIso.slice(0, 10),
        };

        set((prev) => ({
          reviews: prev.reviews.map((r) => (r.id === reviewId ? updatedReview : r)),
          vehicles: prev.vehicles.map((v) => {
            if (v.id !== existing.vehicleId) return v;
            const safeCount = Math.max(1, v.reviewCount);
            const nextSum = Math.max(0, v.rating * safeCount - existing.rating + safeRating);
            return {
              ...v,
              rating: Number(Math.max(0, Math.min(5, nextSum / safeCount)).toFixed(1)),
            };
          }),
        }));

        return { ok: true, review: updatedReview };
      },

      deleteCustomerReview: (reviewId, customerId) => {
        const state = get();
        const existing = state.reviews.find((r) => r.id === reviewId);
        if (!existing) return { ok: false, error: 'Review not found.' };
        if (existing.customerId !== customerId) {
          return { ok: false, error: 'You can only delete your own reviews.' };
        }

        set((prev) => ({
          reviews: prev.reviews.filter((r) => r.id !== reviewId),
          vehicles: prev.vehicles.map((v) => {
            if (v.id !== existing.vehicleId) return v;
            const nextCount = Math.max(0, v.reviewCount - 1);
            if (nextCount === 0) {
              return { ...v, reviewCount: 0, rating: 0 };
            }
            const nextSum = Math.max(0, v.rating * v.reviewCount - existing.rating);
            return {
              ...v,
              reviewCount: nextCount,
              rating: Number(Math.max(0, Math.min(5, nextSum / nextCount)).toFixed(1)),
            };
          }),
        }));

        return { ok: true };
      },

      replyToReview: (reviewId, reply) =>
        set((state) => ({
          reviews: state.reviews.map((r) => (r.id === reviewId ? { ...r, ownerReply: reply } : r)),
        })),

      markNotificationRead: (id) =>
        set((state) => ({
          notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),

      markAllNotificationsRead: (targetRole) =>
        set((state) => ({
          notifications: state.notifications.map((n) => {
            if (!targetRole) return { ...n, read: true };
            if (n.targetRole === 'ALL' || n.targetRole === targetRole) {
              return { ...n, read: true };
            }
            return n;
          }),
        })),

      deleteNotification: (id) =>
        set((state) => ({
          notifications: state.notifications.filter((n) => n.id !== id),
        })),

      addNotification: (notif) =>
        set((state) => ({ notifications: [notif, ...state.notifications] })),

      updateCustomerNotificationPreferences: (customerId, preferences) =>
        set((state) => ({
          customers: state.customers.map((c) =>
            c.id === customerId
              ? {
                  ...c,
                  notificationPreferences: {
                    ...preferences,
                    updatedAt: new Date().toISOString(),
                  },
                }
              : c
          ),
        })),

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

      awardBookingLoyaltyPoints: (bookingId) => {
        const state = get();
        const booking = state.bookings.find((b) => b.id === bookingId);
        if (!booking) {
          return { ok: false, pointsAwarded: 0, error: 'Booking not found.' };
        }
        if (booking.status !== 'COMPLETED') {
          return {
            ok: false,
            pointsAwarded: 0,
            error: 'Loyalty points can only be awarded for COMPLETED rentals.',
          };
        }
        const alreadyAwarded = state.loyaltyTransactions.some(
          (t) => t.bookingId === bookingId && t.type === 'EARNED'
        );
        if (alreadyAwarded) {
          return {
            ok: false,
            pointsAwarded: 0,
            error: `Loyalty points have already been awarded for ${booking.referenceCode}.`,
          };
        }

        const summary = computePointsSummary(state.loyaltyTransactions, booking.customerId);
        const pointsAwarded = calculateEarnedPointsForBooking(booking, summary.currentTier);
        if (pointsAwarded <= 0) {
          return { ok: false, pointsAwarded: 0, error: 'Booking is not eligible for loyalty points.' };
        }

        const nowIso = new Date().toISOString();
        const newTxn: LoyaltyTransaction = {
          id: `ltx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          customerId: booking.customerId,
          type: 'EARNED',
          points: pointsAwarded,
          title: 'Completed Rental Points',
          description: `Earned ${pointsAwarded} pts for completed trip ${booking.referenceCode} (${booking.vehicleName})`,
          bookingId: booking.id,
          bookingRef: booking.referenceCode,
          createdAt: nowIso,
        };

        set((prev) => {
          const nextTxns = [newTxn, ...prev.loyaltyTransactions];
          const nextSummary = computePointsSummary(nextTxns, booking.customerId);
          return {
            loyaltyTransactions: nextTxns,
            customers: prev.customers.map((c) =>
              c.id === booking.customerId ? { ...c, loyaltyTier: nextSummary.currentTier } : c
            ),
            notifications: [
              {
                id: `notif-${Date.now()}`,
                title: 'Loyalty Points Credited',
                message: `You earned +${pointsAwarded} DriveSphere points for completing ${booking.referenceCode}.`,
                category: 'SYSTEM',
                targetRole: 'CUSTOMER',
                customerId: booking.customerId,
                read: false,
                createdAt: nowIso,
                actionPath: '/customer/loyalty',
              },
              ...prev.notifications,
            ],
          };
        });

        return { ok: true, pointsAwarded };
      },

      redeemLoyaltyReward: ({ customerId, rewardId }) => {
        const state = get();
        const reward = state.loyaltyRewards.find((r) => r.id === rewardId);
        const summary = computePointsSummary(state.loyaltyTransactions, customerId);
        const check = validateRewardRedemption(
          reward,
          summary.availablePoints,
          summary.currentTier
        );
        if (!check.ok || !reward) {
          return { ok: false, error: check.error || 'Reward cannot be redeemed.' };
        }

        const nowIso = new Date().toISOString();
        const voucherCode = `RWD-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
        const voucher: RedeemedRewardVoucher = {
          id: `rv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          rewardId: reward.id,
          rewardTitle: reward.title,
          customerId,
          voucherCode,
          pointsSpent: reward.pointsCost,
          discountType: reward.discountType,
          discountValue: reward.discountValue,
          maxDiscount: reward.maxDiscount,
          minBookingAmount: reward.minBookingAmount,
          status: 'AVAILABLE',
          redeemedAt: nowIso,
        };

        const txn: LoyaltyTransaction = {
          id: `ltx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          customerId,
          type: 'REDEEMED',
          points: reward.pointsCost,
          title: `Redeemed ${reward.title}`,
          description: `Voucher ${voucherCode} issued (${reward.badge})`,
          rewardId: reward.id,
          createdAt: nowIso,
        };

        set((prev) => ({
          loyaltyTransactions: [txn, ...prev.loyaltyTransactions],
          redeemedRewards: [voucher, ...prev.redeemedRewards],
          notifications: [
            {
              id: `notif-${Date.now()}`,
              title: 'Reward Redeemed',
              message: `Redeemed ${reward.pointsCost} pts for "${reward.title}" (Code: ${voucherCode}).`,
              category: 'PROMOTION',
              targetRole: 'CUSTOMER',
              customerId,
              read: false,
              createdAt: nowIso,
              actionPath: '/customer/loyalty',
            },
            ...prev.notifications,
          ],
          auditLogs: [
            {
              id: `aud-${Date.now()}`,
              actorName: customerId,
              actorRole: 'CUSTOMER',
              action: 'LOYALTY_REWARD_REDEEMED',
              entityType: 'LoyaltyReward',
              entityId: voucherCode,
              timestamp: nowIso,
              details: `${reward.title} (-${reward.pointsCost} pts)`,
            },
            ...prev.auditLogs,
          ],
        }));

        return { ok: true, voucher };
      },

      addSavedAddress: ({ customerId, payload }) => {
        const addressLine = payload.addressLine.trim();
        const city = payload.city.trim();
        const state = payload.state.trim();
        const pinCode = payload.pinCode.trim();
        const landmark = payload.landmark?.trim() || undefined;

        if (addressLine.length < 5) {
          return { ok: false, error: 'Address line must be at least 5 characters.' };
        }
        if (city.length < 2 || state.length < 2) {
          return { ok: false, error: 'City and state are required.' };
        }
        if (!/^[1-9]\d{5}$/.test(pinCode)) {
          return { ok: false, error: 'Enter a valid 6-digit Indian PIN code.' };
        }

        const repo = get();
        const customerAddrs = repo.savedAddresses.filter((a) => a.customerId === customerId);
        const dup = customerAddrs.find(
          (a) =>
            a.addressLine.trim().toLowerCase() === addressLine.toLowerCase() &&
            a.city.trim().toLowerCase() === city.toLowerCase() &&
            a.state.trim().toLowerCase() === state.toLowerCase() &&
            a.pinCode.trim() === pinCode
        );
        if (dup) {
          return {
            ok: false,
            error: 'This address already exists in your saved addresses.',
          };
        }

        const shouldBeDefault = Boolean(payload.isDefault) || customerAddrs.length === 0;
        const nowIso = new Date().toISOString();
        const newAddress: SavedAddress = {
          id: `addr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          customerId,
          label: payload.label,
          addressLine,
          city,
          state,
          pinCode,
          landmark,
          isDefault: shouldBeDefault,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        set((prev) => ({
          savedAddresses: [
            newAddress,
            ...prev.savedAddresses.map((a) =>
              a.customerId === customerId && shouldBeDefault ? { ...a, isDefault: false } : a
            ),
          ],
        }));

        return { ok: true, address: newAddress };
      },

      updateSavedAddress: ({ id, customerId, payload }) => {
        const repo = get();
        const existing = repo.savedAddresses.find((a) => a.id === id);
        if (!existing) {
          return { ok: false, error: 'Saved address not found.' };
        }
        if (existing.customerId !== customerId) {
          return { ok: false, error: 'You are not authorized to edit this address.' };
        }

        const addressLine = payload.addressLine.trim();
        const city = payload.city.trim();
        const state = payload.state.trim();
        const pinCode = payload.pinCode.trim();
        const landmark = payload.landmark?.trim() || undefined;

        if (addressLine.length < 5) {
          return { ok: false, error: 'Address line must be at least 5 characters.' };
        }
        if (city.length < 2 || state.length < 2) {
          return { ok: false, error: 'City and state are required.' };
        }
        if (!/^[1-9]\d{5}$/.test(pinCode)) {
          return { ok: false, error: 'Enter a valid 6-digit Indian PIN code.' };
        }

        const dup = repo.savedAddresses.find(
          (a) =>
            a.id !== id &&
            a.customerId === customerId &&
            a.addressLine.trim().toLowerCase() === addressLine.toLowerCase() &&
            a.city.trim().toLowerCase() === city.toLowerCase() &&
            a.state.trim().toLowerCase() === state.toLowerCase() &&
            a.pinCode.trim() === pinCode
        );
        if (dup) {
          return {
            ok: false,
            error: 'Another saved address already matches these details.',
          };
        }

        const nowIso = new Date().toISOString();
        const nextDefault = payload.isDefault !== undefined ? payload.isDefault : existing.isDefault;
        const updatedAddress: SavedAddress = {
          ...existing,
          label: payload.label,
          addressLine,
          city,
          state,
          pinCode,
          landmark,
          isDefault: nextDefault,
          updatedAt: nowIso,
        };

        set((prev) => ({
          savedAddresses: prev.savedAddresses.map((a) => {
            if (a.id === id) return updatedAddress;
            if (a.customerId === customerId && nextDefault) return { ...a, isDefault: false };
            return a;
          }),
        }));

        return { ok: true, address: updatedAddress };
      },

      deleteSavedAddress: ({ id, customerId }) => {
        const existing = get().savedAddresses.find((a) => a.id === id);
        if (!existing) return { ok: false, error: 'Saved address not found.' };
        if (existing.customerId !== customerId) {
          return { ok: false, error: 'You are not authorized to delete this address.' };
        }

        set((prev) => {
          const remaining = prev.savedAddresses.filter((a) => a.id !== id);
          if (!existing.isDefault) {
            return { savedAddresses: remaining };
          }
          let promoted = false;
          return {
            savedAddresses: remaining.map((a) => {
              if (!promoted && a.customerId === customerId) {
                promoted = true;
                return { ...a, isDefault: true };
              }
              return a;
            }),
          };
        });

        return { ok: true };
      },

      setDefaultSavedAddress: ({ id, customerId }) => {
        const existing = get().savedAddresses.find((a) => a.id === id);
        if (!existing) return { ok: false, error: 'Saved address not found.' };
        if (existing.customerId !== customerId) {
          return { ok: false, error: 'You are not authorized to modify this address.' };
        }

        const updatedAddress: SavedAddress = {
          ...existing,
          isDefault: true,
          updatedAt: new Date().toISOString(),
        };

        set((prev) => ({
          savedAddresses: prev.savedAddresses.map((a) => {
            if (a.id === id) return updatedAddress;
            if (a.customerId === customerId) return { ...a, isDefault: false };
            return a;
          }),
        }));

        return { ok: true, address: updatedAddress };
      },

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
        invoices: state.invoices,
        inspections: state.inspections,
        maintenance: state.maintenance,
        tickets: state.tickets,
        reviews: state.reviews,
        notifications: state.notifications,
        coupons: state.coupons,
        couponUsages: state.couponUsages,
        loyaltyRewards: state.loyaltyRewards,
        loyaltyTransactions: state.loyaltyTransactions,
        redeemedRewards: state.redeemedRewards,
        savedAddresses: state.savedAddresses,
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
