import { describe, it, expect, beforeEach, vi } from 'vitest';
import { addDays, addMonths, format, startOfDay, subDays } from 'date-fns';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { VehicleAvailabilityCalendar } from '../components/common/VehicleAvailabilityCalendar';
import { availabilityService } from '../services/availabilityService';
import { useMockRepository } from '../mocks/mockRepository';
import { SEED_VEHICLES } from '../mocks/seedData';

const BookingSpy: React.FC = () => {
  const location = useLocation();
  return (
    <div data-testid="booking-redirect">
      {location.pathname}
      {location.search}
    </div>
  );
};

describe('Vehicle Availability Calendar & Rental Date Selection', () => {
  const baseVehicle = {
    ...SEED_VEHICLES[0],
    id: 'veh-cal-test',
    status: 'AVAILABLE' as const,
    approvalStatus: 'APPROVED' as const,
    blockedDates: [] as string[],
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    useMockRepository.getState().resetDemoData();
    useMockRepository.setState((state) => ({
      vehicles: [baseVehicle, ...state.vehicles],
    }));
  });

  it('disables past dates, navigates months, validates return > pickup, and clears selection', async () => {
    const user = userEvent.setup();
    const onContinue = vi.fn();

    render(
      <MemoryRouter>
        <VehicleAvailabilityCalendar vehicle={baseVehicle} onContinueBooking={onContinue} />
      </MemoryRouter>
    );

    const today = startOfDay(new Date());
    const currentMonthLabel = format(today, 'MMMM yyyy');
    const nextMonthLabel = format(addMonths(today, 1), 'MMMM yyyy');

    expect(screen.getByText(currentMonthLabel)).toBeInTheDocument();

    // Past date in current month (if yesterday is in same month, verify disabled)
    const yesterday = subDays(today, 1);
    if (yesterday.getMonth() === today.getMonth()) {
      const yesterdayBtn = screen.getByRole('button', {
        name: new RegExp(format(yesterday, 'MMMM d, yyyy'), 'i'),
      });
      expect(yesterdayBtn).toBeDisabled();
    }

    // Next / Previous month navigation
    await user.click(screen.getByRole('button', { name: /next month/i }));
    expect(screen.getByText(nextMonthLabel)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /previous month/i }));
    expect(screen.getByText(currentMonthLabel)).toBeInTheDocument();

    // Invalid return <= pickup shows validation error and disables Continue Booking
    const pickupInput = screen.getByLabelText(/pickup date & time/i);
    const returnInput = screen.getByLabelText(/return date & time/i);
    const futureDay1 = format(addDays(today, 3), 'yyyy-MM-dd');
    const futureDay2 = format(addDays(today, 2), 'yyyy-MM-dd');

    fireEvent.change(pickupInput, { target: { value: `${futureDay1}T10:00` } });
    fireEvent.change(returnInput, { target: { value: `${futureDay2}T10:00` } });

    expect(await screen.findByTestId('availability-status-banner')).toHaveTextContent(
      /return date & time must be after pickup date & time/i
    );
    expect(screen.getByRole('button', { name: /continue booking/i })).toBeDisabled();

    // Clear Selection resets both inputs
    await user.click(screen.getByRole('button', { name: /clear selection/i }));
    expect((pickupInput as HTMLInputElement).value).toBe('');
    expect((returnInput as HTMLInputElement).value).toBe('');
  });

  it('prevents selecting unavailable booked or maintenance periods and checks overlaps', async () => {
    const today = startOfDay(new Date());
    const bookedDay = addDays(today, 5);
    const maintDay = addDays(today, 7);
    const bookedKey = format(bookedDay, 'yyyy-MM-dd');
    const maintKey = format(maintDay, 'yyyy-MM-dd');

    useMockRepository.setState((state) => ({
      bookings: [
        {
          ...state.bookings[0],
          id: 'bkg-overlap-test',
          referenceCode: 'DS-TEST-OVERLAP',
          vehicleId: baseVehicle.id,
          status: 'CONFIRMED',
          pickupDate: `${bookedKey}T09:00:00.000Z`,
          returnDate: `${bookedKey}T20:00:00.000Z`,
        },
        ...state.bookings,
      ],
      maintenance: [
        {
          ...state.maintenance[0],
          id: 'mnt-cal-test',
          vehicleId: baseVehicle.id,
          status: 'SCHEDULED',
          scheduledDate: maintKey,
        },
        ...state.maintenance,
      ],
    }));

    const checkRes = await availabilityService.checkAvailability(
      baseVehicle.id,
      `${maintKey}T09:00`,
      `${maintKey}T18:00`
    );
    expect(checkRes.available).toBe(false);
    expect(checkRes.reason).toMatch(/maintenance/i);

    render(
      <MemoryRouter>
        <VehicleAvailabilityCalendar vehicle={baseVehicle} onContinueBooking={vi.fn()} />
      </MemoryRouter>
    );

    // Booked and maintenance day buttons should be disabled when in displayed month
    if (bookedDay.getMonth() === today.getMonth()) {
      const bookedBtn = await screen.findByRole('button', {
        name: new RegExp(`${format(bookedDay, 'MMMM d, yyyy')} - booked`, 'i'),
      });
      expect(bookedBtn).toBeDisabled();
    }

    // Selecting a range spanning across the booked day via inputs marks it unavailable
    const pickupInput = screen.getByLabelText(/pickup date & time/i);
    const returnInput = screen.getByLabelText(/return date & time/i);
    fireEvent.change(pickupInput, { target: { value: `${format(addDays(today, 4), 'yyyy-MM-dd')}T09:00` } });
    fireEvent.change(returnInput, { target: { value: `${format(addDays(today, 6), 'yyyy-MM-dd')}T09:00` } });

    await waitFor(() => {
      expect(screen.getByTestId('availability-status-banner')).toHaveTextContent(/DS-TEST-OVERLAP/i);
    });
    expect(screen.getByRole('button', { name: /continue booking/i })).toBeDisabled();
  });

  it('calculates duration and INR charges automatically and passes selected dates on Continue Booking', async () => {
    const user = userEvent.setup();
    const today = startOfDay(new Date());
    const pStr = `${format(addDays(today, 10), 'yyyy-MM-dd')}T09:00`;
    const rStr = `${format(addDays(today, 12), 'yyyy-MM-dd')}T09:00`;

    const TestHost: React.FC = () => (
      <Routes>
        <Route
          path="/"
          element={
            <VehicleAvailabilityCalendar
              vehicle={baseVehicle}
              onContinueBooking={(p, r) => {
                window.history.pushState({}, '', `/customer/book?vehicleId=${baseVehicle.id}&pickup=${encodeURIComponent(p)}&return=${encodeURIComponent(r)}`);
              }}
            />
          }
        />
        <Route path="/customer/book" element={<BookingSpy />} />
      </Routes>
    );

    const onContinue = vi.fn();
    render(
      <MemoryRouter initialEntries={['/']}>
        <VehicleAvailabilityCalendar vehicle={baseVehicle} onContinueBooking={onContinue} />
        <TestHost />
      </MemoryRouter>
    );

    const pickupInput = screen.getAllByLabelText(/pickup date & time/i)[0];
    const returnInput = screen.getAllByLabelText(/return date & time/i)[0];

    fireEvent.change(pickupInput, { target: { value: pStr } });
    fireEvent.change(returnInput, { target: { value: rStr } });

    await waitFor(() => {
      expect(screen.getAllByTestId('rental-duration-summary')[0]).toHaveTextContent('2 days (48 hrs)');
      expect(screen.getAllByTestId('estimated-total-inr')[0]).toHaveTextContent('₹');
    });

    await user.click(screen.getAllByRole('button', { name: /continue booking/i })[0]);
    expect(onContinue).toHaveBeenCalledWith(pStr, rStr);
  });
});
