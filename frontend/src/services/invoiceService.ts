import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { Booking, PaymentTransaction } from '../types/domain';
import { apiClient } from './apiClient';

export interface InvoicePreviewData {
  invoiceNumber: string;
  booking?: Booking;
  payment?: PaymentTransaction;
  gstNumber: string;
}

export const invoiceService = {
  async getInvoiceByBookingId(bookingId: string): Promise<InvoicePreviewData> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<InvoicePreviewData>(`/invoices/booking/${bookingId}`);
      return data;
    }
    const repo = useMockRepository.getState();
    const booking = repo.bookings.find((b) => b.id === bookingId);
    const payment = repo.payments.find((p) => p.bookingId === bookingId);
    return {
      invoiceNumber: payment?.invoiceNumber ?? `INV-DS-${booking?.referenceCode ?? 'DEMO'}`,
      booking,
      payment,
      gstNumber: '29AABCD1289F1Z5',
    };
  },
};
