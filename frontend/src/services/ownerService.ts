import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { OwnerProfileUpdatePayload, Vehicle, VehicleOwner } from '../types/domain';
import { apiClient } from './apiClient';

export const ownerService = {
  async getOwners(): Promise<VehicleOwner[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<VehicleOwner[]>('/owners');
      return data;
    }
    return useMockRepository.getState().owners;
  },

  async getOwnerProfile(ownerId?: string): Promise<VehicleOwner | null> {
    if (!ENV.USE_MOCK_API) {
      const endpoint = ownerId ? `/owners/${ownerId}/profile` : '/owners/me/profile';
      const { data } = await apiClient.get<VehicleOwner>(endpoint);
      return data;
    }
    const owners = useMockRepository.getState().owners;
    if (!owners.length) return null;
    if (ownerId) {
      return owners.find((o) => o.id === ownerId) ?? null;
    }
    return owners[0];
  },

  async updateOwnerProfile(ownerId: string, payload: OwnerProfileUpdatePayload): Promise<VehicleOwner> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.put<VehicleOwner>(`/owners/${ownerId}/profile`, payload);
      return data;
    }
    const repo = useMockRepository.getState();
    const existing = repo.owners.find((o) => o.id === ownerId);
    if (!existing) {
      throw new Error('Owner profile not found');
    }
    repo.updateOwner(ownerId, payload);
    const updated = useMockRepository.getState().owners.find((o) => o.id === ownerId);
    if (!updated) {
      throw new Error('Failed to update owner profile');
    }
    return updated;
  },

  async getOwnerVehicles(ownerId: string): Promise<Vehicle[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<Vehicle[]>(`/owners/${ownerId}/vehicles`);
      return data;
    }
    return useMockRepository.getState().vehicles.filter((v) => v.ownerId === ownerId);
  },

  async addOwnerVehicle(vehicle: Vehicle): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.post('/vehicles', vehicle);
      return;
    }
    useMockRepository.getState().addVehicle(vehicle);
  },
};
