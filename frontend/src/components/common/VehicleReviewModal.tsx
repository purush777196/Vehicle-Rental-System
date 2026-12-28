import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import type { ReviewCategoryRatings } from '../../types/domain';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { RatingStars } from '../ui/RatingStars';

export interface ReviewFormValues {
  rating: number;
  categoryRatings: ReviewCategoryRatings;
  title: string;
  comment: string;
}

export interface VehicleReviewModalProps {
  open: boolean;
  mode?: 'create' | 'edit';
  vehicleName: string;
  bookingRef?: string;
  initialValues?: ReviewFormValues;
  onClose: () => void;
  onSubmit: (values: ReviewFormValues) => Promise<void>;
}

const DEFAULT_CATEGORIES: ReviewCategoryRatings = {
  condition: 5,
  cleanliness: 5,
  comfort: 5,
  serviceQuality: 5,
};

export const VehicleReviewModal: React.FC<VehicleReviewModalProps> = ({
  open,
  mode = 'create',
  vehicleName,
  bookingRef,
  initialValues,
  onClose,
  onSubmit,
}) => {
  const [rating, setRating] = useState(5);
  const [categoryRatings, setCategoryRatings] = useState<ReviewCategoryRatings>(DEFAULT_CATEGORIES);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const lockRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setRating(initialValues?.rating ?? 5);
    setCategoryRatings(initialValues?.categoryRatings ?? { ...DEFAULT_CATEGORIES });
    setTitle(initialValues?.title ?? '');
    setComment(initialValues?.comment ?? '');
    setError('');
    setSubmitting(false);
    lockRef.current = false;
  }, [open, initialValues]);

  const handleSave = async () => {
    if (submitting || lockRef.current) return;
    setError('');

    const trimmedTitle = title.trim();
    const trimmedComment = comment.trim();
    if (rating < 1 || rating > 5) {
      setError('Please select an overall star rating between 1 and 5.');
      return;
    }
    if (trimmedTitle.length < 3 || trimmedTitle.length > 80) {
      setError('Review title must be between 3 and 80 characters.');
      return;
    }
    if (trimmedComment.length < 10 || trimmedComment.length > 500) {
      setError('Review description must be between 10 and 500 characters.');
      return;
    }

    lockRef.current = true;
    setSubmitting(true);
    try {
      await onSubmit({
        rating,
        categoryRatings,
        title: trimmedTitle,
        comment: trimmedComment,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save review.');
      lockRef.current = false;
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title={mode === 'edit' ? `Edit Review • ${vehicleName}` : `Write Review • ${vehicleName}`}
      subtitle={bookingRef ? `Verified Completed Booking: ${bookingRef}` : undefined}
      size="md"
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="button" loading={submitting} onClick={() => void handleSave()}>
            {mode === 'edit' ? 'Save Review Changes' : 'Submit Review'}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-xs" data-testid="vehicle-review-modal">
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
          <p className="font-bold uppercase text-slate-500">Overall Rating</p>
          <div data-testid="overall-rating-picker">
            <RatingStars rating={rating} interactive onSelect={setRating} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(
            [
              { key: 'condition', label: 'Vehicle Condition' },
              { key: 'cleanliness', label: 'Cleanliness' },
              { key: 'comfort', label: 'Comfort' },
              { key: 'serviceQuality', label: 'Service Quality' },
            ] as const
          ).map((item) => (
            <div
              key={item.key}
              data-testid={`category-rating-${item.key}`}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5"
            >
              <p className="font-semibold text-slate-700 dark:text-slate-200">{item.label}</p>
              <RatingStars
                rating={categoryRatings[item.key]}
                interactive
                onSelect={(val) =>
                  setCategoryRatings((prev) => ({
                    ...prev,
                    [item.key]: val,
                  }))
                }
              />
            </div>
          ))}
        </div>

        <div className="space-y-1">
          <div className="flex justify-between items-center">
            <label htmlFor="review-title" className="font-semibold uppercase text-slate-500">
              Review Title <span className="text-[#DC2626]">*</span>
            </label>
            <span className="text-[11px] text-slate-400">{title.length}/80</span>
          </div>
          <input
            id="review-title"
            aria-label="Review title"
            type="text"
            maxLength={80}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setError('');
            }}
            placeholder="Summarize your trip experience (3-80 chars)"
            className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between items-center">
            <label htmlFor="review-description" className="font-semibold uppercase text-slate-500">
              Review Description <span className="text-[#DC2626]">*</span>
            </label>
            <span className="text-[11px] text-slate-400">{comment.length}/500</span>
          </div>
          <textarea
            id="review-description"
            aria-label="Review description"
            rows={4}
            maxLength={500}
            value={comment}
            onChange={(e) => {
              setComment(e.target.value);
              setError('');
            }}
            placeholder="Share vehicle condition, cleanliness, comfort, and handover service (10-500 chars)..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-[#DC2626] flex items-center gap-2 font-semibold"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </Modal>
  );
};
