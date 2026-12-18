import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { Vehicle, VehicleCategory, FuelType, TransmissionType } from '../types/domain';
import { apiClient } from './apiClient';

export interface VehicleFilterParams {
  search?: string;
  category?: VehicleCategory | 'ALL';
  fuelType?: FuelType | 'ALL';
  transmission?: TransmissionType | 'ALL';
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  minSeats?: number;
  minRating?: number;
  onlyAvailable?: boolean;
  onlyApprovedActive?: boolean;
  sortBy?: 'PRICE_ASC' | 'PRICE_DESC' | 'RATING' | 'POPULAR';
}

export function isApprovedActiveVehicle(vehicle: Vehicle): boolean {
  return (
    !vehicle.archived &&
    vehicle.approvalStatus === 'APPROVED' &&
    vehicle.status !== 'INACTIVE' &&
    vehicle.status !== 'PENDING_APPROVAL'
  );
}

export function matchesVehicleSearch(vehicle: Vehicle, rawQuery: string): boolean {
  const normalized = rawQuery.trim().toLowerCase();
  if (!normalized) return true;

  const tokens = normalized.split(/\s+/).filter(Boolean);
  const searchableFields = [
    vehicle.name,
    vehicle.brand,
    vehicle.model,
    vehicle.category,
    vehicle.locationName,
    vehicle.city,
  ].map((field) => field.toLowerCase());

  return tokens.every((token) => searchableFields.some((field) => field.includes(token)));
}

export const vehicleService = {
  async listVehicles(filters?: VehicleFilterParams): Promise<Vehicle[]> {
    const enforceApprovedActive = filters?.onlyApprovedActive !== false;

    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<Vehicle[]>('/vehicles', {
        params: {
          search: filters?.search?.trim() || undefined,
          category: filters?.category && filters.category !== 'ALL' ? filters.category : undefined,
          fuelType: filters?.fuelType && filters.fuelType !== 'ALL' ? filters.fuelType : undefined,
          transmission:
            filters?.transmission && filters.transmission !== 'ALL' ? filters.transmission : undefined,
          city: filters?.city && filters.city !== 'ALL' ? filters.city : undefined,
          minPrice: filters?.minPrice,
          maxPrice: filters?.maxPrice,
          minSeats: filters?.minSeats,
          minRating: filters?.minRating,
          onlyAvailable: filters?.onlyAvailable || undefined,
          sortBy: filters?.sortBy,
          approvalStatus: enforceApprovedActive ? 'APPROVED' : undefined,
          activeOnly: enforceApprovedActive ? true : undefined,
        },
      });
      return enforceApprovedActive ? data.filter(isApprovedActiveVehicle) : data;
    }

    let items = useMockRepository
      .getState()
      .vehicles.filter((v) => (enforceApprovedActive ? isApprovedActiveVehicle(v) : !v.archived));
    if (filters?.search?.trim()) {
      items = items.filter((v) => matchesVehicleSearch(v, filters.search!));
    }
    if (filters?.category && filters.category !== 'ALL') {
      items = items.filter((v) => v.category === filters.category);
    }
    if (filters?.fuelType && filters.fuelType !== 'ALL') {
      items = items.filter((v) => v.fuelType === filters.fuelType);
    }
    if (filters?.transmission && filters.transmission !== 'ALL') {
      items = items.filter((v) => v.transmission === filters.transmission);
    }
    if (filters?.city && filters.city !== 'ALL') {
      items = items.filter((v) => v.city === filters.city);
    }
    if (typeof filters?.minPrice === 'number') {
      items = items.filter((v) => v.pricing.dailyRate >= filters.minPrice!);
    }
    if (typeof filters?.maxPrice === 'number') {
      items = items.filter((v) => v.pricing.dailyRate <= filters.maxPrice!);
    }
    if (typeof filters?.minSeats === 'number') {
      items = items.filter((v) => v.seatingCapacity >= filters.minSeats!);
    }
    if (typeof filters?.minRating === 'number') {
      items = items.filter((v) => v.rating >= filters.minRating!);
    }
    if (filters?.onlyAvailable) {
      items = items.filter((v) => v.status === 'AVAILABLE');
    }

    switch (filters?.sortBy) {
      case 'PRICE_ASC':
        items = [...items].sort((a, b) => a.pricing.dailyRate - b.pricing.dailyRate);
        break;
      case 'PRICE_DESC':
        items = [...items].sort((a, b) => b.pricing.dailyRate - a.pricing.dailyRate);
        break;
      case 'RATING':
        items = [...items].sort((a, b) => b.rating - a.rating);
        break;
      case 'POPULAR':
      default:
        items = [...items].sort((a, b) => b.totalTrips - a.totalTrips);
        break;
    }
    return items;
  },

  async getVehicleById(id: string): Promise<Vehicle | undefined> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<Vehicle>(`/vehicles/${id}`);
      return data;
    }
    return useMockRepository.getState().vehicles.find((v) => v.id === id);
  },
};
