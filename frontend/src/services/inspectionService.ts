import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { InspectionRecord } from '../types/domain';
import { apiClient } from './apiClient';

export const inspectionService = {
  async listInspections(): Promise<InspectionRecord[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<InspectionRecord[]>('/inspections');
      return data;
    }
    return useMockRepository.getState().inspections;
  },

  async submitInspection(record: InspectionRecord): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.post('/inspections', record);
      return;
    }
    useMockRepository.getState().addInspection(record);
  },
};
