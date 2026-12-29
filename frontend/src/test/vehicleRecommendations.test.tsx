import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CustomerOverviewPage } from '../dashboards/customer/CustomerOverviewPage';
import { VehicleDetailsPage } from '../pages/public/VehicleDetailsPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { recommendationService } from '../services/recommendationService';
import {
  getRecommendedVehiclesForCustomer,
  getSimilarVehicles,
  MAX_RECENTLY_VIEWED,
} from '../utils/vehicleRecommendations';

describe('PR 030: Personalized Vehicle Recommendations & Recently Viewed', () => {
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

  it('generates rule-based recommendations from history/favorites, falls back to popular for new customers, and excludes unavailable vehicles', () => {
    const repo = useMockRepository.getState();
    const vehicles = repo.vehicles;

    // 1) Returning customer with SUV history & favorite -> excludes unavailable/inactive vehicles
    const personalized = getRecommendedVehiclesForCustomer({
      customerId: 'cust-01',
      vehicles,
      bookings: repo.bookings,
      favoriteVehicleIds: repo.favoriteVehicleIds,
      limit: 6,
    });
    expect(personalized.isFallbackPopular).toBe(false);
    expect(personalized.items.length).toBeGreaterThan(0);
    expect(personalized.items.every((item) => item.vehicle.status === 'AVAILABLE')).toBe(true);
    expect(
      personalized.items.every(
        (item) => !item.vehicle.archived && item.vehicle.approvalStatus === 'APPROVED'
      )
    ).toBe(true);

    // 2) New customer with zero bookings and zero favorites -> popular bookable vehicles fallback
    const newCustomerRecs = getRecommendedVehiclesForCustomer({
      customerId: 'cust-brand-new',
      vehicles,
      bookings: repo.bookings,
      favoriteVehicleIds: [],
      recentlyViewedIds: [],
      limit: 4,
    });
    expect(newCustomerRecs.isFallbackPopular).toBe(true);
    expect(newCustomerRecs.items).toHaveLength(4);
    expect(newCustomerRecs.items[0].reason).toBe('Popular on DriveSphere');
    expect(newCustomerRecs.items.every((i) => i.vehicle.status === 'AVAILABLE')).toBe(true);
    for (let i = 1; i < newCustomerRecs.items.length; i += 1) {
      expect(newCustomerRecs.items[i - 1].vehicle.totalTrips).toBeGreaterThanOrEqual(
        newCustomerRecs.items[i].vehicle.totalTrips
      );
    }

    // 3) Similar vehicles match category/price range and exclude target & unavailable/inactive
    const target = vehicles.find((v) => v.status === 'AVAILABLE')!;
    const similar = getSimilarVehicles({
      targetVehicle: target,
      vehicles,
      customerBookings: repo.bookings.filter((b) => b.customerId === 'cust-01'),
      favoriteVehicleIds: repo.favoriteVehicleIds,
      limit: 3,
    });
    expect(similar.length).toBeGreaterThan(0);
    expect(similar.every((v) => v.id !== target.id && v.status === 'AVAILABLE')).toBe(true);
  });

  it('tracks vehicle views on VehicleDetailsPage without duplicates, caps at 10, and renders Similar Vehicles', async () => {
    const repo = useMockRepository.getState();
    const availableVehicles = repo.vehicles.filter((v) => v.status === 'AVAILABLE').slice(0, 12);

    // Record 11 unique vehicles + duplicate replay of the first vehicle
    for (const v of availableVehicles.slice(0, 11)) {
      await recommendationService.recordVehicleView(v.id);
    }
    await recommendationService.recordVehicleView(availableVehicles[0].id);

    const recentIds = useMockRepository.getState().recentlyViewedIds;
    expect(recentIds).toHaveLength(MAX_RECENTLY_VIEWED);
    expect(new Set(recentIds).size).toBe(MAX_RECENTLY_VIEWED);
    expect(recentIds[0]).toBe(availableVehicles[0].id);

    const detailVehicle = availableVehicles[1];
    render(
      <MemoryRouter initialEntries={[`/vehicles/${detailVehicle.id}`]}>
        <Routes>
          <Route path="/vehicles/:id" element={<VehicleDetailsPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Similar Vehicles')).toBeInTheDocument();
    });
    expect(useMockRepository.getState().recentlyViewedIds[0]).toBe(detailVehicle.id);
  });

  it('renders Recommended for You and Recently Viewed Vehicles on CustomerOverviewPage and supports clearing history', () => {
    render(
      <MemoryRouter>
        <CustomerOverviewPage />
      </MemoryRouter>
    );

    expect(screen.getByTestId('recommended-for-you-section')).toBeInTheDocument();
    expect(screen.getByTestId('recently-viewed-section')).toBeInTheDocument();
    expect(screen.getByTestId('recently-viewed-count')).toHaveTextContent('3 of 10');

    // VehicleCard actions remain accessible
    expect(screen.getAllByRole('button', { name: /Book Now/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /View Details/i }).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByTestId('clear-viewing-history-btn'));
    expect(screen.getByTestId('recently-viewed-count')).toHaveTextContent('0 of 10');
    expect(screen.getByText('No recently viewed vehicles')).toBeInTheDocument();
  });
});
