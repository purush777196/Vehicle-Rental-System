import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { AuditLog, Coupon } from '../types/domain';
import { apiClient } from './apiClient';

export const adminService = {
  async listAuditLogs(): Promise<AuditLog[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<AuditLog[]>('/admin/audit-logs');
      return data;
    }
    return useMockRepository.getState().auditLogs;
  },

  async listCoupons(): Promise<Coupon[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<Coupon[]>('/admin/coupons');
      return data;
    }
    return useMockRepository.getState().coupons;
  },
};
