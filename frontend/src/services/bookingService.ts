import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { Booking, BookingStatus, BookingStatusEvent } from '../types/domain';
import {
  calculateBookingPrice,
  type PriceCalculationInput,
  type PriceCalculationResult,
} from '../utils/bookingCalculator';
import { apiClient } from './apiClient';
import { syncDashboardFromBackend } from './backendSync';

export function generateUniqueBookingReference(existingRefs: Set<string>): string {
  const year = new Date().getFullYear();
  let ref = '';
  let attempts = 0;
  do {
    let suffixNum: number;
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      suffixNum = 1000 + (buf[0] % 9000);
    } else {
      suffixNum = Math.floor(1000 + Math.random() * 9000);
    }
    ref = `DS-${year}-${String(suffixNum)}`;
    attempts += 1;
  } while (existingRefs.has(ref) && attempts < 10000);
  return ref;
}

export interface CancelBookingPayload {
  bookingId: string;
  customerId: string;
  actor: string;
  reason: string;
  remarks?: string;
}

export interface CancelBookingResult {
  ok: boolean;
  booking?: Booking;
  error?: string;
}

export interface RescheduleBookingPayload {
  bookingId: string;
  customerId: string;
  actor: string;
  newPickupDate: string;
  newReturnDate: string;
  reason: string;
}

export interface RescheduleBookingResult {
  ok: boolean;
  booking?: Booking;
  error?: string;
}

export function isCustomerBookingReschedulable(
  booking: Pick<Booking, 'status' | 'pickupDate' | 'rescheduleRequest'>,
  now: Date = new Date()
): boolean {
  if (!['PENDING', 'CONFIRMED'].includes(booking.status)) return false;
  const pickupMs = new Date(booking.pickupDate).getTime();
  if (Number.isNaN(pickupMs) || pickupMs <= now.getTime()) return false;
  if (booking.rescheduleRequest?.status === 'PENDING') return false;
  return true;
}

export interface ExtendBookingPayload {
  bookingId: string;
  customerId: string;
  actor: string;
  newReturnDate: string;
  reason: string;
}

export interface ExtendBookingResult {
  ok: boolean;
  booking?: Booking;
  error?: string;
}

export interface BookingTimelineResponse {
  booking: Booking | null;
  events: BookingStatusEvent[];
}

export function isCustomerBookingExtendable(
  booking: Pick<Booking, 'status' | 'extensionStatus' | 'extensionRequest'>
): boolean {
  if (booking.status !== 'ACTIVE') return false;
  if (booking.extensionStatus === 'PENDING' || booking.extensionRequest?.status === 'PENDING') {
    return false;
  }
  return true;
}

export interface CreateBookingResult {
  ok: boolean;
  booking?: Booking;
  error?: string;
}

export const bookingService = {
  generateBookingReference(): string {
    const existingRefs = new Set(useMockRepository.getState().bookings.map((b) => b.referenceCode));
    return generateUniqueBookingReference(existingRefs);
  },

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

  async listCustomerBookings(customerId: string): Promise<Booking[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<Booking[]>('/customers/me/bookings');
      return data;
    }
    return useMockRepository
      .getState()
      .bookings.filter((b) => b.customerId === customerId);
  },

  async createBooking(booking: Booking): Promise<CreateBookingResult> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<Booking>('/bookings', booking);
      await syncDashboardFromBackend();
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
      // New booking requests must always start in PENDING until manager approval
      status: 'PENDING',
    };

    const res = repo.createBooking(normalizedBooking);
    return res.ok ? { ok: true, booking: normalizedBooking } : { ok: false, error: res.error };
  },

  async createManualBooking(booking: Booking): Promise<CreateBookingResult> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<Booking>('/bookings', booking);
      await syncDashboardFromBackend();
      return { ok: true, booking: data };
    }
    const res = useMockRepository.getState().createBooking(booking);
    return res.ok ? { ok: true, booking } : { ok: false, error: res.error };
  },

  async transitionStatus(bookingId: string, nextStatus: BookingStatus, actor: string, note: string) {
    if (!ENV.USE_MOCK_API) {
      await apiClient.patch(`/bookings/${bookingId}/status`, { nextStatus, note });
      await syncDashboardFromBackend();
      return { ok: true };
    }
    return useMockRepository.getState().transitionBookingStatus(bookingId, nextStatus, actor, note);
  },

  async cancelBooking(payload: CancelBookingPayload): Promise<CancelBookingResult> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<Booking>(`/bookings/${payload.bookingId}/cancel`, {
        reason: payload.reason,
        remarks: payload.remarks,
      });
      await syncDashboardFromBackend();
      return { ok: true, booking: data };
    }
    return useMockRepository.getState().cancelBooking(payload);
  },

  async requestReschedule(payload: RescheduleBookingPayload): Promise<RescheduleBookingResult> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<Booking>(`/bookings/${payload.bookingId}/reschedule`, {
        newPickupDate: payload.newPickupDate,
        newReturnDate: payload.newReturnDate,
        reason: payload.reason,
      });
      await syncDashboardFromBackend();
      return { ok: true, booking: data };
    }
    return useMockRepository.getState().requestBookingReschedule(payload);
  },

  async resolveReschedule(
    bookingId: string,
    approved: boolean,
    actor: string,
    note?: string
  ): Promise<RescheduleBookingResult> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.patch<Booking>(`/bookings/${bookingId}/reschedule`, {
        approved,
        note,
      });
      await syncDashboardFromBackend();
      return { ok: true, booking: data };
    }
    return useMockRepository.getState().resolveRescheduleRequest(bookingId, approved, actor, note);
  },

  async requestExtension(payload: ExtendBookingPayload): Promise<ExtendBookingResult> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<Booking>(`/bookings/${payload.bookingId}/extend`, {
        newReturnDate: payload.newReturnDate,
        reason: payload.reason,
      });
      await syncDashboardFromBackend();
      return { ok: true, booking: data };
    }
    return useMockRepository.getState().requestBookingExtension(payload);
  },

  async resolveExtension(
    bookingId: string,
    approved: boolean,
    actor: string,
    note?: string
  ): Promise<ExtendBookingResult> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.patch<Booking>(`/bookings/${bookingId}/extend`, {
        approved,
        note,
      });
      await syncDashboardFromBackend();
      return { ok: true, booking: data };
    }
    return useMockRepository.getState().resolveExtensionRequest(bookingId, approved, actor, note);
  },

  async getBookingTimeline(
    bookingId: string,
    viewer?: { customerId?: string; role?: string }
  ): Promise<BookingTimelineResponse> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<BookingTimelineResponse>(
        `/bookings/${bookingId}/timeline`
      );
      return data;
    }

    const booking =
      useMockRepository.getState().bookings.find((b) => b.id === bookingId) || null;
    if (!booking) {
      return { booking: null, events: [] };
    }
    if (viewer?.role === 'CUSTOMER' && viewer.customerId && booking.customerId !== viewer.customerId) {
      throw new Error('You are not authorized to view this booking timeline.');
    }
    return { booking, events: booking.timeline || [] };
  },
};
