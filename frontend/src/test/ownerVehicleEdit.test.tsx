import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { OwnerVehicleEditPage } from '../dashboards/owner/OwnerVehicleEditPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { ownerService } from '../services/ownerService';

describe('OwnerVehicleEditPage', () => {
  beforeEach(() => {
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('VEHICLE_OWNER');
  });

  it('blocks editing a vehicle owned by another owner', async () => {
    const repo = useMockRepository.getState();
    const otherVehicle = repo.vehicles.find((v) => v.ownerId !== repo.owners[0].id);
    expect(otherVehicle).toBeDefined();

    await expect(
      ownerService.updateOwnerVehicle(repo.owners[0].id, otherVehicle!.id, { city: 'Goa' })
    ).rejects.toThrow(/unauthorized/i);

    render(
      <MemoryRouter initialEntries={[`/owner/vehicles/${otherVehicle!.id}/edit`]}>
        <Routes>
          <Route path="/owner/vehicles/:vehicleId/edit" element={<OwnerVehicleEditPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/unauthorized/i)).toBeInTheDocument();
  });

  it('prefills the vehicle and discards changes on cancel', async () => {
    const user = userEvent.setup();
    const repo = useMockRepository.getState();
    const vehicle = repo.vehicles.find(v => v.ownerId === repo.owners[0].id)!;
    render(
      <MemoryRouter initialEntries={[`/owner/vehicles/${vehicle.id}/edit`]}>
        <Routes>
          <Route path="/owner/vehicles/:vehicleId/edit" element={<OwnerVehicleEditPage />} />
          <Route path="/owner/vehicles" element={<div>Vehicles List</div>} />
        </Routes>
      </MemoryRouter>
    );
    const model = screen.getByLabelText('Model');
    expect(model).toHaveValue(vehicle.model);
    await user.clear(model);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Vehicles List')).toBeInTheDocument();
    expect(useMockRepository.getState().vehicles.find(v => v.id === vehicle.id)).toEqual(vehicle);
  });

  it('edits and saves an owned vehicle while preserving other fields', async () => {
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

    await user.type(await screen.findByLabelText(/engine capacity/i), '1493');
    await user.type(screen.getByLabelText(/luggage capacity/i), '433');
    const mileage = screen.getByLabelText(/mileage/i);
    await user.clear(mileage);
    await user.type(mileage, '19.25');
    await user.click(screen.getByRole('checkbox', { name: 'Parking Sensors' }));
    const locationInput = await screen.findByLabelText(/^location$/i);
    await user.clear(locationInput);
    await user.type(locationInput, 'Pune');

    const rateInput = screen.getByLabelText(/rental price/i);
    await user.clear(rateInput);
    await user.type(rateInput, '3200');

    const descInput = screen.getByLabelText(/description/i);
    await user.clear(descInput);
    await user.type(descInput, 'Updated clean vehicle description with service history.');

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(screen.getByText('Vehicles List')).toBeInTheDocument();
    });

    const updated = useMockRepository.getState().vehicles.find((v) => v.id === ownVehicle.id)!;
    expect(updated.approvalStatus).toBe(ownVehicle.approvalStatus);
    expect(updated.name).toBe(ownVehicle.name);
    expect(updated.engineCapacityCc).toBe(1493);
    expect(updated.luggageCapacityLitres).toBe(433);
    expect(updated.mileageKmpl).toBe(19.25);
    expect(updated.features).toContain('Parking Sensors');
    expect(updated.features).toEqual(expect.arrayContaining(ownVehicle.features));
    expect(updated.city).toBe('Pune');
    expect(updated.pricing.dailyRate).toBe(3200);
    expect(updated.ownerId).toBe(ownVehicle.ownerId);
    expect(updated.registrationNumber).toBe(ownVehicle.registrationNumber);
  });
});
