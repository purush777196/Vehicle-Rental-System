import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { OwnerOverviewPage } from '../dashboards/owner/OwnerPages';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';

import { ENV } from '../config/env';
import { apiClient } from '../services/apiClient';
import { syncDashboardFromBackend } from '../services/backendSync';
import { formatINR } from '../utils/formatters';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK_API', 'true');
  vi.stubEnv('VITE_ENABLE_DEMO_MODE', 'true');
});

describe('OwnerOverviewPage metrics', () => {
  afterEach(() => {
    Object.assign(ENV, { USE_MOCK_API: true });
    vi.restoreAllMocks();
  });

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

  it('loads only the authenticated fleet and booking statistics from the API', async () => {
    const repo = useMockRepository.getState();
    const owner = { ...repo.owners[0], totalEarnings: 123456 };
    const vehicle = { ...repo.vehicles[0], ownerId: owner.id, archived: false, approvalStatus: 'APPROVED', status: 'AVAILABLE' };
    Object.assign(ENV, { USE_MOCK_API: false });
    vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
      if (url === '/owners/me/profile') return { data: owner };
      if (url === '/owners/' + owner.id + '/vehicles') return { data: [
        vehicle, { ...vehicle, archived: true }, { ...vehicle, ownerId: 'other' }, { ...vehicle, status: 'RENTED' },
      ] };
      if (url === '/bookings') return { data: [
        ...['ACTIVE', 'RETURN_PENDING', 'PENDING', 'COMPLETED', 'CANCELLED'].map(status =>
          ({ ...repo.bookings[0], ownerId: owner.id, status })),
        { ...repo.bookings[0], ownerId: 'other', status: 'ACTIVE' },
      ] };
      return { data: [] };
    });
    render(<MemoryRouter><OwnerOverviewPage /></MemoryRouter>);
    expect(screen.getByRole('status')).toBeInTheDocument();
    await act(async () => { await syncDashboardFromBackend(); });
    for (const [label, value] of Object.entries({
      'Total Vehicles': '2', 'Available Vehicles': '1', 'Active Rentals': '2',
      'Pending Bookings': '1', 'Completed Bookings': '1', 'Total Earnings': formatINR(123456),
    })) {
      expect(screen.getByText(label).nextElementSibling?.textContent).toBe(value);
    }
  });

  it('shows zeros for an empty fleet', () => {
    useMockRepository.setState({ vehicles: [], bookings: [], payments: [] });
    render(<MemoryRouter><OwnerOverviewPage /></MemoryRouter>);
    expect(screen.getByText('No vehicles or bookings yet.')).toBeInTheDocument();
    expect(screen.getByText('Available Vehicles').nextElementSibling).toHaveTextContent('0');
  });

  it('never falls back to another owner', () => {
    useMockRepository.setState({ owners: useMockRepository.getState().owners.slice(1) });
    render(<MemoryRouter><OwnerOverviewPage /></MemoryRouter>);
    expect(screen.queryByText('Total Earnings')).not.toBeInTheDocument();
  });
});
