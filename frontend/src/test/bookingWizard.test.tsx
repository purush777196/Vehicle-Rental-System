import { describe, it, expect, beforeEach, vi } from 'vitest';
import { addDays, format, startOfDay } from 'date-fns';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { CustomerBookingWizardPage } from '../dashboards/customer/CustomerBookingWizardPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { bookingService } from '../services/bookingService';

const MyBookingsSpy: React.FC = () => {
  const location = useLocation();
  return <div data-testid="my-bookings-route">{location.pathname}</div>;
};

describe('Multi-Step Vehicle Booking Wizard', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('walks through all 5 steps, validates each step, preserves form data, prevents duplicate submit, and creates a PENDING booking', async () => {
    const user = userEvent.setup();
    const createSpy = vi.spyOn(bookingService, 'createBooking');
    const initialBookingsCount = useMockRepository.getState().bookings.length;
    const initialCustBookings =
      useMockRepository.getState().customers.find((c) => c.id === 'cust-01')?.totalBookings || 0;

    const today = startOfDay(new Date());
    const pDate = `${format(addDays(today, 15), 'yyyy-MM-dd')}T09:00`;
    const rDate = `${format(addDays(today, 17), 'yyyy-MM-dd')}T09:00`;

    render(
      <MemoryRouter initialEntries={[`/customer/book?vehicleId=veh-001&pickup=${encodeURIComponent(pDate)}&return=${encodeURIComponent(rDate)}`]}>
        <Routes>
          <Route path="/customer/book" element={<CustomerBookingWizardPage />} />
          <Route path="/customer/bookings" element={<MyBookingsSpy />} />
        </Routes>
      </MemoryRouter>
    );

    // Step 1 – Vehicle Selection
    expect(screen.getByText(/step 1: vehicle selection/i)).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/return location/i), 'Bandra Kurla Hub, Mumbai');
    await user.click(screen.getByRole('button', { name: /^continue$/i }));

    // Step 2 – Rental Schedule
    expect(await screen.findByText(/step 2: rental schedule/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('wizard-duration')).toHaveTextContent('2 days (48 hrs)');
    });
    await user.click(screen.getByRole('button', { name: /^continue$/i }));

    // Step 3 – Rental Options (test Additional Driver validation + Previous preserves data)
    expect(await screen.findByText(/step 3: rental options/i)).toBeInTheDocument();
    await user.click(screen.getByText(/additional driver option/i));
    await user.click(screen.getByRole('button', { name: /^continue$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/additional driver full name/i);

    await user.type(screen.getByLabelText(/additional driver full name/i), 'Rohan Sharma');
    await user.click(screen.getByRole('button', { name: /zero-depreciation assure/i }));

    // Go back and forward to ensure data preserved
    await user.click(screen.getByRole('button', { name: /^previous$/i }));
    expect(await screen.findByText(/step 2: rental schedule/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^continue$/i }));
    expect((screen.getByLabelText(/additional driver full name/i) as HTMLInputElement).value).toBe(
      'Rohan Sharma'
    );
    await user.click(screen.getByRole('button', { name: /^continue$/i }));

    // Step 4 – Booking Review & Terms validation
    expect(await screen.findByText(/step 4: booking review/i)).toBeInTheDocument();
    expect(screen.getByText(/additional driver: rohan sharma/i)).toBeInTheDocument();
    expect(screen.getByText(/itemized rental charges/i)).toBeInTheDocument();

    // Submit without accepting terms -> blocked with validation alert
    await user.click(screen.getByRole('button', { name: /confirm & submit booking/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/accept the rental terms/i);
    expect(createSpy).not.toHaveBeenCalled();

    // Accept terms and submit
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: /confirm & submit booking/i }));

    // Step 5 – Confirmation Screen with PENDING status and unique reference
    const confirmScreen = await screen.findByTestId('booking-confirmation-screen');
    expect(confirmScreen).toBeInTheDocument();
    expect(confirmScreen).toHaveTextContent('PENDING');

    const refCode = screen.getByTestId('booking-reference-code').textContent || '';
    expect(refCode).toMatch(/^DS-\d{4}-\d{4}$/);
    expect(createSpy).toHaveBeenCalledTimes(1);

    // Synchronized with repository & customer stats
    const state = useMockRepository.getState();
    expect(state.bookings).toHaveLength(initialBookingsCount + 1);
    expect(state.bookings[0].referenceCode).toBe(refCode);
    expect(state.bookings[0].status).toBe('PENDING');
    expect(state.bookings[0].returnLocation).toBe('Bandra Kurla Hub, Mumbai');
    expect(state.customers.find((c) => c.id === 'cust-01')?.totalBookings).toBe(initialCustBookings + 1);

    // Navigate to My Bookings
    await user.click(screen.getByRole('button', { name: /view my bookings/i }));
    expect(await screen.findByTestId('my-bookings-route')).toHaveTextContent('/customer/bookings');
  });

  it('blocks proceeding from Step 2 when schedule is in the past or invalid', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/customer/book?vehicleId=veh-001']}>
        <CustomerBookingWizardPage />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /^continue$/i }));
    expect(await screen.findByText(/step 2: rental schedule/i)).toBeInTheDocument();

    const pickupInput = screen.getByLabelText(/pickup date & time/i);
    fireEvent.change(pickupInput, { target: { value: '2020-01-10T09:00' } });

    expect(await screen.findByRole('status')).toHaveTextContent(/pickup date cannot be in the past/i);
    expect(screen.getByRole('button', { name: /^continue$/i })).toBeDisabled();
  });
});
