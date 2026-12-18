import { describe, it, expect, beforeEach, vi } from 'vitest';
import { addDays, format, startOfDay } from 'date-fns';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  calculateBookingPrice,
  getEligibleAddonsForVehicle,
  sanitizeAddonSelection,
} from '../utils/bookingCalculator';
import { CustomerBookingWizardPage } from '../dashboards/customer/CustomerBookingWizardPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { SEED_VEHICLES } from '../mocks/seedData';
import type { Vehicle } from '../types/domain';

describe('Rental Add-ons and Insurance Package Selection', () => {
  const suvVehicle: Vehicle = {
    ...SEED_VEHICLES[0],
    category: 'SUV',
  };
  const bikeVehicle: Vehicle = {
    ...SEED_VEHICLES[0],
    id: 'veh-bike-unit',
    category: 'BIKE',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('filters add-ons by vehicle category and prevents duplicates or incompatible add-on combinations', () => {
    const suvAddons = getEligibleAddonsForVehicle(suvVehicle).map((a) => a.id);
    expect(suvAddons).toContain('gps');
    expect(suvAddons).toContain('child-seat');
    expect(suvAddons).toContain('roadside-assistance');
    expect(suvAddons).not.toContain('helmet-kit');

    const bikeAddons = getEligibleAddonsForVehicle(bikeVehicle).map((a) => a.id);
    expect(bikeAddons).toContain('helmet-kit');
    expect(bikeAddons).toContain('roadside-assistance');
    expect(bikeAddons).not.toContain('child-seat');
    expect(bikeAddons).not.toContain('gps');

    const sanitizedSuv = sanitizeAddonSelection(
      suvVehicle,
      ['gps', 'gps', 'child-seat', 'helmet-kit'],
      { gps: 5, 'child-seat': 2, 'helmet-kit': 2 }
    );
    expect(sanitizedSuv.selectedAddonIds).toEqual(['gps', 'child-seat']);
    expect(sanitizedSuv.addonQuantities).toEqual({
      gps: 1,
      'child-seat': 2,
    });
  });

  it('calculates add-on quantity multipliers and insurance pricing accurately', () => {
    const quote = calculateBookingPrice({
      vehicle: {
        ...suvVehicle,
        pricing: {
          ...suvVehicle.pricing,
          weekendMultiplier: 1,
        },
      },
      pickupDate: '2026-12-21T09:00',
      returnDate: '2026-12-23T09:00',
      durationType: 'DAILY',
      selectedAddonIds: ['child-seat', 'roadside-assistance'],
      addonQuantities: { 'child-seat': 2, 'roadside-assistance': 1 },
      insurancePlan: 'ZERO_DEP',
    });

    // (child-seat 300*2 + roadside-assistance 200*1) * 2 days = 1600
    expect(quote.addonsAmount).toBe(1600);
    // ZERO_DEP 750 * 2 days = 1500
    expect(quote.insuranceAmount).toBe(1500);
  });

  it('displays category-specific add-ons, insurance details, preserves selections across steps, and saves them with the booking', async () => {
    const user = userEvent.setup();
    const today = startOfDay(new Date());
    const pDate = `${format(addDays(today, 20), 'yyyy-MM-dd')}T09:00`;
    const rDate = `${format(addDays(today, 22), 'yyyy-MM-dd')}T09:00`;

    render(
      <MemoryRouter
        initialEntries={[
          `/customer/book?vehicleId=veh-001&pickup=${encodeURIComponent(pDate)}&return=${encodeURIComponent(rDate)}`,
        ]}
      >
        <Routes>
          <Route path="/customer/book" element={<CustomerBookingWizardPage />} />
          <Route path="/customer/bookings" element={<div>My Bookings</div>} />
        </Routes>
      </MemoryRouter>
    );

    // Step 1 -> Step 2 -> Step 3
    await user.click(screen.getByRole('button', { name: /^continue$/i }));
    await waitFor(() => {
      expect(screen.getByTestId('wizard-duration')).toHaveTextContent('2 days');
    });
    await user.click(screen.getByRole('button', { name: /^continue$/i }));

    expect(await screen.findByText(/step 3: rental options/i)).toBeInTheDocument();

    // Insurance packages display coverage, deductibles & exclusions
    expect(screen.getByText('Basic')).toBeInTheDocument();
    expect(screen.getByText('Standard')).toBeInTheDocument();
    expect(screen.getByText('Premium')).toBeInTheDocument();
    expect(screen.getByText(/statutory third-party/i)).toBeInTheDocument();
    expect(screen.getByText(/driving under intoxication/i)).toBeInTheDocument();

    // Compatible add-ons shown for SUV; bike helmet hidden
    expect(screen.getByTestId('addon-card-gps')).toBeInTheDocument();
    expect(screen.getByTestId('addon-card-child-seat')).toBeInTheDocument();
    expect(screen.getByTestId('addon-card-roadside-assistance')).toBeInTheDocument();
    expect(screen.queryByTestId('addon-card-helmet-kit')).not.toBeInTheDocument();

    // Select child seat & increase qty to 2, select roadside assistance, switch to Premium insurance
    await user.click(screen.getByLabelText(/isofix child safety seat/i));
    await user.click(screen.getByRole('button', { name: /increase quantity for isofix child safety seat/i }));
    expect(screen.getByTestId('addon-qty-child-seat')).toHaveTextContent('2');

    await user.click(screen.getByLabelText(/24\/7 priority roadside assistance/i));
    await user.click(screen.getByRole('button', { name: /zero-depreciation assure/i }));

    // Price updates: gps (250) + child-seat*2 (600) + roadside (200) = 1050/day * 2 days = ₹2,100
    expect(screen.getByTestId('price-addons')).toHaveTextContent('₹2,100');
    expect(screen.getByTestId('price-insurance')).toHaveTextContent('₹1,500');

    // Step 4 -> verify add-ons & insurance preserved, then go back & verify preserved in Step 3
    await user.click(screen.getByRole('button', { name: /^continue$/i }));
    expect(await screen.findByText(/step 4: booking review/i)).toBeInTheDocument();
    expect(screen.getByTestId('review-selected-addons')).toHaveTextContent('ISOFIX Child Safety Seat ×2');
    expect(screen.getByTestId('review-selected-addons')).toHaveTextContent('24/7 Priority Roadside Assistance');

    await user.click(screen.getByRole('button', { name: /^previous$/i }));
    expect(screen.getByTestId('addon-qty-child-seat')).toHaveTextContent('2');

    // Remove roadside assistance and confirm booking in Step 4 -> Step 5
    await user.click(screen.getByLabelText(/24\/7 priority roadside assistance/i));
    expect(screen.getByTestId('price-addons')).toHaveTextContent('₹1,700');

    await user.click(screen.getByRole('button', { name: /^continue$/i }));
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: /confirm & submit booking/i }));

    const confirmScreen = await screen.findByTestId('booking-confirmation-screen');
    expect(confirmScreen).toHaveTextContent('ISOFIX Child Safety Seat ×2');

    const latestBooking = useMockRepository.getState().bookings[0];
    expect(latestBooking.addons).toEqual(['gps', 'child-seat']);
    expect(latestBooking.addonQuantities).toEqual({ gps: 1, 'child-seat': 2 });
    expect(latestBooking.insurancePlan).toBe('ZERO_DEP');
  });

  it('switches eligible add-ons when selecting a two-wheeler vehicle in Step 1', async () => {
    const twoWheeler = useMockRepository
      .getState()
      .vehicles.find((v) => v.status !== 'INACTIVE' && v.approvalStatus === 'APPROVED' && (v.category === 'BIKE' || v.category === 'SCOOTER'));
    expect(twoWheeler).toBeDefined();
    if (!twoWheeler) return;

    const user = userEvent.setup();
    const today = startOfDay(new Date());
    const pDate = `${format(addDays(today, 24), 'yyyy-MM-dd')}T09:00`;
    const rDate = `${format(addDays(today, 26), 'yyyy-MM-dd')}T09:00`;

    render(
      <MemoryRouter
        initialEntries={[
          `/customer/book?vehicleId=${twoWheeler.id}&pickup=${encodeURIComponent(pDate)}&return=${encodeURIComponent(rDate)}`,
        ]}
      >
        <CustomerBookingWizardPage />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /^continue$/i }));
    await user.click(screen.getByRole('button', { name: /^continue$/i }));

    expect(await screen.findByText(/step 3: rental options/i)).toBeInTheDocument();
    expect(screen.getByTestId('addon-card-helmet-kit')).toBeInTheDocument();
    expect(screen.getByTestId('addon-card-roadside-assistance')).toBeInTheDocument();
    expect(screen.queryByTestId('addon-card-child-seat')).not.toBeInTheDocument();
    expect(screen.queryByTestId('addon-card-gps')).not.toBeInTheDocument();
  });
});
