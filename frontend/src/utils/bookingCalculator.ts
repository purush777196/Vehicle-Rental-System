import type { BookingAddon, InsurancePlan, Vehicle } from '../types/domain';
import { differenceInHours, differenceInCalendarDays, isWeekend, parseISO, isValid } from 'date-fns';

export const BOOKING_ADDONS: BookingAddon[] = [
  {
    id: 'gps',
    name: 'Offline GPS & Dashcam',
    dailyPrice: 250,
    description: 'Dual-channel HD dashcam with offline India highway maps.',
  },
  {
    id: 'child-seat',
    name: 'ISOFIX Child Safety Seat',
    dailyPrice: 300,
    description: 'Certified rear/forward-facing child seat for toddlers.',
  },
  {
    id: 'helmet-kit',
    name: 'ISI Riding Gear / Extra Helmet',
    dailyPrice: 150,
    description: 'Sanitized full-face helmet and reflective riding vest.',
  },
  {
    id: 'fastag-unlimited',
    name: 'FASTag Highway Pass',
    dailyPrice: 400,
    description: 'Pre-loaded toll pass covering up to ₹500 daily highway tolls.',
  },
  {
    id: 'chiller-box',
    name: '12V Travel Cooler Box',
    dailyPrice: 200,
    description: 'Portable electric cooler ideal for road trips and hill drives.',
  },
];

export const INSURANCE_PLANS: InsurancePlan[] = [
  {
    id: 'BASIC',
    name: 'Basic Third-Party Cover',
    dailyPrice: 0,
    coverageLimit: 'Statutory Third-Party',
    deductible: 15000,
    description: 'Included standard cover with ₹15,000 damage deductible.',
  },
  {
    id: 'STANDARD',
    name: 'Standard Shield',
    dailyPrice: 350,
    coverageLimit: 'Up to ₹5,00,000',
    deductible: 5000,
    description: 'Covers collision & roadside towing with ₹5,000 deductible.',
  },
  {
    id: 'ZERO_DEP',
    name: 'Zero-Depreciation Assure',
    dailyPrice: 750,
    coverageLimit: 'Up to ₹15,00,000',
    deductible: 0,
    description: 'Zero out-of-pocket damage deductible + priority replacement vehicle.',
  },
];

export const ADDITIONAL_DRIVER_DAILY_RATE = 200;
export const GST_TAX_RATE = 0.18;
export const GST_TAX_PERCENT = 18;

export interface PriceCalculationInput {
  vehicle: Vehicle;
  pickupDate: string;
  returnDate: string;
  durationType: 'HOURLY' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
  selectedAddonIds: string[];
  additionalDriver?: boolean;
  insurancePlan: 'BASIC' | 'STANDARD' | 'ZERO_DEP';
  couponDiscountPercent?: number;
  couponFlatDiscount?: number;
}

export interface PriceCalculationResult {
  validDates: boolean;
  errorMessage?: string;
  totalHours: number;
  durationLabel: string;
  durationUnits: number;
  billableDays: number;
  baseAmount: number;
  weekendSurcharge: number;
  addonsAmount: number;
  additionalDriverAmount: number;
  insuranceAmount: number;
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxRatePercent: number;
  taxAmount: number;
  securityDeposit: number;
  totalPayable: number;
}

export function formatRentalDuration(totalHours: number): string {
  if (totalHours <= 0) return '';
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days === 0) return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  if (hours === 0) return `${days} ${days === 1 ? 'day' : 'days'} (${totalHours} hrs)`;
  return `${days} ${days === 1 ? 'day' : 'days'}, ${hours} ${hours === 1 ? 'hr' : 'hrs'}`;
}

export function validateBookingDates(pickupDate: string, returnDate: string): { valid: boolean; error?: string } {
  if (!pickupDate || !returnDate) {
    return { valid: false, error: 'Pickup and return dates are required.' };
  }
  const start = parseISO(pickupDate);
  const end = parseISO(returnDate);
  if (!isValid(start) || !isValid(end)) {
    return { valid: false, error: 'Invalid date format provided.' };
  }
  if (end.getTime() <= start.getTime()) {
    return { valid: false, error: 'Return date & time must be after pickup date & time.' };
  }
  const hours = differenceInHours(end, start);
  if (hours < 2) {
    return { valid: false, error: 'Minimum rental duration is 2 hours.' };
  }
  const days = differenceInCalendarDays(end, start);
  if (days > 90) {
    return { valid: false, error: 'Maximum single online booking duration is 90 days.' };
  }
  return { valid: true };
}

function clampNonNegative(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

export function calculateBookingPrice(input: PriceCalculationInput): PriceCalculationResult {
  const safeDeposit = clampNonNegative(input.vehicle.pricing.securityDeposit);
  const dateCheck = validateBookingDates(input.pickupDate, input.returnDate);
  if (!dateCheck.valid) {
    return {
      validDates: false,
      errorMessage: dateCheck.error,
      totalHours: 0,
      durationLabel: '',
      durationUnits: 0,
      billableDays: 0,
      baseAmount: 0,
      weekendSurcharge: 0,
      addonsAmount: 0,
      additionalDriverAmount: 0,
      insuranceAmount: 0,
      subtotal: 0,
      discountAmount: 0,
      taxableAmount: 0,
      taxRatePercent: GST_TAX_PERCENT,
      taxAmount: 0,
      securityDeposit: safeDeposit,
      totalPayable: 0,
    };
  }

  const start = parseISO(input.pickupDate);
  const end = parseISO(input.returnDate);
  const totalHours = Math.max(2, differenceInHours(end, start));
  const rawDays = Math.max(1, Math.ceil(totalHours / 24));

  const hourlyRate = Math.max(0, input.vehicle.pricing.hourlyRate);
  const dailyRate = Math.max(0, input.vehicle.pricing.dailyRate);
  const weeklyRate = Math.max(0, input.vehicle.pricing.weeklyRate);
  const monthlyRate = Math.max(0, input.vehicle.pricing.monthlyRate);

  let durationUnits = rawDays;
  let baseAmount = 0;

  if (input.durationType === 'HOURLY') {
    durationUnits = totalHours;
    baseAmount = durationUnits * hourlyRate;
  } else if (input.durationType === 'WEEKLY') {
    durationUnits = Math.max(1, Math.ceil(rawDays / 7));
    baseAmount = durationUnits * weeklyRate;
  } else if (input.durationType === 'MONTHLY') {
    durationUnits = Math.max(1, Math.ceil(rawDays / 30));
    baseAmount = durationUnits * monthlyRate;
  } else {
    durationUnits = rawDays;
    baseAmount = durationUnits * dailyRate;
  }

  baseAmount = clampNonNegative(baseAmount);

  const weekendApplies = isWeekend(start) || isWeekend(end);
  const weekendSurcharge = weekendApplies
    ? clampNonNegative(baseAmount * Math.max(0, input.vehicle.pricing.weekendMultiplier - 1))
    : 0;

  const addonsDaily = input.selectedAddonIds.reduce((sum, id) => {
    const addon = BOOKING_ADDONS.find((a) => a.id === id);
    return sum + (addon ? Math.max(0, addon.dailyPrice) : 0);
  }, 0);
  const addonsAmount = clampNonNegative(addonsDaily * rawDays);
  const additionalDriverAmount = input.additionalDriver
    ? clampNonNegative(ADDITIONAL_DRIVER_DAILY_RATE * rawDays)
    : 0;

  const plan = INSURANCE_PLANS.find((p) => p.id === input.insurancePlan) ?? INSURANCE_PLANS[0];
  const insuranceAmount = clampNonNegative(Math.max(0, plan.dailyPrice) * rawDays);

  const subtotal = clampNonNegative(
    baseAmount + weekendSurcharge + addonsAmount + additionalDriverAmount + insuranceAmount
  );

  const vehicleDiscountPct = Math.max(0, Math.min(100, input.vehicle.pricing.discountPercent || 0));
  const vehicleDiscount = clampNonNegative((baseAmount * vehicleDiscountPct) / 100);
  const couponPercent = Math.max(0, Math.min(100, input.couponDiscountPercent || 0));
  const couponPercentDiscount = couponPercent ? clampNonNegative((subtotal * couponPercent) / 100) : 0;
  const couponFlat = Math.max(0, input.couponFlatDiscount ?? 0);

  const rawDiscount = vehicleDiscount + couponPercentDiscount + couponFlat;
  const discountAmount = clampNonNegative(Math.min(subtotal * 0.5, rawDiscount));
  const taxableAmount = clampNonNegative(subtotal - discountAmount);
  const taxAmount = clampNonNegative(taxableAmount * GST_TAX_RATE);
  const totalPayable = clampNonNegative(taxableAmount + taxAmount);

  return {
    validDates: true,
    totalHours,
    durationLabel: formatRentalDuration(totalHours),
    durationUnits,
    billableDays: rawDays,
    baseAmount,
    weekendSurcharge,
    addonsAmount,
    additionalDriverAmount,
    insuranceAmount,
    subtotal,
    discountAmount,
    taxableAmount,
    taxRatePercent: GST_TAX_PERCENT,
    taxAmount,
    securityDeposit: safeDeposit,
    totalPayable,
  };
}

export function calculateLateFee(expectedReturnIso: string, actualReturnIso: string, hourlyRate: number): number {
  const expected = parseISO(expectedReturnIso);
  const actual = parseISO(actualReturnIso);
  if (!isValid(expected) || !isValid(actual)) return 0;
  const lateHours = differenceInHours(actual, expected);
  if (lateHours <= 1) return 0; // 1 hour grace window
  return Math.round((lateHours - 1) * hourlyRate * 1.5);
}
