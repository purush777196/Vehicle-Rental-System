import { format, isValid, parseISO, subDays } from 'date-fns';
import type {
  Booking,
  BookingStatus,
  PaymentStatus,
  PaymentTransaction,
  VehicleCategory,
} from '../types/domain';
import { formatDate, formatINR } from './formatters';

export type AnalyticsPeriodFilter = 'MONTHLY' | 'QUARTERLY' | 'YEARLY';

export interface CustomerExpenseRow {
  id: string;
  referenceCode: string;
  vehicleId: string;
  vehicleName: string;
  vehicleCategory: VehicleCategory;
  vehicleRegistration: string;
  pickupDate: string;
  returnDate: string;
  rentalDays: number;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  baseAndExtras: number;
  discountAmount: number;
  taxAmount: number;
  grossAmount: number;
  refundedAmount: number;
  netExpense: number;
  couponCode?: string;
}

export interface MonthlyExpensePoint {
  monthKey: string;
  monthLabel: string;
  expense: number;
  discounts: number;
  refunds: number;
  bookingsCount: number;
}

export interface BookingStatusDistributionPoint {
  status: BookingStatus;
  label: string;
  count: number;
  color: string;
}

export interface VehicleCategoryUsagePoint {
  category: VehicleCategory;
  label: string;
  bookingsCount: number;
  rentalDays: number;
  expense: number;
}

export interface FrequentVehicleSummary {
  vehicleId: string;
  vehicleName: string;
  vehicleCategory: VehicleCategory;
  vehicleRegistration: string;
  rentalsCount: number;
  totalDays: number;
  totalSpend: number;
  lastRentedAt: string;
}

export interface CustomerRentalAnalyticsSummary {
  period: AnalyticsPeriodFilter;
  totalBookings: number;
  completedRentals: number;
  cancelledBookings: number;
  totalRentalExpenses: number;
  averageRentalCost: number;
  totalRentalDays: number;
  totalDiscountsSaved: number;
  totalRefundedAmount: number;
  monthlyExpenses: MonthlyExpensePoint[];
  statusDistribution: BookingStatusDistributionPoint[];
  categoryUsage: VehicleCategoryUsagePoint[];
  frequentVehicles: FrequentVehicleSummary[];
  expenseRows: CustomerExpenseRow[];
}

export interface ComputeCustomerAnalyticsInput {
  customerId: string;
  bookings: Booking[];
  payments: PaymentTransaction[];
  period: AnalyticsPeriodFilter;
  referenceDate?: Date;
}

const STATUS_META: Record<BookingStatus, { label: string; color: string }> = {
  COMPLETED: { label: 'Completed', color: '#16A34A' },
  ACTIVE: { label: 'Active', color: '#2563EB' },
  CONFIRMED: { label: 'Confirmed', color: '#3B82F6' },
  READY_FOR_PICKUP: { label: 'Ready for Pickup', color: '#0EA5E9' },
  RETURN_PENDING: { label: 'Return Pending', color: '#F59E0B' },
  PENDING: { label: 'Pending', color: '#D97706' },
  CANCELLED: { label: 'Cancelled', color: '#DC2626' },
  REJECTED: { label: 'Rejected', color: '#64748B' },
  NO_SHOW: { label: 'No Show', color: '#475569' },
};

const CATEGORY_LABELS: Record<VehicleCategory, string> = {
  CAR: 'Hatchback / Sedan',
  SUV: 'SUV',
  LUXURY: 'Luxury',
  ELECTRIC: 'Electric',
  EV: 'Electric (EV)',
  BIKE: 'Bike',
  SCOOTER: 'Scooter',
  VAN: 'Van / MPV',
  COMMERCIAL: 'Commercial',
  PICKUP: 'Pickup',
};

function parseRecordDate(value?: string): Date | null {
  if (!value) return null;
  const parsed = parseISO(value);
  if (isValid(parsed)) return parsed;
  const fallback = new Date(value);
  return isValid(fallback) ? fallback : null;
}

function getRentalDays(booking: Booking): number {
  const pickup = parseRecordDate(booking.pickupDate);
  const ret = parseRecordDate(booking.returnDate);
  if (pickup && ret && ret.getTime() > pickup.getTime()) {
    const diffDays = Math.ceil((ret.getTime() - pickup.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays > 0) return diffDays;
  }
  if (booking.durationType === 'WEEKLY') return Math.max(1, booking.durationUnits * 7);
  if (booking.durationType === 'MONTHLY') return Math.max(1, booking.durationUnits * 30);
  if (booking.durationType === 'HOURLY') return Math.max(1, Math.ceil(booking.durationUnits / 24));
  return Math.max(1, booking.durationUnits || 1);
}

function getCutoffDate(anchor: Date, period: AnalyticsPeriodFilter): Date {
  if (period === 'MONTHLY') return subDays(anchor, 30);
  if (period === 'QUARTERLY') return subDays(anchor, 90);
  return subDays(anchor, 365);
}

function isExcludedFromExpense(status: BookingStatus): boolean {
  return status === 'CANCELLED' || status === 'REJECTED' || status === 'NO_SHOW';
}

export function computeCustomerRentalAnalytics({
  customerId,
  bookings,
  payments,
  period,
  referenceDate,
}: ComputeCustomerAnalyticsInput): CustomerRentalAnalyticsSummary {
  const ownedBookings = bookings.filter((b) => b.customerId === customerId);
  const ownedPayments = payments.filter(
    (p) => p.customerId === customerId && p.type !== 'OWNER_PAYOUT'
  );

  // Anchor to referenceDate (or max of now and latest seed record date so demo data stays active)
  let latestTimestamp = 0;
  for (const b of ownedBookings) {
    const dt = parseRecordDate(b.pickupDate) || parseRecordDate(b.createdAt);
    if (dt && dt.getTime() > latestTimestamp) latestTimestamp = dt.getTime();
  }
  for (const p of ownedPayments) {
    const dt = parseRecordDate(p.createdAt);
    if (dt && dt.getTime() > latestTimestamp) latestTimestamp = dt.getTime();
  }

  const now = new Date();
  const anchor =
    referenceDate ?? (latestTimestamp > now.getTime() ? new Date(latestTimestamp) : now);
  const cutoff = getCutoffDate(anchor, period);

  const filteredBookings = ownedBookings
    .filter((b) => {
      const dt = parseRecordDate(b.pickupDate) || parseRecordDate(b.createdAt);
      return dt ? dt.getTime() >= cutoff.getTime() : true;
    })
    .sort((a, b) => {
      const ta = (parseRecordDate(a.pickupDate) || parseRecordDate(a.createdAt))?.getTime() ?? 0;
      const tb = (parseRecordDate(b.pickupDate) || parseRecordDate(b.createdAt))?.getTime() ?? 0;
      return tb - ta;
    });

  const filteredPayments = ownedPayments.filter((p) => {
    const dt = parseRecordDate(p.createdAt);
    return dt ? dt.getTime() >= cutoff.getTime() : true;
  });

  const paymentsByBookingId = new Map<string, PaymentTransaction[]>();
  const paymentsByBookingRef = new Map<string, PaymentTransaction[]>();
  for (const p of ownedPayments) {
    if (p.bookingId) {
      const list = paymentsByBookingId.get(p.bookingId) || [];
      list.push(p);
      paymentsByBookingId.set(p.bookingId, list);
    }
    if (p.bookingRef) {
      const list = paymentsByBookingRef.get(p.bookingRef) || [];
      list.push(p);
      paymentsByBookingRef.set(p.bookingRef, list);
    }
  }

  let completedRentals = 0;
  let cancelledBookings = 0;
  let totalRentalExpenses = 0;
  let expenseBookingCount = 0;
  let totalRentalDays = 0;
  let totalDiscountsSaved = 0;
  let totalRefundedAmount = 0;

  const countedBookingIds = new Set<string>();
  const countedRefundTxIds = new Set<string>();
  const expenseRows: CustomerExpenseRow[] = [];

  const monthlyMap = new Map<string, MonthlyExpensePoint>();
  const statusCounts = new Map<BookingStatus, number>();
  const categoryMap = new Map<VehicleCategory, VehicleCategoryUsagePoint>();
  const vehicleMap = new Map<string, FrequentVehicleSummary>();

  for (const b of filteredBookings) {
    countedBookingIds.add(b.id);
    statusCounts.set(b.status, (statusCounts.get(b.status) || 0) + 1);

    if (b.status === 'COMPLETED') completedRentals += 1;
    if (b.status === 'CANCELLED') cancelledBookings += 1;

    const linkedMap = new Map<string, PaymentTransaction>();
    for (const tx of paymentsByBookingId.get(b.id) || []) linkedMap.set(tx.id, tx);
    for (const tx of paymentsByBookingRef.get(b.referenceCode) || []) linkedMap.set(tx.id, tx);
    const linkedPayments = Array.from(linkedMap.values());

    // Refund calculation: use explicit refund transactions first, else booking refund metadata
    let bookingRefund = 0;
    const explicitRefundTxs = linkedPayments.filter(
      (tx) => tx.type === 'REFUND' || tx.status === 'REFUNDED'
    );
    if (explicitRefundTxs.length > 0) {
      for (const tx of explicitRefundTxs) {
        countedRefundTxIds.add(tx.id);
        bookingRefund += tx.refundAmount && tx.refundAmount > 0 ? tx.refundAmount : tx.amount;
      }
    } else if (
      b.paymentStatus === 'REFUNDED' ||
      (b.status === 'CANCELLED' && (b.refundAmount ?? 0) > 0)
    ) {
      bookingRefund = b.refundAmount ?? b.totalAmount;
    }

    totalRefundedAmount += bookingRefund;

    const rentalDays = getRentalDays(b);
    const excluded = isExcludedFromExpense(b.status);

    // Rental expense calculation from booking + non-refund successful rental/late-fee payments
    const paidRentalTxs = linkedPayments.filter(
      (tx) =>
        (tx.type === 'RENTAL_PAYMENT' || tx.type === 'LATE_FEE') &&
        tx.status === 'SUCCESS'
    );
    const paidAmount = paidRentalTxs.reduce((sum, tx) => sum + tx.amount, 0);

    const netExpense = excluded
      ? Math.max(0, b.cancellationFeeAmount ?? 0)
      : paidAmount > 0
        ? Math.max(b.totalAmount, paidAmount)
        : b.totalAmount;

    const discountApplied = excluded ? 0 : b.discountAmount || 0;

    if (!excluded) {
      totalRentalExpenses += netExpense;
      expenseBookingCount += 1;
      totalRentalDays += rentalDays;
      totalDiscountsSaved += discountApplied;

      const existingVehicle = vehicleMap.get(b.vehicleId);
      if (existingVehicle) {
        existingVehicle.rentalsCount += 1;
        existingVehicle.totalDays += rentalDays;
        existingVehicle.totalSpend += netExpense;
        if (b.pickupDate > existingVehicle.lastRentedAt) {
          existingVehicle.lastRentedAt = b.pickupDate;
        }
      } else {
        vehicleMap.set(b.vehicleId, {
          vehicleId: b.vehicleId,
          vehicleName: b.vehicleName,
          vehicleCategory: b.vehicleCategory,
          vehicleRegistration: b.vehicleRegistration,
          rentalsCount: 1,
          totalDays: rentalDays,
          totalSpend: netExpense,
          lastRentedAt: b.pickupDate,
        });
      }
    }

    // Category usage aggregates bookings & days across period (spend counts netExpense)
    const catPoint = categoryMap.get(b.vehicleCategory) || {
      category: b.vehicleCategory,
      label: CATEGORY_LABELS[b.vehicleCategory] || b.vehicleCategory,
      bookingsCount: 0,
      rentalDays: 0,
      expense: 0,
    };
    catPoint.bookingsCount += 1;
    if (!excluded) {
      catPoint.rentalDays += rentalDays;
      catPoint.expense += netExpense;
    }
    categoryMap.set(b.vehicleCategory, catPoint);

    // Monthly series bucketed by pickupDate / createdAt
    const dt = parseRecordDate(b.pickupDate) || parseRecordDate(b.createdAt) || anchor;
    const monthKey = format(dt, 'yyyy-MM');
    const monthLabel = format(dt, 'MMM yyyy');
    const monthPoint = monthlyMap.get(monthKey) || {
      monthKey,
      monthLabel,
      expense: 0,
      discounts: 0,
      refunds: 0,
      bookingsCount: 0,
    };
    monthPoint.bookingsCount += 1;
    monthPoint.expense += netExpense;
    monthPoint.discounts += discountApplied;
    monthPoint.refunds += bookingRefund;
    monthlyMap.set(monthKey, monthPoint);

    const baseAndExtras =
      (b.baseAmount || 0) +
      (b.addonsAmount || 0) +
      (b.insuranceAmount || 0) +
      (b.lateFeeAmount || 0) +
      (b.damageChargeAmount || 0);

    expenseRows.push({
      id: b.id,
      referenceCode: b.referenceCode,
      vehicleId: b.vehicleId,
      vehicleName: b.vehicleName,
      vehicleCategory: b.vehicleCategory,
      vehicleRegistration: b.vehicleRegistration,
      pickupDate: b.pickupDate,
      returnDate: b.returnDate,
      rentalDays,
      status: b.status,
      paymentStatus: b.paymentStatus,
      baseAndExtras,
      discountAmount: b.discountAmount || 0,
      taxAmount: b.taxAmount || 0,
      grossAmount: b.totalAmount,
      refundedAmount: bookingRefund,
      netExpense,
      couponCode: b.couponCode,
    });
  }

  // Include standalone refund transactions not tied to a booking already in filteredBookings
  for (const tx of filteredPayments) {
    if (countedRefundTxIds.has(tx.id)) continue;
    if (tx.bookingId && countedBookingIds.has(tx.bookingId)) continue;
    if (tx.type === 'REFUND' || tx.status === 'REFUNDED') {
      const amount = tx.refundAmount && tx.refundAmount > 0 ? tx.refundAmount : tx.amount;
      totalRefundedAmount += amount;
      const dt = parseRecordDate(tx.createdAt) || anchor;
      const monthKey = format(dt, 'yyyy-MM');
      const monthLabel = format(dt, 'MMM yyyy');
      const monthPoint = monthlyMap.get(monthKey) || {
        monthKey,
        monthLabel,
        expense: 0,
        discounts: 0,
        refunds: 0,
        bookingsCount: 0,
      };
      monthPoint.refunds += amount;
      monthlyMap.set(monthKey, monthPoint);
    }
  }

  const averageRentalCost =
    expenseBookingCount > 0 ? Math.round(totalRentalExpenses / expenseBookingCount) : 0;

  const monthlyExpenses = Array.from(monthlyMap.values()).sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey)
  );

  const statusDistribution = (Object.keys(STATUS_META) as BookingStatus[])
    .map((status) => ({
      status,
      label: STATUS_META[status].label,
      count: statusCounts.get(status) || 0,
      color: STATUS_META[status].color,
    }))
    .filter((item) => item.count > 0);

  const categoryUsage = Array.from(categoryMap.values()).sort(
    (a, b) => b.bookingsCount - a.bookingsCount || b.expense - a.expense
  );

  const frequentVehicles = Array.from(vehicleMap.values())
    .sort(
      (a, b) =>
        b.rentalsCount - a.rentalsCount ||
        b.totalSpend - a.totalSpend ||
        b.totalDays - a.totalDays
    )
    .slice(0, 5);

  return {
    period,
    totalBookings: filteredBookings.length,
    completedRentals,
    cancelledBookings,
    totalRentalExpenses,
    averageRentalCost,
    totalRentalDays,
    totalDiscountsSaved,
    totalRefundedAmount,
    monthlyExpenses,
    statusDistribution,
    categoryUsage,
    frequentVehicles,
    expenseRows,
  };
}

export function buildCustomerExpenseCsvRows(
  rows: CustomerExpenseRow[]
): Array<Record<string, string | number>> {
  return rows.map((row) => ({
    BookingReference: row.referenceCode,
    Vehicle: row.vehicleName,
    Category: row.vehicleCategory,
    Registration: row.vehicleRegistration,
    PickupDate: formatDate(row.pickupDate),
    ReturnDate: formatDate(row.returnDate),
    RentalDays: row.rentalDays,
    BookingStatus: row.status,
    PaymentStatus: row.paymentStatus,
    BaseAndExtrasINR: row.baseAndExtras,
    DiscountINR: row.discountAmount,
    TaxINR: row.taxAmount,
    GrossAmountINR: row.grossAmount,
    RefundedAmountINR: row.refundedAmount,
    NetExpenseINR: row.netExpense,
    NetExpenseFormatted: formatINR(row.netExpense),
    CouponCode: row.couponCode || '—',
  }));
}
