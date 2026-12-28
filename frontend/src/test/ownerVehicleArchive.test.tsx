import { describe, it, expect, beforeEach } from 'vitest';
import { useMockRepository } from '../mocks/mockRepository';
import { ownerService } from '../services/ownerService';

describe('ownerService.setVehicleArchived', () => {
  beforeEach(() => {
    useMockRepository.getState().resetDemoData();
  });

  it('archives and restores an owned vehicle while preserving history', async () => {
    const repo = useMockRepository.getState();
    const owner = repo.owners[0];
    const vehicle = repo.vehicles.find((v) => v.ownerId === owner.id)!;
    const bookingsBefore = repo.bookings.filter((b) => b.vehicleId === vehicle.id).length;

    const archived = await ownerService.setVehicleArchived(owner.id, vehicle.id, true);
    expect(archived.archived).toBe(true);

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
  });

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
