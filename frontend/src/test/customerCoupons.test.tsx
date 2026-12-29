import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CustomerOffersPage } from '../dashboards/customer/CustomerOffersPage';
import { CustomerOverviewPage } from '../dashboards/customer/CustomerOverviewPage';
import { CustomerBookingWizardPage } from '../dashboards/customer/CustomerBookingWizardPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { couponService } from '../services/couponService';

describe('PR 026: Customer Coupons, Discounts and Promotional Offers', () => {
  beforeEach(() => {
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('validates percentage, flat-amount, expiry, minimum order, category eligibility, and duplicate usage rules', async () => {
    // Valid percentage discount with maxDiscount cap
    const pct = await couponService.validateCoupon({
      code: 'DRIVE10',
      customerId: 'cust-01',
      subtotalBeforeDiscount: 20000,
      vehicleCategory: 'SUV',
    });
    expect(pct.valid).toBe(true);
    expect(pct.discountAmount).toBe(1500); // 10% of 20000 = 2000, capped at 1500

    // Valid flat discount
    const flat = await couponService.validateCoupon({
      code: 'FIRSTTRIP',
      customerId: 'cust-01',
      subtotalBeforeDiscount: 4000,
      vehicleCategory: 'CAR',
    });
    expect(flat.valid).toBe(true);
    expect(flat.discountAmount).toBe(400);

    // Invalid code
    const invalid = await couponService.validateCoupon({
      code: 'NOPE999',
      customerId: 'cust-01',
      subtotalBeforeDiscount: 5000,
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.error).toMatch(/invalid/i);

    // Expired coupon
    const expired = await couponService.validateCoupon({
      code: 'SUMMER25',
      customerId: 'cust-01',
      subtotalBeforeDiscount: 5000,
    });
    expect(expired.valid).toBe(false);
    expect(expired.error).toMatch(/expired/i);

    // Minimum order amount unmet
    const lowTotal = await couponService.validateCoupon({
      code: 'WEEKEND15',
      customerId: 'cust-01',
      subtotalBeforeDiscount: 3000,
    });
    expect(lowTotal.valid).toBe(false);
    expect(lowTotal.error).toMatch(/Minimum booking amount/i);

    // Category mismatch
    const wrongCategory = await couponService.validateCoupon({
      code: 'EVGREEN500',
      customerId: 'cust-01',
      subtotalBeforeDiscount: 5000,
      vehicleCategory: 'SUV',
    });
    expect(wrongCategory.valid).toBe(false);
    expect(wrongCategory.error).toMatch(/ELECTRIC/i);

    // Duplicate single-use coupon already in usage history (WELCOME300 for cust-01)
    const duplicateUsed = await couponService.validateCoupon({
      code: 'WELCOME300',
      customerId: 'cust-01',
      subtotalBeforeDiscount: 5000,
    });
    expect(duplicateUsed.valid).toBe(false);
    expect(duplicateUsed.error).toMatch(/already used/i);

    // Duplicate re-apply of currently applied coupon
    const duplicateCurrent = await couponService.validateCoupon({
      code: 'DRIVE10',
      customerId: 'cust-01',
      subtotalBeforeDiscount: 5000,
      vehicleCategory: 'SUV',
      currentlyAppliedCode: 'DRIVE10',
    });
    expect(duplicateCurrent.valid).toBe(false);
    expect(duplicateCurrent.error).toMatch(/already applied/i);
  });

  it('renders Available Offers, Copy button, and Coupon Usage History on CustomerOffersPage and Overview', () => {
    render(
      <MemoryRouter>
        <CustomerOverviewPage />
        <CustomerOffersPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Available Offers')).toBeInTheDocument();
    expect(screen.getAllByText('DRIVE10').length).toBeGreaterThan(0);
    expect(screen.getByText(/Coupon Usage History/i)).toBeInTheDocument();
    expect(screen.getAllByText('WELCOME300').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'Copy coupon DRIVE10' }));
    expect(screen.getByRole('button', { name: 'Copy coupon DRIVE10' })).toHaveTextContent('Copied');
  });

  it('applies and removes coupons in booking checkout, updates price summary immediately, and records redemption', async () => {
    render(
      <MemoryRouter initialEntries={['/customer/book?vehicleId=veh-001']}>
        <Routes>
          <Route path="/customer/book" element={<CustomerBookingWizardPage />} />
        </Routes>
      </MemoryRouter>
    );

    // Step 1 -> Step 2 -> Step 3
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => {
      expect(screen.getByTestId('wizard-duration')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    const couponInput = await screen.findByLabelText(/Promo Coupon & Discount Code/i);
    const originalTotalText = screen.getByTestId('price-total').textContent;

    // Try expired coupon -> rejected
    fireEvent.change(couponInput, { target: { value: 'SUMMER25' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply Coupon' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/expired/i);
    expect(screen.getByTestId('price-total').textContent).toBe(originalTotalText);

    // Apply valid flat coupon FIRSTTRIP
    fireEvent.change(couponInput, { target: { value: 'FIRSTTRIP' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply Coupon' }));

    await waitFor(() => {
      expect(screen.getByTestId('applied-coupon-banner')).toHaveTextContent('FIRSTTRIP');
    });
    // veh-001 has a 10% vehicle discount (₹680) + FIRSTTRIP (₹400) = -₹1,080
    expect(screen.getByTestId('price-discount')).toHaveTextContent('-₹1,080');
    const discountedTotalText = screen.getByTestId('price-total').textContent;
    expect(discountedTotalText).not.toBe(originalTotalText);

    // Remove Coupon -> restores original price and vehicle-only discount (-₹680)
    fireEvent.click(screen.getByRole('button', { name: 'Remove Coupon' }));
    await waitFor(() => {
      expect(screen.getByTestId('price-discount')).toHaveTextContent('-₹680');
    });
    expect(screen.getByTestId('price-total').textContent).toBe(originalTotalText);

    // Re-apply FIRSTTRIP, advance to Review & Submit booking
    fireEvent.change(couponInput, { target: { value: 'FIRSTTRIP' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply Coupon' }));
    await waitFor(() => {
      expect(screen.getByTestId('applied-coupon-banner')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Submit Booking/i }));

    await waitFor(() => {
      const usages = useMockRepository.getState().couponUsages;
      expect(usages.some((u) => u.couponCode === 'FIRSTTRIP' && u.customerId === 'cust-01')).toBe(
        true
      );
    });

    // Subsequent duplicate usage of single-use FIRSTTRIP must be blocked
    const dupCheck = await couponService.validateCoupon({
      code: 'FIRSTTRIP',
      customerId: 'cust-01',
      subtotalBeforeDiscount: 5000,
    });
    expect(dupCheck.valid).toBe(false);
    expect(dupCheck.error).toMatch(/already used/i);
  });
});
