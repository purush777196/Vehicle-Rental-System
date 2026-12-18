import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { Booking, BookingStatus } from '../types/domain';
import {
  calculateBookingPrice,
  type PriceCalculationInput,
  type PriceCalculationResult,
} from '../utils/bookingCalculator';
import { apiClient } from './apiClient';

export function generateUniqueBookingReference(existingRefs: Set<string>): string {
  const year = new Date().getFullYear();
  let ref = '';
  do {
    const suffix = String(Math.floor(1000 + Math.random() * 8999));
    ref = `DS-${year}-${suffix}`;
  } while (existingRefs.has(ref));
  return ref;
}

export interface CreateBookingResult {
  ok: boolean;
  booking?: Booking;
  error?: string;
}

export const bookingService = {
  async calculateQuote(input: PriceCalculationInput): Promise<PriceCalculationResult> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<PriceCalculationResult>('/pricing/calculate', {
        vehicleId: input.vehicle.id,
        pickupDate: input.pickupDate,
        returnDate: input.returnDate,
        durationType: input.durationType,
        selectedAddonIds: input.selectedAddonIds,
        addonQuantities: input.addonQuantities,
        additionalDriver: input.additionalDriver,
        insurancePlan: input.insurancePlan,
        couponDiscountPercent: input.couponDiscountPercent,
        couponFlatDiscount: input.couponFlatDiscount,
      });
      return data;
    }
    return calculateBookingPrice(input);
  },

  async listBookings(): Promise<Booking[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<Booking[]>('/bookings');
      return data;
    }
    return useMockRepository.getState().bookings;
  },

  async createBooking(booking: Booking): Promise<CreateBookingResult> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<Booking>('/bookings', booking);
      return { ok: true, booking: data };
    }

    const repo = useMockRepository.getState();
    const existingRefs = new Set(repo.bookings.map((b) => b.referenceCode));
    const uniqueRef =
      booking.referenceCode && !existingRefs.has(booking.referenceCode)
        ? booking.referenceCode
        : generateUniqueBookingReference(existingRefs);

    const normalizedBooking: Booking = {
      ...booking,
      referenceCode: uniqueRef,
      status: 'PENDING',
    };

    const res = repo.createBooking(normalizedBooking);
    return res.ok ? { ok: true, booking: normalizedBooking } : { ok: false, error: res.error };
  },

  async transitionStatus(bookingId: string, nextStatus: BookingStatus, actor: string, note: string) {
    if (!ENV.USE_MOCK_API) {
      await apiClient.patch(`/bookings/${bookingId}/status`, { nextStatus, note });
      return { ok: true };
    }
    return useMockRepository.getState().transitionBookingStatus(bookingId, nextStatus, actor, note);
  },
};
