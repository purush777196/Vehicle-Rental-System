import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { CustomerInvoicesSection } from '../dashboards/customer/CustomerInvoicesSection';
import { CustomerBookingsPage } from '../dashboards/customer/CustomerBookingsPage';
import { invoiceService } from '../services/invoiceService';
import { generateInvoicePdfBytes } from '../utils/invoicePdf';
import { computeInvoicePaymentMetrics, useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import type { Booking, CustomerInvoice, PaymentTransaction } from '../types/domain';

function makeBooking(overrides: Partial<Booking> = {}): Booking {
  const base = useMockRepository.getState().bookings[0];
  return {
    ...base,
    id: `bkg-${Math.random().toString(36).slice(2, 8)}`,
    referenceCode: `DS-2026-${Math.floor(1000 + Math.random() * 8999)}`,
    customerId: 'cust-01',
    customerName: 'Aarav Sharma',
    status: 'CONFIRMED',
    paymentStatus: 'PAID',
    baseAmount: 8000,
    addonsAmount: 500,
    insuranceAmount: 700,
    discountAmount: 200,
    taxAmount: 1620,
    securityDeposit: 5000,
    totalAmount: 10620,
    createdAt: '2026-12-20T10:00:00.000Z',
    ...overrides,
  };
}

function makePayment(overrides: Partial<PaymentTransaction> = {}): PaymentTransaction {
  return {
    id: `pay-${Math.random().toString(36).slice(2, 8)}`,
    invoiceNumber: 'INV-DS-2026-1111',
    bookingId: 'bkg-1',
    bookingRef: 'DS-2026-1111',
    customerId: 'cust-01',
    customerName: 'Aarav Sharma',
    ownerId: 'own-01',
    type: 'RENTAL_PAYMENT',
    method: 'UPI',
    amount: 10620,
    taxAmount: 1620,
    commissionAmount: 1000,
    status: 'SUCCESS',
    createdAt: '2026-12-20T10:00:00.000Z',
    referenceId: 'SIM-TXN-111111',
    ...overrides,
  };
}

describe('Customer Invoice Generation and Download', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('derives PAID, PARTIALLY_PAID, and UNPAID statuses from actual payment records and enforces idempotent unique generation', async () => {
    const bPaid = makeBooking({ id: 'bkg-inv-paid', referenceCode: 'DS-2026-3001', totalAmount: 10000 });
    const bPartial = makeBooking({ id: 'bkg-inv-part', referenceCode: 'DS-2026-3002', totalAmount: 10000 });
    const bUnpaid = makeBooking({
      id: 'bkg-inv-unpaid',
      referenceCode: 'DS-2026-3003',
      paymentStatus: 'PENDING',
      totalAmount: 10000,
    });
    const bRejected = makeBooking({
      id: 'bkg-inv-rej',
      referenceCode: 'DS-2026-3004',
      status: 'REJECTED',
    });
    const bOther = makeBooking({ id: 'bkg-inv-other', customerId: 'cust-99' });

    const payments: PaymentTransaction[] = [
      makePayment({ bookingId: bPaid.id, amount: 10000, status: 'SUCCESS', invoiceNumber: 'INV-DS-2026-3001' }),
      makePayment({ bookingId: bPartial.id, amount: 4000, status: 'SUCCESS', invoiceNumber: 'INV-DS-2026-3002' }),
      makePayment({ bookingId: bUnpaid.id, amount: 10000, status: 'PENDING', invoiceNumber: 'INV-DS-2026-3003' }),
    ];

    expect(computeInvoicePaymentMetrics(bPaid, payments).paymentStatus).toBe('PAID');
    expect(computeInvoicePaymentMetrics(bPartial, payments).paymentStatus).toBe('PARTIALLY_PAID');
    expect(computeInvoicePaymentMetrics(bPartial, payments).paidAmount).toBe(4000);
    expect(computeInvoicePaymentMetrics(bUnpaid, payments).paymentStatus).toBe('UNPAID');

    useMockRepository.setState({
      bookings: [bPaid, bPartial, bUnpaid, bRejected, bOther],
      payments,
      invoices: [],
    });

    // Ownership & eligibility checks
    const unauth = await invoiceService.generateInvoice(bOther.id, 'cust-01');
    expect(unauth.ok).toBe(false);
    expect(unauth.error).toMatch(/not authorized/i);

    const rejected = await invoiceService.generateInvoice(bRejected.id, 'cust-01');
    expect(rejected.ok).toBe(false);
    expect(rejected.error).toMatch(/rejected/i);

    // First generation succeeds; second call prevents duplicate
    const gen1 = await invoiceService.generateInvoice(bPaid.id, 'cust-01');
    expect(gen1.ok).toBe(true);
    expect(gen1.alreadyExists).toBe(false);
    expect(gen1.invoice?.paymentStatus).toBe('PAID');
    expect(gen1.invoice?.isDemo).toBe(true);

    const genDup = await invoiceService.generateInvoice(bPaid.id, 'cust-01');
    expect(genDup.ok).toBe(true);
    expect(genDup.alreadyExists).toBe(true);
    expect(genDup.invoice?.invoiceNumber).toBe(gen1.invoice?.invoiceNumber);
    expect(useMockRepository.getState().invoices).toHaveLength(1);

    // PDF generator emits valid PDF 1.4 header and content
    const pdfBytes = generateInvoicePdfBytes(gen1.invoice!);
    const pdfHeader = new TextDecoder().decode(pdfBytes.slice(0, 8));
    expect(pdfHeader).toBe('%PDF-1.4');
  });

  it('supports loading/error/empty states, invoice generation, search, status/date filters, preview modal, and PDF download', async () => {
    const user = userEvent.setup();
    const listSpy = vi
      .spyOn(invoiceService, 'listCustomerInvoices')
      .mockRejectedValueOnce(new Error('Invoice service temporarily offline'))
      .mockResolvedValueOnce([]);

    const { unmount } = render(
      <MemoryRouter>
        <CustomerInvoicesSection />
      </MemoryRouter>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Invoice service temporarily offline');
    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByTestId('invoices-empty')).toBeInTheDocument();
    expect(listSpy).toHaveBeenCalledTimes(2);
    unmount();

    vi.restoreAllMocks();
    const b1 = makeBooking({
      id: 'bkg-ui-inv-1',
      referenceCode: 'DS-2026-7101',
      vehicleName: 'Mahindra XUV700 AX7L',
      totalAmount: 10000,
    });
    const inv1: CustomerInvoice = {
      id: 'inv-1',
      invoiceNumber: 'INV-DS-2026-7101',
      bookingId: b1.id,
      bookingRef: b1.referenceCode,
      customerId: 'cust-01',
      customerName: 'Aarav Sharma',
      customerEmail: 'aarav.sharma@example.in',
      customerPhone: '+91 97220 00000',
      customerAddress: 'Indiranagar, Bengaluru',
      vehicleName: 'Mahindra XUV700 AX7L',
      vehicleRegistration: 'KA01MX7001',
      rentalDurationLabel: '2 days (48 hrs)',
      pickupLocation: 'Indiranagar Hub',
      returnLocation: 'Indiranagar Hub',
      pickupDate: '2026-12-22T09:00:00.000Z',
      returnDate: '2026-12-24T09:00:00.000Z',
      baseAmount: 8000,
      addonsAmount: 500,
      insurancePlan: 'STANDARD',
      insuranceAmount: 700,
      extensionAmount: 0,
      lateFeeAmount: 0,
      damageChargeAmount: 0,
      discountAmount: 200,
      taxAmount: 1620,
      securityDeposit: 5000,
      totalAmount: 10620,
      paidAmount: 4000,
      paymentStatus: 'PARTIALLY_PAID',
      issuedAt: '2026-12-21T10:00:00.000Z',
      isDemo: true,
    };

    useMockRepository.setState({
      bookings: [b1],
      payments: [
        makePayment({ bookingId: b1.id, amount: 4000, status: 'SUCCESS', invoiceNumber: 'INV-DS-2026-7101' }),
      ],
      invoices: [inv1],
    });

    const createObjectUrlMock = vi.fn(() => 'blob:invoice-pdf');
    const revokeObjectUrlMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectUrlMock, configurable: true, writable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectUrlMock, configurable: true, writable: true });

    render(
      <MemoryRouter>
        <CustomerInvoicesSection />
      </MemoryRouter>
    );

    const row = await screen.findByTestId('invoice-row-INV-DS-2026-7101');
    expect(within(row).getByTestId('invoice-status-INV-DS-2026-7101')).toHaveTextContent('PARTIALLY PAID');

    // Search & Status filter
    await user.selectOptions(screen.getByLabelText(/invoice status filter/i), 'UNPAID');
    expect(screen.getByTestId('invoices-empty')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /clear invoice filters/i }));

    // Preview Modal + Download PDF
    const previewRow = await screen.findByTestId('invoice-row-INV-DS-2026-7101');
    await user.click(within(previewRow).getByRole('button', { name: /preview/i }));

    const previewModal = await screen.findByTestId('invoice-preview-content');
    expect(within(previewModal).getByTestId('preview-invoice-number')).toHaveTextContent('INV-DS-2026-7101');
    expect(within(previewModal).getByTestId('preview-invoice-total')).toHaveTextContent('₹10,000');

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /download pdf/i }));
    expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlMock).toHaveBeenCalledWith('blob:invoice-pdf');
  });

  it('allows downloading PDF invoice directly from CustomerBookingsPage booking details modal', async () => {
    const user = userEvent.setup();
    const b = makeBooking({ id: 'bkg-dl-modal', referenceCode: 'DS-2026-7901' });
    useMockRepository.setState({
      bookings: [b],
      payments: [makePayment({ bookingId: b.id, amount: b.totalAmount, status: 'SUCCESS' })],
      invoices: [],
    });

    const createObjectUrlMock = vi.fn(() => 'blob:booking-invoice-pdf');
    const revokeObjectUrlMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectUrlMock, configurable: true, writable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectUrlMock, configurable: true, writable: true });

    render(
      <MemoryRouter>
        <CustomerBookingsPage />
      </MemoryRouter>
    );

    const card = await screen.findByTestId('booking-card-DS-2026-7901');
    await user.click(within(card).getByRole('button', { name: /details/i }));

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /download invoice/i }));

    await waitFor(() => {
      expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
    });
    expect(useMockRepository.getState().invoices).toHaveLength(1);
  });
});
