import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { CustomerBookingsPage } from '../dashboards/customer/CustomerBookingsPage';
import { availabilityService } from '../services/availabilityService';
import { bookingService } from '../services/bookingService';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import type { Booking } from '../types/domain';

const LocationEcho: React.FC = () => {
  const location = useLocation();
  return <div data-testid="nav-location">{`${location.pathname}${location.search}`}</div>;
};

function makeSeedBooking(overrides: Partial<Booking> = {}): Booking {
  const base = useMockRepository.getState().bookings[0];
  return {
    ...base,
    id: `bkg-${Math.random().toString(36).slice(2, 8)}`,
    referenceCode: `DS-2026-${Math.floor(1000 + Math.random() * 8999)}`,
    customerId: 'cust-01',
    customerName: 'Aarav Sharma',
    createdAt: '2026-12-10T10:00:00.000Z',
    ...overrides,
  };
}

describe('Customer Booking History and My Bookings Management', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('displays loading skeleton, API error with retry, and empty state', async () => {
    const user = userEvent.setup();
    const listSpy = vi
      .spyOn(bookingService, 'listCustomerBookings')
      .mockRejectedValueOnce(new Error('Network failure loading bookings'))
      .mockResolvedValueOnce([]);

    render(
      <MemoryRouter>
        <CustomerBookingsPage />
      </MemoryRouter>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Network failure loading bookings');
    await user.click(screen.getByRole('button', { name: /retry/i }));

    expect(await screen.findByTestId('bookings-empty')).toBeInTheDocument();
    expect(screen.getByText(/no bookings yet/i)).toBeInTheDocument();
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it('filters by tabs, search, status, date range, sorts, paginates, and downloads summary', async () => {
    const user = userEvent.setup();
    const sampleBookings: Booking[] = [
      makeSeedBooking({
        id: 'b-1',
        referenceCode: 'DS-2026-1001',
        vehicleId: 'veh-001',
        vehicleName: 'Mahindra XUV700 AX7L',
        status: 'PENDING',
        paymentStatus: 'PAID',
        totalAmount: 11200,
        pickupDate: '2026-12-20T09:00:00.000Z',
        returnDate: '2026-12-22T09:00:00.000Z',
        createdAt: '2026-12-15T10:00:00.000Z',
      }),
      makeSeedBooking({
        id: 'b-2',
        referenceCode: 'DS-2026-1002',
        vehicleId: 'veh-002',
        vehicleName: 'Hyundai Creta SX',
        status: 'ACTIVE',
        paymentStatus: 'PAID',
        totalAmount: 7500,
        pickupDate: '2026-12-18T09:00:00.000Z',
        returnDate: '2026-12-20T09:00:00.000Z',
        createdAt: '2026-12-14T10:00:00.000Z',
      }),
      makeSeedBooking({
        id: 'b-3',
        referenceCode: 'DS-2026-1003',
        vehicleId: 'veh-003',
        vehicleName: 'Royal Enfield Meteor 350',
        vehicleCategory: 'BIKE',
        status: 'COMPLETED',
        paymentStatus: 'PAID',
        totalAmount: 2400,
        pickupDate: '2026-11-10T09:00:00.000Z',
        returnDate: '2026-11-12T09:00:00.000Z',
        createdAt: '2026-11-08T10:00:00.000Z',
      }),
      makeSeedBooking({
        id: 'b-4',
        referenceCode: 'DS-2026-1004',
        vehicleId: 'veh-001',
        vehicleName: 'Tata Nexon EV Max',
        status: 'CANCELLED',
        paymentStatus: 'REFUNDED',
        totalAmount: 5400,
        pickupDate: '2026-10-05T09:00:00.000Z',
        returnDate: '2026-10-07T09:00:00.000Z',
        createdAt: '2026-10-01T10:00:00.000Z',
      }),
      makeSeedBooking({
        id: 'b-5',
        referenceCode: 'DS-2026-1005',
        vehicleId: 'veh-001',
        vehicleName: 'Kia Seltos GTX+',
        status: 'CONFIRMED',
        paymentStatus: 'PAID',
        totalAmount: 19800,
        pickupDate: '2026-12-25T09:00:00.000Z',
        returnDate: '2026-12-29T09:00:00.000Z',
        createdAt: '2026-12-16T10:00:00.000Z',
      }),
      makeSeedBooking({
        id: 'b-6',
        referenceCode: 'DS-2026-1006',
        vehicleId: 'veh-001',
        vehicleName: 'BMW 330i M Sport',
        status: 'COMPLETED',
        paymentStatus: 'PAID',
        totalAmount: 32000,
        pickupDate: '2026-09-12T09:00:00.000Z',
        returnDate: '2026-09-15T09:00:00.000Z',
        createdAt: '2026-09-10T10:00:00.000Z',
      }),
    ];

    vi.spyOn(bookingService, 'listCustomerBookings').mockResolvedValue(sampleBookings);
    const createObjectUrlMock = vi.fn(() => 'blob:booking-summary');
    const revokeObjectUrlMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectUrlMock, configurable: true, writable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectUrlMock, configurable: true, writable: true });

    render(
      <MemoryRouter>
        <CustomerBookingsPage />
      </MemoryRouter>
    );

    // Wait for list render and verify pagination (6 items, pageSize 5 -> 2 pages)
    expect(await screen.findByTestId('booking-card-DS-2026-1005')).toBeInTheDocument();
    expect(screen.getByText(/page 1 of 2/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /next/i }));
    expect(await screen.findByTestId('booking-card-DS-2026-1006')).toBeInTheDocument();

    // Sort by highest rental amount
    await user.selectOptions(screen.getByLabelText(/sort by/i), 'amount_desc');
    expect(screen.getByTestId('booking-card-DS-2026-1006')).toBeInTheDocument();

    // Tab filtering: Upcoming (PENDING + CONFIRMED)
    await user.click(screen.getByRole('tab', { name: /upcoming \(2\)/i }));
    expect(screen.getByTestId('booking-card-DS-2026-1001')).toBeInTheDocument();
    expect(screen.getByTestId('booking-card-DS-2026-1005')).toBeInTheDocument();
    expect(screen.queryByTestId('booking-card-DS-2026-1002')).not.toBeInTheDocument();

    // Active tab
    await user.click(screen.getByRole('tab', { name: /active \(1\)/i }));
    expect(screen.getByTestId('booking-card-DS-2026-1002')).toBeInTheDocument();

    // Completed tab + Search
    await user.click(screen.getByRole('tab', { name: /completed \(2\)/i }));
    await user.type(screen.getByLabelText(/search reference or vehicle/i), 'Meteor');
    expect(screen.getByTestId('booking-card-DS-2026-1003')).toBeInTheDocument();
    expect(screen.queryByTestId('booking-card-DS-2026-1006')).not.toBeInTheDocument();

    // Reset filters -> Date range filter
    await user.click(screen.getByRole('button', { name: /reset filters/i }));
    await user.type(screen.getByLabelText(/from date/i), '2026-12-23');
    await user.type(screen.getByLabelText(/to date/i), '2026-12-30');
    expect(screen.getByTestId('booking-card-DS-2026-1005')).toBeInTheDocument();
    expect(screen.queryByTestId('booking-card-DS-2026-1003')).not.toBeInTheDocument();

    // Cancelled tab + Download Summary
    await user.click(screen.getByRole('button', { name: /reset filters/i }));
    await user.click(screen.getByRole('tab', { name: /cancelled \(1\)/i }));
    const cancelledCard = screen.getByTestId('booking-card-DS-2026-1004');
    await user.click(within(cancelledCard).getByRole('button', { name: /download summary/i }));
    expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlMock).toHaveBeenCalledTimes(1);
  });

  it('opens booking details modal with timeline and triggers Book Again with fresh availability & pricing validation', async () => {
    const user = userEvent.setup();
    const availSpy = vi.spyOn(availabilityService, 'checkAvailability').mockResolvedValue({ available: true });
    const quoteSpy = vi.spyOn(bookingService, 'calculateQuote');

    const myExisting = useMockRepository
      .getState()
      .bookings.find((b) => b.customerId === 'cust-01')!;

    render(
      <MemoryRouter initialEntries={['/customer/bookings']}>
        <Routes>
          <Route path="/customer/bookings" element={<CustomerBookingsPage />} />
          <Route path="/customer/book" element={<LocationEcho />} />
        </Routes>
      </MemoryRouter>
    );

    const card = await screen.findByTestId(`booking-card-${myExisting.referenceCode}`);
    await user.click(within(card).getByRole('button', { name: /details/i }));

    // Details modal + timeline visible
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/booking status timeline/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/payment & cost breakdown/i)).toBeInTheDocument();

    // Book Again from modal runs fresh availability and pricing validation
    await user.click(within(dialog).getByRole('button', { name: /book again/i }));

    const rebookModal = await screen.findByTestId('book-again-modal');
    await waitFor(() => {
      expect(availSpy).toHaveBeenCalled();
      expect(quoteSpy).toHaveBeenCalled();
      expect(within(rebookModal).getByText(/vehicle is available for your selected dates/i)).toBeInTheDocument();
    });
    expect(within(rebookModal).getByText(/fresh inr price quote/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /proceed to booking/i }));
    expect(await screen.findByTestId('nav-location')).toHaveTextContent(`/customer/book?vehicleId=${myExisting.vehicleId}`);
  });
});
