import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { BookingStatus, MaintenanceStatus } from '../types/domain';
import { apiClient } from './apiClient';

export interface AvailabilityCheckResult {
  available: boolean;
  conflictRef?: string;
  reason?: string;
}

export interface UnavailablePeriod {
  startDate: string;
  endDate: string;
  type: 'BOOKED' | 'BLOCKED' | 'MAINTENANCE';
  reference?: string;
}

export interface VehicleCalendarData {
  vehicleId: string;
  periods: UnavailablePeriod[];
}

const ACTIVE_BOOKING_STATUSES: BookingStatus[] = [
  'PENDING',
  'CONFIRMED',
  'READY_FOR_PICKUP',
  'ACTIVE',
  'RETURN_PENDING',
];

const ACTIVE_MAINTENANCE_STATUSES: MaintenanceStatus[] = [
  'SCHEDULED',
  'IN_PROGRESS',
  'OVERDUE',
  'EMERGENCY',
];

function toDateKey(isoOrDate: string): string {
  return isoOrDate.slice(0, 10);
}

export function getMockUnavailablePeriods(
  vehicleId: string,
  excludeBookingId?: string
): UnavailablePeriod[] {
  const { vehicles, bookings, maintenance } = useMockRepository.getState();
  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const periods: UnavailablePeriod[] = [];

  for (const b of bookings) {
    if (
      b.vehicleId === vehicleId &&
      b.id !== excludeBookingId &&
      ACTIVE_BOOKING_STATUSES.includes(b.status)
    ) {
      periods.push({
        startDate: toDateKey(b.pickupDate),
        endDate: toDateKey(b.returnDate),
        type: 'BOOKED',
        reference: b.referenceCode,
      });
    }
  }

  if (vehicle?.blockedDates?.length) {
    for (const d of vehicle.blockedDates) {
      const key = toDateKey(d);
      periods.push({
        startDate: key,
        endDate: key,
        type: 'BLOCKED',
        reference: 'Owner Blocked Date',
      });
    }
  }

  for (const m of maintenance) {
    if (m.vehicleId === vehicleId && ACTIVE_MAINTENANCE_STATUSES.includes(m.status)) {
      const key = toDateKey(m.scheduledDate);
      periods.push({
        startDate: key,
        endDate: key,
        type: 'MAINTENANCE',
        reference: `${m.type} (${m.status})`,
      });
    }
  }

  return periods;
}

export const availabilityService = {
  async getVehicleCalendar(vehicleId: string, month?: string): Promise<VehicleCalendarData> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<VehicleCalendarData>('/availability/calendar', {
        params: { vehicleId, month },
      });
      return data;
    }

    return {
      vehicleId,
      periods: getMockUnavailablePeriods(vehicleId),
    };
  },

  async checkAvailability(
    vehicleId: string,
    pickupDate: string,
    returnDate: string,
    excludeBookingId?: string
  ): Promise<AvailabilityCheckResult> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<AvailabilityCheckResult>('/availability/check', {
        params: { vehicleId, pickupDate, returnDate, excludeBookingId },
      });
      return data;
    }

    const repoCheck = useMockRepository
      .getState()
      .checkVehicleAvailability(vehicleId, pickupDate, returnDate, excludeBookingId);
    if (!repoCheck.available) {
      return {
        ...repoCheck,
        reason:
          repoCheck.conflictRef === 'VEHICLE_UNAVAILABLE'
            ? 'Vehicle is currently under maintenance or inactive.'
            : `Overlaps existing reservation (${repoCheck.conflictRef}).`,
      };
    }

    const startKey = toDateKey(pickupDate);
    const endKey = toDateKey(returnDate);
    const periods = getMockUnavailablePeriods(vehicleId, excludeBookingId);
    const conflictingPeriod = periods.find(
      (p) => p.type !== 'BOOKED' && startKey <= p.endDate && endKey >= p.startDate
    );

    if (conflictingPeriod) {
      return {
        available: false,
        conflictRef: conflictingPeriod.reference || conflictingPeriod.type,
        reason:
          conflictingPeriod.type === 'MAINTENANCE'
            ? `Scheduled maintenance period (${conflictingPeriod.reference || conflictingPeriod.startDate}).`
            : `Blocked date (${conflictingPeriod.startDate}).`,
      };
    }

    return { available: true };
  },
};
