import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { PaymentTransaction } from '../types/domain';
import { apiClient } from './apiClient';
import { syncDashboardFromBackend } from './backendSync';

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
      await apiClient.post('/payments', {
        ...payment,
        idempotencyKey: `${payment.bookingId}-${payment.type}-${payment.id}`,
      });
      await syncDashboardFromBackend();
      return;
    }
    useMockRepository.getState().addPayment(payment);
  },

  async recordAdditionalReturnCharge(payment: PaymentTransaction): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await syncDashboardFromBackend();
      return;
    }
    useMockRepository.getState().addPayment(payment);
  },

  async updatePaymentStatus(paymentId: string, status: PaymentTransaction['status']): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.patch(`/payments/${paymentId}/status`, { status });
      await syncDashboardFromBackend();
      return;
    }
    useMockRepository.getState().updatePaymentStatus(paymentId, status);
  },

  async releaseOwnerPayout(ownerId: string, businessName: string, amount: number): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.post(`/payouts/${ownerId}/release`);
      await syncDashboardFromBackend();
      return;
    }
    const repo = useMockRepository.getState();
    repo.addPayment({
      id: `pay-${Date.now()}`,
      invoiceNumber: `PAYOUT-${Date.now().toString().slice(-5)}`,
      bookingId: 'bkg-001',
      bookingRef: 'BATCH-PAYOUT',
      customerId: ownerId,
      customerName: businessName,
      ownerId,
      type: 'OWNER_PAYOUT',
      method: 'BANK_TRANSFER',
      amount,
      taxAmount: 0,
      commissionAmount: 0,
      status: 'SUCCESS',
      createdAt: new Date().toISOString(),
      referenceId: `SIM-NEFT-${Date.now()}`,
    });
    repo.updateOwner(ownerId, { pendingPayout: 0 });
  },
};
