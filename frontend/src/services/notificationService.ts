import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { AppNotification } from '../types/domain';
import { apiClient } from './apiClient';

export const notificationService = {
  async list(): Promise<AppNotification[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<AppNotification[]>('/notifications');
      return data;
    }
    return useMockRepository.getState().notifications;
  },

  async markRead(id: string): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.patch(`/notifications/${id}/read`);
      return;
    }
    useMockRepository.getState().markNotificationRead(id);
  },
};
