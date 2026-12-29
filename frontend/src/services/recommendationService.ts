import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { Vehicle } from '../types/domain';
import {
  getRecommendedVehiclesForCustomer,
  getSimilarVehicles,
  isBookableRecommendationVehicle,
  MAX_RECENTLY_VIEWED,
  resolveRecentlyViewedVehicles,
  type CustomerRecommendationResult,
} from '../utils/vehicleRecommendations';
import { apiClient } from './apiClient';
import { bookingService } from './bookingService';
import { favoriteService } from './favoriteService';
import { vehicleService } from './vehicleService';

export const recommendationService = {
  /**
   * Personalized recommendations based on booking history, favorites, and category preferences.
   * Calls GET /api/customers/me/recommendations when backend is enabled.
   */
  async getRecommendedForCustomer(
    customerId: string,
    limit = 6
  ): Promise<CustomerRecommendationResult> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<CustomerRecommendationResult>(
        '/customers/me/recommendations',
        { params: { limit } }
      );
      return {
        ...data,
        items: data.items.filter((item) => isBookableRecommendationVehicle(item.vehicle)),
      };
    }

    const [vehicles, bookings, favorites] = await Promise.all([
      vehicleService.listVehicles({ onlyApprovedActive: true }),
      bookingService.listCustomerBookings(customerId),
      favoriteService.getMyFavorites(),
    ]);
    const repo = useMockRepository.getState();

    return getRecommendedVehiclesForCustomer({
      customerId,
      vehicles,
      bookings,
      favoriteVehicleIds: favorites.map((v) => v.id),
      recentlyViewedIds: repo.recentlyViewedIds,
      limit,
    });
  },

  /**
   * Rule-based similar vehicles by category, price range, and optional customer preferences.
   * Calls GET /api/vehicles/{vehicleId}/similar when backend is enabled.
   */
  async getSimilarVehiclesForVehicle(
    targetVehicle: Vehicle,
    customerId?: string,
    limit = 3
  ): Promise<Vehicle[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<Vehicle[]>(`/vehicles/${targetVehicle.id}/similar`, {
        params: { limit },
      });
      return data.filter(
        (v) => v.id !== targetVehicle.id && isBookableRecommendationVehicle(v)
      );
    }

    const repo = useMockRepository.getState();
    const customerBookings = customerId
      ? repo.bookings.filter((b) => b.customerId === customerId)
      : [];

    return getSimilarVehicles({
      targetVehicle,
      vehicles: repo.vehicles,
      customerBookings,
      favoriteVehicleIds: repo.favoriteVehicleIds,
      limit,
    });
  },

  async getRecentlyViewed(): Promise<Vehicle[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<Vehicle[]>('/customers/me/recently-viewed');
      const ids = data.map((v) => v.id).slice(0, MAX_RECENTLY_VIEWED);
      useMockRepository.getState().setRecentlyViewedIds(ids);
      return data.slice(0, MAX_RECENTLY_VIEWED);
    }

    const repo = useMockRepository.getState();
    return resolveRecentlyViewedVehicles(repo.recentlyViewedIds, repo.vehicles, MAX_RECENTLY_VIEWED);
  },

  async recordVehicleView(vehicleId: string): Promise<string[]> {
    useMockRepository.getState().recordRecentlyViewed(vehicleId);
    if (!ENV.USE_MOCK_API) {
      await apiClient.post(`/customers/me/recently-viewed/${vehicleId}`);
    }
    return useMockRepository.getState().recentlyViewedIds;
  },

  async clearRecentlyViewed(): Promise<void> {
    useMockRepository.getState().clearRecentlyViewed();
    if (!ENV.USE_MOCK_API) {
      await apiClient.delete('/customers/me/recently-viewed');
    }
  },
};
