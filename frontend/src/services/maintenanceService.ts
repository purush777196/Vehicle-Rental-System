import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { MaintenanceRecord } from '../types/domain';
import { apiClient } from './apiClient';
import { syncDashboardFromBackend } from './backendSync';

export const maintenanceService = {
  async listRecords(): Promise<MaintenanceRecord[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<MaintenanceRecord[]>('/maintenance');
      return data;
    }
    return useMockRepository.getState().maintenance;
  },

  async createRecord(record: MaintenanceRecord): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.post('/maintenance', record);
      await syncDashboardFromBackend();
      return;
    }
    useMockRepository.getState().addMaintenance(record);
  },

  async updateRecord(id: string, patch: Partial<MaintenanceRecord>): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.patch(`/maintenance/${id}`, patch);
      await syncDashboardFromBackend();
      return;
    }
    useMockRepository.getState().updateMaintenance(id, patch);
  },
};
