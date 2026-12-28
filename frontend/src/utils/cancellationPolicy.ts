import { differenceInMinutes, isValid, parseISO } from 'date-fns';
import type { Booking, BookingStatus } from '../types/domain';

export const CANCELLABLE_CUSTOMER_STATUSES: BookingStatus[] = ['PENDING', 'CONFIRMED'];

export const CANCELLATION_REASONS: string[] = [
  'Change of travel plans',
  'Schedule or date conflict',
  'Booked wrong vehicle or category',
  'Found an alternative transport option',
  'Personal or medical emergency',
  'Other',
];

export const CANCELLATION_POLICY_RULES = [
  {
    id: 'free',
    title: 'Free Cancellation (>24 hrs before pickup)',
    description: '100% refund of rental charges when cancelled more than 24 hours before scheduled pickup.',
    feePercent: 0,
  },
  {
    id: 'late',
    title: 'Late Cancellation (within 24 hrs)',
    description: '20% cancellation fee applies when cancelled within 24 hours of scheduled pickup.',
    feePercent: 20,
  },
  {
    id: 'noshow',
    title: 'No-Show (>2 hrs past pickup window)',
    description: '50% of booking fee is retained if the customer fails to arrive within the 2-hour pickup window.',
    feePercent: 50,
  },
] as const;

export interface CancellationBreakdown {
  eligible: boolean;
  ineligibilityReason?: string;
  tierTitle: string;
  policySummary: string;
  hoursUntilPickup: number;
  feePercent: number;
  paidAmount: number;
  cancellationFee: number;
  estimatedRefund: number;
}

export function isCustomerBookingCancellable(booking: Pick<Booking, 'status'>): boolean {
  return CANCELLABLE_CUSTOMER_STATUSES.includes(booking.status);
}

export function calculateCancellationBreakdown(
  booking: Booking,
  now: Date = new Date()
): CancellationBreakdown {
  if (!isCustomerBookingCancellable(booking)) {
    return {
      eligible: false,
      ineligibilityReason: `Bookings with status ${booking.status} cannot be cancelled by the customer. Only PENDING or CONFIRMED bookings are eligible.`,
      tierTitle: 'Not Eligible',
      policySummary: 'Active, completed, or already cancelled bookings cannot be cancelled.',
      hoursUntilPickup: 0,
      feePercent: 0,
      paidAmount: 0,
      cancellationFee: 0,
      estimatedRefund: 0,
    };
  }

  const pickup = parseISO(booking.pickupDate);
  const hoursUntilPickup = isValid(pickup)
    ? Math.round((differenceInMinutes(pickup, now) / 60) * 10) / 10
    : 48;

  let rule: (typeof CANCELLATION_POLICY_RULES)[number] = CANCELLATION_POLICY_RULES[0];
  if (hoursUntilPickup < -2) {
    rule = CANCELLATION_POLICY_RULES[2];
  } else if (hoursUntilPickup <= 24) {
    rule = CANCELLATION_POLICY_RULES[1];
  }

  const totalCharge = Math.max(0, Math.round(booking.totalAmount));
  const paidAmount = booking.paymentStatus === 'PAID' ? totalCharge : 0;
  const cancellationFee = Math.round((totalCharge * rule.feePercent) / 100);
  const estimatedRefund =
    booking.paymentStatus === 'PAID' ? Math.max(0, paidAmount - cancellationFee) : 0;

  return {
    eligible: true,
    tierTitle: rule.title,
    policySummary: rule.description,
    hoursUntilPickup,
    feePercent: rule.feePercent,
    paidAmount,
    cancellationFee,
    estimatedRefund,
  };
}
