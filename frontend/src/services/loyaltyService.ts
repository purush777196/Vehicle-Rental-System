import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import type {
  LoyaltyReward,
  LoyaltyTier,
  LoyaltyTransaction,
  RedeemedRewardVoucher,
} from '../types/domain';
import {
  computePointsSummary,
  getTierProgress,
  type TierProgressInfo,
} from '../utils/loyaltyRules';
import { apiClient } from './apiClient';
import { syncDashboardFromBackend } from './backendSync';

export interface CustomerLoyaltyOverview {
  customerId: string;
  earnedPoints: number;
  redeemedPoints: number;
  availablePoints: number;
  currentTier: LoyaltyTier;
  progress: TierProgressInfo;
  transactions: LoyaltyTransaction[];
  rewards: LoyaltyReward[];
  vouchers: RedeemedRewardVoucher[];
}

function resolveCustomerId(customerId?: string): string {
  const active = customerId || useAppStore.getState().currentUser?.id;
  return active && active.startsWith('cust-') ? active : 'cust-01';
}

/**
 * Customer Loyalty Points & Rewards Service.
 *
 * Backend Integration Status:
 * - Pending Spring Boot endpoints:
 *   GET  /api/customers/me/loyalty
 *   GET  /api/loyalty/rewards
 *   POST /api/loyalty/rewards/{rewardId}/redeem
 *   POST /api/loyalty/bookings/{bookingId}/award
 * - Points calculation, tier promotion, duplicate-booking protection, and reward
 *   redemption balances MUST be enforced transactionally by the future Java backend.
 */
export const loyaltyService = {
  async getCustomerLoyaltyOverview(customerId?: string): Promise<CustomerLoyaltyOverview> {
    const cid = resolveCustomerId(customerId);
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<CustomerLoyaltyOverview>('/customers/me/loyalty');
      return data;
    }

    const repo = useMockRepository.getState();
    const summary = computePointsSummary(repo.loyaltyTransactions, cid);
    return {
      customerId: cid,
      ...summary,
      progress: getTierProgress(summary.earnedPoints),
      transactions: repo.loyaltyTransactions.filter((t) => t.customerId === cid),
      rewards: repo.loyaltyRewards.filter((r) => r.active),
      vouchers: repo.redeemedRewards.filter((v) => v.customerId === cid),
    };
  },

  async redeemReward(
    rewardId: string,
    customerId?: string
  ): Promise<RedeemedRewardVoucher> {
    const cid = resolveCustomerId(customerId);
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<RedeemedRewardVoucher>(
        `/loyalty/rewards/${rewardId}/redeem`
      );
      await syncDashboardFromBackend();
      return data;
    }

    const res = useMockRepository.getState().redeemLoyaltyReward({
      customerId: cid,
      rewardId,
    });
    if (!res.ok || !res.voucher) {
      throw new Error(res.error || 'Unable to redeem reward.');
    }
    return res.voucher;
  },

  async awardPointsForBooking(bookingId: string): Promise<{ pointsAwarded: number }> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<{ pointsAwarded: number }>(
        `/loyalty/bookings/${bookingId}/award`
      );
      await syncDashboardFromBackend();
      return data;
    }
    const res = useMockRepository.getState().awardBookingLoyaltyPoints(bookingId);
    if (!res.ok) {
      throw new Error(res.error || 'Unable to award loyalty points.');
    }
    return { pointsAwarded: res.pointsAwarded };
  },
};
