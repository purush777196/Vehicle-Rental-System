import { isValid, parseISO } from 'date-fns';
import type { Booking, BookingStatus, BookingStatusEvent } from '../types/domain';

export type LifecycleStageState = 'completed' | 'current' | 'upcoming' | 'terminated' | 'skipped';

export interface LifecycleStageItem {
  key: string;
  label: string;
  description: string;
  state: LifecycleStageState;
  timestamp?: string;
  actor?: string;
}

export interface BookingCountdownInfo {
  pickupLabel?: string;
  returnLabel?: string;
  isOverdue: boolean;
  overdueLabel?: string;
}

function formatRemainingDuration(ms: number): string {
  const totalMinutes = Math.max(1, Math.floor(Math.abs(ms) / 60000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function computeBookingCountdowns(
  booking: Pick<Booking, 'status' | 'pickupDate' | 'returnDate'>,
  now: Date = new Date()
): BookingCountdownInfo {
  const nowMs = now.getTime();
  const pickup = parseISO(booking.pickupDate);
  const ret = parseISO(booking.returnDate);

  let pickupLabel: string | undefined;
  let returnLabel: string | undefined;
  let isOverdue = false;
  let overdueLabel: string | undefined;

  if (['PENDING', 'CONFIRMED', 'READY_FOR_PICKUP'].includes(booking.status) && isValid(pickup)) {
    const diff = pickup.getTime() - nowMs;
    pickupLabel =
      diff > 0
        ? `Pickup in ${formatRemainingDuration(diff)}`
        : `Scheduled pickup passed ${formatRemainingDuration(diff)} ago`;
  }

  if (['ACTIVE', 'RETURN_PENDING'].includes(booking.status) && isValid(ret)) {
    const diff = ret.getTime() - nowMs;
    if (diff >= 0) {
      returnLabel = `Return due in ${formatRemainingDuration(diff)}`;
    } else {
      isOverdue = true;
      overdueLabel = `Overdue by ${formatRemainingDuration(diff)}`;
    }
  }

  return {
    pickupLabel,
    returnLabel,
    isOverdue,
    overdueLabel,
  };
}

function findEventForStatus(
  events: BookingStatusEvent[],
  status: BookingStatus
): BookingStatusEvent | undefined {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    if (events[i].status === status) return events[i];
  }
  return undefined;
}

const FORWARD_ORDER: Record<BookingStatus, number> = {
  PENDING: 0,
  CONFIRMED: 1,
  READY_FOR_PICKUP: 2,
  ACTIVE: 3,
  RETURN_PENDING: 4,
  COMPLETED: 5,
  CANCELLED: -1,
  REJECTED: -1,
  NO_SHOW: -1,
};

export function buildBookingLifecycleStages(
  booking: Booking,
  events: BookingStatusEvent[] = booking.timeline
): LifecycleStageItem[] {
  const isTerminated = ['CANCELLED', 'REJECTED', 'NO_SHOW'].includes(booking.status);
  const currentRank = FORWARD_ORDER[booking.status] ?? 0;

  const pendingEv = findEventForStatus(events, 'PENDING');
  const confirmedEv = findEventForStatus(events, 'CONFIRMED');
  const readyEv = findEventForStatus(events, 'READY_FOR_PICKUP');
  const activeEv = findEventForStatus(events, 'ACTIVE');
  const returnPendingEv = findEventForStatus(events, 'RETURN_PENDING');
  const completedEv = findEventForStatus(events, 'COMPLETED');

  // Highest recorded rank for terminated bookings (do not fabricate unreached steps)
  const highestRecordedRank = events.reduce((max, ev) => {
    const r = FORWARD_ORDER[ev.status] ?? -1;
    return r > max ? r : max;
  }, 0);

  const stageState = (rank: number, hasActualEvent: boolean): LifecycleStageState => {
    if (isTerminated) {
      if (hasActualEvent || rank <= highestRecordedRank) return 'completed';
      return 'skipped';
    }
    if (rank < currentRank) return 'completed';
    if (rank === currentRank) return 'current';
    return 'upcoming';
  };

  const paymentDone = booking.paymentStatus === 'PAID' || booking.paymentStatus === 'REFUNDED';
  const paymentState: LifecycleStageState = paymentDone
    ? 'completed'
    : isTerminated
      ? 'skipped'
      : currentRank >= 1
        ? 'current'
        : 'upcoming';

  const stages: LifecycleStageItem[] = [
    {
      key: 'requested',
      label: 'Booking Requested',
      description: pendingEv?.note || 'Reservation submitted and awaiting review.',
      state: stageState(0, Boolean(pendingEv)),
      timestamp: pendingEv?.timestamp || booking.createdAt || undefined,
      actor: pendingEv?.actor || booking.customerName,
    },
    {
      key: 'confirmed',
      label: 'Booking Confirmed',
      description: confirmedEv?.note || 'Approved by owner or booking manager.',
      state: stageState(1, Boolean(confirmedEv)),
      timestamp: confirmedEv?.timestamp,
      actor: confirmedEv?.actor,
    },
    {
      key: 'payment',
      label:
        booking.paymentStatus === 'REFUNDED'
          ? 'Payment Completed (Refunded)'
          : 'Payment Completed',
      description: paymentDone
        ? `Payment status: ${booking.paymentStatus}`
        : `Payment status: ${booking.paymentStatus}`,
      state: paymentState,
      // Do not fabricate a separate payment timestamp if not recorded
      timestamp: undefined,
    },
    {
      key: 'ready_for_pickup',
      label: 'Ready for Pickup',
      description: readyEv?.note || 'Vehicle inspected and handover OTP ready.',
      state: stageState(2, Boolean(readyEv)),
      timestamp: readyEv?.timestamp,
      actor: readyEv?.actor,
    },
    {
      key: 'picked_up',
      label: 'Vehicle Picked Up',
      description: activeEv
        ? 'Handover OTP verified and keys released.'
        : 'Awaiting pickup handover.',
      state: isTerminated
        ? activeEv
          ? 'completed'
          : 'skipped'
        : currentRank >= 3
          ? 'completed'
          : 'upcoming',
      timestamp: activeEv?.timestamp,
      actor: activeEv?.actor,
    },
    {
      key: 'active',
      label: 'Rental Active',
      description: activeEv?.note || 'Trip is currently in progress.',
      state: stageState(3, Boolean(activeEv)),
      timestamp: activeEv?.timestamp,
      actor: activeEv?.actor,
    },
    {
      key: 'return_pending',
      label: 'Return Pending',
      description: returnPendingEv?.note || 'Vehicle approaching return and check-in.',
      state: stageState(4, Boolean(returnPendingEv)),
      timestamp: returnPendingEv?.timestamp,
      actor: returnPendingEv?.actor,
    },
    {
      key: 'returned',
      label: 'Vehicle Returned',
      description: completedEv
        ? 'Post-trip odometer and condition inspection logged.'
        : 'Awaiting vehicle return check-in.',
      state: isTerminated
        ? completedEv
          ? 'completed'
          : 'skipped'
        : currentRank >= 5
          ? 'completed'
          : 'upcoming',
      timestamp: completedEv?.timestamp,
      actor: completedEv?.actor,
    },
    {
      key: 'completed',
      label: 'Booking Completed',
      description: completedEv?.note || 'Rental settled and deposit released.',
      state: stageState(5, Boolean(completedEv)),
      timestamp: completedEv?.timestamp,
      actor: completedEv?.actor,
    },
  ];

  if (isTerminated) {
    const termEv = findEventForStatus(events, booking.status);
    const termLabel =
      booking.status === 'CANCELLED'
        ? 'Booking Cancelled'
        : booking.status === 'REJECTED'
          ? 'Booking Rejected'
          : 'Customer No-Show';
    stages.push({
      key: booking.status.toLowerCase(),
      label: termLabel,
      description:
        termEv?.note ||
        booking.cancellationReason ||
        `Reservation ended with status ${booking.status}.`,
      state: 'terminated',
      timestamp: termEv?.timestamp || booking.cancelledAt,
      actor: termEv?.actor,
    });
  }

  return stages;
}
