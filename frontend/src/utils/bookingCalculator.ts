import type { Booking, BookingAddon, InsurancePlan, Vehicle } from '../types/domain';
import { differenceInHours, differenceInCalendarDays, isWeekend, parseISO, isValid } from 'date-fns';

export const BOOKING_ADDONS: BookingAddon[] = [
  {
    id: 'gps',
    name: 'Offline GPS & Dashcam',
    dailyPrice: 250,
    description: 'Dual-channel HD dashcam with offline India highway maps.',
    eligibleCategories: ['CAR', 'SUV', 'LUXURY', 'ELECTRIC', 'VAN', 'COMMERCIAL'],
    available: true,
    maxQuantity: 1,
  },
  {
    id: 'child-seat',
    name: 'ISOFIX Child Safety Seat',
    dailyPrice: 300,
    description: 'Certified rear/forward-facing child seat for toddlers.',
    eligibleCategories: ['CAR', 'SUV', 'LUXURY', 'ELECTRIC', 'VAN'],
    available: true,
    maxQuantity: 2,
    incompatibleWith: ['helmet-kit'],
  },
  {
    id: 'helmet-kit',
    name: 'ISI Riding Gear / Extra Helmet',
    dailyPrice: 150,
    description: 'Sanitized full-face helmet and reflective riding vest.',
    eligibleCategories: ['BIKE', 'SCOOTER'],
    available: true,
    maxQuantity: 2,
    incompatibleWith: ['child-seat', 'chiller-box', 'fastag-unlimited'],
  },
  {
    id: 'roadside-assistance',
    name: '24/7 Priority Roadside Assistance',
    dailyPrice: 200,
    description: 'Round-the-clock breakdown towing, battery jump-start, and flat-tyre rescue.',
    eligibleCategories: ['CAR', 'BIKE', 'SCOOTER', 'SUV', 'LUXURY', 'ELECTRIC', 'VAN', 'COMMERCIAL'],
    available: true,
    maxQuantity: 1,
  },
  {
    id: 'fastag-unlimited',
    name: 'FASTag Highway Pass',
    dailyPrice: 400,
    description: 'Pre-loaded toll pass covering up to ₹500 daily highway tolls.',
    eligibleCategories: ['CAR', 'SUV', 'LUXURY', 'ELECTRIC', 'VAN', 'COMMERCIAL'],
    available: true,
    maxQuantity: 1,
    incompatibleWith: ['helmet-kit'],
  },
  {
    id: 'chiller-box',
    name: '12V Travel Cooler Box',
    dailyPrice: 200,
    description: 'Portable electric cooler ideal for road trips and hill drives.',
    eligibleCategories: ['CAR', 'SUV', 'LUXURY', 'ELECTRIC', 'VAN'],
    available: true,
    maxQuantity: 1,
    incompatibleWith: ['helmet-kit'],
  },
];

export const INSURANCE_PLANS: InsurancePlan[] = [
  {
    id: 'BASIC',
    tierLabel: 'Basic',
    name: 'Basic Third-Party Cover',
    dailyPrice: 0,
    coverageLimit: 'Statutory Third-Party',
    deductible: 15000,
    description: 'Included standard cover with ₹15,000 damage deductible.',
    exclusions: ['Own-vehicle collision or panel dents', 'Tyre, windshield, and key loss'],
  },
  {
    id: 'STANDARD',
    tierLabel: 'Standard',
    name: 'Standard Shield',
    dailyPrice: 350,
    coverageLimit: 'Up to ₹5,00,000',
    deductible: 5000,
    description: 'Covers collision & roadside towing with ₹5,000 deductible.',
    exclusions: ['Unpaved off-road trails', 'Personal belongings inside cabin'],
  },
  {
    id: 'ZERO_DEP',
    tierLabel: 'Premium',
    name: 'Zero-Depreciation Assure',
    dailyPrice: 750,
    coverageLimit: 'Up to ₹15,00,000',
    deductible: 0,
    description: 'Zero out-of-pocket damage deductible + priority replacement vehicle.',
    exclusions: ['Driving under intoxication', 'Traffic challans and toll penalties'],
  },
];

export const ADDITIONAL_DRIVER_DAILY_RATE = 200;
export const GST_TAX_RATE = 0.18;
export const GST_TAX_PERCENT = 18;

export function isAddonEligibleForVehicle(addon: BookingAddon, vehicle: Vehicle): boolean {
  if (addon.available === false) return false;
  if (!addon.eligibleCategories || addon.eligibleCategories.length === 0) return true;
  return addon.eligibleCategories.includes(vehicle.category);
}

export function getEligibleAddonsForVehicle(vehicle: Vehicle): BookingAddon[] {
  return BOOKING_ADDONS.filter((addon) => isAddonEligibleForVehicle(addon, vehicle));
}

export function sanitizeAddonSelection(
  vehicle: Vehicle,
  addonIds: string[],
  quantities: Record<string, number> = {}
): { selectedAddonIds: string[]; addonQuantities: Record<string, number> } {
  const uniqueIds = Array.from(new Set(addonIds));
  const keptIds: string[] = [];
  const nextQuantities: Record<string, number> = {};

  for (const id of uniqueIds) {
    const addon = BOOKING_ADDONS.find((a) => a.id === id);
    if (!addon || !isAddonEligibleForVehicle(addon, vehicle)) continue;

    const conflictsWithExisting = keptIds.some((keptId) => {
      const keptAddon = BOOKING_ADDONS.find((a) => a.id === keptId);
      return (
        addon.incompatibleWith?.includes(keptId) ||
        keptAddon?.incompatibleWith?.includes(id)
      );
    });
    if (conflictsWithExisting) continue;

    const maxQty = Math.max(1, addon.maxQuantity ?? 1);
    const rawQty = quantities[id] ?? 1;
    const clampedQty = Math.max(1, Math.min(maxQty, Math.floor(Number.isFinite(rawQty) ? rawQty : 1)));
    keptIds.push(id);
    nextQuantities[id] = clampedQty;
  }

  return { selectedAddonIds: keptIds, addonQuantities: nextQuantities };
}

export interface PriceCalculationInput {
  vehicle: Vehicle;
  pickupDate: string;
  returnDate: string;
  durationType: 'HOURLY' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
  selectedAddonIds: string[];
  addonQuantities?: Record<string, number>;
  additionalDriver?: boolean;
  insurancePlan: 'BASIC' | 'STANDARD' | 'ZERO_DEP';
  couponDiscountPercent?: number;
  couponFlatDiscount?: number;
  couponMaxDiscount?: number;
  rewardDiscountPercent?: number;
  rewardFlatDiscount?: number;
  rewardMaxDiscount?: number;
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

function paise(amount: number): number {
  return Number.isFinite(amount) ? Math.max(0, Math.round(amount * 100)) : 0;
}

// Round half up to one paise, using integer basis points for percentage charges.
function percentage(amount: number, percent: number): number {
  const units = BigInt(paise(amount)) * BigInt(Math.round(percent * 100));
  return Number((units + 5000n) / 10000n) / 100;
}

function clampNonNegative(value: number): number {
  return paise(value) / 100;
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
    baseAmount = durationUnits * paise(hourlyRate) / 100;
  } else if (input.durationType === 'WEEKLY') {
    durationUnits = Math.max(1, Math.ceil(rawDays / 7));
    baseAmount = durationUnits * paise(weeklyRate) / 100;
  } else if (input.durationType === 'MONTHLY') {
    durationUnits = Math.max(1, Math.ceil(rawDays / 30));
    baseAmount = durationUnits * paise(monthlyRate) / 100;
  } else {
    durationUnits = rawDays;
    baseAmount = durationUnits * paise(dailyRate) / 100;
  }

  baseAmount = clampNonNegative(baseAmount);

  const weekendApplies = isWeekend(start) || isWeekend(end);
  const weekendSurcharge = weekendApplies
    ? percentage(baseAmount, Math.max(0, input.vehicle.pricing.weekendMultiplier - 1) * 100)
    : 0;

  const { selectedAddonIds: sanitizedAddons, addonQuantities } = sanitizeAddonSelection(
    input.vehicle,
    input.selectedAddonIds,
    input.addonQuantities
  );

  const addonsDaily = sanitizedAddons.reduce((sum, id) => {
    const addon = BOOKING_ADDONS.find((a) => a.id === id);
    const qty = addonQuantities[id] ?? 1;
    return sum + (addon ? Math.max(0, addon.dailyPrice) * qty : 0);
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
  const vehicleDiscount = percentage(baseAmount, vehicleDiscountPct);
  const couponPercent = Math.max(0, Math.min(100, input.couponDiscountPercent || 0));
  const rawPercentDiscount = couponPercent ? percentage(subtotal, couponPercent) : 0;
  const maxCouponCap =
    typeof input.couponMaxDiscount === 'number' && input.couponMaxDiscount > 0
      ? input.couponMaxDiscount
      : Infinity;
  const couponPercentDiscount = Math.min(rawPercentDiscount, maxCouponCap);
  const couponFlat = Math.min(Math.max(0, input.couponFlatDiscount ?? 0), maxCouponCap);

  const rewardPercent = Math.max(0, Math.min(100, input.rewardDiscountPercent || 0));
  const rawRewardPct = rewardPercent ? percentage(subtotal, rewardPercent) : 0;
  const maxRewardCap =
    typeof input.rewardMaxDiscount === 'number' && input.rewardMaxDiscount > 0
      ? input.rewardMaxDiscount
      : Infinity;
  const rewardPercentDiscount = Math.min(rawRewardPct, maxRewardCap);
  const rewardFlat = Math.min(Math.max(0, input.rewardFlatDiscount ?? 0), maxRewardCap);

  const rawDiscount =
    vehicleDiscount + couponPercentDiscount + couponFlat + rewardPercentDiscount + rewardFlat;
  const discountAmount = clampNonNegative(Math.min(percentage(subtotal, 50), rawDiscount));
  const taxableAmount = clampNonNegative(subtotal - discountAmount);
  const taxAmount = percentage(taxableAmount, GST_TAX_PERCENT);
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

export interface ExtensionCalculationResult {
  valid: boolean;
  error?: string;
  additionalHours: number;
  additionalDurationLabel: string;
  originalAmount: number;
  additionalAmount: number;
  revisedTotal: number;
  quote: PriceCalculationResult | null;
}

export function calculateExtensionCharges(
  booking: Booking,
  vehicle: Vehicle,
  newReturnIso: string
): ExtensionCalculationResult {
  const originalAmount = clampNonNegative(booking.totalAmount);
  const currentRet = parseISO(booking.returnDate);
  const nextRet = parseISO(newReturnIso);

  if (!isValid(currentRet) || !isValid(nextRet)) {
    return {
      valid: false,
      error: 'Invalid return date & time.',
      additionalHours: 0,
      additionalDurationLabel: '',
      originalAmount,
      additionalAmount: 0,
      revisedTotal: originalAmount,
      quote: null,
    };
  }

  if (nextRet.getTime() <= currentRet.getTime()) {
    return {
      valid: false,
      error: 'New return date & time must be after the current return date & time.',
      additionalHours: 0,
      additionalDurationLabel: '',
      originalAmount,
      additionalAmount: 0,
      revisedTotal: originalAmount,
      quote: null,
    };
  }

  const additionalHours = differenceInHours(nextRet, currentRet);
  if (additionalHours < 2) {
    return {
      valid: false,
      error: 'Minimum rental extension duration is 2 hours.',
      additionalHours,
      additionalDurationLabel: '',
      originalAmount,
      additionalAmount: 0,
      revisedTotal: originalAmount,
      quote: null,
    };
  }

  const dateCheck = validateBookingDates(booking.returnDate, newReturnIso);
  if (!dateCheck.valid) {
    return {
      valid: false,
      error: dateCheck.error,
      additionalHours,
      additionalDurationLabel: '',
      originalAmount,
      additionalAmount: 0,
      revisedTotal: originalAmount,
      quote: null,
    };
  }

  const quote = calculateBookingPrice({
    vehicle,
    pickupDate: booking.returnDate,
    returnDate: newReturnIso,
    durationType: additionalHours < 24 ? 'HOURLY' : 'DAILY',
    selectedAddonIds: booking.addons,
    addonQuantities: booking.addonQuantities,
    additionalDriver: booking.additionalDriver,
    insurancePlan: booking.insurancePlan,
  });

  const additionalAmount = clampNonNegative(quote.totalPayable);
  return {
    valid: true,
    additionalHours,
    additionalDurationLabel: formatRentalDuration(additionalHours),
    originalAmount,
    additionalAmount,
    revisedTotal: originalAmount + additionalAmount,
    quote,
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
