import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import type { CustomerProfile, CustomerProfileUpdatePayload, StaffMember } from '../types/domain';
import { apiClient } from './apiClient';

function resolveMockCustomer(customerId?: string): CustomerProfile {
  const { customers } = useMockRepository.getState();
  const activeUserId = customerId || useAppStore.getState().currentUser?.id;
  const matched =
    (activeUserId && customers.find((c) => c.id === activeUserId)) ||
    customers.find((c) => c.id === 'cust-01') ||
    customers[0];

  if (!matched) {
    throw new Error('Customer profile record could not be found.');
  }

  return matched;
}

export const userService = {
  /**
   * Fetch the currently authenticated customer's profile.
   * Connects to GET /api/customers/me when backend mode is enabled;
   * falls back to the mock repository while Spring Boot backend is pending.
   */
  async getMyProfile(customerId?: string): Promise<CustomerProfile> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<CustomerProfile>('/customers/me');
      return data;
    }
    return resolveMockCustomer(customerId);
  },

  /**
   * Update the currently authenticated customer's editable profile fields.
   * Connects to PUT /api/customers/me when backend mode is enabled;
   * persists to the mock repository and syncs the active session summary in mock mode.
   */
  async updateMyProfile(
    payload: CustomerProfileUpdatePayload,
    customerId?: string
  ): Promise<CustomerProfile> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.put<CustomerProfile>('/customers/me', payload);
      const { currentUser, loginUser } = useAppStore.getState();
      if (currentUser) {
        loginUser({ ...currentUser, name: data.name });
      }
      return data;
    }

    const target = resolveMockCustomer(customerId);
    useMockRepository.getState().updateCustomer(target.id, payload);

    const { currentUser, loginUser } = useAppStore.getState();
    if (currentUser && (currentUser.id === target.id || currentUser.role === 'CUSTOMER')) {
      loginUser({ ...currentUser, name: payload.name });
    }

    return resolveMockCustomer(target.id);
  },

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
