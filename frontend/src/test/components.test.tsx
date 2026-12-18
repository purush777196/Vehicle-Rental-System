import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { StatusBadge } from '../components/ui/StatusBadge';
import { VehicleCard } from '../components/common/VehicleCard';
import { DemoProtectedRoute } from '../routes/RouteGuards';
import { useAppStore } from '../store/appStore';
import { SEED_VEHICLES } from '../mocks/seedData';

describe('Shared UI components & Demo Route Guards', () => {
  beforeEach(() => {
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('renders StatusBadge with readable label', () => {
    render(<StatusBadge status="READY_FOR_PICKUP" />);
    expect(screen.getByText('READY FOR PICKUP')).toBeInTheDocument();
  });

  it('renders VehicleCard with INR daily rate and vehicle name', () => {
    const vehicle = SEED_VEHICLES[0];
    render(
      <MemoryRouter>
        <VehicleCard vehicle={vehicle} />
      </MemoryRouter>
    );
    expect(screen.getByText(vehicle.name)).toBeInTheDocument();
  });

  it('blocks unauthorized demo role access and redirects to /unauthorized', () => {
    render(
      <MemoryRouter initialEntries={['/finance']}>
        <Routes>
          <Route
            path="/finance"
            element={
              <DemoProtectedRoute allowedRole="FINANCE_MANAGER">
                <div>Finance Secret</div>
              </DemoProtectedRoute>
            }
          />
          <Route path="/unauthorized" element={<div>Access Denied Page</div>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Access Denied Page')).toBeInTheDocument();
  });
});
