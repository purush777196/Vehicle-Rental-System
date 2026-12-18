import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { PaymentTransaction } from '../types/domain';
import { apiClient } from './apiClient';

export const paymentService = {
  async listPayments(): Promise<PaymentTransaction[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<PaymentTransaction[]>('/payments');
      return data;
    }
    return useMockRepository.getState().payments;
  },

  async recordSimulatedPayment(payment: PaymentTransaction): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.post('/payments', payment);
      return;
    }
    useMockRepository.getState().addPayment(payment);
  },
};
