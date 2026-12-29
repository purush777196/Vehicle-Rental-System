import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { OwnerVehicleCreatePage } from '../dashboards/owner/OwnerVehicleCreatePage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { ownerService } from '../services/ownerService';

describe('OwnerVehicleCreatePage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('VEHICLE_OWNER');
  });

  it('validates required fields before submitting', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OwnerVehicleCreatePage />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /register vehicle/i }));

    expect(await screen.findByText(/brand is required/i)).toBeInTheDocument();
    expect(screen.getByText(/model is required/i)).toBeInTheDocument();
    expect(screen.getByText(/registration number is required/i)).toBeInTheDocument();
  });

  it('submits a valid vehicle and displays success state', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OwnerVehicleCreatePage />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/^brand$/i), 'Toyota');
    await user.type(screen.getByLabelText(/^model$/i), 'Hyryder');
    await user.type(screen.getByLabelText(/registration number/i), 'KA05ZZ1234');
    await user.clear(screen.getByLabelText(/^location$/i));
    await user.type(screen.getByLabelText(/^location$/i), 'Bengaluru');
    await user.type(
      screen.getByLabelText(/description/i),
      'Well maintained hybrid SUV ready for city and highway trips.'
    );

    await user.click(screen.getByRole('button', { name: /register vehicle/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/toyota hyryder/i);
    });
    expect(useMockRepository.getState().vehicles[0]).toMatchObject({
      ownerId: 'own-01', status: 'PENDING_APPROVAL', approvalStatus: 'PENDING',
      registrationNumber: 'KA05ZZ1234',
    });
  });

  it('blocks equivalent registration numbers', async () => {
    const vehicle = useMockRepository.getState().vehicles[0];
    await expect(ownerService.addOwnerVehicle({
      ...vehicle, registrationNumber: vehicle.registrationNumber.replace(/-/g, ' ').toLowerCase(),
    })).rejects.toThrow(/already exists/i);
  });

  it('displays error state when API submission fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(ownerService, 'addOwnerVehicle').mockRejectedValueOnce(new Error('API failure'));

    render(
      <MemoryRouter>
        <OwnerVehicleCreatePage />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/^brand$/i), 'Honda');
    await user.type(screen.getByLabelText(/^model$/i), 'City');
    await user.type(screen.getByLabelText(/registration number/i), 'MH12AB9999');
    await user.type(
      screen.getByLabelText(/description/i),
      'Clean sedan with low mileage and full service history.'
    );

    await user.click(screen.getByRole('button', { name: /register vehicle/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/api failure/i);
  });
});
