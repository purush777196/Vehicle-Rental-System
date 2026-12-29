import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { computeOperationsOverviewMetrics, groupPickupsByDate, isOverdueReturn } from '../utils/operationsMetrics';
import { OperationsOverviewPage, OperationsPickupsPage } from '../dashboards/operations/OperationsPages';
import { useMockRepository } from '../mocks/mockRepository';
import type { Booking } from '../types/domain';

function makeBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 'bkg-1',
    referenceCode: 'DS-1001',
    vehicleId: 'veh-1',
    vehicleName: 'Hyundai Creta',
    vehicleCategory: 'SUV',
    vehicleRegistration: 'KA01AB1234',
    customerId: 'cust-1',
    customerName: 'Aarav Sharma',
    customerPhone: '9876543210',
    ownerId: 'own-1',
    branchId: 'br-1',
    pickupLocation: 'Indiranagar Hub',
    returnLocation: 'Indiranagar Hub',
    pickupDate: '2026-12-28T10:00:00.000Z',
    returnDate: '2026-12-30T10:00:00.000Z',
    durationType: 'DAILY',
    durationUnits: 2,
    status: 'CONFIRMED',
    paymentStatus: 'PAID',
    addons: [],
    insurancePlan: 'BASIC',
    baseAmount: 4000,
    addonsAmount: 0,
    insuranceAmount: 300,
    discountAmount: 0,
    taxAmount: 774,
    securityDeposit: 5000,
    lateFeeAmount: 0,
    damageChargeAmount: 0,
    totalAmount: 5074,
    createdAt: '2026-12-27T10:00:00.000Z',
    otpCode: '4829',
    timeline: [],
    ...overrides,
  };
}

describe('operationsMetrics', () => {
  const refDate = new Date('2026-12-28T12:00:00.000Z');

  it('counts only today pickups with CONFIRMED or READY_FOR_PICKUP status', () => {
    const bookings: Booking[] = [
      makeBooking({ id: '1', status: 'CONFIRMED', pickupDate: '2026-12-28T09:00:00.000Z' }),
      makeBooking({ id: '2', status: 'READY_FOR_PICKUP', pickupDate: '2026-12-28T14:00:00.000Z' }),
      makeBooking({ id: '3', status: 'CONFIRMED', pickupDate: '2026-12-29T09:00:00.000Z' }),
      makeBooking({ id: '4', status: 'CANCELLED', pickupDate: '2026-12-28T09:00:00.000Z' }),
    ];

    const metrics = computeOperationsOverviewMetrics(bookings, refDate);
    expect(metrics.todaysPickups).toHaveLength(2);
    expect(metrics.upcomingHandoversCount).toBe(2);
  });

  it('counts only today returns with ACTIVE or RETURN_PENDING status', () => {
    const bookings: Booking[] = [
      makeBooking({ id: '1', status: 'ACTIVE', returnDate: '2026-12-28T16:00:00.000Z' }),
      makeBooking({ id: '2', status: 'RETURN_PENDING', returnDate: '2026-12-28T18:00:00.000Z' }),
      makeBooking({ id: '3', status: 'ACTIVE', returnDate: '2026-12-29T16:00:00.000Z' }),
      makeBooking({ id: '4', status: 'COMPLETED', returnDate: '2026-12-28T16:00:00.000Z' }),
    ];

    const metrics = computeOperationsOverviewMetrics(bookings, refDate);
    expect(metrics.todaysReturns).toHaveLength(2);
  });

  it('identifies overdue returns using returnDate and eligible statuses', () => {
    const overdueActive = makeBooking({ id: '1', status: 'ACTIVE', returnDate: '2026-12-28T11:00:00.000Z' });
    const overduePending = makeBooking({ id: '2', status: 'RETURN_PENDING', returnDate: '2026-12-27T11:00:00.000Z' });
    const futurePending = makeBooking({ id: '3', status: 'RETURN_PENDING', returnDate: '2026-12-29T11:00:00.000Z' });
    const pastCompleted = makeBooking({ id: '4', status: 'COMPLETED', returnDate: '2026-12-27T11:00:00.000Z' });

    expect(isOverdueReturn(overdueActive, refDate)).toBe(true);
    expect(isOverdueReturn(overduePending, refDate)).toBe(true);
    expect(isOverdueReturn(futurePending, refDate)).toBe(false);
    expect(isOverdueReturn(pastCompleted, refDate)).toBe(false);

    const metrics = computeOperationsOverviewMetrics(
      [overdueActive, overduePending, futurePending, pastCompleted],
      refDate
    );
    expect(metrics.overdueReturns).toHaveLength(2);
    expect(metrics.returnPendingCount).toBe(2);
  });
});

describe('OperationsOverviewPage', () => {
  beforeEach(() => {
    useMockRepository.setState({ bookings: [], inspections: [] });
  });

  it('renders empty states when there are no pickups or returns', () => {
    render(
      <MemoryRouter>
        <OperationsOverviewPage />
      </MemoryRouter>
    );

    expect(screen.getByText('No confirmed or ready pickups in the queue.')).toBeInTheDocument();
    expect(screen.getByText('No active or pending returns at the moment.')).toBeInTheDocument();
    expect(screen.getByText('Return Pending')).toBeInTheDocument();
  });

  it('does not expose OTP codes in the pickup queue', () => {
    useMockRepository.setState({
      bookings: [makeBooking({ otpCode: '9988' })],
      inspections: [],
    });

    render(
      <MemoryRouter>
        <OperationsOverviewPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/DS-1001/)).toBeInTheDocument();
    expect(screen.queryByText(/9988/)).not.toBeInTheDocument();
    expect(screen.queryByText(/OTP:/i)).not.toBeInTheDocument();
  });
});

describe('groupPickupsByDate & OperationsPickupsPage', () => {
  const refDate = new Date('2026-12-28T12:00:00.000Z');

  it('groups eligible pickups by date and supports TODAY / UPCOMING filters', () => {
    const bookings: Booking[] = [
      makeBooking({ id: '1', referenceCode: 'DS-101', status: 'CONFIRMED', pickupDate: '2026-12-28T09:00:00.000Z' }),
      makeBooking({ id: '2', referenceCode: 'DS-102', status: 'READY_FOR_PICKUP', pickupDate: '2026-12-29T10:00:00.000Z' }),
      makeBooking({ id: '3', referenceCode: 'DS-103', status: 'CANCELLED', pickupDate: '2026-12-28T11:00:00.000Z' }),
    ];

    const allGroups = groupPickupsByDate(bookings, 'ALL', refDate);
    expect(allGroups).toHaveLength(2);
    expect(allGroups[0].isToday).toBe(true);
    expect(allGroups[0].bookings[0].referenceCode).toBe('DS-101');
    expect(allGroups[1].isToday).toBe(false);
    expect(allGroups[1].bookings[0].referenceCode).toBe('DS-102');

    const todayGroups = groupPickupsByDate(bookings, 'TODAY', refDate);
    expect(todayGroups).toHaveLength(1);
    expect(todayGroups[0].bookings).toHaveLength(1);

    const upcomingGroups = groupPickupsByDate(bookings, 'UPCOMING', refDate);
    expect(upcomingGroups).toHaveLength(1);
    expect(upcomingGroups[0].bookings[0].referenceCode).toBe('DS-102');
  });

  it('renders Date-Wise Pickup Schedule empty state and filter buttons', () => {
    useMockRepository.setState({ bookings: [], vehicles: [] });
    render(<OperationsPickupsPage />);

    expect(screen.getByText('Date-Wise Pickup Schedule')).toBeInTheDocument();
    expect(screen.getByText('No pickups scheduled for the selected filter.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(screen.getByText('No pickups scheduled for the selected filter.')).toBeInTheDocument();
  });

  it('supports case-insensitive booking reference lookup, no-match empty state, and clearing search', () => {
    useMockRepository.setState({
      bookings: [
        makeBooking({ id: '1', referenceCode: 'DS-1001', vehicleName: 'Hyundai Creta', status: 'CONFIRMED' }),
        makeBooking({ id: '2', referenceCode: 'DS-2002', vehicleName: 'Tata Nexon', status: 'READY_FOR_PICKUP' }),
      ],
      vehicles: [],
    });

    render(<OperationsPickupsPage />);

    const searchInput = screen.getByLabelText('Booking Reference Lookup');
    fireEvent.change(searchInput, { target: { value: 'ds-2002' } });

    expect(screen.getByText(/DS-2002 • Tata Nexon/)).toBeInTheDocument();
    expect(screen.queryByText(/DS-1001 • Hyundai Creta/)).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'DS-9999' } });
    expect(screen.getByText('No pickup bookings match reference "DS-9999".')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clear Search' }));
    expect(screen.getByText(/DS-1001 • Hyundai Creta/)).toBeInTheDocument();
    expect(screen.getByText(/DS-2002 • Tata Nexon/)).toBeInTheDocument();
  });

  it('displays customer verification status, marks verification completed, and prevents duplicate action', () => {
    useMockRepository.setState({
      bookings: [makeBooking({ id: '1', referenceCode: 'DS-3003', customerName: 'Priya Nair', customerPhone: '9876501234', status: 'CONFIRMED' })],
      vehicles: [],
    });

    render(<OperationsPickupsPage />);

    expect(screen.getByText('Customer Verification')).toBeInTheDocument();
    expect(screen.getAllByText(/Priya Nair/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/9876501234/).length).toBeGreaterThan(0);
    expect(screen.getByText('Pending physical check')).toBeInTheDocument();

    const verifyButton = screen.getByRole('button', { name: 'Mark Verification Completed' });
    fireEvent.click(verifyButton);

    expect(screen.getByText('Completed')).toBeInTheDocument();
    const completedButton = screen.getByRole('button', { name: 'Verification Completed' });
    expect(completedButton).toBeDisabled();
  });
});
