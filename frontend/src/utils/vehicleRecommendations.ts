import { isApprovedActiveVehicle } from '../services/vehicleService';
import type { Booking, Vehicle, VehicleCategory } from '../types/domain';

export const MAX_RECENTLY_VIEWED = 10;

export interface RecommendedVehicleItem {
  vehicle: Vehicle;
  reason: string;
  score: number;
}

export interface CustomerRecommendationResult {
  items: RecommendedVehicleItem[];
  isFallbackPopular: boolean;
}

export interface CustomerRecommendationInput {
  customerId: string;
  vehicles: Vehicle[];
  bookings: Booking[];
  favoriteVehicleIds: string[];
  recentlyViewedIds?: string[];
  limit?: number;
}

export interface SimilarVehiclesInput {
  targetVehicle: Vehicle;
  vehicles: Vehicle[];
  customerBookings?: Booking[];
  favoriteVehicleIds?: string[];
  limit?: number;
}

/**
 * Excludes archived, unapproved, inactive, rented, reserved, or maintenance vehicles
 * from bookable recommendations.
 */
export function isBookableRecommendationVehicle(vehicle: Vehicle): boolean {
  return isApprovedActiveVehicle(vehicle) && vehicle.status === 'AVAILABLE';
}

export function resolveRecentlyViewedVehicles(
  recentlyViewedIds: string[],
  vehicles: Vehicle[],
  limit = MAX_RECENTLY_VIEWED
): Vehicle[] {
  const dedupedIds = Array.from(new Set(recentlyViewedIds)).slice(0, limit);
  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
  return dedupedIds
    .map((id) => vehicleMap.get(id))
    .filter((v): v is Vehicle => Boolean(v && isApprovedActiveVehicle(v)));
}

function getCustomerPreferenceSignals(
  customerId: string,
  vehicles: Vehicle[],
  bookings: Booking[],
  favoriteVehicleIds: string[],
  recentlyViewedIds: string[] = []
) {
  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
  const customerBookings = bookings.filter((b) => b.customerId === customerId);
  const activeFavoriteVehicles = Array.from(new Set(favoriteVehicleIds))
    .map((id) => vehicleMap.get(id))
    .filter((v): v is Vehicle => Boolean(v && isApprovedActiveVehicle(v)));
  const recentVehicles = resolveRecentlyViewedVehicles(recentlyViewedIds, vehicles, 5);

  const categoryWeights = new Map<VehicleCategory, number>();
  const brandWeights = new Map<string, number>();
  const cityWeights = new Map<string, number>();
  const dailyRates: number[] = [];

  for (const booking of customerBookings) {
    const bookedVehicle = vehicleMap.get(booking.vehicleId);
    const weight = booking.status === 'COMPLETED' ? 3 : booking.status === 'CANCELLED' ? 1 : 2;
    categoryWeights.set(
      booking.vehicleCategory,
      (categoryWeights.get(booking.vehicleCategory) || 0) + weight
    );
    if (bookedVehicle) {
      brandWeights.set(
        bookedVehicle.brand,
        (brandWeights.get(bookedVehicle.brand) || 0) + weight
      );
      cityWeights.set(
        bookedVehicle.city,
        (cityWeights.get(bookedVehicle.city) || 0) + weight
      );
      dailyRates.push(bookedVehicle.pricing.dailyRate);
    }
  }

  for (const fav of activeFavoriteVehicles) {
    categoryWeights.set(fav.category, (categoryWeights.get(fav.category) || 0) + 2.5);
    brandWeights.set(fav.brand, (brandWeights.get(fav.brand) || 0) + 2);
    cityWeights.set(fav.city, (cityWeights.get(fav.city) || 0) + 1.5);
    dailyRates.push(fav.pricing.dailyRate);
  }

  for (const viewed of recentVehicles) {
    categoryWeights.set(viewed.category, (categoryWeights.get(viewed.category) || 0) + 0.75);
  }

  const avgPreferredRate =
    dailyRates.length > 0
      ? dailyRates.reduce((sum, r) => sum + r, 0) / dailyRates.length
      : null;

  return {
    hasPersonalHistory: customerBookings.length > 0 || activeFavoriteVehicles.length > 0,
    bookedVehicleIds: new Set(customerBookings.map((b) => b.vehicleId)),
    favoriteIdSet: new Set(activeFavoriteVehicles.map((v) => v.id)),
    categoryWeights,
    brandWeights,
    cityWeights,
    avgPreferredRate,
  };
}

export function getRecommendedVehiclesForCustomer({
  customerId,
  vehicles,
  bookings,
  favoriteVehicleIds,
  recentlyViewedIds = [],
  limit = 6,
}: CustomerRecommendationInput): CustomerRecommendationResult {
  const candidates = vehicles.filter(isBookableRecommendationVehicle);
  if (candidates.length === 0) {
    return { items: [], isFallbackPopular: false };
  }

  const signals = getCustomerPreferenceSignals(
    customerId,
    vehicles,
    bookings,
    favoriteVehicleIds,
    recentlyViewedIds
  );

  if (!signals.hasPersonalHistory) {
    const popular = [...candidates]
      .sort(
        (a, b) =>
          b.totalTrips - a.totalTrips ||
          b.rating - a.rating ||
          Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured))
      )
      .slice(0, limit)
      .map((vehicle) => ({
        vehicle,
        reason: 'Popular on DriveSphere',
        score: vehicle.totalTrips + vehicle.rating * 10,
      }));
    return { items: popular, isFallbackPopular: true };
  }

  const scored: RecommendedVehicleItem[] = candidates.map((vehicle) => {
    const catWeight = signals.categoryWeights.get(vehicle.category) || 0;
    const brandWeight = signals.brandWeights.get(vehicle.brand) || 0;
    const cityWeight = signals.cityWeights.get(vehicle.city) || 0;

    let priceScore = 0;
    if (signals.avgPreferredRate && signals.avgPreferredRate > 0) {
      const ratioDiff =
        Math.abs(vehicle.pricing.dailyRate - signals.avgPreferredRate) / signals.avgPreferredRate;
      if (ratioDiff <= 0.25) priceScore = 20;
      else if (ratioDiff <= 0.5) priceScore = 10;
    }

    const qualityScore = vehicle.rating * 3 + Math.min(vehicle.totalTrips, 50) * 0.2;
    const discoveryBonus = signals.bookedVehicleIds.has(vehicle.id) ? 2 : 6;
    const score =
      catWeight * 18 +
      brandWeight * 8 +
      cityWeight * 6 +
      priceScore +
      qualityScore +
      discoveryBonus;

    let reason = 'Matches your rental preferences';
    if (signals.favoriteIdSet.has(vehicle.id)) {
      reason = 'From your favorites';
    } else if (catWeight > 0) {
      reason = `Matches your ${vehicle.category} preference`;
    } else if (priceScore >= 20) {
      reason = 'Fits your typical daily budget';
    } else if (cityWeight > 0) {
      reason = `Available in ${vehicle.city}`;
    } else {
      reason = 'Top-rated pick for you';
    }

    return { vehicle, reason, score };
  });

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      b.vehicle.rating - a.vehicle.rating ||
      b.vehicle.totalTrips - a.vehicle.totalTrips
  );

  return {
    items: scored.slice(0, limit),
    isFallbackPopular: false,
  };
}

export function getSimilarVehicles({
  targetVehicle,
  vehicles,
  customerBookings = [],
  favoriteVehicleIds = [],
  limit = 3,
}: SimilarVehiclesInput): Vehicle[] {
  const candidates = vehicles.filter(
    (v) => v.id !== targetVehicle.id && isBookableRecommendationVehicle(v)
  );
  if (candidates.length === 0) return [];

  const favoriteSet = new Set(favoriteVehicleIds);
  const bookedCategories = new Set(customerBookings.map((b) => b.vehicleCategory));
  const favoriteCategories = new Set(
    vehicles.filter((v) => favoriteSet.has(v.id)).map((v) => v.category)
  );

  const scored = candidates.map((candidate) => {
    let score = 0;

    if (candidate.category === targetVehicle.category) score += 50;
    if (candidate.fuelType === targetVehicle.fuelType) score += 8;
    if (candidate.transmission === targetVehicle.transmission) score += 6;
    if (candidate.city === targetVehicle.city) score += 6;
    if (Math.abs(candidate.seatingCapacity - targetVehicle.seatingCapacity) <= 1) score += 5;

    const baseRate = Math.max(targetVehicle.pricing.dailyRate, 1);
    const priceDiffRatio = Math.abs(candidate.pricing.dailyRate - baseRate) / baseRate;
    if (priceDiffRatio <= 0.2) score += 25;
    else if (priceDiffRatio <= 0.4) score += 15;
    else if (priceDiffRatio <= 0.65) score += 5;

    if (bookedCategories.has(candidate.category)) score += 12;
    if (favoriteCategories.has(candidate.category)) score += 10;
    if (favoriteSet.has(candidate.id)) score += 4;

    score += candidate.rating * 2 + Math.min(candidate.totalTrips, 40) * 0.1;

    return { vehicle: candidate, score };
  });

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      b.vehicle.rating - a.vehicle.rating ||
      b.vehicle.totalTrips - a.vehicle.totalTrips
  );

  return scored.slice(0, limit).map((item) => item.vehicle);
}
