import { describe, it, expect, beforeEach, vi } from 'vitest';
import { addDays, subHours } from 'date-fns';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { CustomerBookingsPage } from '../dashboards/customer/CustomerBookingsPage';
import { OwnerBookingsPage } from '../dashboards/owner/OwnerPages';
import { BookingTrackingModal } from '../components/common/BookingTrackingModal';
import { bookingService } from '../services/bookingService';
import {
  buildBookingLifecycleStages,
  computeBookingCountdowns,
} from '../utils/bookingTimeline';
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
    ownerId: useMockRepository.getState().owners[0].id,
    status: 'CONFIRMED',
    paymentStatus: 'PAID',
    pickupDate: addDays(new Date(), 2).toISOString(),
    returnDate: addDays(new Date(), 4).toISOString(),
    createdAt: '2026-12-20T08:00:00.000Z',
    timeline: [
      {
        status: 'PENDING',
        timestamp: '2026-12-20T08:00:00.000Z',
        actor: 'Aarav Sharma',
        note: 'Booking requested',
      },
      {
        status: 'CONFIRMED',
        timestamp: '2026-12-20T09:00:00.000Z',
        actor: 'Booking Manager',
        note: 'Approved for pickup',
      },
    ],
    ...overrides,
  };
}

describe('Booking Status Tracking & Rental Lifecycle Timeline', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('builds complete lifecycle stages without fabricating unreached timestamps and handles cancelled/rejected/no-show states', () => {
    const confirmed = makeBooking({ status: 'CONFIRMED' });
    const stages = buildBookingLifecycleStages(confirmed);

    expect(stages.map((s) => s.key)).toEqual([
      'requested',
      'confirmed',
      'payment',
      'ready_for_pickup',
      'picked_up',
      'active',
      'return_pending',
      'returned',
      'completed',
    ]);

    expect(stages.find((s) => s.key === 'requested')?.state).toBe('completed');
    expect(stages.find((s) => s.key === 'confirmed')?.state).toBe('current');
    expect(stages.find((s) => s.key === 'confirmed')?.timestamp).toBe('2026-12-20T09:00:00.000Z');
    expect(stages.find((s) => s.key === 'payment')?.state).toBe('completed');
    expect(stages.find((s) => s.key === 'active')?.state).toBe('upcoming');
    expect(stages.find((s) => s.key === 'active')?.timestamp).toBeUndefined();
    expect(stages.find((s) => s.key === 'completed')?.timestamp).toBeUndefined();

    // Cancelled after PENDING never fabricates CONFIRMED/ACTIVE/COMPLETED timestamps
    const cancelled = makeBooking({
      status: 'CANCELLED',
      cancelledAt: '2026-12-20T11:00:00.000Z',
      cancellationReason: 'Change of plans',
      timeline: [
        {
          status: 'PENDING',
          timestamp: '2026-12-20T08:00:00.000Z',
          actor: 'Aarav Sharma',
          note: 'Booking requested',
        },
        {
          status: 'CANCELLED',
          timestamp: '2026-12-20T11:00:00.000Z',
          actor: 'Aarav Sharma',
          note: 'Cancelled by customer',
        },
      ],
    });
    const cancelledStages = buildBookingLifecycleStages(cancelled);
    expect(cancelledStages.find((s) => s.key === 'cancelled')?.state).toBe('terminated');
    expect(cancelledStages.find((s) => s.key === 'confirmed')?.state).toBe('skipped');
    expect(cancelledStages.find((s) => s.key === 'confirmed')?.timestamp).toBeUndefined();

    const rejected = makeBooking({ status: 'REJECTED' });
    expect(buildBookingLifecycleStages(rejected).find((s) => s.key === 'rejected')?.state).toBe(
      'terminated'
    );

    const noShow = makeBooking({ status: 'NO_SHOW' });
    expect(buildBookingLifecycleStages(noShow).find((s) => s.key === 'no_show')?.state).toBe(
      'terminated'
    );
  });

  it('computes pickup countdown, return countdown, and overdue rental alerts', () => {
    const now = new Date('2026-12-28T10:00:00.000Z');
    const upcoming = computeBookingCountdowns(
      {
        status: 'CONFIRMED',
        pickupDate: '2026-12-30T10:00:00.000Z',
        returnDate: '2027-01-01T10:00:00.000Z',
      },
      now
    );
    expect(upcoming.pickupLabel).toContain('Pickup in 2d');
    expect(upcoming.isOverdue).toBe(false);

    const overdue = computeBookingCountdowns(
      {
        status: 'ACTIVE',
        pickupDate: '2026-12-25T10:00:00.000Z',
        returnDate: '2026-12-28T06:00:00.000Z',
      },
      now
    );
    expect(overdue.isOverdue).toBe(true);
    expect(overdue.overdueLabel).toContain('Overdue by 4h');
  });

  it('enforces ownership checks on timeline queries and supports loading, error retry, empty state, and refresh', async () => {
    const user = userEvent.setup();
    useMockRepository.setState({
      bookings: [
        makeBooking({ id: 'bkg-own-1', customerId: 'cust-01' }),
        makeBooking({ id: 'bkg-other-99', customerId: 'cust-99' }),
      ],
    });

    await expect(
      bookingService.getBookingTimeline('bkg-other-99', { customerId: 'cust-01', role: 'CUSTOMER' })
    ).rejects.toThrow(/not authorized/i);

    const missing = await bookingService.getBookingTimeline('bkg-does-not-exist');
    expect(missing.booking).toBeNull();
    expect(missing.events).toEqual([]);

    const timelineSpy = vi
      .spyOn(bookingService, 'getBookingTimeline')
      .mockRejectedValueOnce(new Error('Timeline endpoint unreachable'))
      .mockResolvedValueOnce({ booking: null, events: [] });

    render(<BookingTrackingModal bookingId="bkg-own-1" onClose={() => {}} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Timeline endpoint unreachable');
    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByTestId('timeline-empty')).toBeInTheDocument();
    expect(timelineSpy).toHaveBeenCalledTimes(2);
  });

  it('tracks booking lifecycle from My Bookings with overdue alert, request updates, status refresh, and Owner sync', async () => {
    const user = userEvent.setup();
    const overdueBooking = makeBooking({
      id: 'bkg-track-1',
      referenceCode: 'DS-2026-5501',
      status: 'ACTIVE',
      pickupDate: subHours(new Date(), 50).toISOString(),
      returnDate: subHours(new Date(), 3).toISOString(),
      extensionRequest: {
        id: 'ext-1',
        originalReturnDate: subHours(new Date(), 3).toISOString(),
        requestedReturnDate: addDays(new Date(), 1).toISOString(),
        additionalHours: 24,
        additionalDurationLabel: '1 day (24 hrs)',
        originalTotalAmount: 9000,
        additionalAmount: 4500,
        revisedTotalAmount: 13500,
        reason: 'Traffic delay',
        status: 'PENDING',
        requestedAt: new Date().toISOString(),
      },
      extensionHistory: [
        {
          id: 'ext-1',
          originalReturnDate: subHours(new Date(), 3).toISOString(),
          requestedReturnDate: addDays(new Date(), 1).toISOString(),
          additionalHours: 24,
          additionalDurationLabel: '1 day (24 hrs)',
          originalTotalAmount: 9000,
          additionalAmount: 4500,
          revisedTotalAmount: 13500,
          reason: 'Traffic delay',
          status: 'PENDING',
          requestedAt: new Date().toISOString(),
        },
      ],
    });

    useMockRepository.setState({ bookings: [overdueBooking] });

    render(
      <MemoryRouter>
        <CustomerBookingsPage />
      </MemoryRouter>
    );

    const card = await screen.findByTestId('booking-card-DS-2026-5501');
    await user.click(within(card).getByRole('button', { name: /track booking/i }));

    const trackingModal = await screen.findByTestId('booking-tracking-modal');
    expect(within(trackingModal).getByTestId('booking-overdue-alert')).toHaveTextContent(/overdue/i);
    expect(within(trackingModal).getByTestId('timeline-change-requests')).toHaveTextContent('Traffic delay');
    expect(within(trackingModal).getByTestId('lifecycle-stage-active')).toHaveAttribute(
      'data-stage-state',
      'current'
    );

    // Simulate Booking Manager transitioning status to COMPLETED and refreshing timeline
    useMockRepository
      .getState()
      .transitionBookingStatus('bkg-track-1', 'COMPLETED', 'Booking Manager', 'Vehicle returned and checked in');

    await user.click(screen.getByRole('button', { name: /refresh status/i }));
    await waitFor(() => {
      expect(within(trackingModal).getByTestId('lifecycle-stage-completed')).toHaveAttribute(
        'data-stage-state',
        'current'
      );
    });

    // Owner dashboard also exposes Track action synced to the same timeline
    render(
      <MemoryRouter>
        <OwnerBookingsPage />
      </MemoryRouter>
    );
    await user.click(screen.getAllByRole('button', { name: /^track$/i })[0]);
    expect(await screen.findAllByTestId('booking-tracking-modal')).toHaveLength(2);
  });
});
