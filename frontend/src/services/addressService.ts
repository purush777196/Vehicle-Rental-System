import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import type { Branch, SavedAddress, SavedAddressPayload } from '../types/domain';
import { apiClient } from './apiClient';
import { syncDashboardFromBackend } from './backendSync';

export const INDIAN_PIN_CODE_REGEX = /^[1-9]\d{5}$/;

export function formatSavedAddressDisplay(addr: Pick<SavedAddress, 'addressLine' | 'city' | 'state' | 'pinCode' | 'landmark'>): string {
  const base = `${addr.addressLine}, ${addr.city}, ${addr.state} - ${addr.pinCode}`;
  return addr.landmark ? `${base} (${addr.landmark})` : base;
}

export function findMatchingBranchForCity(city: string, branches: Branch[]): Branch | undefined {
  const normalized = city.trim().toLowerCase();
  if (!normalized) return undefined;
  return branches.find(
    (b) =>
      b.city.toLowerCase() === normalized ||
      b.city.toLowerCase().includes(normalized) ||
      normalized.includes(b.city.toLowerCase())
  );
}

function resolveCustomerId(customerId?: string): string {
  const active = customerId || useAppStore.getState().currentUser?.id;
  return active && active.startsWith('cust-') ? active : 'cust-01';
}

/**
 * Customer Saved Addresses & Pickup Location Service.
 *
 * Backend Integration Status:
 * - Pending Spring Boot endpoints:
 *   GET    /api/customers/me/addresses
 *   POST   /api/customers/me/addresses
 *   PUT    /api/customers/me/addresses/{id}
 *   DELETE /api/customers/me/addresses/{id}
 *   PATCH  /api/customers/me/addresses/{id}/default
 * - Customer ownership, PIN validation, duplicate checks, and supported pickup city/hub
 *   validation MUST be enforced server-side when Spring Boot backend is enabled.
 */
export const addressService = {
  async listMyAddresses(customerId?: string): Promise<SavedAddress[]> {
    const cid = resolveCustomerId(customerId);
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<SavedAddress[]>('/customers/me/addresses');
      return data;
    }
    return useMockRepository.getState().savedAddresses.filter((a) => a.customerId === cid);
  },

  async createAddress(
    payload: SavedAddressPayload,
    customerId?: string
  ): Promise<SavedAddress> {
    const cid = resolveCustomerId(customerId);
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<SavedAddress>('/customers/me/addresses', payload);
      await syncDashboardFromBackend();
      return data;
    }
    const res = useMockRepository.getState().addSavedAddress({ customerId: cid, payload });
    if (!res.ok || !res.address) {
      throw new Error(res.error || 'Unable to save address.');
    }
    return res.address;
  },

  async updateAddress(
    id: string,
    payload: SavedAddressPayload,
    customerId?: string
  ): Promise<SavedAddress> {
    const cid = resolveCustomerId(customerId);
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.put<SavedAddress>(
        `/customers/me/addresses/${id}`,
        payload
      );
      await syncDashboardFromBackend();
      return data;
    }
    const res = useMockRepository.getState().updateSavedAddress({
      id,
      customerId: cid,
      payload,
    });
    if (!res.ok || !res.address) {
      throw new Error(res.error || 'Unable to update address.');
    }
    return res.address;
  },

  async deleteAddress(id: string, customerId?: string): Promise<void> {
    const cid = resolveCustomerId(customerId);
    if (!ENV.USE_MOCK_API) {
      await apiClient.delete(`/customers/me/addresses/${id}`);
      await syncDashboardFromBackend();
      return;
    }
    const res = useMockRepository.getState().deleteSavedAddress({ id, customerId: cid });
    if (!res.ok) {
      throw new Error(res.error || 'Unable to delete address.');
    }
  },

  async setDefaultAddress(id: string, customerId?: string): Promise<SavedAddress> {
    const cid = resolveCustomerId(customerId);
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.patch<SavedAddress>(
        `/customers/me/addresses/${id}/default`
      );
      await syncDashboardFromBackend();
      return data;
    }
    const res = useMockRepository.getState().setDefaultSavedAddress({ id, customerId: cid });
    if (!res.ok || !res.address) {
      throw new Error(res.error || 'Unable to set default address.');
    }
    return res.address;
  },
};
