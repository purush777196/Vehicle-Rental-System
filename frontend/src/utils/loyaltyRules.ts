import type {
  Booking,
  LoyaltyReward,
  LoyaltyTier,
  LoyaltyTransaction,
  RedeemedRewardVoucher,
} from '../types/domain';
import { formatINR } from './formatters';

export interface LoyaltyTierRule {
  tier: LoyaltyTier;
  label: string;
  minPoints: number;
  multiplier: number;
  badgeClass: string;
  benefits: string[];
}

export const LOYALTY_CONFIG = {
  pointsPer100INR: 10,
  minAwardPoints: 10,
} as const;

export const LOYALTY_TIER_RULES: LoyaltyTierRule[] = [
  {
    tier: 'BRONZE',
    label: 'Bronze Member',
    minPoints: 0,
    multiplier: 1.0,
    badgeClass: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300',
    benefits: [
      'Earn 10 points per ₹100 on completed rentals',
      'Redeem points for instant INR rental discounts',
      'Standard 24/7 booking & roadside support',
    ],
  },
  {
    tier: 'SILVER',
    label: 'Silver Member',
    minPoints: 1000,
    multiplier: 1.2,
    badgeClass: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100',
    benefits: [
      '1.2x bonus loyalty points multiplier on every rental',
      'Access Silver-tier ₹600 & weekend percentage rewards',
      'Priority support response queue',
    ],
  },
  {
    tier: 'GOLD',
    label: 'Gold Member',
    minPoints: 3000,
    multiplier: 1.5,
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    benefits: [
      '1.5x loyalty points multiplier on all vehicle classes',
      'Complimentary 2-hour flexible pickup grace window',
      'Exclusive Gold weekend & EV discount rewards',
    ],
  },
  {
    tier: 'PLATINUM',
    label: 'Platinum Member',
    minPoints: 7000,
    multiplier: 2.0,
    badgeClass: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300',
    benefits: [
      '2.0x maximum points multiplier on every completed trip',
      'Zero-cancellation fee once per quarter (demo benefit)',
      'Dedicated VIP concierge & luxury upgrade vouchers',
    ],
  },
];

const TIER_ORDER: Record<LoyaltyTier, number> = {
  BRONZE: 0,
  SILVER: 1,
  GOLD: 2,
  PLATINUM: 3,
};

export function getTierRule(tier: LoyaltyTier): LoyaltyTierRule {
  return LOYALTY_TIER_RULES.find((r) => r.tier === tier) || LOYALTY_TIER_RULES[0];
}

export function isTierEligible(customerTier: LoyaltyTier, requiredTier: LoyaltyTier): boolean {
  return TIER_ORDER[customerTier] >= TIER_ORDER[requiredTier];
}

export function getTierForPoints(lifetimeEarnedPoints: number): LoyaltyTier {
  const safe = Math.max(0, lifetimeEarnedPoints);
  if (safe >= 7000) return 'PLATINUM';
  if (safe >= 3000) return 'GOLD';
  if (safe >= 1000) return 'SILVER';
  return 'BRONZE';
}

export interface TierProgressInfo {
  currentTier: LoyaltyTier;
  nextTier: LoyaltyTier | null;
  currentThreshold: number;
  nextThreshold: number | null;
  pointsToNext: number;
  progressPercent: number;
}

export function getTierProgress(lifetimeEarnedPoints: number): TierProgressInfo {
  const safe = Math.max(0, lifetimeEarnedPoints);
  const currentTier = getTierForPoints(safe);
  const idx = LOYALTY_TIER_RULES.findIndex((r) => r.tier === currentTier);
  const currentRule = LOYALTY_TIER_RULES[idx];
  const nextRule = LOYALTY_TIER_RULES[idx + 1] || null;

  if (!nextRule) {
    return {
      currentTier,
      nextTier: null,
      currentThreshold: currentRule.minPoints,
      nextThreshold: null,
      pointsToNext: 0,
      progressPercent: 100,
    };
  }

  const span = Math.max(1, nextRule.minPoints - currentRule.minPoints);
  const earnedInTier = Math.max(0, safe - currentRule.minPoints);
  const progressPercent = Math.min(100, Math.round((earnedInTier / span) * 100));

  return {
    currentTier,
    nextTier: nextRule.tier,
    currentThreshold: currentRule.minPoints,
    nextThreshold: nextRule.minPoints,
    pointsToNext: Math.max(0, nextRule.minPoints - safe),
    progressPercent,
  };
}

export function computePointsSummary(
  transactions: LoyaltyTransaction[],
  customerId: string
): { earnedPoints: number; redeemedPoints: number; availablePoints: number; currentTier: LoyaltyTier } {
  const customerTxns = transactions.filter((t) => t.customerId === customerId);
  const earnedPoints = customerTxns
    .filter((t) => t.type === 'EARNED' || t.type === 'BONUS')
    .reduce((sum, t) => sum + Math.max(0, t.points), 0);
  const redeemedPoints = customerTxns
    .filter((t) => t.type === 'REDEEMED' || t.type === 'EXPIRED')
    .reduce((sum, t) => sum + Math.max(0, t.points), 0);
  const availablePoints = Math.max(0, earnedPoints - redeemedPoints);
  return {
    earnedPoints,
    redeemedPoints,
    availablePoints,
    currentTier: getTierForPoints(earnedPoints),
  };
}

export function calculateEarnedPointsForBooking(
  booking: Pick<Booking, 'status' | 'totalAmount'>,
  tier: LoyaltyTier
): number {
  if (booking.status !== 'COMPLETED' || booking.totalAmount <= 0) return 0;
  const rule = getTierRule(tier);
  const basePoints = (booking.totalAmount / 100) * LOYALTY_CONFIG.pointsPer100INR;
  return Math.max(LOYALTY_CONFIG.minAwardPoints, Math.round(basePoints * rule.multiplier));
}

export function validateRewardRedemption(
  reward: LoyaltyReward | undefined,
  availablePoints: number,
  customerTier: LoyaltyTier
): { ok: boolean; error?: string } {
  if (!reward || !reward.active) {
    return { ok: false, error: 'Selected reward is no longer active.' };
  }
  if (!isTierEligible(customerTier, reward.minTier)) {
    return {
      ok: false,
      error: `${reward.title} requires ${reward.minTier} tier or higher.`,
    };
  }
  if (availablePoints < reward.pointsCost) {
    return {
      ok: false,
      error: `Insufficient points. You have ${availablePoints} pts, but need ${reward.pointsCost} pts.`,
    };
  }
  return { ok: true };
}

export function evaluateRewardVoucherEligibility(
  voucher: RedeemedRewardVoucher | undefined,
  customerId: string,
  subtotalBeforeDiscount: number
): { eligible: boolean; discountAmount: number; error?: string } {
  if (!voucher) {
    return { eligible: false, discountAmount: 0, error: 'Reward voucher was not found.' };
  }
  if (voucher.customerId !== customerId) {
    return { eligible: false, discountAmount: 0, error: 'You are not authorized to use this reward.' };
  }
  if (voucher.status !== 'AVAILABLE') {
    return { eligible: false, discountAmount: 0, error: 'This reward voucher has already been used.' };
  }
  if (subtotalBeforeDiscount < voucher.minBookingAmount) {
    return {
      eligible: false,
      discountAmount: 0,
      error: `Minimum booking amount of ${formatINR(voucher.minBookingAmount)} is required for ${voucher.rewardTitle}.`,
    };
  }

  const rawDiscount =
    voucher.discountType === 'PERCENT'
      ? Math.round((subtotalBeforeDiscount * voucher.discountValue) / 100)
      : Math.round(voucher.discountValue);
  const capped = voucher.maxDiscount > 0 ? Math.min(rawDiscount, voucher.maxDiscount) : rawDiscount;
  const discountAmount = Math.max(0, Math.min(Math.round(subtotalBeforeDiscount * 0.5), capped));

  return { eligible: true, discountAmount };
}
