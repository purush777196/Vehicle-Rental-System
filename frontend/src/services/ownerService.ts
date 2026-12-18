import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { Vehicle, VehicleOwner } from '../types/domain';
import { apiClient } from './apiClient';

export const ownerService = {
  async getOwners(): Promise<VehicleOwner[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<VehicleOwner[]>('/owners');
      return data;
    }
    return useMockRepository.getState().owners;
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
