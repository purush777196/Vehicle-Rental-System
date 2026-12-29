import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { OwnerVehicleRatesPage } from '../dashboards/owner/OwnerVehicleRatesPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';

describe('OwnerVehicleRatesPage', () => {
  beforeEach(() => {
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('VEHICLE_OWNER');
  });

  it('discards unsaved changes on cancel', async () => {
    const user = userEvent.setup();
    const repo = useMockRepository.getState();
    const vehicle = repo.vehicles.find(v => v.ownerId === repo.owners[0].id)!;
    render(<MemoryRouter initialEntries={[`/owner/vehicles/${vehicle.id}/rates`]}>
      <Routes>
        <Route path="/owner/vehicles/:vehicleId/rates" element={<OwnerVehicleRatesPage />} />
        <Route path="/owner/vehicles" element={<div>Fleet</div>} />
      </Routes>
    </MemoryRouter>);
    await user.clear(screen.getByLabelText(/monthly rate/i));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Fleet')).toBeInTheDocument();
    expect(useMockRepository.getState().vehicles.find(v => v.id === vehicle.id)?.pricing).toEqual(vehicle.pricing);
  });

  it('validates positive price values and saves updated rates', async () => {
    const user = userEvent.setup();
    const repo = useMockRepository.getState();
    const ownVehicle = repo.vehicles.find((v) => v.ownerId === repo.owners[0].id)!;

    render(
      <MemoryRouter initialEntries={[`/owner/vehicles/${ownVehicle.id}/rates`]}>
        <Routes>
          <Route path="/owner/vehicles/:vehicleId/rates" element={<OwnerVehicleRatesPage />} />
        </Routes>
      </MemoryRouter>
    );

    const dailyInput = await screen.findByLabelText(/daily rate/i);
    await user.clear(dailyInput);
    await user.type(dailyInput, '0');
    await user.click(screen.getByRole('button', { name: /save rates/i }));

    expect(await screen.findByText(/daily rate must be greater than 0/i)).toBeInTheDocument();

    await user.clear(dailyInput);
    await user.type(dailyInput, '4500.55');
    const weekly = screen.getByLabelText(/weekly rate/i);
    const monthly = screen.getByLabelText(/monthly rate/i);
    await user.clear(weekly);
    await user.type(weekly, '24000.25');
    await user.clear(monthly);
    await user.type(monthly, '88500.99');
    expect(useMockRepository.getState().vehicles.find(v => v.id === ownVehicle.id)?.pricing).toEqual(ownVehicle.pricing);
    await user.click(screen.getByRole('button', { name: /save rates/i }));

    await waitFor(() => {
      const updated = useMockRepository.getState().vehicles.find((v) => v.id === ownVehicle.id)!;
      expect(updated.pricing).toMatchObject({ dailyRate: 4500.55, weeklyRate: 24000.25, monthlyRate: 88500.99 });
      expect(useMockRepository.getState().bookings).toEqual(repo.bookings);
    });
  });
});
