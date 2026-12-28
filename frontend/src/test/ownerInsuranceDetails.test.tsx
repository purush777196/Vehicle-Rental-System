import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  OwnerVehicleInsurancePage,
  getInsuranceStatus,
} from '../dashboards/owner/OwnerVehicleInsurancePage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';

describe('OwnerVehicleInsurancePage', () => {
  beforeEach(() => {
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('VEHICLE_OWNER');
  });

  it('computes Active, Expiring, and Expired statuses correctly', () => {
    expect(getInsuranceStatus('2020-01-01')).toBe('Expired');
    expect(getInsuranceStatus('2099-12-31')).toBe('Active');
    const soon = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    expect(getInsuranceStatus(soon)).toBe('Expiring');
  });

  it('validates expiry date after start date and saves insurance details', async () => {
    const user = userEvent.setup();
    const repo = useMockRepository.getState();
    const ownVehicle = repo.vehicles.find((v) => v.ownerId === repo.owners[0].id)!;

    render(
      <MemoryRouter initialEntries={[`/owner/vehicles/${ownVehicle.id}/insurance`]}>
        <Routes>
          <Route path="/owner/vehicles/:vehicleId/insurance" element={<OwnerVehicleInsurancePage />} />
        </Routes>
      </MemoryRouter>
    );

    const provider = await screen.findByLabelText(/insurance provider/i);
    await user.clear(provider);
    await user.type(provider, 'ICICI Lombard');

    const policy = screen.getByLabelText(/policy number/i);
    await user.clear(policy);
    await user.type(policy, 'POL-2026-9999');

    const start = screen.getByLabelText(/policy start date/i);
    await user.clear(start);
    await user.type(start, '2026-12-01');

    const expiry = screen.getByLabelText(/policy expiry date/i);
    await user.clear(expiry);
    await user.type(expiry, '2025-12-01');

    await user.click(screen.getByRole('button', { name: /save insurance/i }));
    expect(await screen.findByText(/expiry date must be after start date/i)).toBeInTheDocument();

    await user.clear(expiry);
    await user.type(expiry, '2027-12-01');
    await user.click(screen.getByRole('button', { name: /save insurance/i }));

    await waitFor(() => {
      const updated = useMockRepository.getState().vehicles.find((v) => v.id === ownVehicle.id)!;
      expect(updated.insuranceProvider).toBe('ICICI Lombard');
      expect(updated.insurancePolicyNumber).toBe('POL-2026-9999');
    });
  });
});
