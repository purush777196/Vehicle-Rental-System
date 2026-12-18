import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { CustomerProfile, StaffMember } from '../types/domain';
import { apiClient } from './apiClient';

export const userService = {
  async getCustomers(): Promise<CustomerProfile[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<CustomerProfile[]>('/customers');
      return data;
    }
    return useMockRepository.getState().customers;
  },

  async updateCustomerProfile(id: string, patch: Partial<CustomerProfile>): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.patch(`/customers/${id}`, patch);
      return;
    }
    useMockRepository.getState().updateCustomer(id, patch);
  },

  async getStaff(): Promise<StaffMember[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<StaffMember[]>('/users/staff');
      return data;
    }
    return useMockRepository.getState().staff;
  },
};
