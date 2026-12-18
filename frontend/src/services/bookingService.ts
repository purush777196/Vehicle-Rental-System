import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { Booking, BookingStatus } from '../types/domain';
import { apiClient } from './apiClient';

export const bookingService = {
  async listBookings(): Promise<Booking[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<Booking[]>('/bookings');
      return data;
    }
    return useMockRepository.getState().bookings;
  },

  async createBooking(booking: Booking): Promise<{ ok: boolean; error?: string }> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.post('/bookings', booking);
      return { ok: true };
    }
    return useMockRepository.getState().createBooking(booking);
  },

  async transitionStatus(bookingId: string, nextStatus: BookingStatus, actor: string, note: string) {
    if (!ENV.USE_MOCK_API) {
      await apiClient.patch(`/bookings/${bookingId}/status`, { nextStatus, note });
      return { ok: true };
    }
    return useMockRepository.getState().transitionBookingStatus(bookingId, nextStatus, actor, note);
  },
};
