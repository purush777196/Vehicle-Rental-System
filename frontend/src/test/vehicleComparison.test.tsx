import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CompareVehiclesPage } from '../pages/public/CompareVehiclesPage';
import { FloatingCompareBar } from '../components/common/FloatingCompareBar';
import { VehicleCard } from '../components/common/VehicleCard';
import { useMockRepository } from '../mocks/mockRepository';
import { SEED_VEHICLES } from '../mocks/seedData';
import { toast } from 'sonner';

describe('Vehicle Comparison System', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
  });

  it('caps comparison at 4 vehicles, prevents duplicates, and persists selected IDs', async () => {
    const user = userEvent.setup();
    const warnSpy = vi.spyOn(toast, 'warning');
    useMockRepository.getState().clearCompare();

    // Add 4 distinct approved vehicles
    const approved = SEED_VEHICLES.filter((v) => v.approvalStatus === 'APPROVED' && v.status === 'AVAILABLE');
    approved.slice(0, 4).forEach((v) => useMockRepository.getState().toggleCompare(v.id));

    expect(useMockRepository.getState().compareVehicleIds).toHaveLength(4);

    // Attempting to add a 5th via repository keeps 4 and does not duplicate
    useMockRepository.getState().toggleCompare(approved[4].id);
    expect(useMockRepository.getState().compareVehicleIds).toHaveLength(4);
    expect(useMockRepository.getState().compareVehicleIds).not.toContain(approved[4].id);

    // Clicking Compare button on 5th VehicleCard shows limit warning
    render(
      <MemoryRouter>
        <VehicleCard
          vehicle={approved[4]}
          isCompared={false}
          onToggleCompare={useMockRepository.getState().toggleCompare}
        />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /compare vehicle/i }));
    expect(warnSpy).toHaveBeenCalledWith(expect.stringMatching(/up to 4 vehicles/i));

    const persisted = localStorage.getItem('drivesphere-demo-repo-v1') || '';
    expect(persisted).toContain(approved[0].id);
  });

  it('displays FloatingCompareBar with count, removal, Clear All, and hides on /compare', async () => {
    const user = userEvent.setup();
    useMockRepository.getState().clearCompare();
    useMockRepository.getState().toggleCompare('veh-001');
    useMockRepository.getState().toggleCompare('veh-002');

    const { rerender } = render(
      <MemoryRouter initialEntries={['/customer/browse']}>
        <Routes>
          <Route path="/customer/browse" element={<FloatingCompareBar />} />
          <Route path="/compare" element={<FloatingCompareBar />} />
        </Routes>
      </MemoryRouter>
    );

    const bar = screen.getByTestId('floating-compare-bar');
    expect(bar).toHaveTextContent('Compare (2/4)');
    expect(within(bar).getByRole('link', { name: /compare now/i })).toHaveAttribute('href', '/compare');

    await user.click(within(bar).getAllByRole('button', { name: /remove .* from compare bar/i })[0]);
    expect(screen.getByTestId('floating-compare-bar')).toHaveTextContent('Compare (1/4)');

    await user.click(within(bar).getByRole('button', { name: /clear all/i }));
    await waitFor(() => {
      expect(screen.queryByTestId('floating-compare-bar')).not.toBeInTheDocument();
    });

    // Should hide on /compare
    useMockRepository.getState().toggleCompare('veh-001');
    rerender(
      <MemoryRouter initialEntries={['/compare']}>
        <Routes>
          <Route path="/compare" element={<FloatingCompareBar />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.queryByTestId('floating-compare-bar')).not.toBeInTheDocument();
  });

  it('renders side-by-side comparison table, highlights lowest price, toggles differences only, and supports removal', async () => {
    const user = userEvent.setup();
    useMockRepository.getState().clearCompare();
    useMockRepository.getState().toggleCompare('veh-001');
    useMockRepository.getState().toggleCompare('veh-003');

    render(
      <MemoryRouter initialEntries={['/compare']}>
        <Routes>
          <Route path="/compare" element={<CompareVehiclesPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByTestId('compare-selected-count')).toHaveTextContent('2 / 4 Selected');
    const table = screen.getByTestId('compare-table');

    // Full specification rows + lowest price badge
    expect(within(table).getByText('Brand')).toBeInTheDocument();
    expect(within(table).getByText('Hourly Price')).toBeInTheDocument();
    expect(within(table).getByText('Daily Price')).toBeInTheDocument();
    expect(within(table).getByText('Weekly Price')).toBeInTheDocument();
    expect(within(table).getByText('Monthly Price')).toBeInTheDocument();
    expect(within(table).getByText('Security Deposit')).toBeInTheDocument();
    expect(within(table).getByText('Insurance')).toBeInTheDocument();
    expect(within(table).getByText('Lowest Price')).toBeInTheDocument();

    expect(within(table).getAllByRole('link', { name: /view details/i })).toHaveLength(2);
    expect(within(table).getAllByRole('button', { name: /book now/i })).toHaveLength(2);

    // Toggle "Show Differences Only" — Seating Capacity (both 5 seats) should hide
    expect(within(table).getByText('Seating Capacity')).toBeInTheDocument();
    await user.click(screen.getByRole('switch', { name: /show differences only/i }));
    expect(within(table).queryByText('Seating Capacity')).not.toBeInTheDocument();

    // Remove one vehicle
    await user.click(within(table).getAllByRole('button', { name: /remove .* from comparison/i })[0]);
    expect(screen.getByTestId('compare-selected-count')).toHaveTextContent('1 / 4 Selected');

    // Clear All shows empty state
    await user.click(screen.getByRole('button', { name: /clear all/i }));
    expect(await screen.findByText(/no vehicles selected for comparison/i)).toBeInTheDocument();
  });
});
