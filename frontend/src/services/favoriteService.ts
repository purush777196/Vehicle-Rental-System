import { toast } from 'sonner';
import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { Vehicle } from '../types/domain';
import { apiClient } from './apiClient';
import { isApprovedActiveVehicle } from './vehicleService';

export const favoriteService = {
  /**
   * Fetch the authenticated customer's favorite vehicles.
   * Connects to GET /api/customers/me/favorites when backend is enabled;
   * uses persisted non-sensitive mockRepository favorites in demo mode.
   */
  async getMyFavorites(): Promise<Vehicle[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<Vehicle[]>('/customers/me/favorites');
      const approved = data.filter(isApprovedActiveVehicle);
      useMockRepository.getState().setFavoriteVehicleIds(approved.map((v) => v.id));
      return approved;
    }

    const { vehicles, favoriteVehicleIds } = useMockRepository.getState();
    const dedupedIds = Array.from(new Set(favoriteVehicleIds));
    const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
    return dedupedIds
      .map((id) => vehicleMap.get(id))
      .filter((v): v is Vehicle => Boolean(v && isApprovedActiveVehicle(v)));
  },

  async addFavorite(vehicleId: string): Promise<string[]> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.post(`/customers/me/favorites/${vehicleId}`);
    }

    const repo = useMockRepository.getState();
    if (!repo.favoriteVehicleIds.includes(vehicleId)) {
      repo.toggleFavorite(vehicleId);
    }
    return useMockRepository.getState().favoriteVehicleIds;
  },

  async removeFavorite(vehicleId: string): Promise<string[]> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.delete(`/customers/me/favorites/${vehicleId}`);
    }

    const repo = useMockRepository.getState();
    if (repo.favoriteVehicleIds.includes(vehicleId)) {
      repo.toggleFavorite(vehicleId);
    }
    return useMockRepository.getState().favoriteVehicleIds;
  },

  async toggleFavorite(vehicleId: string, vehicleName?: string): Promise<boolean> {
    const repo = useMockRepository.getState();
    const wasFavorite = repo.favoriteVehicleIds.includes(vehicleId);

    if (wasFavorite) {
      await this.removeFavorite(vehicleId);
      toast.success(vehicleName ? `Removed ${vehicleName} from favorites` : 'Removed from favorites');
      return false;
    } else {
      await this.addFavorite(vehicleId);
      toast.success(vehicleName ? `Added ${vehicleName} to favorites` : 'Added to favorites');
      return true;
    }
  },
};
