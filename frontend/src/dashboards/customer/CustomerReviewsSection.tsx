import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Pencil,
  RefreshCw,
  Star,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMockRepository } from '../../mocks/mockRepository';
import { reviewService } from '../../services/reviewService';
import { useAppStore } from '../../store/appStore';
import type { Booking, VehicleReview } from '../../types/domain';
import { formatDate } from '../../utils/formatters';
import { VehicleReviewModal, type ReviewFormValues } from '../../components/common/VehicleReviewModal';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { RatingStars } from '../../components/ui/RatingStars';

type ReviewSort = 'newest' | 'highest' | 'lowest';

export const CustomerReviewsSection: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const { bookings } = useMockRepository();
  const customerId = currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01';

  const [reviews, setReviews] = useState<VehicleReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [ratingFilter, setRatingFilter] = useState<number | 'ALL'>('ALL');
  const [sortBy, setSortBy] = useState<ReviewSort>('newest');

  const [writeBooking, setWriteBooking] = useState<Booking | null>(null);
  const [editReview, setEditReview] = useState<VehicleReview | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VehicleReview | null>(null);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await reviewService.listCustomerReviews(customerId);
      setReviews(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your reviews.');
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    void fetchReviews();
  }, [fetchReviews, reloadTick]);

  const unreviewedCompletedBookings = useMemo(() => {
    const reviewedBookingIds = new Set(reviews.map((r) => r.bookingId));
    return bookings.filter(
      (b) =>
        b.customerId === customerId &&
        b.status === 'COMPLETED' &&
        !reviewedBookingIds.has(b.id)
    );
  }, [bookings, customerId, reviews]);

  const filteredReviews = useMemo(() => {
    const list = reviews.filter((r) =>
      ratingFilter === 'ALL' ? true : Math.round(r.rating) === ratingFilter
    );
    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'highest') return b.rating - a.rating;
      if (sortBy === 'lowest') return a.rating - b.rating;
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
    });
    return sorted;
  }, [reviews, ratingFilter, sortBy]);

  const handleSubmitNewReview = async (values: ReviewFormValues) => {
    if (!writeBooking) return;
    const res = await reviewService.submitReview({
      bookingId: writeBooking.id,
      customerId,
      customerName: currentUser?.name || writeBooking.customerName,
      rating: values.rating,
      categoryRatings: values.categoryRatings,
      title: values.title,
      comment: values.comment,
    });
    if (!res.ok) {
      const msg = res.error || 'Could not submit review.';
      toast.error(msg);
      throw new Error(msg);
    }
    toast.success('Review submitted! Vehicle average rating updated.');
    setWriteBooking(null);
    setReloadTick((t) => t + 1);
  };

  const handleSaveEdit = async (values: ReviewFormValues) => {
    if (!editReview) return;
    const res = await reviewService.updateReview(editReview.id, customerId, values);
    if (!res.ok) {
      const msg = res.error || 'Could not update review.';
      toast.error(msg);
      throw new Error(msg);
    }
    toast.success('Review updated and average vehicle rating recalculated.');
    setEditReview(null);
    setReloadTick((t) => t + 1);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await reviewService.deleteReview(deleteTarget.id, customerId);
    if (!res.ok) {
      toast.error(res.error || 'Unable to delete review.');
      return;
    }
    toast.success('Review deleted and average rating updated.');
    setDeleteTarget(null);
    setReloadTick((t) => t + 1);
  };

  return (
    <section className="space-y-4" data-testid="my-reviews-section">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">My Reviews</h2>
          <p className="text-xs text-slate-500">
            Manage your verified rental reviews, edit ratings, or review completed trips.
          </p>
        </div>

        {unreviewedCompletedBookings.length > 0 && (
          <Button
            type="button"
            size="sm"
            leftIcon={<Star className="h-3.5 w-3.5" />}
            onClick={() => setWriteBooking(unreviewedCompletedBookings[0])}
          >
            Write Review ({unreviewedCompletedBookings[0].referenceCode})
          </Button>
        )}
      </div>

      {/* Filters & Sorting */}
      <Card className="p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label htmlFor="my-reviews-rating-filter" className="font-semibold text-slate-500">
            Rating:
          </label>
          <select
            id="my-reviews-rating-filter"
            aria-label="Filter my reviews by rating"
            value={ratingFilter}
            onChange={(e) =>
              setRatingFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
            }
            className="h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
          >
            <option value="ALL">All Ratings</option>
            {[5, 4, 3, 2, 1].map((stars) => (
              <option key={stars} value={stars}>
                {stars} Stars
              </option>
            ))}
          </select>

          <label htmlFor="my-reviews-sort" className="font-semibold text-slate-500 ml-2">
            Sort:
          </label>
          <select
            id="my-reviews-sort"
            aria-label="Sort my reviews"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ReviewSort)}
            className="h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
          >
            <option value="newest">Newest First</option>
            <option value="highest">Highest Rated</option>
            <option value="lowest">Lowest Rated</option>
          </select>
        </div>

        <span className="text-xs text-slate-500">
          {filteredReviews.length} of {reviews.length} reviews
        </span>
      </Card>

      {/* Error State */}
      {error && (
        <Card className="p-5 border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-center space-y-2" role="alert">
          <AlertCircle className="h-6 w-6 text-[#DC2626] mx-auto" />
          <p className="text-xs font-semibold text-[#DC2626]">{error}</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => setReloadTick((t) => t + 1)}
          >
            Retry
          </Button>
        </Card>
      )}

      {/* Loading State */}
      {loading && !error && (
        <div className="space-y-2.5" data-testid="reviews-loading">
          {[1, 2].map((i) => (
            <Card key={i} className="p-4 animate-pulse space-y-2">
              <div className="h-4 w-44 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-3 w-72 rounded bg-slate-200 dark:bg-slate-800" />
            </Card>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && filteredReviews.length === 0 && (
        <Card className="py-10 px-6 text-center space-y-2" data-testid="reviews-empty">
          <Star className="h-9 w-9 text-slate-400 mx-auto" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {reviews.length === 0 ? 'No Reviews Written Yet' : 'No Matching Reviews'}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {reviews.length === 0
              ? 'Once you complete a rental, share your experience with future DriveSphere renters.'
              : 'No reviews match your selected star rating filter.'}
          </p>
          {ratingFilter !== 'ALL' && (
            <Button type="button" size="sm" variant="outline" onClick={() => setRatingFilter('ALL')}>
              Show All Ratings
            </Button>
          )}
        </Card>
      )}

      {/* Reviews List */}
      {!loading && !error && filteredReviews.length > 0 && (
        <div className="space-y-3">
          {filteredReviews.map((rev) => (
            <Card key={rev.id} data-testid={`my-review-card-${rev.id}`} className="p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">
                      {rev.title || rev.vehicleName}
                    </span>
                    {rev.verifiedRental !== false && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                        <BadgeCheck className="h-3 w-3" /> Verified Rental
                      </span>
                    )}
                  </div>
                  <p className="text-slate-500 mt-0.5">
                    {rev.vehicleName} {rev.bookingRef ? `• Ref: ${rev.bookingRef}` : ''}
                  </p>
                </div>
                <RatingStars rating={rev.rating} />
              </div>

              {rev.categoryRatings && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-xl text-[11px] text-slate-600 dark:text-slate-300">
                  <span>Condition: <strong>{rev.categoryRatings.condition}/5</strong></span>
                  <span>Cleanliness: <strong>{rev.categoryRatings.cleanliness}/5</strong></span>
                  <span>Comfort: <strong>{rev.categoryRatings.comfort}/5</strong></span>
                  <span>Service: <strong>{rev.categoryRatings.serviceQuality}/5</strong></span>
                </div>
              )}

              <p className="text-slate-700 dark:text-slate-200 text-sm">{rev.comment}</p>

              {rev.ownerReply && (
                <p className="text-[11px] bg-blue-50/70 dark:bg-blue-950/30 text-[#2563EB] px-3 py-2 rounded-xl">
                  <strong>Owner Reply:</strong> {rev.ownerReply}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[11px] text-slate-400">
                  Submitted: {formatDate(rev.createdAt)}
                  {rev.updatedAt ? ` • Updated: ${formatDate(rev.updatedAt)}` : ''}
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    leftIcon={<Pencil className="h-3.5 w-3.5" />}
                    onClick={() => setEditReview(rev)}
                  >
                    Edit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() => setDeleteTarget(rev)}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <VehicleReviewModal
        open={Boolean(writeBooking)}
        mode="create"
        vehicleName={writeBooking?.vehicleName || ''}
        bookingRef={writeBooking?.referenceCode}
        onClose={() => setWriteBooking(null)}
        onSubmit={handleSubmitNewReview}
      />

      <VehicleReviewModal
        open={Boolean(editReview)}
        mode="edit"
        vehicleName={editReview?.vehicleName || ''}
        bookingRef={editReview?.bookingRef}
        initialValues={
          editReview
            ? {
                rating: editReview.rating,
                categoryRatings: editReview.categoryRatings ?? {
                  condition: editReview.rating,
                  cleanliness: editReview.rating,
                  comfort: editReview.rating,
                  serviceQuality: editReview.rating,
                },
                title: editReview.title || '',
                comment: editReview.comment,
              }
            : undefined
        }
        onClose={() => setEditReview(null)}
        onSubmit={handleSaveEdit}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete Review?"
        description={`Are you sure you want to delete your review for ${deleteTarget?.vehicleName}? This will also recalculate the vehicle's average rating.`}
        confirmLabel="Delete Review"
      />
    </section>
  );
};
