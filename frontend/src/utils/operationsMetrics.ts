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

export type PickupScheduleFilter = 'ALL' | 'TODAY' | 'UPCOMING';

export interface PickupScheduleGroup {
  dateKey: string;
  dateLabel: string;
  isToday: boolean;
  bookings: Booking[];
}

function getLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function groupPickupsByDate(
  bookings: Booking[],
  filter: PickupScheduleFilter = 'ALL',
  referenceDate: Date = new Date()
): PickupScheduleGroup[] {
  const endOfToday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    23,
    59,
    59,
    999
  ).getTime();

  const eligible = bookings
    .filter((b) => PICKUP_ELIGIBLE_STATUSES.includes(b.status))
    .filter((b) => {
      const time = new Date(b.pickupDate).getTime();
      if (Number.isNaN(time)) return false;
      if (filter === 'TODAY') return isSameLocalDay(b.pickupDate, referenceDate);
      if (filter === 'UPCOMING') return time > endOfToday;
      return true;
    })
    .sort((a, b) => new Date(a.pickupDate).getTime() - new Date(b.pickupDate).getTime());

  const groupsMap = new Map<string, PickupScheduleGroup>();

  for (const booking of eligible) {
    const parsed = new Date(booking.pickupDate);
    const key = getLocalDateKey(parsed);
    const isToday = isSameLocalDay(booking.pickupDate, referenceDate);
    if (!groupsMap.has(key)) {
      const formatted = parsed.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      groupsMap.set(key, {
        dateKey: key,
        dateLabel: isToday ? `Today — ${formatted}` : formatted,
        isToday,
        bookings: [],
      });
    }
    groupsMap.get(key)!.bookings.push(booking);
  }

  return Array.from(groupsMap.values());
}
