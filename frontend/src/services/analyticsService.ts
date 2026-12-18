import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import { apiClient } from './apiClient';

export interface MonthlyRevenueForecast {
  month: string;
  actualRevenue: number | null;
  simulatedForecast: number;
  bookingsCount: number;
}

export const analyticsService = {
  async getRevenueForecast(): Promise<MonthlyRevenueForecast[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<MonthlyRevenueForecast[]>('/analytics/revenue-forecast');
      return data;
    }
    return [
      { month: 'Jul', actualRevenue: 1420000, simulatedForecast: 1380000, bookingsCount: 312 },
      { month: 'Aug', actualRevenue: 1580000, simulatedForecast: 1510000, bookingsCount: 348 },
      { month: 'Sep', actualRevenue: 1690000, simulatedForecast: 1650000, bookingsCount: 374 },
      { month: 'Oct', actualRevenue: 1940000, simulatedForecast: 1890000, bookingsCount: 428 },
      { month: 'Nov', actualRevenue: 2180000, simulatedForecast: 2100000, bookingsCount: 472 },
      { month: 'Dec', actualRevenue: 2450000, simulatedForecast: 2390000, bookingsCount: 530 },
      { month: 'Jan (Sim)', actualRevenue: null, simulatedForecast: 2620000, bookingsCount: 568 },
      { month: 'Feb (Sim)', actualRevenue: null, simulatedForecast: 2790000, bookingsCount: 595 },
      { month: 'Mar (Sim)', actualRevenue: null, simulatedForecast: 3040000, bookingsCount: 640 },
    ];
  },

  async getPlatformSummary() {
    const repo = useMockRepository.getState();
    const totalRevenue = repo.payments
      .filter((p) => p.type === 'RENTAL_PAYMENT' && p.status === 'SUCCESS')
      .reduce((s, p) => s + p.amount, 0);
    return {
      totalRevenue,
      totalVehicles: repo.vehicles.length,
      totalBookings: repo.bookings.length,
      totalCustomers: repo.customers.length,
      totalOwners: repo.owners.length,
    };
  },
};
