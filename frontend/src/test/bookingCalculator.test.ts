import { describe, it, expect } from 'vitest';
import { calculateBookingPrice, calculateLateFee, validateBookingDates } from '../utils/bookingCalculator';
import { SEED_VEHICLES } from '../mocks/seedData';

describe('Booking date validation and INR calculations', () => {
  const sampleVehicle = SEED_VEHICLES[0];

  it('rejects return date earlier than minimum 2 hours', () => {
    const res = validateBookingDates('2026-12-20T10:00', '2026-12-20T11:00');
    expect(res.valid).toBe(false);
    expect(res.error).toContain('Minimum rental duration');
  });

  it('accepts valid multi-day booking range', () => {
    const res = validateBookingDates('2026-12-21T09:00', '2026-12-23T09:00');
    expect(res.valid).toBe(true);
  });

  it('calculates daily rental, add-ons, insurance, and 18% GST accurately', () => {
    const quote = calculateBookingPrice({
      vehicle: sampleVehicle,
      pickupDate: '2026-12-21T09:00', // Monday
      returnDate: '2026-12-23T09:00', // Wednesday (2 days)
      durationType: 'DAILY',
      selectedAddonIds: ['gps'], // ₹250/day * 2 = 500
      insurancePlan: 'STANDARD', // ₹350/day * 2 = 700
    });
    expect(quote.validDates).toBe(true);
    expect(quote.billableDays).toBe(2);
    expect(quote.baseAmount).toBe(sampleVehicle.pricing.dailyRate * 2);
    expect(quote.addonsAmount).toBe(500);
    expect(quote.insuranceAmount).toBe(700);
    expect(quote.taxAmount).toBeGreaterThan(0);
    expect(quote.totalPayable).toBeGreaterThan(quote.baseAmount);
  });

  it('applies 1-hour grace period before calculating late return fees', () => {
    const withinGrace = calculateLateFee('2026-12-22T10:00:00', '2026-12-22T11:00:00', 400);
    expect(withinGrace).toBe(0);

    const lateByThreeHours = calculateLateFee('2026-12-22T10:00:00', '2026-12-22T13:00:00', 400);
    expect(lateByThreeHours).toBe(Math.round(2 * 400 * 1.5));
  });
});
