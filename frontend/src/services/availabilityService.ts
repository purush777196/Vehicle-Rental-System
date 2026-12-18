import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import { apiClient } from './apiClient';

export const availabilityService = {
  async checkAvailability(vehicleId: string, pickupDate: string, returnDate: string) {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<{ available: boolean; conflictRef?: string }>('/availability/check', {
        params: { vehicleId, pickupDate, returnDate },
      });
      return data;
    }
    return useMockRepository.getState().checkVehicleAvailability(vehicleId, pickupDate, returnDate);
  },
};
