import { describe, it, expect, beforeEach, vi } from 'vitest';
import { addDays, addHours, formatISO } from 'date-fns';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { CustomerBookingsPage } from '../dashboards/customer/CustomerBookingsPage';
import { bookingService } from '../services/bookingService';
import {
  calculateCancellationBreakdown,
  isCustomerBookingCancellable,
} from '../utils/cancellationPolicy';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import type { Booking } from '../types/domain';

function makeBooking(overrides: Partial<Booking> = {}): Booking {
  const base = useMockRepository.getState().bookings[0];
  return {
    ...base,
    id: `bkg-${Math.random().toString(36).slice(2, 8)}`,
    referenceCode: `DS-2026-${Math.floor(1000 + Math.random() * 8999)}`,
    customerId: 'cust-01',
    customerName: 'Aarav Sharma',
    status: 'PENDING',
    paymentStatus: 'PAID',
    totalAmount: 10000,
    pickupDate: formatISO(addDays(new Date(), 4)),
    returnDate: formatISO(addDays(new Date(), 6)),
    createdAt: formatISO(new Date()),
    ...overrides,
  };
}

describe('Customer Booking Cancellation & Cancellation Policy', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('computes 0% fee (>24h), 20% fee (<=24h), and blocks ineligible booking statuses', () => {
    const now = new Date('2026-12-20T10:00:00.000Z');
    const freeBooking = makeBooking({
      status: 'CONFIRMED',
      pickupDate: '2026-12-22T12:00:00.000Z',
      totalAmount: 10000,
    });
    const freeRes = calculateCancellationBreakdown(freeBooking, now);
    expect(freeRes.eligible).toBe(true);
    expect(freeRes.feePercent).toBe(0);
    expect(freeRes.cancellationFee).toBe(0);
    expect(freeRes.estimatedRefund).toBe(10000);

    const lateBooking = makeBooking({
      status: 'PENDING',
      pickupDate: '2026-12-20T20:00:00.000Z', // 10 hours away
      totalAmount: 10000,
    });
    const lateRes = calculateCancellationBreakdown(lateBooking, now);
    expect(lateRes.eligible).toBe(true);
    expect(lateRes.feePercent).toBe(20);
    expect(lateRes.cancellationFee).toBe(2000);
    expect(lateRes.estimatedRefund).toBe(8000);

    expect(isCustomerBookingCancellable(makeBooking({ status: 'ACTIVE' }))).toBe(false);
    expect(isCustomerBookingCancellable(makeBooking({ status: 'COMPLETED' }))).toBe(false);
    expect(isCustomerBookingCancellable(makeBooking({ status: 'CANCELLED' }))).toBe(false);
    expect(isCustomerBookingCancellable(makeBooking({ status: 'READY_FOR_PICKUP' }))).toBe(false);
  });

  it('updates booking, releases reserved vehicle, emits notification, and prevents duplicate or unauthorized cancellation', async () => {
    useMockRepository.setState((state) => ({
      vehicles: state.vehicles.map((v) => (v.id === 'veh-001' ? { ...v, status: 'RESERVED' } : v)),
      bookings: [
        makeBooking({
          id: 'bkg-cancel-1',
          referenceCode: 'DS-2026-7711',
          vehicleId: 'veh-001',
          status: 'CONFIRMED',
          paymentStatus: 'PAID',
          totalAmount: 10000,
          pickupDate: formatISO(addDays(new Date(), 3)),
        }),
        makeBooking({
          id: 'bkg-active-1',
          referenceCode: 'DS-2026-7712',
          vehicleId: 'veh-002',
          status: 'ACTIVE',
        }),
        makeBooking({
          id: 'bkg-other-1',
          referenceCode: 'DS-2026-7713',
          customerId: 'cust-99',
          status: 'PENDING',
        }),
        ...state.bookings,
      ],
    }));

    const initialNotifs = useMockRepository.getState().notifications.length;

    // Unauthorized customer blocked
    const unauth = await bookingService.cancelBooking({
      bookingId: 'bkg-other-1',
      customerId: 'cust-01',
      actor: 'Aarav Sharma',
      reason: 'Change of travel plans',
    });
    expect(unauth.ok).toBe(false);
    expect(unauth.error).toMatch(/not authorized/i);

    // Active booking blocked
    const activeRes = await bookingService.cancelBooking({
      bookingId: 'bkg-active-1',
      customerId: 'cust-01',
      actor: 'Aarav Sharma',
      reason: 'Change of travel plans',
    });
    expect(activeRes.ok).toBe(false);
    expect(activeRes.error).toMatch(/pending or confirmed/i);

    // Eligible CONFIRMED booking cancelled cleanly
    const res = await bookingService.cancelBooking({
      bookingId: 'bkg-cancel-1',
      customerId: 'cust-01',
      actor: 'Aarav Sharma',
      reason: 'Schedule or date conflict',
      remarks: 'Flight rescheduled',
    });
    expect(res.ok).toBe(true);
    expect(res.booking?.status).toBe('CANCELLED');
    expect(res.booking?.paymentStatus).toBe('REFUNDED');
    expect(res.booking?.cancellationReason).toBe('Schedule or date conflict');
    expect(res.booking?.cancellationRemarks).toBe('Flight rescheduled');
    expect(res.booking?.cancelledAt).toBeTruthy();
    expect(res.booking?.refundAmount).toBe(10000);

    // Reserved vehicle released to AVAILABLE + notification created
    const stateAfter = useMockRepository.getState();
    expect(stateAfter.vehicles.find((v) => v.id === 'veh-001')?.status).toBe('AVAILABLE');
    expect(stateAfter.notifications).toHaveLength(initialNotifs + 1);
    expect(stateAfter.notifications[0].title).toBe('Booking Cancelled');

    // Duplicate cancellation blocked
    const dup = await bookingService.cancelBooking({
      bookingId: 'bkg-cancel-1',
      customerId: 'cust-01',
      actor: 'Aarav Sharma',
      reason: 'Change of travel plans',
    });
    expect(dup.ok).toBe(false);
    expect(dup.error).toMatch(/already been cancelled/i);
  });

  it('shows Cancel Booking only on PENDING/CONFIRMED cards, validates reason, displays policy & refund, and updates status badges', async () => {
    const user = userEvent.setup();

    useMockRepository.setState({
      bookings: [
        makeBooking({
          id: 'bkg-ui-pending',
          referenceCode: 'DS-2026-8801',
          vehicleId: 'veh-001',
          vehicleName: 'Mahindra XUV700 AX7L',
          status: 'PENDING',
          paymentStatus: 'PAID',
          totalAmount: 10000,
          pickupDate: formatISO(addHours(new Date(), 10)), // within 24h -> 20% fee
          returnDate: formatISO(addDays(new Date(), 2)),
          createdAt: '2026-12-27T10:00:00.000Z',
        }),
        makeBooking({
          id: 'bkg-ui-active',
          referenceCode: 'DS-2026-8802',
          vehicleId: 'veh-002',
          vehicleName: 'Hyundai Creta SX',
          status: 'ACTIVE',
          paymentStatus: 'PAID',
          totalAmount: 7500,
          createdAt: '2026-12-26T10:00:00.000Z',
        }),
        makeBooking({
          id: 'bkg-ui-completed',
          referenceCode: 'DS-2026-8803',
          vehicleId: 'veh-003',
          vehicleName: 'Royal Enfield Meteor 350',
          vehicleCategory: 'BIKE',
          status: 'COMPLETED',
          paymentStatus: 'PAID',
          totalAmount: 2400,
          createdAt: '2026-12-25T10:00:00.000Z',
        }),
      ],
    });

    render(
      <MemoryRouter>
        <CustomerBookingsPage />
      </MemoryRouter>
    );

    const pendingCard = await screen.findByTestId('booking-card-DS-2026-8801');
    const activeCard = screen.getByTestId('booking-card-DS-2026-8802');
    const completedCard = screen.getByTestId('booking-card-DS-2026-8803');

    // Only PENDING/CONFIRMED cards have Cancel Booking button
    expect(within(pendingCard).getByRole('button', { name: /cancel booking/i })).toBeInTheDocument();
    expect(within(activeCard).queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
    expect(within(completedCard).queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();

    // Open cancellation modal
    await user.click(within(pendingCard).getByRole('button', { name: /cancel booking/i }));
    const modal = await screen.findByTestId('booking-cancellation-modal');
    expect(within(modal).getByText(/drivesphere cancellation & refund policy/i)).toBeInTheDocument();
    expect(within(modal).getByTestId('cancellation-fee')).toHaveTextContent('₹2,000');
    expect(within(modal).getByTestId('cancellation-refund')).toHaveTextContent('₹8,000');

    // Require reason before submission
    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));
    expect(await within(modal).findByRole('alert')).toHaveTextContent(/select a cancellation reason/i);

    await user.selectOptions(within(modal).getByLabelText(/cancellation reason/i), 'Change of travel plans');
    await user.type(within(modal).getByLabelText(/cancellation remarks/i), 'Trip postponed');
    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(screen.queryByTestId('booking-cancellation-modal')).not.toBeInTheDocument();
    });

    // Card shows CANCELLED booking status and separate REFUNDED status + recorded reason
    const updatedCard = screen.getByTestId('booking-card-DS-2026-8801');
    expect(within(updatedCard).getByTestId('booking-status-DS-2026-8801')).toHaveTextContent('CANCELLED');
    expect(within(updatedCard).getByTestId('payment-status-DS-2026-8801')).toHaveTextContent('REFUNDED');
    expect(within(updatedCard).getByText(/change of travel plans/i)).toBeInTheDocument();
    expect(within(updatedCard).queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
  });
});
