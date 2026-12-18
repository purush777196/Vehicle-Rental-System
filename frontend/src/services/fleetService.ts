import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { Branch, FleetTransferRequest, VehicleStatus } from '../types/domain';
import { apiClient } from './apiClient';

export const fleetService = {
  async getBranches(): Promise<Branch[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<Branch[]>('/fleet/branches');
      return data;
    }
    return useMockRepository.getState().branches;
  },

  async updateVehicleStatus(vehicleId: string, status: VehicleStatus): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.patch(`/fleet/vehicles/${vehicleId}/status`, { status });
      return;
    }
    useMockRepository.getState().setVehicleStatus(vehicleId, status);
  },

  async requestTransfer(transfer: FleetTransferRequest): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.post('/fleet/transfers', transfer);
      return;
    }
    useMockRepository.getState().addTransferRequest(transfer);
  },
};
