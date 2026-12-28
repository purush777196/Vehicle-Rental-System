import { describe, it, expect, beforeEach, vi } from 'vitest';
import { addDays, format, startOfDay, subDays } from 'date-fns';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { CustomerBookingsPage } from '../dashboards/customer/CustomerBookingsPage';
import { BookingScheduleWaitlistPage } from '../dashboards/booking/BookingManagerPages';
import {
  bookingService,
  isCustomerBookingReschedulable,
} from '../services/bookingService';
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
    vehicleId: 'veh-001',
    status: 'CONFIRMED',
    paymentStatus: 'PAID',
    baseAmount: 9000,
    addonsAmount: 500,
    insuranceAmount: 700,
    discountAmount: 0,
    taxAmount: 1836,
    totalAmount: 12036,
    pickupDate: `${format(addDays(startOfDay(new Date()), 5), 'yyyy-MM-dd')}T09:00:00.000Z`,
    returnDate: `${format(addDays(startOfDay(new Date()), 7), 'yyyy-MM-dd')}T09:00:00.000Z`,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('Booking Rescheduling & Rental Date Modification', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('allows rescheduling only for future PENDING or CONFIRMED bookings without pending requests', () => {
    expect(isCustomerBookingReschedulable(makeBooking({ status: 'PENDING' }))).toBe(true);
    expect(isCustomerBookingReschedulable(makeBooking({ status: 'CONFIRMED' }))).toBe(true);
    expect(isCustomerBookingReschedulable(makeBooking({ status: 'ACTIVE' }))).toBe(false);
    expect(isCustomerBookingReschedulable(makeBooking({ status: 'COMPLETED' }))).toBe(false);
    expect(isCustomerBookingReschedulable(makeBooking({ status: 'CANCELLED' }))).toBe(false);
    expect(
      isCustomerBookingReschedulable(
        makeBooking({
          status: 'CONFIRMED',
          pickupDate: subDays(new Date(), 1).toISOString(),
        })
      )
    ).toBe(false);
  });

  it('preserves original dates until approval, revalidates availability on approval, and handles rejection cleanly', async () => {
    const today = startOfDay(new Date());
    const origPickup = `${format(addDays(today, 5), 'yyyy-MM-dd')}T09:00:00.000Z`;
    const origReturn = `${format(addDays(today, 7), 'yyyy-MM-dd')}T09:00:00.000Z`;
    const reqPickup = `${format(addDays(today, 10), 'yyyy-MM-dd')}T09:00:00.000Z`;
    const reqReturn = `${format(addDays(today, 13), 'yyyy-MM-dd')}T09:00:00.000Z`;

    useMockRepository.setState({
      bookings: [
        makeBooking({
          id: 'bkg-rsch-1',
          referenceCode: 'DS-2026-9001',
          pickupDate: origPickup,
          returnDate: origReturn,
          totalAmount: 10000,
        }),
        makeBooking({
          id: 'bkg-conflict-1',
          referenceCode: 'DS-2026-9002',
          customerId: 'cust-02',
          status: 'CONFIRMED',
          pickupDate: `${format(addDays(today, 18), 'yyyy-MM-dd')}T09:00:00.000Z`,
          returnDate: `${format(addDays(today, 20), 'yyyy-MM-dd')}T09:00:00.000Z`,
        }),
      ],
    });

    // Reject overlap with another reservation
    const overlapRes = await bookingService.requestReschedule({
      bookingId: 'bkg-rsch-1',
      customerId: 'cust-01',
      actor: 'Aarav Sharma',
      newPickupDate: `${format(addDays(today, 18), 'yyyy-MM-dd')}T10:00:00.000Z`,
      newReturnDate: `${format(addDays(today, 20), 'yyyy-MM-dd')}T10:00:00.000Z`,
      reason: 'Date change',
    });
    expect(overlapRes.ok).toBe(false);
    expect(overlapRes.error).toMatch(/overlap/i);

    // Valid reschedule request -> PENDING, original dates & amount preserved
    const pendingRes = await bookingService.requestReschedule({
      bookingId: 'bkg-rsch-1',
      customerId: 'cust-01',
      actor: 'Aarav Sharma',
      newPickupDate: reqPickup,
      newReturnDate: reqReturn,
      reason: 'Extended family trip',
    });
    expect(pendingRes.ok).toBe(true);
    expect(pendingRes.booking?.pickupDate).toBe(origPickup);
    expect(pendingRes.booking?.returnDate).toBe(origReturn);
    expect(pendingRes.booking?.totalAmount).toBe(10000);
    expect(pendingRes.booking?.rescheduleRequest?.status).toBe('PENDING');
    expect(pendingRes.booking?.rescheduleHistory).toHaveLength(1);

    // Reject request -> preserves original dates and records REJECTED in history
    const rejectRes = await bookingService.resolveReschedule(
      'bkg-rsch-1',
      false,
      'Booking Manager',
      'Fleet maintenance scheduled'
    );
    expect(rejectRes.ok).toBe(true);
    expect(rejectRes.booking?.pickupDate).toBe(origPickup);
    expect(rejectRes.booking?.rescheduleRequest?.status).toBe('REJECTED');
    expect(rejectRes.booking?.rescheduleHistory?.[0].status).toBe('REJECTED');

    // Submit second request (4 days), simulate late conflict before approval -> approval blocks!
    const secondReq = await bookingService.requestReschedule({
      bookingId: 'bkg-rsch-1',
      customerId: 'cust-01',
      actor: 'Aarav Sharma',
      newPickupDate: `${format(addDays(today, 22), 'yyyy-MM-dd')}T09:00:00.000Z`,
      newReturnDate: `${format(addDays(today, 26), 'yyyy-MM-dd')}T09:00:00.000Z`,
      reason: 'Reschedule to next week',
    });
    expect(secondReq.ok).toBe(true);
    expect(secondReq.booking?.rescheduleHistory).toHaveLength(2);

    // Inject late conflicting booking on days 22-24 before manager approves
    useMockRepository.setState((state) => ({
      bookings: [
        ...state.bookings,
        makeBooking({
          id: 'bkg-late-conflict',
          referenceCode: 'DS-2026-9099',
          customerId: 'cust-03',
          status: 'CONFIRMED',
          pickupDate: `${format(addDays(today, 22), 'yyyy-MM-dd')}T10:00:00.000Z`,
          returnDate: `${format(addDays(today, 23), 'yyyy-MM-dd')}T18:00:00.000Z`,
        }),
      ],
    }));

    const blockedApproval = await bookingService.resolveReschedule('bkg-rsch-1', true, 'Booking Manager');
    expect(blockedApproval.ok).toBe(false);
    expect(blockedApproval.error).toMatch(/conflicts/i);

    // Remove conflict and approve -> applies revised dates & recalculated price
    useMockRepository.setState((state) => ({
      bookings: state.bookings.filter((b) => b.id !== 'bkg-late-conflict'),
    }));
    const approvedRes = await bookingService.resolveReschedule('bkg-rsch-1', true, 'Booking Manager');
    expect(approvedRes.ok).toBe(true);
    expect(approvedRes.booking?.rescheduleRequest?.status).toBe('APPROVED');
    expect(approvedRes.booking?.pickupDate).toBe(
      `${format(addDays(today, 22), 'yyyy-MM-dd')}T09:00:00.000Z`
    );
    expect(approvedRes.booking?.returnDate).toBe(
      `${format(addDays(today, 26), 'yyyy-MM-dd')}T09:00:00.000Z`
    );
    expect(approvedRes.booking?.totalAmount).toBe(
      secondReq.booking?.rescheduleRequest?.revisedTotalAmount
    );
    expect(approvedRes.booking?.totalAmount).toBeGreaterThan(10000);
  });

  it('supports Customer Reschedule modal with price diff and synchronizes PENDING requests to Booking Manager dashboard', async () => {
    const user = userEvent.setup();
    const today = startOfDay(new Date());
    const origPickup = `${format(addDays(today, 6), 'yyyy-MM-dd')}T09:00`;
    const origReturn = `${format(addDays(today, 8), 'yyyy-MM-dd')}T09:00`;
    const newPickup = `${format(addDays(today, 12), 'yyyy-MM-dd')}T09:00`;
    const newReturn = `${format(addDays(today, 15), 'yyyy-MM-dd')}T09:00`;

    useMockRepository.setState({
      bookings: [
        makeBooking({
          id: 'bkg-ui-rsch',
          referenceCode: 'DS-2026-9100',
          pickupDate: new Date(origPickup).toISOString(),
          returnDate: new Date(origReturn).toISOString(),
          status: 'CONFIRMED',
          totalAmount: 10000,
        }),
      ],
    });

    render(
      <MemoryRouter>
        <CustomerBookingsPage />
      </MemoryRouter>
    );

    const card = await screen.findByTestId('booking-card-DS-2026-9100');
    await user.click(within(card).getByRole('button', { name: /reschedule booking/i }));

    const modal = await screen.findByTestId('booking-reschedule-modal');
    fireEvent.change(within(modal).getByLabelText(/new pickup date and time/i), {
      target: { value: newPickup },
    });
    fireEvent.change(within(modal).getByLabelText(/new return date and time/i), {
      target: { value: newReturn },
    });

    expect(await within(modal).findByTestId('reschedule-price-diff')).toBeInTheDocument();
    expect(within(modal).getByTestId('reschedule-original-price')).toHaveTextContent('₹10,000');

    await user.type(within(modal).getByLabelText(/rescheduling reason/i), 'Flight arrival moved');
    await user.click(screen.getByRole('button', { name: /submit reschedule request/i }));

    await waitFor(() => {
      expect(screen.queryByTestId('booking-reschedule-modal')).not.toBeInTheDocument();
    });

    const banner = await screen.findByTestId('reschedule-banner-DS-2026-9100');
    expect(banner).toHaveTextContent('PENDING');

    // Booking Manager dashboard reflects the pending reschedule and can approve it
    render(
      <MemoryRouter>
        <BookingScheduleWaitlistPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/pending reschedules \(1\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^approve$/i }));
    expect(useMockRepository.getState().bookings[0].rescheduleRequest?.status).toBe('APPROVED');
  });
});
