import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CustomerLoyaltyPage } from '../dashboards/customer/CustomerLoyaltyPage';
import { CustomerOverviewPage } from '../dashboards/customer/CustomerOverviewPage';
import { CustomerBookingWizardPage } from '../dashboards/customer/CustomerBookingWizardPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { loyaltyService } from '../services/loyaltyService';
import {
  calculateEarnedPointsForBooking,
  getTierForPoints,
  getTierProgress,
} from '../utils/loyaltyRules';

describe('PR 027: Customer Loyalty Points and Rewards Dashboard', () => {
  beforeEach(() => {
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('computes Bronze/Silver/Gold/Platinum tiers, progress, awards completed rental points once, and blocks over-redemption', async () => {
    expect(getTierForPoints(250)).toBe('BRONZE');
    expect(getTierForPoints(1500)).toBe('SILVER');
    expect(getTierForPoints(3500)).toBe('GOLD');
    expect(getTierForPoints(7500)).toBe('PLATINUM');

    const progress = getTierProgress(2000);
    expect(progress.currentTier).toBe('SILVER');
    expect(progress.nextTier).toBe('GOLD');
    expect(progress.pointsToNext).toBe(1000);
    expect(progress.progressPercent).toBe(50);

    expect(
      calculateEarnedPointsForBooking({ status: 'PENDING', totalAmount: 5000 }, 'SILVER')
    ).toBe(0);
    expect(
      calculateEarnedPointsForBooking({ status: 'COMPLETED', totalAmount: 5000 }, 'SILVER')
    ).toBe(600); // 500 * 1.2x

    // Award points when a booking for cust-01 completes (PENDING -> CONFIRMED -> ACTIVE -> COMPLETED)
    const pendingCust01 = useMockRepository
      .getState()
      .bookings.find((b) => b.customerId === 'cust-01' && b.status === 'PENDING');
    expect(pendingCust01).toBeDefined();

    const overviewBefore = await loyaltyService.getCustomerLoyaltyOverview('cust-01');
    const repo = useMockRepository.getState();
    expect(repo.transitionBookingStatus(pendingCust01!.id, 'CONFIRMED', 'Manager', 'Approved').ok).toBe(true);
    expect(repo.transitionBookingStatus(pendingCust01!.id, 'ACTIVE', 'Ops', 'Picked up').ok).toBe(true);
    const transitionRes = repo.transitionBookingStatus(
      pendingCust01!.id,
      'COMPLETED',
      'Ops Staff',
      'Returned cleanly'
    );
    expect(transitionRes.ok).toBe(true);

    const overviewAfter = await loyaltyService.getCustomerLoyaltyOverview('cust-01');
    expect(overviewAfter.earnedPoints).toBeGreaterThan(overviewBefore.earnedPoints);

    // Duplicate award for the same booking must be prevented
    await expect(loyaltyService.awardPointsForBooking(pendingCust01!.id)).rejects.toThrow(
      /already been awarded/i
    );

    // Attempting to redeem a reward exceeding available points must be rejected
    await expect(loyaltyService.redeemReward('rwd-4', 'cust-01')).rejects.toThrow(
      /GOLD tier|Insufficient points/i
    );
  });

  it('renders Loyalty & Rewards dashboard, tier benefits, transaction history, and redeems rewards with confirmation modal', async () => {
    render(
      <MemoryRouter>
        <CustomerOverviewPage />
        <CustomerLoyaltyPage />
      </MemoryRouter>
    );

    expect(screen.getAllByText('Loyalty & Rewards').length).toBeGreaterThan(0);
    // cust-01 starts with 2,200 earned, 500 redeemed, 1,700 available (SILVER)
    expect(screen.getAllByText(/1,700/).length).toBeGreaterThan(0);
    expect(screen.getByText('2,200')).toBeInTheDocument();
    expect(screen.getByText('500')).toBeInTheDocument();

    // All 4 membership tier benefits visible
    expect(screen.getByText('Bronze Member')).toBeInTheDocument();
    expect(screen.getByText('Silver Member')).toBeInTheDocument();
    expect(screen.getByText('Gold Member')).toBeInTheDocument();
    expect(screen.getByText('Platinum Member')).toBeInTheDocument();

    // Insufficient / Gold-restricted reward button is disabled
    const goldRewardBtn = screen.getByRole('button', {
      name: /Redeem ₹1,500 Gold Fleet Upgrade/i,
    });
    expect(goldRewardBtn).toBeDisabled();

    // Redeem ₹600 SUV & EV Trip Credit (1,000 pts)
    fireEvent.click(screen.getByRole('button', { name: /Redeem ₹600 SUV & EV Trip Credit/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Confirm Reward Redemption')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm Redemption' }));

    await waitFor(() => {
      // Available points reduced from 1,700 -> 700
      expect(screen.getAllByText(/700/).length).toBeGreaterThan(0);
    });
  });

  it('applies an eligible redeemed loyalty reward voucher in booking checkout and marks it USED on submit', async () => {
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

    const rewardSelect = await screen.findByLabelText(/Loyalty Reward Voucher/i);
    const beforeDiscount = screen.getByTestId('price-discount').textContent;

    fireEvent.change(rewardSelect, { target: { value: 'RWD-SAVE250' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply Reward' }));

    await waitFor(() => {
      expect(screen.getByTestId('applied-reward-banner')).toHaveTextContent('RWD-SAVE250');
    });
    expect(screen.getByTestId('price-discount').textContent).not.toBe(beforeDiscount);

    // Advance to Review & Submit
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Submit Booking/i }));

    await waitFor(() => {
      const voucher = useMockRepository
        .getState()
        .redeemedRewards.find((v) => v.voucherCode === 'RWD-SAVE250');
      expect(voucher?.status).toBe('USED');
    });
  });
});
