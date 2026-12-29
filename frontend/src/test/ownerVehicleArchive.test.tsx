import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { OwnerVehiclesPage } from '../dashboards/owner/OwnerPages';
import { describe, it, expect, beforeEach } from 'vitest';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { vehicleService } from '../services/vehicleService';
import { ownerService } from '../services/ownerService';

describe('ownerService.setVehicleArchived', () => {
  beforeEach(() => {
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('VEHICLE_OWNER');
  });

  it('requires confirmation for both actions and allows cancellation', async () => {
    const user = userEvent.setup();
    const repo = useMockRepository.getState();
    const vehicle = repo.vehicles.find(v => v.ownerId === repo.owners[0].id && !v.archived)!;
    useMockRepository.setState({ vehicles: [vehicle], bookings: [] });
    render(<MemoryRouter><OwnerVehiclesPage /></MemoryRouter>);
    const click = async (name: string) => user.click(await screen.findByRole('button', { name }));
    await click('Archive');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await click('Cancel');
    expect(useMockRepository.getState().vehicles[0].archived).toBeFalsy();
    await click('Archive');
    await click('Confirm Archive');
    expect(await screen.findByText('ARCHIVED')).toBeInTheDocument();
    await click('Restore');
    expect(useMockRepository.getState().vehicles[0].archived).toBe(true);
    await click('Confirm Restore');
    expect(await screen.findByRole('button', { name: 'Archive' })).toBeInTheDocument();
  });

  it('explains a blocked archive inside the confirmation dialog', async () => {
    const user = userEvent.setup();
    const repo = useMockRepository.getState();
    const vehicle = repo.vehicles.find(v => v.ownerId === repo.owners[0].id && !v.archived)!;
    useMockRepository.setState({
      vehicles: [vehicle], bookings: [{ ...repo.bookings[0], vehicleId: vehicle.id, status: 'ACTIVE' }],
    });
    render(<MemoryRouter><OwnerVehiclesPage /></MemoryRouter>);
    await user.click(screen.getByRole('button', { name: 'Archive' }));
    await user.click(screen.getByRole('button', { name: 'Confirm Archive' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/active rental/i);
    expect(useMockRepository.getState().vehicles[0].archived).toBeFalsy();
  });

  it('archives and restores an owned vehicle while preserving history', async () => {
    const repo = useMockRepository.getState();
    const owner = repo.owners[0];
    const vehicle = repo.vehicles.find((v) => v.ownerId === owner.id)!;
    const bookings = [{ ...repo.bookings[0], vehicleId: vehicle.id, status: 'COMPLETED' as const }];
    useMockRepository.setState({ bookings });
    const bookingsBefore = bookings.length;

    const archived = await ownerService.setVehicleArchived(owner.id, vehicle.id, true);
    expect(archived.archived).toBe(true);
    expect(await vehicleService.getVehicleById(vehicle.id)).toBeUndefined();
    expect(repo.createBooking({ ...bookings[0], waitlisted: true }).ok).toBe(false);
    expect(useMockRepository.getState().payments).toEqual(repo.payments);

    const activeVehicles = useMockRepository
      .getState()
      .vehicles.filter((v) => v.ownerId === owner.id && !v.archived);
    expect(activeVehicles.find((v) => v.id === vehicle.id)).toBeUndefined();

    const bookingsAfter = useMockRepository
      .getState()
      .bookings.filter((b) => b.vehicleId === vehicle.id).length;
    expect(bookingsAfter).toBe(bookingsBefore);

    const restored = await ownerService.setVehicleArchived(owner.id, vehicle.id, false);
    expect(restored.archived).toBe(false);
    expect(restored.status).toBe(vehicle.status);
  });

  it.each(['ACTIVE', 'RETURN_PENDING', 'READY_FOR_PICKUP', 'CONFIRMED'] as const)(
    'blocks archival for %s bookings', async status => {
      const repo = useMockRepository.getState();
      const vehicle = repo.vehicles.find(v => v.ownerId === repo.owners[0].id)!;
      useMockRepository.setState({ bookings: [{
        ...repo.bookings[0], vehicleId: vehicle.id, status,
        returnDate: new Date(Date.now() + 86400000).toISOString(),
      }] });
      await expect(ownerService.setVehicleArchived(vehicle.ownerId, vehicle.id, true)).rejects.toThrow(/cannot archive/i);
    }
  );

  it('prevents unauthorized owners from archiving or restoring vehicles', async () => {
    const repo = useMockRepository.getState();
    const owner = repo.owners[0];
    const otherVehicle = repo.vehicles.find((v) => v.ownerId !== owner.id)!;

    await expect(
      ownerService.setVehicleArchived(owner.id, otherVehicle.id, true)
    ).rejects.toThrow(/unauthorized/i);

    await expect(
      ownerService.setVehicleArchived(owner.id, otherVehicle.id, false)
    ).rejects.toThrow(/unauthorized/i);
  });
});
