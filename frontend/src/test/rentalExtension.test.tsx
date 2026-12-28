import { describe, it, expect, beforeEach, vi } from 'vitest';
import { addDays, addHours, format, startOfDay } from 'date-fns';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { CustomerBookingsPage } from '../dashboards/customer/CustomerBookingsPage';
import { BookingScheduleWaitlistPage } from '../dashboards/booking/BookingManagerPages';
import { OwnerBookingsPage } from '../dashboards/owner/OwnerPages';
import {
  bookingService,
  isCustomerBookingExtendable,
} from '../services/bookingService';
import { calculateExtensionCharges } from '../utils/bookingCalculator';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import type { Booking } from '../types/domain';

function makeActiveBooking(overrides: Partial<Booking> = {}): Booking {
  const base = useMockRepository.getState().bookings[0];
  const today = startOfDay(new Date());
  return {
    ...base,
    id: `bkg-${Math.random().toString(36).slice(2, 8)}`,
    referenceCode: `DS-2026-${Math.floor(1000 + Math.random() * 8999)}`,
    customerId: 'cust-01',
    customerName: 'Aarav Sharma',
    vehicleId: 'veh-001',
    ownerId: useMockRepository.getState().owners[0].id,
    status: 'ACTIVE',
    paymentStatus: 'PAID',
    extensionStatus: 'NONE',
    extensionRequestedTo: undefined,
    extensionRequest: undefined,
    extensionHistory: [],
    totalAmount: 10000,
    pickupDate: `${format(addDays(today, 1), 'yyyy-MM-dd')}T09:00:00.000Z`,
    returnDate: `${format(addDays(today, 3), 'yyyy-MM-dd')}T09:00:00.000Z`,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('Rental Extension Request & Additional Charge Calculation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('validates extension duration and calculates additional charges and revised total using pricing utility', () => {
    const vehicle = useMockRepository.getState().vehicles.find((v) => v.id === 'veh-001')!;
    const activeBooking = makeActiveBooking();

    const tooShort = calculateExtensionCharges(
      activeBooking,
      vehicle,
      addHours(new Date(activeBooking.returnDate), 1).toISOString()
    );
    expect(tooShort.valid).toBe(false);

    const validExt = calculateExtensionCharges(
      activeBooking,
      vehicle,
      addDays(new Date(activeBooking.returnDate), 2).toISOString()
    );
    expect(validExt.valid).toBe(true);
    expect(validExt.additionalHours).toBe(48);
    expect(validExt.additionalDurationLabel).toContain('2 days');
    expect(validExt.originalAmount).toBe(10000);
    expect(validExt.additionalAmount).toBeGreaterThan(0);
    expect(validExt.revisedTotal).toBe(10000 + validExt.additionalAmount);

    expect(isCustomerBookingExtendable(activeBooking)).toBe(true);
    expect(isCustomerBookingExtendable(makeActiveBooking({ status: 'CONFIRMED' }))).toBe(false);
    expect(isCustomerBookingExtendable(makeActiveBooking({ status: 'COMPLETED' }))).toBe(false);
    expect(isCustomerBookingExtendable(makeActiveBooking({ extensionStatus: 'PENDING' }))).toBe(false);
  });

  it('prevents reservation/maintenance conflicts, blocks duplicate requests, preserves original return date until approval, and revalidates on approve', async () => {
    const today = startOfDay(new Date());
    const origReturn = `${format(addDays(today, 3), 'yyyy-MM-dd')}T09:00:00.000Z`;

    const activeBooking = makeActiveBooking({
      id: 'bkg-ext-1',
      referenceCode: 'DS-2026-6101',
      returnDate: origReturn,
      totalAmount: 10000,
    });

    useMockRepository.setState((state) => ({
      bookings: [
        activeBooking,
        makeActiveBooking({
          id: 'bkg-upcoming-conflict',
          referenceCode: 'DS-2026-6102',
          customerId: 'cust-02',
          status: 'CONFIRMED',
          pickupDate: `${format(addDays(today, 8), 'yyyy-MM-dd')}T09:00:00.000Z`,
          returnDate: `${format(addDays(today, 10), 'yyyy-MM-dd')}T09:00:00.000Z`,
        }),
      ],
      maintenance: [
        {
          ...state.maintenance[0],
          id: 'mnt-ext-conflict',
          vehicleId: 'veh-001',
          status: 'SCHEDULED',
          scheduledDate: format(addDays(today, 6), 'yyyy-MM-dd'),
        },
      ],
    }));

    // Conflict with upcoming booking rejected
    const bookingConflict = await bookingService.requestExtension({
      bookingId: 'bkg-ext-1',
      customerId: 'cust-01',
      actor: 'Aarav Sharma',
      newReturnDate: `${format(addDays(today, 9), 'yyyy-MM-dd')}T09:00:00.000Z`,
      reason: 'Extra highway stop',
    });
    expect(bookingConflict.ok).toBe(false);
    expect(bookingConflict.error).toMatch(/conflict/i);

    // Conflict with maintenance schedule rejected
    const maintConflict = await bookingService.requestExtension({
      bookingId: 'bkg-ext-1',
      customerId: 'cust-01',
      actor: 'Aarav Sharma',
      newReturnDate: `${format(addDays(today, 7), 'yyyy-MM-dd')}T09:00:00.000Z`,
      reason: 'Extra days',
    });
    expect(maintConflict.ok).toBe(false);
    expect(maintConflict.error).toMatch(/maintenance/i);

    // Valid extension request -> PENDING, preserves original returnDate & totalAmount
    const req1 = await bookingService.requestExtension({
      bookingId: 'bkg-ext-1',
      customerId: 'cust-01',
      actor: 'Aarav Sharma',
      newReturnDate: `${format(addDays(today, 5), 'yyyy-MM-dd')}T09:00:00.000Z`,
      reason: 'Work meeting extended',
    });
    expect(req1.ok).toBe(true);
    expect(req1.booking?.extensionStatus).toBe('PENDING');
    expect(req1.booking?.returnDate).toBe(origReturn);
    expect(req1.booking?.totalAmount).toBe(10000);
    expect(req1.booking?.extensionHistory).toHaveLength(1);

    // Duplicate pending request prevented
    const dup = await bookingService.requestExtension({
      bookingId: 'bkg-ext-1',
      customerId: 'cust-01',
      actor: 'Aarav Sharma',
      newReturnDate: `${format(addDays(today, 6), 'yyyy-MM-dd')}T09:00:00.000Z`,
      reason: 'Another try',
    });
    expect(dup.ok).toBe(false);
    expect(dup.error).toMatch(/already pending/i);

    // Reject preserves returnDate & records REJECTED history
    const rej = await bookingService.resolveExtension('bkg-ext-1', false, 'Owner');
    expect(rej.ok).toBe(true);
    expect(rej.booking?.extensionStatus).toBe('REJECTED');
    expect(rej.booking?.returnDate).toBe(origReturn);
    expect(rej.booking?.extensionHistory?.[0].status).toBe('REJECTED');

    // Request again & approve -> revalidates & updates returnDate and totalAmount
    const req2 = await bookingService.requestExtension({
      bookingId: 'bkg-ext-1',
      customerId: 'cust-01',
      actor: 'Aarav Sharma',
      newReturnDate: `${format(addDays(today, 5), 'yyyy-MM-dd')}T09:00:00.000Z`,
      reason: 'Confirmed client extension',
    });
    expect(req2.ok).toBe(true);
    expect(req2.booking?.extensionHistory).toHaveLength(2);

    const app = await bookingService.resolveExtension('bkg-ext-1', true, 'Booking Manager');
    expect(app.ok).toBe(true);
    expect(app.booking?.extensionStatus).toBe('APPROVED');
    expect(app.booking?.returnDate).toBe(`${format(addDays(today, 5), 'yyyy-MM-dd')}T09:00:00.000Z`);
    expect(app.booking?.totalAmount).toBeGreaterThan(10000);
    expect(app.booking?.extensionHistory?.[0].status).toBe('APPROVED');
  });

  it('shows Extend Rental only on ACTIVE bookings and synchronizes PENDING requests with Owner & Booking Manager dashboards', async () => {
    const user = userEvent.setup();
    const today = startOfDay(new Date());
    const active = makeActiveBooking({
      id: 'bkg-ui-ext',
      referenceCode: 'DS-2026-6200',
      returnDate: `${format(addDays(today, 4), 'yyyy-MM-dd')}T09:00:00.000Z`,
    });
    const completed = makeActiveBooking({
      id: 'bkg-ui-done',
      referenceCode: 'DS-2026-6201',
      status: 'COMPLETED',
    });

    useMockRepository.setState({
      bookings: [active, completed],
    });

    render(
      <MemoryRouter>
        <CustomerBookingsPage />
      </MemoryRouter>
    );

    const activeCard = await screen.findByTestId('booking-card-DS-2026-6200');
    const completedCard = screen.getByTestId('booking-card-DS-2026-6201');
    expect(within(activeCard).getByRole('button', { name: /extend rental/i })).toBeInTheDocument();
    expect(within(completedCard).queryByRole('button', { name: /extend rental/i })).not.toBeInTheDocument();

    await user.click(within(activeCard).getByRole('button', { name: /extend rental/i }));
    const modal = await screen.findByTestId('booking-extension-modal');
    const extendedDateInput = `${format(addDays(today, 6), 'yyyy-MM-dd')}T09:00`;
    fireEvent.change(within(modal).getByLabelText(/new return date and time/i), {
      target: { value: extendedDateInput },
    });

    expect(await within(modal).findByTestId('extension-charge-breakdown')).toBeInTheDocument();
    expect(within(modal).getByTestId('extension-original-amount')).toHaveTextContent('₹10,000');

    await user.type(within(modal).getByLabelText(/extension reason/i), 'Outstation conference');
    await user.click(screen.getByRole('button', { name: /submit extension request/i }));

    await waitFor(() => {
      expect(screen.queryByTestId('booking-extension-modal')).not.toBeInTheDocument();
    });

    const banner = await screen.findByTestId('extension-banner-DS-2026-6200');
    expect(banner).toHaveTextContent('PENDING');
    expect(within(activeCard).queryByRole('button', { name: /extend rental/i })).not.toBeInTheDocument();

    // Booking Manager & Owner dashboards both see the pending extension; Owner approves it
    const { unmount } = render(
      <MemoryRouter>
        <BookingScheduleWaitlistPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/pending extensions \(1\)/i)).toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter>
        <OwnerBookingsPage />
      </MemoryRouter>
    );
    const ownerExtCard = await screen.findByTestId('owner-pending-extensions');
    expect(ownerExtCard).toHaveTextContent('DS-2026-6200');
    await user.click(within(ownerExtCard).getByRole('button', { name: /approve extension/i }));

    expect(useMockRepository.getState().bookings[0].extensionStatus).toBe('APPROVED');
  });
});
