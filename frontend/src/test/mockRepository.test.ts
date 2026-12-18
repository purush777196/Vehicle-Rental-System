import { describe, it, expect, beforeEach } from 'vitest';
import { useMockRepository } from '../mocks/mockRepository';

describe('MockRepository booking transitions & overlap prevention', () => {
  beforeEach(() => {
    useMockRepository.getState().resetDemoData();
  });

  it('prevents invalid booking status transitions', () => {
    const repo = useMockRepository.getState();
    const pendingBooking = repo.bookings.find((b) => b.status === 'PENDING');
    expect(pendingBooking).toBeDefined();

    // PENDING cannot jump directly to COMPLETED
    const invalid = repo.transitionBookingStatus(pendingBooking!.id, 'COMPLETED', 'Tester', 'Invalid jump');
    expect(invalid.ok).toBe(false);
    expect(invalid.error).toContain('Invalid status transition');
  });

  it('executes valid booking lifecycle transitions PENDING -> CONFIRMED -> ACTIVE -> COMPLETED', () => {
    const repo = useMockRepository.getState();
    const pending = repo.bookings.find((b) => b.status === 'PENDING')!;
    expect(repo.transitionBookingStatus(pending.id, 'CONFIRMED', 'Owner', 'Confirmed').ok).toBe(true);
    expect(repo.transitionBookingStatus(pending.id, 'ACTIVE', 'Ops', 'Handed over').ok).toBe(true);
    expect(repo.transitionBookingStatus(pending.id, 'COMPLETED', 'Ops', 'Returned').ok).toBe(true);

    const updated = useMockRepository.getState().bookings.find((b) => b.id === pending.id);
    expect(updated?.status).toBe('COMPLETED');
  });

  it('detects overlapping reservations for the same vehicle', () => {
    const repo = useMockRepository.getState();
    const activeBooking = repo.bookings.find((b) => b.status === 'CONFIRMED' || b.status === 'ACTIVE')!;
    const check = repo.checkVehicleAvailability(activeBooking.vehicleId, activeBooking.pickupDate, activeBooking.returnDate);
    expect(check.available).toBe(false);
    expect(check.conflictRef).toBe(activeBooking.referenceCode);
  });
});
