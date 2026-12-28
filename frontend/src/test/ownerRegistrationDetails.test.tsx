import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { OwnerVehicleEditPage } from '../dashboards/owner/OwnerVehicleEditPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';

describe('OwnerVehicleEditPage registration details', () => {
  beforeEach(() => {
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('VEHICLE_OWNER');
  });

  it('validates registration number format', async () => {
    const user = userEvent.setup();
    const repo = useMockRepository.getState();
    const ownVehicle = repo.vehicles.find((v) => v.ownerId === repo.owners[0].id)!;

    render(
      <MemoryRouter initialEntries={[`/owner/vehicles/${ownVehicle.id}/edit`]}>
        <Routes>
          <Route path="/owner/vehicles/:vehicleId/edit" element={<OwnerVehicleEditPage />} />
        </Routes>
      </MemoryRouter>
    );

    const regInput = await screen.findByLabelText(/registration number/i);
    await user.clear(regInput);
    await user.type(regInput, 'INVALID');

    await user.click(screen.getByRole('button', { name: /save changes/i }));
    expect(await screen.findByText(/enter a valid registration number/i)).toBeInTheDocument();
  });

  it('updates registration state and authority for authorized owner', async () => {
    const user = userEvent.setup();
    const repo = useMockRepository.getState();
    const ownVehicle = repo.vehicles.find((v) => v.ownerId === repo.owners[0].id)!;

    render(
      <MemoryRouter initialEntries={[`/owner/vehicles/${ownVehicle.id}/edit`]}>
        <Routes>
          <Route path="/owner/vehicles/:vehicleId/edit" element={<OwnerVehicleEditPage />} />
          <Route path="/owner/vehicles" element={<div>Vehicles List</div>} />
        </Routes>
      </MemoryRouter>
    );

    const regInput = await screen.findByLabelText(/registration number/i);
    await user.clear(regInput);
    await user.type(regInput, 'KA01AB1234');

    const stateInput = screen.getByLabelText(/issuing state/i);
    await user.clear(stateInput);
    await user.type(stateInput, 'Karnataka');

    const authInput = screen.getByLabelText(/registration authority/i);
    await user.clear(authInput);
    await user.type(authInput, 'RTO Koramangala');

    const descInput = screen.getByLabelText(/description/i);
    await user.clear(descInput);
    await user.type(descInput, 'Updated clean vehicle with valid registration details.');

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(screen.getByText('Vehicles List')).toBeInTheDocument();
    });

    const updated = useMockRepository.getState().vehicles.find((v) => v.id === ownVehicle.id)!;
    expect(updated.registrationNumber).toBe('KA01AB1234');
    expect(updated.registrationState).toBe('Karnataka');
    expect(updated.registrationAuthority).toBe('RTO Koramangala');
  });
});
