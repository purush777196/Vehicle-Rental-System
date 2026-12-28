import { describe, it, expect, beforeEach, beforeAll } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { OwnerOverviewPage } from '../dashboards/owner/OwnerPages';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

describe('OwnerOverviewPage metrics', () => {
  beforeEach(() => {
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('VEHICLE_OWNER');
  });

  it('displays owner-scoped vehicle, booking, and earnings metric cards', () => {
    const repo = useMockRepository.getState();
    const owner = repo.owners[0];
    const myVehicles = repo.vehicles.filter((v) => v.ownerId === owner.id && !v.archived);
    const myBookings = repo.bookings.filter((b) => b.ownerId === owner.id);

    render(
      <MemoryRouter>
        <OwnerOverviewPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Total Vehicles')).toBeInTheDocument();
    expect(screen.getByText('Active Vehicles')).toBeInTheDocument();
    expect(screen.getByText('Pending Vehicles')).toBeInTheDocument();
    expect(screen.getByText('Total Bookings')).toBeInTheDocument();
    expect(screen.getByText('Upcoming Bookings')).toBeInTheDocument();
    expect(screen.getByText('Total Earnings')).toBeInTheDocument();
    expect(screen.getByText('Pending Payout')).toBeInTheDocument();

    expect(screen.getAllByText(String(myVehicles.length)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(String(myBookings.length)).length).toBeGreaterThan(0);
  });
});
