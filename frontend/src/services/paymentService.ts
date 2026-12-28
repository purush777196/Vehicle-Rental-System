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

  async listCustomerPayments(customerId: string): Promise<PaymentTransaction[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<PaymentTransaction[]>('/customers/me/payments');
      return data;
    }
    const { payments, bookings } = useMockRepository.getState();
    return payments
      .filter((p) => p.customerId === customerId && p.type !== 'OWNER_PAYOUT')
      .map((p) => {
        const linked = bookings.find((b) => b.id === p.bookingId);
        return {
          ...p,
          vehicleName: p.vehicleName || linked?.vehicleName,
          refundAmount:
            p.refundAmount ??
            (p.type === 'REFUND' || p.status === 'REFUNDED'
              ? p.amount
              : linked?.paymentStatus === 'REFUNDED'
                ? linked.refundAmount ?? 0
                : 0),
        };
      });
  },

  async recordSimulatedPayment(payment: PaymentTransaction): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.post('/payments', payment);
      return;
    }
    useMockRepository.getState().addPayment(payment);
  },
};
