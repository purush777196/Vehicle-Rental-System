import type { Coupon, CouponUsageRecord, VehicleCategory } from '../types/domain';
import { formatINR } from './formatters';

export interface CouponValidationInput {
  code: string;
  customerId?: string;
  subtotalBeforeDiscount: number;
  vehicleCategory?: VehicleCategory;
  currentlyAppliedCode?: string;
  now?: Date;
}

export interface CouponValidationResult {
  valid: boolean;
  coupon?: Coupon;
  discountAmount: number;
  error?: string;
}

export function evaluateCouponEligibility(
  coupon: Coupon | undefined,
  input: CouponValidationInput,
  usageHistory: CouponUsageRecord[]
): CouponValidationResult {
  const normalizedCode = input.code.trim().toUpperCase();
  if (!normalizedCode) {
    return { valid: false, discountAmount: 0, error: 'Please enter a coupon code.' };
  }

  if (!coupon) {
    return {
      valid: false,
      discountAmount: 0,
      error: `Coupon "${normalizedCode}" is invalid or does not exist.`,
    };
  }

  if (
    input.currentlyAppliedCode &&
    input.currentlyAppliedCode.trim().toUpperCase() === coupon.code.toUpperCase()
  ) {
    return {
      valid: false,
      discountAmount: 0,
      error: `Coupon ${coupon.code} is already applied to this booking.`,
    };
  }

  if (!coupon.active) {
    return {
      valid: false,
      discountAmount: 0,
      error: `Coupon ${coupon.code} is currently inactive.`,
    };
  }

  const todayKey = (input.now || new Date()).toISOString().slice(0, 10);
  if (coupon.validUntil < todayKey) {
    return {
      valid: false,
      discountAmount: 0,
      error: `Coupon ${coupon.code} expired on ${coupon.validUntil}.`,
    };
  }

  if (coupon.usageCount >= coupon.usageLimit) {
    return {
      valid: false,
      discountAmount: 0,
      error: `Coupon ${coupon.code} has reached its maximum redemption limit.`,
    };
  }

  if (input.subtotalBeforeDiscount < coupon.minOrderAmount) {
    return {
      valid: false,
      discountAmount: 0,
      error: `Minimum booking amount of ${formatINR(coupon.minOrderAmount)} is required for ${coupon.code}.`,
    };
  }

  if (
    input.vehicleCategory &&
    coupon.eligibleCategories &&
    coupon.eligibleCategories.length > 0 &&
    !coupon.eligibleCategories.includes(input.vehicleCategory)
  ) {
    return {
      valid: false,
      discountAmount: 0,
      error: `Coupon ${coupon.code} is only valid for ${coupon.eligibleCategories.join(', ')} vehicles.`,
    };
  }

  if (coupon.singleUsePerCustomer && input.customerId) {
    const alreadyRedeemed = usageHistory.some(
      (u) =>
        u.customerId === input.customerId &&
        u.couponCode.toUpperCase() === coupon.code.toUpperCase()
    );
    if (alreadyRedeemed) {
      return {
        valid: false,
        discountAmount: 0,
        error: `You have already used coupon ${coupon.code} on a previous booking.`,
      };
    }
  }

  const rawDiscount =
    coupon.discountType === 'PERCENT'
      ? Math.round((input.subtotalBeforeDiscount * coupon.discountValue) / 100)
      : Math.round(coupon.discountValue);

  const cappedByCoupon =
    coupon.maxDiscount > 0 ? Math.min(rawDiscount, coupon.maxDiscount) : rawDiscount;
  const discountAmount = Math.max(
    0,
    Math.min(Math.round(input.subtotalBeforeDiscount * 0.5), cappedByCoupon)
  );

  return {
    valid: true,
    coupon,
    discountAmount,
  };
}
