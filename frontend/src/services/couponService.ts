import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import type { Coupon, CouponUsageRecord } from '../types/domain';
import {
  evaluateCouponEligibility,
  type CouponValidationInput,
  type CouponValidationResult,
} from '../utils/couponUtils';
import { apiClient } from './apiClient';

export type { CouponValidationInput, CouponValidationResult };
export { evaluateCouponEligibility };

/**
 * Promotional Coupons & Discounts Service.
 *
 * Backend Integration Status:
 * - Pending Spring Boot endpoints:
 *   GET  /api/promotions/coupons
 *   POST /api/promotions/coupons/validate
 *   GET  /api/customers/me/coupons/history
 * - Server-side validation MUST re-verify coupon expiry, usage limits,
 *   customer eligibility, and final INR totals at booking submission.
 */
export const couponService = {
  async listAvailableCoupons(): Promise<Coupon[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<Coupon[]>('/promotions/coupons');
      return data;
    }
    const todayKey = new Date().toISOString().slice(0, 10);
    return useMockRepository
      .getState()
      .coupons.filter((c) => c.active && c.validUntil >= todayKey && c.usageCount < c.usageLimit);
  },

  async listCustomerUsageHistory(customerId?: string): Promise<CouponUsageRecord[]> {
    const cid = customerId || useAppStore.getState().currentUser?.id || 'cust-01';
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<CouponUsageRecord[]>('/customers/me/coupons/history');
      return data;
    }
    return useMockRepository
      .getState()
      .couponUsages.filter((u) => u.customerId === cid);
  },

  async validateCoupon(input: CouponValidationInput): Promise<CouponValidationResult> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<CouponValidationResult>(
        '/promotions/coupons/validate',
        input
      );
      return data;
    }

    const repo = useMockRepository.getState();
    const customerId = input.customerId || useAppStore.getState().currentUser?.id || 'cust-01';
    const normalized = input.code.trim().toUpperCase();
    const found = repo.coupons.find((c) => c.code.toUpperCase() === normalized);

    return evaluateCouponEligibility(
      found,
      { ...input, customerId },
      repo.couponUsages
    );
  },
};
