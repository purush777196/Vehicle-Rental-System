import type { Booking, BookingStatus } from '../types/domain';

export const PICKUP_ELIGIBLE_STATUSES: readonly BookingStatus[] = ['CONFIRMED', 'READY_FOR_PICKUP'];
export const RETURN_ELIGIBLE_STATUSES: readonly BookingStatus[] = ['ACTIVE', 'RETURN_PENDING'];

export interface OperationsOverviewMetrics {
  todaysPickups: Booking[];
  todaysReturns: Booking[];
  overdueReturns: Booking[];
  upcomingHandoversCount: number;
  returnPendingCount: number;
}

function isSameLocalDay(isoDate: string, referenceDate: Date): boolean {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }
  return (
    parsed.getFullYear() === referenceDate.getFullYear() &&
    parsed.getMonth() === referenceDate.getMonth() &&
    parsed.getDate() === referenceDate.getDate()
  );
}

export function isOverdueReturn(booking: Booking, referenceDate: Date = new Date()): boolean {
  if (!RETURN_ELIGIBLE_STATUSES.includes(booking.status)) {
    return false;
  }
  const returnTime = new Date(booking.returnDate).getTime();
  if (Number.isNaN(returnTime)) {
    return false;
  }
  return returnTime < referenceDate.getTime();
}

export function computeOperationsOverviewMetrics(
  bookings: Booking[],
  referenceDate: Date = new Date()
): OperationsOverviewMetrics {
  const pickupQueue = bookings.filter((b) => PICKUP_ELIGIBLE_STATUSES.includes(b.status));
  const returnQueue = bookings.filter((b) => RETURN_ELIGIBLE_STATUSES.includes(b.status));

  const todaysPickups = pickupQueue.filter((b) => isSameLocalDay(b.pickupDate, referenceDate));
  const todaysReturns = returnQueue.filter((b) => isSameLocalDay(b.returnDate, referenceDate));
  const overdueReturns = returnQueue.filter((b) => isOverdueReturn(b, referenceDate));

  return {
    todaysPickups,
    todaysReturns,
    overdueReturns,
    upcomingHandoversCount: pickupQueue.filter((b) => b.status === 'CONFIRMED').length,
    returnPendingCount: bookings.filter((b) => b.status === 'RETURN_PENDING').length,
  };
}
