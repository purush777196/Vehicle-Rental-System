import React, { useEffect, useMemo, useRef, useState } from 'react';
import { addDays, format, isBefore, isValid, parseISO, startOfDay } from 'date-fns';
import { AlertCircle, CalendarClock, CheckCircle2 } from 'lucide-react';
import type { Booking, Vehicle } from '../../types/domain';
import { availabilityService, type AvailabilityCheckResult } from '../../services/availabilityService';
import { bookingService } from '../../services/bookingService';
import {
  type PriceCalculationResult,
  validateBookingDates,
} from '../../utils/bookingCalculator';
import { formatDateTime, formatINR } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export interface BookingRescheduleModalProps {
  booking: Booking | null;
  vehicle: Vehicle | null;
  onClose: () => void;
  onSubmitReschedule: (
    booking: Booking,
    newPickupDate: string,
    newReturnDate: string,
    reason: string
  ) => Promise<void>;
}

function toInputDateTime(iso: string): string {
  const dt = parseISO(iso);
  if (isValid(dt)) {
    return format(dt, "yyyy-MM-dd'T'HH:mm");
  }
  const fallback = addDays(startOfDay(new Date()), 3);
  return `${format(fallback, 'yyyy-MM-dd')}T09:00`;
}

export const BookingRescheduleModal: React.FC<BookingRescheduleModalProps> = ({
  booking,
  vehicle,
  onClose,
  onSubmitReschedule,
}) => {
  const [pickupDate, setPickupDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [reason, setReason] = useState('');
  const [checkingAvail, setCheckingAvail] = useState(false);
  const [availResult, setAvailResult] = useState<AvailabilityCheckResult | null>(null);
  const [revisedQuote, setRevisedQuote] = useState<PriceCalculationResult | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const lockRef = useRef(false);

  useEffect(() => {
    if (!booking) return;
    setPickupDate(toInputDateTime(booking.pickupDate));
    setReturnDate(toInputDateTime(booking.returnDate));
    setReason('');
    setError('');
    setAvailResult(null);
    setRevisedQuote(null);
    setSubmitting(false);
    lockRef.current = false;
  }, [booking]);

  const dateValidation = useMemo(() => {
    if (!pickupDate || !returnDate) {
      return { valid: false, error: 'Please choose both new pickup and return date/time.' };
    }
    const start = parseISO(pickupDate);
    if (isValid(start) && !isBefore(new Date(), start)) {
      return { valid: false, error: 'New pickup date & time must be in the future.' };
    }
    return validateBookingDates(pickupDate, returnDate);
  }, [pickupDate, returnDate]);

  useEffect(() => {
    if (!booking || !vehicle || !dateValidation.valid) {
      setAvailResult(null);
      setRevisedQuote(null);
      return;
    }

    let active = true;
    setCheckingAvail(true);

    const pickupIso = new Date(pickupDate).toISOString();
    const returnIso = new Date(returnDate).toISOString();

    Promise.all([
      availabilityService.checkAvailability(vehicle.id, pickupIso, returnIso, booking.id),
      bookingService.calculateQuote({
        vehicle,
        pickupDate,
        returnDate,
        durationType: booking.durationType,
        selectedAddonIds: booking.addons,
        addonQuantities: booking.addonQuantities,
        additionalDriver: booking.additionalDriver,
        insurancePlan: booking.insurancePlan,
      }),
    ])
      .then(([avail, quote]) => {
        if (!active) return;
        setAvailResult(avail);
        setRevisedQuote(quote);
      })
      .catch((err) => {
        if (!active) return;
        setAvailResult({
          available: false,
          reason: err instanceof Error ? err.message : 'Unable to check vehicle availability.',
        });
        setRevisedQuote(null);
      })
      .finally(() => {
        if (active) setCheckingAvail(false);
      });

    return () => {
      active = false;
    };
  }, [booking, vehicle, pickupDate, returnDate, dateValidation.valid]);

  const priceDifference =
    booking && revisedQuote?.validDates ? revisedQuote.totalPayable - booking.totalAmount : 0;

  const handleConfirm = async () => {
    if (!booking || submitting || lockRef.current) return;
    setError('');

    if (!dateValidation.valid) {
      setError(dateValidation.error || 'Please fix the selected dates.');
      return;
    }
    if (!availResult?.available) {
      setError(availResult?.reason || 'Vehicle is not available for the new dates.');
      return;
    }
    if (!reason.trim()) {
      setError('Please enter a reason for rescheduling.');
      return;
    }

    lockRef.current = true;
    setSubmitting(true);
    try {
      await onSubmitReschedule(
        booking,
        new Date(pickupDate).toISOString(),
        new Date(returnDate).toISOString(),
        reason.trim()
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit reschedule request.');
      lockRef.current = false;
    } finally {
      setSubmitting(false);
    }
  };

  const minDateTime = format(new Date(), "yyyy-MM-dd'T'HH:mm");

  return (
    <Modal
      open={Boolean(booking)}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title={booking ? `Reschedule Booking • ${booking.referenceCode}` : 'Reschedule Booking'}
      subtitle={booking ? `${booking.vehicleName} (${booking.vehicleRegistration})` : undefined}
      size="md"
      footer={
        booking && (
          <>
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button
              type="button"
              loading={submitting}
              disabled={submitting || checkingAvail}
              onClick={() => void handleConfirm()}
            >
              Submit Reschedule Request
            </Button>
          </>
        )
      }
    >
      {booking && (
        <div className="space-y-4 text-xs" data-testid="booking-reschedule-modal">
          {/* Existing Booking Details */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <p className="font-bold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5 text-[#2563EB]" /> Current Booking Schedule
            </p>
            <p className="text-slate-700 dark:text-slate-200">
              {formatDateTime(booking.pickupDate)} → {formatDateTime(booking.returnDate)}
            </p>
            <p className="text-slate-500">
              Original Total: <strong className="text-slate-900 dark:text-white">{formatINR(booking.totalAmount)}</strong> • Original dates stay unchanged until manager/owner approval.
            </p>
          </div>

          {/* New Date & Time Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="reschedule-pickup" className="block font-semibold uppercase text-slate-500 mb-1">
                New Pickup Date & Time
              </label>
              <input
                id="reschedule-pickup"
                aria-label="New pickup date and time"
                type="datetime-local"
                min={minDateTime}
                value={pickupDate}
                onChange={(e) => {
                  setPickupDate(e.target.value);
                  setError('');
                }}
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="reschedule-return" className="block font-semibold uppercase text-slate-500 mb-1">
                New Return Date & Time
              </label>
              <input
                id="reschedule-return"
                aria-label="New return date and time"
                type="datetime-local"
                min={pickupDate || minDateTime}
                value={returnDate}
                onChange={(e) => {
                  setReturnDate(e.target.value);
                  setError('');
                }}
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              />
            </div>
          </div>

          {/* Validation & Availability Feedback */}
          {!dateValidation.valid ? (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-[#DC2626] flex items-center gap-2 font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{dateValidation.error}</span>
            </div>
          ) : checkingAvail ? (
            <p className="text-slate-500 font-medium">Checking vehicle availability & recalculating price...</p>
          ) : availResult?.available ? (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[#16A34A] flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Vehicle is available for your rescheduled dates.</span>
            </div>
          ) : availResult ? (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-[#DC2626] flex items-center gap-2 font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{availResult.reason || 'Selected dates overlap an unavailable period.'}</span>
            </div>
          ) : null}

          {/* Recalculated Pricing Comparison */}
          {revisedQuote?.validDates && (
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2" data-testid="reschedule-price-diff">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Revised Duration</span>
                <span className="font-semibold text-slate-900 dark:text-white">{revisedQuote.durationLabel}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Original Price</span>
                <span className="font-semibold tabular-nums" data-testid="reschedule-original-price">
                  {formatINR(booking.totalAmount)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Revised Price</span>
                <span className="font-bold text-[#2563EB] tabular-nums" data-testid="reschedule-revised-price">
                  {formatINR(revisedQuote.totalPayable)}
                </span>
              </div>
              <div className="flex justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 font-bold">
                <span>Price Difference</span>
                <span
                  data-testid="reschedule-price-delta"
                  className={`tabular-nums ${
                    priceDifference > 0
                      ? 'text-[#DC2626]'
                      : priceDifference < 0
                        ? 'text-[#16A34A]'
                        : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {priceDifference > 0
                    ? `+${formatINR(priceDifference)}`
                    : priceDifference < 0
                      ? `-${formatINR(Math.abs(priceDifference))}`
                      : formatINR(0)}
                </span>
              </div>
            </div>
          )}

          {/* Reason Input */}
          <div className="space-y-1">
            <label htmlFor="reschedule-reason" className="block font-semibold uppercase text-slate-500">
              Rescheduling Reason <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              id="reschedule-reason"
              aria-label="Rescheduling reason"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError('');
              }}
              placeholder="Explain why you need to modify pickup/return dates..."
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
      )}
    </Modal>
  );
};
