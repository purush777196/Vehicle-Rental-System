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
    await user.type(dailyInput, '4500');
    await user.click(screen.getByRole('button', { name: /save rates/i }));

    await waitFor(() => {
      const updated = useMockRepository.getState().vehicles.find((v) => v.id === ownVehicle.id)!;
      expect(updated.pricing.dailyRate).toBe(4500);
    });
  });
});
