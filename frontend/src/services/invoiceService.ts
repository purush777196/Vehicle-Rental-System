import { ENV } from '../config/env';
import {
  computeInvoicePaymentMetrics,
  useMockRepository,
} from '../mocks/mockRepository';
import type { Booking, CustomerInvoice, PaymentTransaction } from '../types/domain';
import { apiClient } from './apiClient';

export interface InvoicePreviewData {
  invoiceNumber: string;
  booking?: Booking;
  payment?: PaymentTransaction;
  invoice?: CustomerInvoice;
  gstNumber: string;
}

export interface GenerateInvoiceResult {
  ok: boolean;
  invoice?: CustomerInvoice;
  alreadyExists?: boolean;
  error?: string;
}

export const invoiceService = {
  async listCustomerInvoices(customerId: string): Promise<CustomerInvoice[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<CustomerInvoice[]>('/customers/me/invoices');
      return data;
    }

    const { invoices, bookings, payments } = useMockRepository.getState();
    return invoices
      .filter((inv) => inv.customerId === customerId)
      .map((inv) => {
        const linkedBooking = bookings.find((b) => b.id === inv.bookingId);
        if (!linkedBooking) return inv;
        const { paidAmount, paymentStatus } = computeInvoicePaymentMetrics(
          linkedBooking,
          payments
        );
        return {
          ...inv,
          totalAmount: linkedBooking.totalAmount,
          paidAmount,
          paymentStatus,
        };
      });
  },

  async generateInvoice(bookingId: string, customerId: string): Promise<GenerateInvoiceResult> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<CustomerInvoice>('/customers/me/invoices', {
        bookingId,
      });
      return { ok: true, invoice: data };
    }
    return useMockRepository.getState().generateCustomerInvoice(bookingId, customerId);
  },

  async getInvoiceByBookingId(bookingId: string, customerId?: string): Promise<InvoicePreviewData> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<InvoicePreviewData>(`/invoices/booking/${bookingId}`);
      return data;
    }

    const repo = useMockRepository.getState();
    const booking = repo.bookings.find((b) => b.id === bookingId);
    if (booking && customerId && booking.customerId !== customerId) {
      throw new Error('You are not authorized to access this invoice.');
    }

    const existingInv = repo.invoices.find((i) => i.bookingId === bookingId);
    const payment = repo.payments.find((p) => p.bookingId === bookingId);

    return {
      invoiceNumber: existingInv?.invoiceNumber ?? payment?.invoiceNumber ?? `INV-DS-${booking?.referenceCode ?? 'DEMO'}`,
      booking,
      payment,
      invoice: existingInv,
      gstNumber: '29AABCD1289F1Z5',
    };
  },
};
