import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { Vehicle, VehicleCategory, FuelType, TransmissionType } from '../types/domain';
import { apiClient } from './apiClient';

export type FilterCategoryOption = VehicleCategory | 'ALL';

export interface CatalogFilterState {
  category: FilterCategoryOption;
  minPrice: string;
  maxPrice: string;
  fuelTypes: FuelType[];
  transmissions: TransmissionType[];
  minSeats: number;
  brands: string[];
  model: string;
  minRating: number;
  cities: string[];
  pickupDate: string;
  returnDate: string;
}

export const DEFAULT_CATALOG_FILTERS: CatalogFilterState = {
  category: 'ALL',
  minPrice: '',
  maxPrice: '',
  fuelTypes: [],
  transmissions: [],
  minSeats: 0,
  brands: [],
  model: '',
  minRating: 0,
  cities: [],
  pickupDate: '',
  returnDate: '',
};

export interface VehicleFilterParams {
  search?: string;
  category?: VehicleCategory | 'ALL';
  fuelType?: FuelType | 'ALL';
  fuelTypes?: FuelType[];
  transmission?: TransmissionType | 'ALL';
  transmissions?: TransmissionType[];
  city?: string;
  cities?: string[];
  brands?: string[];
  model?: string;
  minPrice?: number;
  maxPrice?: number;
  minSeats?: number;
  minRating?: number;
  pickupDate?: string;
  returnDate?: string;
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

export function isVehicleAvailableForDates(
  vehicle: Vehicle,
  pickupDate: string,
  returnDate: string,
  checkRepoAvailability?: (vehicleId: string, pickupIso: string, returnIso: string) => { available: boolean }
): boolean {
  const start = new Date(pickupDate).getTime();
  const end = new Date(returnDate).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || start >= end) return true;

  if (vehicle.blockedDates?.some((blocked) => {
    const t = new Date(blocked).getTime();
    return !Number.isNaN(t) && t >= start && t <= end;
  })) {
    return false;
  }

  const checker = checkRepoAvailability || useMockRepository.getState().checkVehicleAvailability;
  return checker(vehicle.id, pickupDate, returnDate).available;
}

export function filterAndSortVehicles(
  source: Vehicle[],
  filters?: VehicleFilterParams,
  checkRepoAvailability?: (vehicleId: string, pickupIso: string, returnIso: string) => { available: boolean }
): Vehicle[] {
  const enforceApprovedActive = filters?.onlyApprovedActive !== false;
  let items = source.filter((v) => (enforceApprovedActive ? isApprovedActiveVehicle(v) : !v.archived));

  if (filters?.search?.trim()) {
    items = items.filter((v) => matchesVehicleSearch(v, filters.search!));
  }
  if (filters?.category && filters.category !== 'ALL') {
    items = items.filter((v) => v.category === filters.category);
  }
  if (filters?.fuelTypes && filters.fuelTypes.length > 0) {
    items = items.filter((v) => filters.fuelTypes!.includes(v.fuelType));
  } else if (filters?.fuelType && filters.fuelType !== 'ALL') {
    items = items.filter((v) => v.fuelType === filters.fuelType);
  }

  if (filters?.transmissions && filters.transmissions.length > 0) {
    items = items.filter((v) => filters.transmissions!.includes(v.transmission));
  } else if (filters?.transmission && filters.transmission !== 'ALL') {
    items = items.filter((v) => v.transmission === filters.transmission);
  }

  if (filters?.cities && filters.cities.length > 0) {
    items = items.filter((v) => filters.cities!.includes(v.city));
  } else if (filters?.city && filters.city !== 'ALL') {
    items = items.filter((v) => v.city === filters.city);
  }

  if (filters?.brands && filters.brands.length > 0) {
    items = items.filter((v) => filters.brands!.includes(v.brand));
  }
  if (filters?.model?.trim()) {
    const modelQuery = filters.model.trim().toLowerCase();
    items = items.filter((v) => v.model.toLowerCase().includes(modelQuery));
  }
  if (typeof filters?.minPrice === 'number' && !Number.isNaN(filters.minPrice)) {
    items = items.filter((v) => v.pricing.dailyRate >= filters.minPrice!);
  }
  if (typeof filters?.maxPrice === 'number' && !Number.isNaN(filters.maxPrice)) {
    items = items.filter((v) => v.pricing.dailyRate <= filters.maxPrice!);
  }
  if (typeof filters?.minSeats === 'number' && filters.minSeats > 0) {
    items = items.filter((v) => v.seatingCapacity >= filters.minSeats!);
  }
  if (typeof filters?.minRating === 'number' && filters.minRating > 0) {
    items = items.filter((v) => v.rating >= filters.minRating!);
  }
  if (filters?.onlyAvailable) {
    items = items.filter((v) => v.status === 'AVAILABLE');
  }
  if (filters?.pickupDate && filters?.returnDate) {
    items = items.filter((v) =>
      isVehicleAvailableForDates(v, filters.pickupDate!, filters.returnDate!, checkRepoAvailability)
    );
  }

  switch (filters?.sortBy) {
    case 'PRICE_ASC':
      return [...items].sort((a, b) => a.pricing.dailyRate - b.pricing.dailyRate);
    case 'PRICE_DESC':
      return [...items].sort((a, b) => b.pricing.dailyRate - a.pricing.dailyRate);
    case 'RATING':
      return [...items].sort((a, b) => b.rating - a.rating);
    case 'POPULAR':
    default:
      return [...items].sort((a, b) => b.totalTrips - a.totalTrips);
  }
}

export const vehicleService = {
  async listVehicles(filters?: VehicleFilterParams): Promise<Vehicle[]> {
    const enforceApprovedActive = filters?.onlyApprovedActive !== false;

    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<Vehicle[]>('/vehicles', {
        params: {
          search: filters?.search?.trim() || undefined,
          category: filters?.category && filters.category !== 'ALL' ? filters.category : undefined,
          fuelType:
            filters?.fuelTypes?.length
              ? filters.fuelTypes.join(',')
              : filters?.fuelType && filters.fuelType !== 'ALL'
                ? filters.fuelType
                : undefined,
          transmission:
            filters?.transmissions?.length
              ? filters.transmissions.join(',')
              : filters?.transmission && filters.transmission !== 'ALL'
                ? filters.transmission
                : undefined,
          city:
            filters?.cities?.length
              ? filters.cities.join(',')
              : filters?.city && filters.city !== 'ALL'
                ? filters.city
                : undefined,
          brand: filters?.brands?.length ? filters.brands.join(',') : undefined,
          model: filters?.model?.trim() || undefined,
          minPrice: filters?.minPrice,
          maxPrice: filters?.maxPrice,
          minSeats: filters?.minSeats,
          minRating: filters?.minRating,
          pickupDate: filters?.pickupDate || undefined,
          returnDate: filters?.returnDate || undefined,
          onlyAvailable: filters?.onlyAvailable || undefined,
          sortBy: filters?.sortBy,
          approvalStatus: enforceApprovedActive ? 'APPROVED' : undefined,
          activeOnly: enforceApprovedActive ? true : undefined,
        },
      });
      return enforceApprovedActive ? data.filter(isApprovedActiveVehicle) : data;
    }

    return filterAndSortVehicles(useMockRepository.getState().vehicles, filters);
  },

  async getVehicleById(id: string, onlyApprovedActive = true): Promise<Vehicle | undefined> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<Vehicle>(`/vehicles/${id}`);
      if (onlyApprovedActive && !isApprovedActiveVehicle(data)) {
        return undefined;
      }
      return data;
    }

    const found = useMockRepository.getState().vehicles.find((v) => v.id === id);
    if (!found) return undefined;
    if (onlyApprovedActive && !isApprovedActiveVehicle(found)) {
      return undefined;
    }
    return found;
  },
};
