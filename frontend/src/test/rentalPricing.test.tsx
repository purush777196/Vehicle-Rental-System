import { describe, it, expect, beforeEach, vi } from 'vitest';
import { addDays, format, startOfDay } from 'date-fns';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import {
  ADDITIONAL_DRIVER_DAILY_RATE,
  calculateBookingPrice,
  GST_TAX_PERCENT,
} from '../utils/bookingCalculator';
import { BookingPriceSummary } from '../components/common/BookingPriceSummary';
import { CustomerBookingWizardPage } from '../dashboards/customer/CustomerBookingWizardPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { SEED_VEHICLES } from '../mocks/seedData';

describe('Rental Price Calculation & Detailed Cost Breakdown', () => {
  const sampleVehicle = {
    ...SEED_VEHICLES[0],
    pricing: {
      ...SEED_VEHICLES[0].pricing,
      hourlyRate: 400,
      dailyRate: 3000,
      weeklyRate: 18000,
      monthlyRate: 65000,
      weekendMultiplier: 1.0,
      discountPercent: 10,
      securityDeposit: 5000,
    },
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('keeps paise when multiplying rates and rounding GST', () => {
    const quote = calculateBookingPrice({
      vehicle: { ...sampleVehicle, pricing: { ...sampleVehicle.pricing, dailyRate: 100.25, discountPercent: 0 } },
      pickupDate: '2030-01-01T09:00', returnDate: '2030-01-04T09:00',
      durationType: 'DAILY', selectedAddonIds: [], insurancePlan: 'BASIC',
    });
    expect(quote.baseAmount).toBe(300.75);
    expect(quote.taxAmount).toBe(54.14);
    expect(quote.totalPayable).toBe(354.89);
  });

  it('supports hourly, daily, weekly, and monthly rates with subtotal, discounts, 18% GST, and separate deposit', () => {
    // Hourly (4 hours)
    const hourly = calculateBookingPrice({
      vehicle: sampleVehicle,
      pickupDate: '2026-12-21T09:00',
      returnDate: '2026-12-21T13:00',
      durationType: 'HOURLY',
      selectedAddonIds: ['gps'], // 250 * 1 day
      additionalDriver: true, // 200 * 1 day
      insurancePlan: 'STANDARD', // 350 * 1 day
    });
    expect(hourly.validDates).toBe(true);
    expect(hourly.baseAmount).toBe(1600);
    expect(hourly.addonsAmount).toBe(250);
    expect(hourly.additionalDriverAmount).toBe(ADDITIONAL_DRIVER_DAILY_RATE);
    expect(hourly.insuranceAmount).toBe(350);
    expect(hourly.subtotal).toBe(1600 + 250 + 200 + 350);
    expect(hourly.discountAmount).toBe(160); // 10% vehicle discount on base
    expect(hourly.taxRatePercent).toBe(GST_TAX_PERCENT);
    expect(hourly.taxableAmount).toBe(hourly.subtotal - hourly.discountAmount);
    expect(hourly.taxAmount).toBe(403.20);
    expect(hourly.totalPayable).toBe(hourly.taxableAmount + hourly.taxAmount);
    expect(hourly.securityDeposit).toBe(5000);

    // Weekly (10 days -> 2 weeks)
    const weekly = calculateBookingPrice({
      vehicle: sampleVehicle,
      pickupDate: '2026-12-21T09:00',
      returnDate: '2026-12-31T09:00',
      durationType: 'WEEKLY',
      selectedAddonIds: [],
      insurancePlan: 'BASIC',
    });
    expect(weekly.durationUnits).toBe(2);
    expect(weekly.baseAmount).toBe(36000);

    // Monthly (35 days -> 2 months)
    const monthly = calculateBookingPrice({
      vehicle: sampleVehicle,
      pickupDate: '2026-12-21T09:00',
      returnDate: '2027-01-25T09:00',
      durationType: 'MONTHLY',
      selectedAddonIds: [],
      insurancePlan: 'BASIC',
    });
    expect(monthly.durationUnits).toBe(2);
    expect(monthly.baseAmount).toBe(130000);
  });

  it('prevents negative amounts and rejects invalid rental durations', () => {
    const reversed = calculateBookingPrice({
      vehicle: sampleVehicle,
      pickupDate: '2026-12-25T09:00',
      returnDate: '2026-12-23T09:00',
      durationType: 'DAILY',
      selectedAddonIds: [],
      insurancePlan: 'BASIC',
    });
    expect(reversed.validDates).toBe(false);
    expect(reversed.totalPayable).toBe(0);

    const negativeRatesVehicle = {
      ...sampleVehicle,
      pricing: {
        ...sampleVehicle.pricing,
        dailyRate: -500,
        securityDeposit: -1000,
      },
    };
    const clamped = calculateBookingPrice({
      vehicle: negativeRatesVehicle,
      pickupDate: '2026-12-21T09:00',
      returnDate: '2026-12-22T09:00',
      durationType: 'DAILY',
      selectedAddonIds: [],
      insurancePlan: 'BASIC',
      couponFlatDiscount: -200,
    });
    expect(clamped.baseAmount).toBe(0);
    expect(clamped.securityDeposit).toBe(0);
    expect(clamped.discountAmount).toBe(0);
    expect(clamped.totalPayable).toBe(0);
  });

  it('renders BookingPriceSummary in INR and keeps pricing consistent between review and confirmation', async () => {
    const user = userEvent.setup();
    const today = startOfDay(new Date());
    const pDate = `${format(addDays(today, 20), 'yyyy-MM-dd')}T09:00`;
    const rDate = `${format(addDays(today, 22), 'yyyy-MM-dd')}T09:00`;

    render(
      <MemoryRouter initialEntries={[`/customer/book?vehicleId=veh-001&pickup=${encodeURIComponent(pDate)}&return=${encodeURIComponent(rDate)}`]}>
        <CustomerBookingWizardPage />
      </MemoryRouter>
    );

    // Step 1 -> Step 2
    await user.click(screen.getByRole('button', { name: /^continue$/i }));
    const step2Total = (await screen.findByTestId('price-total')).textContent;

    // Step 2 -> Step 3, toggle Zero-Dep insurance and verify price updates automatically
    await user.click(screen.getByRole('button', { name: /^continue$/i }));
    await user.click(screen.getByRole('button', { name: /zero-depreciation assure/i }));
    await waitFor(() => {
      expect(screen.getByTestId('price-total').textContent).not.toBe(step2Total);
    });
    const updatedStep3Total = screen.getByTestId('price-total').textContent;

    // Step 3 -> Step 4 (Review)
    await user.click(screen.getByRole('button', { name: /^continue$/i }));
    expect(await screen.findByTestId('price-total')).toHaveTextContent(updatedStep3Total!);

    // Submit -> Step 5 (Confirmation) matches Step 4 total
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: /confirm & submit booking/i }));
    expect(await screen.findByTestId('booking-confirmation-screen')).toBeInTheDocument();
    expect(screen.getByTestId('price-total')).toHaveTextContent(updatedStep3Total!);
  });

  it('renders standalone BookingPriceSummary with INR subtotal, discount, tax, total, and deposit', () => {
    const quote = calculateBookingPrice({
      vehicle: sampleVehicle,
      pickupDate: '2026-12-21T09:00',
      returnDate: '2026-12-23T09:00',
      durationType: 'DAILY',
      selectedAddonIds: ['gps'],
      insurancePlan: 'STANDARD',
    });
    render(
      <BookingPriceSummary
        quote={quote}
        durationType="DAILY"
        insurancePlan="STANDARD"
        selectedAddonIds={['gps']}
      />
    );
    expect(screen.getByTestId('price-subtotal')).toHaveTextContent('₹');
    expect(screen.getByTestId('price-discount')).toHaveTextContent('-₹');
    expect(screen.getByTestId('price-tax')).toHaveTextContent('₹');
    expect(screen.getByTestId('price-total')).toHaveTextContent('₹');
    expect(screen.getByTestId('price-deposit')).toHaveTextContent('₹5,000');
  });
});
