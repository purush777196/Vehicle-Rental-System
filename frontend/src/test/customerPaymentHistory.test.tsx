import { describe, it, expect, beforeEach, vi } from 'vitest';
import { addDays, formatISO } from 'date-fns';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { CustomerPaymentsPage } from '../dashboards/customer/CustomerPaymentsPage';
import { buildPaymentReceiptText } from '../utils/paymentReceipt';
import { paymentService } from '../services/paymentService';
import { bookingService } from '../services/bookingService';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import type { PaymentTransaction } from '../types/domain';

function makePayment(overrides: Partial<PaymentTransaction> = {}): PaymentTransaction {
  return {
    id: `pay-${Math.random().toString(36).slice(2, 8)}`,
    invoiceNumber: 'INV-DS-26-9901',
    bookingId: 'bkg-001',
    bookingRef: 'DS-2026-1041',
    customerId: 'cust-01',
    customerName: 'Aarav Sharma',
    ownerId: 'own-01',
    vehicleName: 'Mahindra XUV700 AX7L',
    type: 'RENTAL_PAYMENT',
    method: 'UPI',
    amount: 10000,
    taxAmount: 1525,
    commissionAmount: 1200,
    status: 'SUCCESS',
    createdAt: '2026-12-20T10:00:00.000Z',
    referenceId: `SIM-TXN-${Math.floor(100000 + Math.random() * 899999)}`,
    notes: 'Demo payment',
    ...overrides,
  };
}

describe('Customer Payment History & Transaction Details', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('shows error alert with Retry and empty state when no payments exist', async () => {
    const user = userEvent.setup();
    const listSpy = vi
      .spyOn(paymentService, 'listCustomerPayments')
      .mockRejectedValueOnce(new Error('Payment ledger unavailable'))
      .mockResolvedValueOnce([]);

    render(
      <MemoryRouter>
        <CustomerPaymentsPage />
      </MemoryRouter>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Payment ledger unavailable');
    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByTestId('payments-empty')).toBeInTheDocument();
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it('displays summary totals, status badges, search, filters, sorting, pagination, details modal, receipt & CSV export', async () => {
    const user = userEvent.setup();
    const linkedBooking = useMockRepository.getState().bookings[0];

    const txList: PaymentTransaction[] = [
      makePayment({
        id: 'p1',
        referenceId: 'SIM-TXN-100001',
        bookingId: linkedBooking.id,
        bookingRef: linkedBooking.referenceCode,
        vehicleName: linkedBooking.vehicleName,
        amount: 12000,
        status: 'SUCCESS',
        method: 'UPI',
        createdAt: '2026-12-24T10:00:00.000Z',
      }),
      makePayment({
        id: 'p2',
        referenceId: 'SIM-TXN-100002',
        bookingId: linkedBooking.id,
        bookingRef: 'DS-2026-2002',
        vehicleName: 'Hyundai Creta SX',
        amount: 5000,
        status: 'PENDING',
        method: 'NET_BANKING',
        createdAt: '2026-12-23T10:00:00.000Z',
      }),
      makePayment({
        id: 'p3',
        referenceId: 'SIM-TXN-100003',
        bookingId: 'bkg-none',
        bookingRef: 'DS-2026-2003',
        vehicleName: 'Tata Nexon EV Max',
        amount: 4000,
        status: 'FAILED',
        method: 'CARD_SIMULATED',
        createdAt: '2026-12-22T10:00:00.000Z',
      }),
      makePayment({
        id: 'p4',
        referenceId: 'SIM-TXN-100004',
        bookingId: 'bkg-none',
        bookingRef: 'DS-2026-2004',
        vehicleName: 'Kia Seltos GTX+',
        type: 'REFUND',
        amount: 3500,
        refundAmount: 3500,
        status: 'REFUNDED',
        method: 'UPI',
        createdAt: '2026-12-21T10:00:00.000Z',
      }),
      makePayment({
        id: 'p5',
        referenceId: 'SIM-TXN-100005',
        bookingId: linkedBooking.id,
        bookingRef: 'DS-2026-2005',
        vehicleName: 'BMW 330i M Sport',
        amount: 8000,
        status: 'SUCCESS',
        method: 'WALLET',
        createdAt: '2026-12-20T10:00:00.000Z',
      }),
      makePayment({
        id: 'p6',
        referenceId: 'SIM-TXN-100006',
        bookingId: linkedBooking.id,
        bookingRef: 'DS-2026-2006',
        vehicleName: 'Royal Enfield Meteor 350',
        amount: 1500,
        status: 'SUCCESS',
        method: 'UPI',
        createdAt: '2026-12-18T10:00:00.000Z',
      }),
    ];

    vi.spyOn(paymentService, 'listCustomerPayments').mockResolvedValue(txList);

    const createObjectUrlMock = vi.fn(() => 'blob:payment-export');
    const revokeObjectUrlMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectUrlMock, configurable: true, writable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectUrlMock, configurable: true, writable: true });

    render(
      <MemoryRouter>
        <CustomerPaymentsPage />
      </MemoryRouter>
    );

    // Summary totals: Paid = 12000 + 8000 + 1500 = ₹21,500; Pending = ₹5,000; Refunded = ₹3,500
    expect(await screen.findByTestId('summary-total-paid')).toHaveTextContent('₹21,500');
    expect(screen.getByTestId('summary-pending')).toHaveTextContent('₹5,000');
    expect(screen.getByTestId('summary-refunded')).toHaveTextContent('₹3,500');

    // Pagination (6 transactions -> page 1 has 5, page 2 has SIM-TXN-100006)
    expect(screen.getByTestId('payment-badge-SIM-TXN-100001')).toHaveTextContent('SUCCESS');
    expect(screen.getByTestId('payment-badge-SIM-TXN-100002')).toHaveTextContent('PENDING');
    expect(screen.getByTestId('payment-badge-SIM-TXN-100003')).toHaveTextContent('FAILED');
    expect(screen.getByTestId('payment-badge-SIM-TXN-100004')).toHaveTextContent('REFUNDED');
    expect(screen.getByText(/page 1 of 2/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /next/i }));
    expect(await screen.findByTestId('payment-row-SIM-TXN-100006')).toBeInTheDocument();

    // Filter by REFUNDED status -> resets to page 1 & shows refund details modal
    await user.selectOptions(screen.getByLabelText(/payment status filter/i), 'REFUNDED');
    const refundRow = await screen.findByTestId('payment-row-SIM-TXN-100004');
    await user.click(within(refundRow).getByRole('button', { name: /details/i }));

    const modal = await screen.findByTestId('transaction-details-modal');
    expect(within(modal).getByTestId('detail-refund-box')).toHaveTextContent('₹3,500');
    expect(within(modal).getByTestId('detail-rental-charges')).toBeInTheDocument();
    expect(within(modal).getByTestId('detail-taxes')).toBeInTheDocument();
    expect(within(modal).getByTestId('detail-discounts')).toBeInTheDocument();
    expect(within(modal).getByTestId('detail-deposit')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /download receipt/i }));
    expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: /^close$/i }));

    // Reset filters, search by transaction ID, and export CSV
    await user.click(screen.getByRole('button', { name: /reset filters/i }));
    await user.type(screen.getByLabelText(/search transaction id or booking ref/i), 'SIM-TXN-100001');
    expect(screen.getByTestId('payment-row-SIM-TXN-100001')).toBeInTheDocument();
    expect(screen.queryByTestId('payment-row-SIM-TXN-100002')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /export csv/i }));
    expect(createObjectUrlMock).toHaveBeenCalledTimes(2);
    expect(revokeObjectUrlMock).toHaveBeenCalledTimes(2);

    const receipt = buildPaymentReceiptText({
      tx: txList[0],
      booking: linkedBooking,
      vehicleName: linkedBooking.vehicleName,
      displayStatus: 'SUCCESS',
      refundStatus: 'NONE',
      refundAmount: 0,
      rentalCharges: linkedBooking.baseAmount + linkedBooking.addonsAmount + linkedBooking.insuranceAmount,
      taxAmount: linkedBooking.taxAmount,
      discountAmount: linkedBooking.discountAmount,
      securityDeposit: linkedBooking.securityDeposit,
    });
    expect(receipt).toContain('SIM-TXN-100001');
    expect(receipt).toContain(linkedBooking.referenceCode);
  });

  it('synchronizes booking cancellation refunds directly into CustomerPaymentsPage', async () => {
    const futurePickup = formatISO(addDays(new Date(), 4));
    const futureReturn = formatISO(addDays(new Date(), 6));
    const baseBooking = useMockRepository.getState().bookings[0];

    useMockRepository.setState((state) => ({
      bookings: [
        {
          ...baseBooking,
          id: 'bkg-sync-pay-1',
          referenceCode: 'DS-2026-4411',
          customerId: 'cust-01',
          status: 'CONFIRMED',
          paymentStatus: 'PAID',
          totalAmount: 9500,
          pickupDate: futurePickup,
          returnDate: futureReturn,
        },
        ...state.bookings,
      ],
      payments: [],
    }));

    const cancelRes = await bookingService.cancelBooking({
      bookingId: 'bkg-sync-pay-1',
      customerId: 'cust-01',
      actor: 'Aarav Sharma',
      reason: 'Change of travel plans',
    });
    expect(cancelRes.ok).toBe(true);

    render(
      <MemoryRouter>
        <CustomerPaymentsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('summary-refunded')).toHaveTextContent('₹9,500');
      expect(screen.getByText('Booking: DS-2026-4411')).toBeInTheDocument();
    });
  });
});
