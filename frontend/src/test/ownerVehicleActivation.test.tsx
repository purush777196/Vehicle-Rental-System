import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { OwnerVehiclesPage } from '../dashboards/owner/OwnerPages';
import { useMockRepository } from '../mocks/mockRepository';
import { ownerService } from '../services/ownerService';
import { vehicleService } from '../services/vehicleService';
import { useAppStore } from '../store/appStore';

describe('Owner vehicle activation', () => {
  beforeEach(() => {
    const repo = useMockRepository.getState();
    repo.resetDemoData();
    useAppStore.getState().loginAsDemoRole('VEHICLE_OWNER');
    const vehicle = repo.vehicles.find(v => v.ownerId === 'own-01')!;
    useMockRepository.setState({
      bookings: [], maintenance: [],
      vehicles: [{ ...vehicle, status: 'AVAILABLE', approvalStatus: 'APPROVED', archived: false,
        insuranceExpiry: '2099-01-01', registrationExpiry: '2099-01-01' }],
    });
  });

  it('confirms changes, allows cancellation and hides inactive vehicles', async () => {
    const user = userEvent.setup();
    const vehicle = useMockRepository.getState().vehicles[0];
    render(<MemoryRouter><OwnerVehiclesPage /></MemoryRouter>);
    const toggle = screen.getByRole('switch');
    expect(toggle).toBeChecked();
    await user.click(toggle);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(toggle).toBeChecked();
    await user.click(toggle);
    await user.click(screen.getByRole('button', { name: 'Confirm Deactivate' }));
    expect(await screen.findByText('INACTIVE')).toBeInTheDocument();
    expect(await vehicleService.getVehicleById(vehicle.id)).toBeUndefined();
    await user.click(toggle);
    await user.click(screen.getByRole('button', { name: 'Confirm Activate' }));
    expect(await screen.findByText('ACTIVE')).toBeInTheDocument();
    expect(await vehicleService.getVehicleById(vehicle.id)).toBeDefined();
  });

  it.each(['CONFIRMED', 'ACTIVE', 'READY_FOR_PICKUP', 'RETURN_PENDING'] as const)(
    'protects %s bookings', async status => {
      const repo = useMockRepository.getState();
      const vehicle = repo.vehicles[0];
      repo.resetDemoData();
      const sample = useMockRepository.getState().bookings[0];
      useMockRepository.setState({ vehicles: [vehicle], bookings: [
        { ...sample, vehicleId: vehicle.id, status, returnDate: '2099-01-01' },
      ] });
      await expect(ownerService.updateOwnerVehicle(vehicle.ownerId, vehicle.id, { status: 'INACTIVE' }))
        .rejects.toThrow(/cannot deactivate/i);
    }
  );

  it('keeps a deactivated listing inactive through maintenance', async () => {
    const repo = useMockRepository.getState();
    const vehicle = repo.vehicles[0];
    repo.resetDemoData();
    const record = useMockRepository.getState().maintenance[0];
    useMockRepository.setState({ vehicles: [{ ...vehicle, status: 'INACTIVE' }], maintenance: [], bookings: [] });
    repo.addMaintenance({ ...record, vehicleId: vehicle.id, status: 'IN_PROGRESS' });
    await expect(ownerService.updateOwnerVehicle(vehicle.ownerId, vehicle.id, { status: 'AVAILABLE' }))
      .rejects.toThrow(/maintenance/i);
    repo.updateMaintenance(record.id, { status: 'COMPLETED' });
    expect(useMockRepository.getState().vehicles[0].status).toBe('INACTIVE');
  });

  it('blocks unapproved, archived and expired vehicles', async () => {
    const repo = useMockRepository.getState();
    const vehicle = repo.vehicles[0];
    for (const patch of [{ approvalStatus: 'PENDING' }, { archived: true }, { insuranceExpiry: '2001-01-01' }] as const) {
      useMockRepository.setState({ vehicles: [{ ...vehicle, status: 'INACTIVE', ...patch }] });
      await expect(ownerService.updateOwnerVehicle(vehicle.ownerId, vehicle.id, { status: 'AVAILABLE' })).rejects.toThrow();
    }
  });
});
