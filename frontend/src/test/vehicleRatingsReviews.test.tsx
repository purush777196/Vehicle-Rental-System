import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CustomerBookingsPage } from '../dashboards/customer/CustomerBookingsPage';
import { CustomerReviewsSection } from '../dashboards/customer/CustomerReviewsSection';
import { OwnerProfilePage } from '../dashboards/owner/OwnerPages';
import { VehicleDetailsPage } from '../pages/public/VehicleDetailsPage';
import { reviewService } from '../services/reviewService';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import type { Booking } from '../types/domain';

function makeBooking(overrides: Partial<Booking> = {}): Booking {
  const base = useMockRepository.getState().bookings[0];
  return {
    ...base,
    id: `bkg-${Math.random().toString(36).slice(2, 8)}`,
    referenceCode: `DS-2026-${Math.floor(1000 + Math.random() * 8999)}`,
    customerId: 'cust-01',
    customerName: 'Aarav Sharma',
    vehicleId: 'veh-001',
    vehicleName: 'Mahindra XUV700 AX7L',
    status: 'COMPLETED',
    ...overrides,
  };
}

describe('Customer Vehicle Ratings and Review Management', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('enforces completed-booking eligibility, ownership, duplicate prevention, character validation, and recalculates vehicle average ratings on create/edit/delete', async () => {
    const completed = makeBooking({ id: 'bkg-rev-done', referenceCode: 'DS-2026-3101', status: 'COMPLETED' });
    const confirmed = makeBooking({ id: 'bkg-rev-conf', status: 'CONFIRMED' });
    const otherCust = makeBooking({ id: 'bkg-rev-other', customerId: 'cust-99', status: 'COMPLETED' });

    useMockRepository.setState((state) => ({
      bookings: [completed, confirmed, otherCust],
      reviews: [],
      vehicles: state.vehicles.map((v) =>
        v.id === 'veh-001' ? { ...v, rating: 0, reviewCount: 0 } : v
      ),
    }));

    const catRatings = { condition: 5, cleanliness: 5, comfort: 4, serviceQuality: 5 };

    // Non-completed blocked
    const notCompleted = await reviewService.submitReview({
      bookingId: confirmed.id,
      customerId: 'cust-01',
      customerName: 'Aarav Sharma',
      rating: 5,
      categoryRatings: catRatings,
      title: 'Great SUV ride',
      comment: 'Smooth highway handling and very comfortable.',
    });
    expect(notCompleted.ok).toBe(false);
    expect(notCompleted.error).toMatch(/only completed/i);

    // Unauthorized blocked
    const unauth = await reviewService.submitReview({
      bookingId: otherCust.id,
      customerId: 'cust-01',
      customerName: 'Aarav Sharma',
      rating: 5,
      categoryRatings: catRatings,
      title: 'Great SUV ride',
      comment: 'Smooth highway handling and very comfortable.',
    });
    expect(unauth.ok).toBe(false);

    // Short comment rejected
    const invalidLen = await reviewService.submitReview({
      bookingId: completed.id,
      customerId: 'cust-01',
      customerName: 'Aarav Sharma',
      rating: 5,
      categoryRatings: catRatings,
      title: 'Hi',
      comment: 'Too short',
    });
    expect(invalidLen.ok).toBe(false);

    // Valid creation recalculates rating to 5.0 (count 1)
    const created = await reviewService.submitReview({
      bookingId: completed.id,
      customerId: 'cust-01',
      customerName: 'Aarav Sharma',
      rating: 5,
      categoryRatings: catRatings,
      title: 'Superb highway cruiser',
      comment: 'Spotless cabin, strong diesel engine, and quick pickup handover.',
    });
    expect(created.ok).toBe(true);
    expect(created.review?.verifiedRental).toBe(true);
    let veh = useMockRepository.getState().vehicles.find((v) => v.id === 'veh-001')!;
    expect(veh.rating).toBe(5);
    expect(veh.reviewCount).toBe(1);

    // Duplicate booking review prevented
    const dup = await reviewService.submitReview({
      bookingId: completed.id,
      customerId: 'cust-01',
      customerName: 'Aarav Sharma',
      rating: 4,
      categoryRatings: catRatings,
      title: 'Second try',
      comment: 'Attempting to review the same booking twice.',
    });
    expect(dup.ok).toBe(false);
    expect(dup.error).toMatch(/already been submitted/i);

    // Edit updates rating -> 3.0 & records updatedAt
    const edited = await reviewService.updateReview(created.review!.id, 'cust-01', {
      rating: 3,
      categoryRatings: { condition: 3, cleanliness: 3, comfort: 4, serviceQuality: 3 },
      title: 'Good but slight pickup delay',
      comment: 'Vehicle drove well though handover took 20 minutes longer.',
    });
    expect(edited.ok).toBe(true);
    expect(edited.review?.updatedAt).toBeTruthy();
    veh = useMockRepository.getState().vehicles.find((v) => v.id === 'veh-001')!;
    expect(veh.rating).toBe(3);

    // Delete removes review & recalculates back to 0 (count 0)
    const deleted = await reviewService.deleteReview(created.review!.id, 'cust-01');
    expect(deleted.ok).toBe(true);
    veh = useMockRepository.getState().vehicles.find((v) => v.id === 'veh-001')!;
    expect(veh.reviewCount).toBe(0);
    expect(veh.rating).toBe(0);
  });

  it('writes a multi-category review from completed bookings and prevents duplicate review UI action', async () => {
    const user = userEvent.setup();
    const completed = makeBooking({ id: 'bkg-ui-rev', referenceCode: 'DS-2026-3201', status: 'COMPLETED' });
    const active = makeBooking({ id: 'bkg-ui-act', referenceCode: 'DS-2026-3202', status: 'ACTIVE' });

    useMockRepository.setState((state) => ({
      bookings: [completed, active],
      reviews: [],
      vehicles: state.vehicles.map((v) =>
        v.id === 'veh-001' ? { ...v, rating: 0, reviewCount: 0 } : v
      ),
    }));

    render(
      <MemoryRouter>
        <CustomerBookingsPage />
      </MemoryRouter>
    );

    const compCard = await screen.findByTestId('booking-card-DS-2026-3201');
    const actCard = screen.getByTestId('booking-card-DS-2026-3202');

    expect(within(compCard).getByRole('button', { name: /write review/i })).toBeInTheDocument();
    expect(within(actCard).queryByRole('button', { name: /write review/i })).not.toBeInTheDocument();

    await user.click(within(compCard).getByRole('button', { name: /write review/i }));
    const modal = await screen.findByTestId('vehicle-review-modal');

    // Validation check on empty submit
    await user.click(screen.getByRole('button', { name: /submit review/i }));
    expect(await within(modal).findByRole('alert')).toHaveTextContent(/title must be between/i);

    await user.click(within(within(modal).getByTestId('overall-rating-picker')).getByRole('button', { name: '4 star' }));
    await user.click(within(within(modal).getByTestId('category-rating-cleanliness')).getByRole('button', { name: '5 star' }));
    await user.type(within(modal).getByLabelText(/review title/i), 'Very reliable weekend SUV');
    await user.type(within(modal).getByLabelText(/review description/i), 'Clean interior, responsive AC, and comfortable seating on highways.');
    await user.click(screen.getByRole('button', { name: /submit review/i }));

    await waitFor(() => {
      expect(screen.queryByTestId('vehicle-review-modal')).not.toBeInTheDocument();
    });
    expect(await screen.findByTestId('reviewed-badge-DS-2026-3201')).toBeInTheDocument();
    expect(useMockRepository.getState().vehicles.find((v) => v.id === 'veh-001')?.rating).toBe(4);
  });

  it('manages My Reviews (edit, delete with confirmation, error/empty states) and syncs with VehicleDetails & Owner dashboard', async () => {
    const user = userEvent.setup();
    const b = makeBooking({ id: 'bkg-sync-rev', referenceCode: 'DS-2026-3301', status: 'COMPLETED' });
    useMockRepository.setState((state) => ({
      bookings: [b],
      reviews: [],
      vehicles: state.vehicles.map((v) =>
        v.id === 'veh-001' ? { ...v, rating: 0, reviewCount: 0 } : v
      ),
    }));

    await reviewService.submitReview({
      bookingId: b.id,
      customerId: 'cust-01',
      customerName: 'Aarav Sharma',
      rating: 5,
      categoryRatings: { condition: 5, cleanliness: 5, comfort: 5, serviceQuality: 5 },
      title: 'Flawless city and highway trip',
      comment: 'Loved the panoramic sunroof and smooth automatic gearbox.',
    });

    const { unmount } = render(
      <MemoryRouter>
        <CustomerReviewsSection />
      </MemoryRouter>
    );

    expect(await screen.findByText('Flawless city and highway trip')).toBeInTheDocument();
    expect(screen.getByText(/^Verified Rental$/i)).toBeInTheDocument();

    // Edit review
    await user.click(screen.getByRole('button', { name: /^edit$/i }));
    const editModal = await screen.findByTestId('vehicle-review-modal');
    const titleInput = within(editModal).getByLabelText(/review title/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Updated review title');
    await user.click(within(within(editModal).getByTestId('overall-rating-picker')).getByRole('button', { name: '4 star' }));
    await user.click(screen.getByRole('button', { name: /save review changes/i }));

    expect(await screen.findByText('Updated review title')).toBeInTheDocument();
    expect(screen.getByText(/updated:/i)).toBeInTheDocument();
    expect(useMockRepository.getState().vehicles.find((v) => v.id === 'veh-001')?.rating).toBe(4);
    unmount();

    // Vehicle Details shows rating distribution & synchronized edited review
    const detailsRender = render(
      <MemoryRouter initialEntries={['/vehicles/veh-001']}>
        <Routes>
          <Route path="/vehicles/:id" element={<VehicleDetailsPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByTestId('rating-distribution')).toBeInTheDocument();
    expect(screen.getByText('Updated review title')).toBeInTheDocument();
    detailsRender.unmount();

    // Owner dashboard shows synchronized review & allows posting reply
    const ownerRender = render(
      <MemoryRouter>
        <OwnerProfilePage />
      </MemoryRouter>
    );
    const ownerReviews = await screen.findByTestId('owner-reviews-panel');
    expect(within(ownerReviews).getByText('Updated review title')).toBeInTheDocument();
    await user.click(within(ownerReviews).getByRole('button', { name: /post thank-you reply/i }));
    expect(within(ownerReviews).getByText(/owner reply:/i)).toBeInTheDocument();
    ownerRender.unmount();

    // Delete with confirmation dialog -> empty state + rating reset to 0
    render(
      <MemoryRouter>
        <CustomerReviewsSection />
      </MemoryRouter>
    );
    await user.click(await screen.findByRole('button', { name: /^delete$/i }));
    const confirmModal = await screen.findByRole('dialog');
    await user.click(within(confirmModal).getByRole('button', { name: /delete review/i }));

    expect(await screen.findByTestId('reviews-empty')).toBeInTheDocument();
    expect(useMockRepository.getState().vehicles.find((v) => v.id === 'veh-001')?.reviewCount).toBe(0);
  });
});
