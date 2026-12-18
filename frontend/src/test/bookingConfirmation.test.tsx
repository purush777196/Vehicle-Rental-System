import { describe, it, expect, beforeEach, vi } from 'vitest';
import { addDays, format, startOfDay } from 'date-fns';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { bookingService, generateUniqueBookingReference } from '../services/bookingService';
import { buildBookingSummaryText } from '../utils/bookingSummary';
import { CustomerBookingWizardPage } from '../dashboards/customer/CustomerBookingWizardPage';
import { BookingConfirmationCard } from '../components/common/BookingConfirmationCard';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';

const RouteEcho: React.FC = () => {
  const location = useLocation();
  return <div data-testid="route-echo">{location.pathname}</div>;
};

describe('Booking Confirmation & Unique Reference Generation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('generates collision-free unique booking references matching DS-YYYY-NNNN', () => {
    const existing = new Set<string>();
    for (let i = 0; i < 40; i += 1) {
      const code = generateUniqueBookingReference(existing);
      expect(code).toMatch(/^DS-\d{4}-\d{4}$/);
      expect(existing.has(code)).toBe(false);
      existing.add(code);
    }
  });

  it('enforces PENDING status, updates customer stats, dispatches notification, and blocks duplicate submissions', async () => {
    const stateBefore = useMockRepository.getState();
    const initialBookings = stateBefore.bookings.length;
    const initialCust = stateBefore.customers.find((c) => c.id === 'cust-01');
    const initialNotifCount = stateBefore.notifications.length;

    const today = startOfDay(new Date());
    const pickupIso = new Date(`${format(addDays(today, 30), 'yyyy-MM-dd')}T09:00`).toISOString();
    const returnIso = new Date(`${format(addDays(today, 32), 'yyyy-MM-dd')}T09:00`).toISOString();

    const payload = {
      id: 'bkg-unique-test-1',
      referenceCode: stateBefore.bookings[0].referenceCode, // force collision to verify deduplication
      vehicleId: 'veh-001',
      vehicleName: 'Mahindra XUV700 AX7L',
      vehicleCategory: 'SUV' as const,
      vehicleRegistration: 'KA01MX7001',
      customerId: 'cust-01',
      customerName: 'Aarav Sharma',
      customerPhone: '+91 97220 00000',
      ownerId: 'own-01',
      branchId: 'br-blr',
      pickupLocation: 'Indiranagar Hub, Bengaluru',
      returnLocation: 'Indiranagar Hub, Bengaluru',
      pickupDate: pickupIso,
      returnDate: returnIso,
      durationType: 'DAILY' as const,
      durationUnits: 2,
      status: 'CONFIRMED' as const, // attempted override should be forced to PENDING
      paymentStatus: 'PAID' as const,
      addons: ['gps'],
      addonQuantities: { gps: 1 },
      insurancePlan: 'STANDARD' as const,
      baseAmount: 9000,
      addonsAmount: 500,
      insuranceAmount: 700,
      discountAmount: 0,
      taxAmount: 1836,
      securityDeposit: 5000,
      lateFeeAmount: 0,
      damageChargeAmount: 0,
      totalAmount: 12036,
      createdAt: new Date().toISOString(),
      otpCode: '4321',
      timeline: [],
    };

    const first = await bookingService.createBooking(payload);
    expect(first.ok).toBe(true);
    expect(first.booking?.status).toBe('PENDING');
    expect(first.booking?.referenceCode).not.toBe(stateBefore.bookings[0].referenceCode);
    expect(first.booking?.referenceCode).toMatch(/^DS-\d{4}-\d{4}$/);

    const stateAfter = useMockRepository.getState();
    expect(stateAfter.bookings).toHaveLength(initialBookings + 1);
    expect(stateAfter.notifications).toHaveLength(initialNotifCount + 1);
    expect(stateAfter.customers.find((c) => c.id === 'cust-01')?.totalBookings).toBe(
      (initialCust?.totalBookings || 0) + 1
    );

    const dup = await bookingService.createBooking({
      ...payload,
      id: 'bkg-unique-test-2',
    });
    expect(dup.ok).toBe(false);
    expect(dup.error).toMatch(/duplicate booking/i);
  });

  it('displays animated confirmation icon, copyable reference, separate statuses, print/download, and navigation buttons', async () => {
    const user = userEvent.setup();
    const today = startOfDay(new Date());
    const pDate = `${format(addDays(today, 34), 'yyyy-MM-dd')}T09:00`;
    const rDate = `${format(addDays(today, 36), 'yyyy-MM-dd')}T09:00`;

    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });
    const printMock = vi.spyOn(window, 'print').mockImplementation(() => {});
    const createObjectUrlMock = vi.fn(() => 'blob:mock-summary-url');
    const revokeObjectUrlMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectUrlMock,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeObjectUrlMock,
      configurable: true,
      writable: true,
    });

    render(
      <MemoryRouter
        initialEntries={[
          `/customer/book?vehicleId=veh-001&pickup=${encodeURIComponent(pDate)}&return=${encodeURIComponent(rDate)}`,
        ]}
      >
        <Routes>
          <Route path="/customer/book" element={<CustomerBookingWizardPage />} />
          <Route path="/customer/bookings" element={<RouteEcho />} />
          <Route path="/customer" element={<RouteEcho />} />
        </Routes>
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /^continue$/i }));
    await waitFor(() => {
      expect(screen.getByTestId('wizard-duration')).toHaveTextContent('2 days');
    });
    await user.click(screen.getByRole('button', { name: /^continue$/i }));
    await user.click(screen.getByRole('button', { name: /^continue$/i }));
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: /confirm & submit booking/i }));

    const confirmScreen = await screen.findByTestId('booking-confirmation-screen');
    expect(confirmScreen).toBeInTheDocument();
    expect(screen.getByTestId('animated-confirmation-icon')).toBeInTheDocument();

    const refCode = screen.getByTestId('booking-reference-code').textContent || '';
    expect(refCode).toMatch(/^DS-\d{4}-\d{4}$/);

    // Separate Booking Status (PENDING) and Payment Status (PAID) + Timestamp
    expect(screen.getByTestId('confirmation-booking-status')).toHaveTextContent('PENDING');
    expect(screen.getByTestId('confirmation-payment-status')).toHaveTextContent('PAID');
    expect(screen.getByTestId('booking-created-at').textContent?.trim().length).toBeGreaterThan(5);
    expect(screen.getByTestId('confirmation-duration')).toHaveTextContent('2 days');

    // Copy reference button
    await user.click(screen.getByRole('button', { name: /^copy$/i }));
    expect(writeTextMock).toHaveBeenCalledWith(refCode);
    expect(await screen.findByRole('button', { name: /copied/i })).toBeInTheDocument();

    // Print & Download Booking Summary
    await user.click(screen.getByRole('button', { name: /print summary/i }));
    expect(printMock).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /download booking summary/i }));
    expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlMock).toHaveBeenCalledWith('blob:mock-summary-url');

    // Build summary text verification
    const created = useMockRepository.getState().bookings[0];
    const summaryText = buildBookingSummaryText({
      booking: created,
      customerEmail: 'aarav.sharma@example.in',
      durationLabel: '2 days (48 hrs)',
    });
    expect(summaryText).toContain(refCode);
    expect(summaryText).toContain('Booking Status    : PENDING');
    expect(summaryText).toContain('Payment Status    : PAID');
    expect(summaryText).toContain('Offline GPS & Dashcam');

    // Back to Dashboard button
    await user.click(screen.getByRole('button', { name: /back to dashboard/i }));
    expect(await screen.findByTestId('route-echo')).toHaveTextContent('/customer');
  });

  it('navigates to View My Bookings from confirmation card', async () => {
    const user = userEvent.setup();
    const booking = useMockRepository.getState().bookings[0];
    const onViewBookings = vi.fn();
    const onBackToDashboard = vi.fn();

    render(
      <BookingConfirmationCard
        booking={{ ...booking, status: 'PENDING', paymentStatus: 'PAID' }}
        durationLabel="2 days (48 hrs)"
        customerEmail="aarav.sharma@example.in"
        onViewBookings={onViewBookings}
        onBackToDashboard={onBackToDashboard}
      />
    );

    await user.click(screen.getByRole('button', { name: /view my bookings/i }));
    expect(onViewBookings).toHaveBeenCalledTimes(1);
  });
});
