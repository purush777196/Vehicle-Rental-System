import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { ReviewCategoryRatings, VehicleReview } from '../types/domain';
import { apiClient } from './apiClient';
import { syncDashboardFromBackend } from './backendSync';

export interface SubmitReviewPayload {
  bookingId: string;
  customerId: string;
  customerName: string;
  rating: number;
  categoryRatings: ReviewCategoryRatings;
  title: string;
  comment: string;
}

export interface UpdateReviewPayload {
  rating: number;
  categoryRatings: ReviewCategoryRatings;
  title: string;
  comment: string;
}

export interface ReviewActionResult {
  ok: boolean;
  review?: VehicleReview;
  error?: string;
}

export const reviewService = {
  async listCustomerReviews(customerId: string): Promise<VehicleReview[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<VehicleReview[]>('/customers/me/reviews');
      return data;
    }
    return useMockRepository
      .getState()
      .reviews.filter((r) => r.customerId === customerId);
  },

  async listVehicleReviews(vehicleId: string): Promise<VehicleReview[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<VehicleReview[]>(`/vehicles/${vehicleId}/reviews`);
      return data;
    }
    return useMockRepository
      .getState()
      .reviews.filter((r) => r.vehicleId === vehicleId);
  },

  async submitReview(payload: SubmitReviewPayload): Promise<ReviewActionResult> {
    if (!ENV.USE_MOCK_API) {
      try {
        const { data } = await apiClient.post<VehicleReview>('/reviews', {
          bookingId: payload.bookingId,
          rating: payload.rating,
          categoryRatings: payload.categoryRatings,
          title: payload.title,
          comment: payload.comment,
        });
        await syncDashboardFromBackend();
        return { ok: true, review: data };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Unable to submit review' };
      }
    }
    return useMockRepository.getState().submitCustomerReview(payload);
  },

  async updateReview(
    reviewId: string,
    customerId: string,
    payload: UpdateReviewPayload
  ): Promise<ReviewActionResult> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.put<VehicleReview>(`/reviews/${reviewId}`, payload);
      await syncDashboardFromBackend();
      return { ok: true, review: data };
    }
    return useMockRepository.getState().updateCustomerReview(reviewId, customerId, payload);
  },

  async deleteReview(reviewId: string, customerId: string): Promise<{ ok: boolean; error?: string }> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.delete(`/reviews/${reviewId}`);
      await syncDashboardFromBackend();
      return { ok: true };
    }
    return useMockRepository.getState().deleteCustomerReview(reviewId, customerId);
  },

  async replyToReview(reviewId: string, reply: string): Promise<VehicleReview | null> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<VehicleReview>(`/reviews/${reviewId}/reply`, { reply });
      await syncDashboardFromBackend();
      return data;
    }
    useMockRepository.getState().replyToReview(reviewId, reply);
    return useMockRepository.getState().reviews.find((r) => r.id === reviewId) || null;
  },
};
