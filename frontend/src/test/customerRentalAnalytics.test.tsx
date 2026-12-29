import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CustomerAnalyticsPage } from '../dashboards/customer/CustomerAnalyticsPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { analyticsService } from '../services/analyticsService';
import {
  buildCustomerExpenseCsvRows,
  computeCustomerRentalAnalytics,
} from '../utils/customerAnalytics';
import type { Booking, PaymentTransaction } from '../types/domain';

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
}

function makeBooking(overrides: Partial<Booking>): Booking {
  return {
    id: 'bkg-test-1',
    referenceCode: 'DS-2026-9901',
    vehicleId: 'veh-01',
    vehicleName: 'Hyundai Creta SX',
    vehicleCategory: 'SUV',
    vehicleRegistration: 'KA-01-DS-1001',
    customerId: 'cust-01',
    customerName: 'Aarav Sharma',
    customerPhone: '+91 98765 00001',
    ownerId: 'own-01',
    branchId: 'br-blr',
    pickupLocation: 'Indiranagar Hub',
    returnLocation: 'Indiranagar Hub',
    pickupDate: '2026-12-20T09:00:00.000Z',
    returnDate: '2026-12-23T09:00:00.000Z',
    durationType: 'DAILY',
    durationUnits: 3,
    status: 'COMPLETED',
    paymentStatus: 'PAID',
    addons: [],
    insurancePlan: 'BASIC',
    baseAmount: 9000,
    addonsAmount: 0,
    insuranceAmount: 0,
    discountAmount: 1000,
    taxAmount: 1440,
    securityDeposit: 5000,
    lateFeeAmount: 0,
    damageChargeAmount: 0,
    totalAmount: 9440,
    createdAt: '2026-12-18T09:00:00.000Z',
    otpCode: '4321',
    timeline: [],
    ...overrides,
  };
}

function makePayment(overrides: Partial<PaymentTransaction>): PaymentTransaction {
  return {
    id: 'pay-test-1',
    invoiceNumber: 'INV-TEST-01',
    bookingId: 'bkg-test-1',
    bookingRef: 'DS-2026-9901',
    customerId: 'cust-01',
    customerName: 'Aarav Sharma',
    ownerId: 'own-01',
    type: 'RENTAL_PAYMENT',
    method: 'UPI',
    amount: 9440,
    taxAmount: 1440,
    commissionAmount: 1350,
    status: 'SUCCESS',
    createdAt: '2026-12-18T09:00:00.000Z',
    referenceId: 'SIM-TXN-9901',
    ...overrides,
  };
}

describe('PR 029: Customer Rental Expense Summary & Booking Analytics', () => {
  beforeEach(() => {
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
    useAppStore.setState({
      currentUser: {
        id: 'cust-01',
        name: 'Aarav Sharma',
        email: 'aarav.sharma@example.in',
        role: 'CUSTOMER',
        isDemoUser: true,
      },
    });
  });

  it('calculates KPIs, discounts, separate refunds, period filters, and ownership strictly from booking and payment records', async () => {
    const bookings: Booking[] = [
      makeBooking({
        id: 'bkg-dec-1',
        referenceCode: 'DS-2026-9001',
        vehicleId: 'veh-01',
        vehicleName: 'Hyundai Creta SX',
        vehicleCategory: 'SUV',
        pickupDate: '2026-12-20T09:00:00.000Z',
        returnDate: '2026-12-23T09:00:00.000Z',
        status: 'COMPLETED',
        paymentStatus: 'PAID',
        discountAmount: 1000,
        totalAmount: 9440,
      }),
      makeBooking({
        id: 'bkg-oct-1',
        referenceCode: 'DS-2026-9002',
        vehicleId: 'veh-01',
        vehicleName: 'Hyundai Creta SX',
        vehicleCategory: 'SUV',
        pickupDate: '2026-10-12T09:00:00.000Z',
        returnDate: '2026-10-14T09:00:00.000Z',
        durationUnits: 2,
        status: 'COMPLETED',
        paymentStatus: 'PAID',
        discountAmount: 500,
        totalAmount: 6000,
      }),
      makeBooking({
        id: 'bkg-feb-cancel',
        referenceCode: 'DS-2026-9003',
        vehicleId: 'veh-02',
        vehicleName: 'Tata Nexon EV',
        vehicleCategory: 'ELECTRIC',
        pickupDate: '2026-02-10T09:00:00.000Z',
        returnDate: '2026-02-12T09:00:00.000Z',
        durationUnits: 2,
        status: 'CANCELLED',
        paymentStatus: 'REFUNDED',
        discountAmount: 400,
        refundAmount: 4200,
        totalAmount: 4200,
      }),
      // Different customer record must never leak into cust-01 analytics
      makeBooking({
        id: 'bkg-other-cust',
        referenceCode: 'DS-2026-9999',
        customerId: 'cust-02',
        customerName: 'Other Customer',
        pickupDate: '2026-12-21T09:00:00.000Z',
        returnDate: '2026-12-25T09:00:00.000Z',
        status: 'COMPLETED',
        totalAmount: 99999,
      }),
    ];

    const payments: PaymentTransaction[] = [
      makePayment({ id: 'pay-dec', bookingId: 'bkg-dec-1', bookingRef: 'DS-2026-9001', amount: 9440 }),
      makePayment({ id: 'pay-oct', bookingId: 'bkg-oct-1', bookingRef: 'DS-2026-9002', amount: 6000 }),
      makePayment({
        id: 'pay-feb-refund',
        bookingId: 'bkg-feb-cancel',
        bookingRef: 'DS-2026-9003',
        type: 'REFUND',
        status: 'REFUNDED',
        amount: 4200,
        refundAmount: 4200,
        createdAt: '2026-02-10T12:00:00.000Z',
      }),
      makePayment({
        id: 'pay-other-cust',
        customerId: 'cust-02',
        bookingId: 'bkg-other-cust',
        bookingRef: 'DS-2026-9999',
        amount: 99999,
      }),
    ];

    const refDate = new Date('2026-12-29T12:00:00.000Z');

    const monthly = computeCustomerRentalAnalytics({
      customerId: 'cust-01',
      bookings,
      payments,
      period: 'MONTHLY',
      referenceDate: refDate,
    });
    expect(monthly.totalBookings).toBe(1);
    expect(monthly.completedRentals).toBe(1);
    expect(monthly.cancelledBookings).toBe(0);
    expect(monthly.totalRentalExpenses).toBe(9440);
    expect(monthly.averageRentalCost).toBe(9440);
    expect(monthly.totalRentalDays).toBe(3);
    expect(monthly.totalDiscountsSaved).toBe(1000);
    expect(monthly.totalRefundedAmount).toBe(0);

    const quarterly = computeCustomerRentalAnalytics({
      customerId: 'cust-01',
      bookings,
      payments,
      period: 'QUARTERLY',
      referenceDate: refDate,
    });
    expect(quarterly.totalBookings).toBe(2);
    expect(quarterly.totalRentalExpenses).toBe(15440);
    expect(quarterly.averageRentalCost).toBe(7720);
    expect(quarterly.totalRentalDays).toBe(5);
    expect(quarterly.totalDiscountsSaved).toBe(1500);

    const yearly = computeCustomerRentalAnalytics({
      customerId: 'cust-01',
      bookings,
      payments,
      period: 'YEARLY',
      referenceDate: refDate,
    });
    expect(yearly.totalBookings).toBe(3);
    expect(yearly.completedRentals).toBe(2);
    expect(yearly.cancelledBookings).toBe(1);
    expect(yearly.totalRentalExpenses).toBe(15440); // Cancelled booking excluded from net expenses
    expect(yearly.totalRefundedAmount).toBe(4200); // Tracked separately without double-counting
    expect(yearly.totalDiscountsSaved).toBe(1500);
    expect(yearly.frequentVehicles[0].vehicleId).toBe('veh-01');
    expect(yearly.frequentVehicles[0].rentalsCount).toBe(2);

    const csvRows = buildCustomerExpenseCsvRows(yearly.expenseRows);
    expect(csvRows).toHaveLength(3);
    expect(csvRows[0]).toHaveProperty('BookingReference');
    expect(csvRows[0]).toHaveProperty('NetExpenseINR');

    const serviceResult = await analyticsService.getCustomerRentalAnalytics('cust-01', 'YEARLY');
    expect(serviceResult.totalBookings).toBeGreaterThanOrEqual(3);
  });

  it('renders charts, KPIs, frequent vehicles, table, filters, CSV export, and empty state cleanly', () => {
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    const createObjectUrlMock = vi.fn().mockReturnValue('blob:mock-analytics-csv');
    const revokeObjectUrlMock = vi.fn();
    URL.createObjectURL = createObjectUrlMock;
    URL.revokeObjectURL = revokeObjectUrlMock;
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    try {
      render(
        <MemoryRouter>
          <CustomerAnalyticsPage />
        </MemoryRouter>
      );

      expect(screen.getByTestId('customer-rental-analytics')).toBeInTheDocument();
      expect(screen.getByText('Total Bookings')).toBeInTheDocument();
      expect(screen.getByText('Completed Rentals')).toBeInTheDocument();
      expect(screen.getByText('Cancelled Bookings')).toBeInTheDocument();
      expect(screen.getByText('Total Rental Expenses')).toBeInTheDocument();
      expect(screen.getByText('Average Rental Cost')).toBeInTheDocument();
      expect(screen.getByText('Total Rental Days')).toBeInTheDocument();
      expect(screen.getByText('Discounts & Promo Savings')).toBeInTheDocument();
      expect(screen.getByText('Refunded Amounts')).toBeInTheDocument();

      expect(screen.getByTestId('monthly-expense-chart')).toBeInTheDocument();
      expect(screen.getByTestId('status-distribution-chart')).toBeInTheDocument();
      expect(screen.getByTestId('category-usage-chart')).toBeInTheDocument();
      expect(screen.getByTestId('frequent-vehicles-list')).toBeInTheDocument();
      expect(screen.getByTestId('rental-expense-table')).toBeInTheDocument();

      // Switch filters
      fireEvent.click(screen.getByTestId('analytics-period-QUARTERLY'));
      expect(screen.getByTestId('analytics-period-QUARTERLY')).toHaveAttribute(
        'aria-pressed',
        'true'
      );

      fireEvent.click(screen.getByTestId('analytics-period-MONTHLY'));
      expect(screen.getByTestId('analytics-period-MONTHLY')).toHaveAttribute(
        'aria-pressed',
        'true'
      );

      // Export CSV
      fireEvent.click(screen.getByTestId('analytics-export-csv'));
      expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
      expect(anchorClickSpy).toHaveBeenCalledTimes(1);

      // Empty state when customer has no rentals
      act(() => {
        useMockRepository.setState({ bookings: [], payments: [] });
      });
      expect(screen.getByText('No rentals found for this period')).toBeInTheDocument();
    } finally {
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
      anchorClickSpy.mockRestore();
    }
  });
});
