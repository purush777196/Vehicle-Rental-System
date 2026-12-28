import React, { useEffect, useMemo, useRef, useState } from 'react';
import { addDays, format, isValid, parseISO } from 'date-fns';
import { AlertCircle, CalendarPlus, CheckCircle2 } from 'lucide-react';
import type { Booking, Vehicle } from '../../types/domain';
import { availabilityService, type AvailabilityCheckResult } from '../../services/availabilityService';
import { calculateExtensionCharges } from '../../utils/bookingCalculator';
import { formatDateTime, formatINR } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export interface BookingExtensionModalProps {
  booking: Booking | null;
  vehicle: Vehicle | null;
  onClose: () => void;
  onSubmitExtension: (
    booking: Booking,
    newReturnDate: string,
    reason: string
  ) => Promise<void>;
}

function getDefaultExtendedReturnInput(currentReturnIso: string): string {
  const dt = parseISO(currentReturnIso);
  const base = isValid(dt) ? dt : new Date();
  return format(addDays(base, 1), "yyyy-MM-dd'T'HH:mm");
}

function toInputDateTime(iso: string): string {
  const dt = parseISO(iso);
  return isValid(dt) ? format(dt, "yyyy-MM-dd'T'HH:mm") : '';
}

export const BookingExtensionModal: React.FC<BookingExtensionModalProps> = ({
  booking,
  vehicle,
  onClose,
  onSubmitExtension,
}) => {
  const [newReturnDate, setNewReturnDate] = useState('');
  const [reason, setReason] = useState('');
  const [checkingAvail, setCheckingAvail] = useState(false);
  const [availResult, setAvailResult] = useState<AvailabilityCheckResult | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const lockRef = useRef(false);

  useEffect(() => {
    if (!booking) return;
    setNewReturnDate(getDefaultExtendedReturnInput(booking.returnDate));
    setReason('');
    setAvailResult(null);
    setError('');
    setSubmitting(false);
    lockRef.current = false;
  }, [booking]);

  const extensionCalc = useMemo(() => {
    if (!booking || !vehicle || !newReturnDate) return null;
    const nextIso = new Date(newReturnDate).toISOString();
    return calculateExtensionCharges(booking, vehicle, nextIso);
  }, [booking, vehicle, newReturnDate]);

  useEffect(() => {
    if (!booking || !vehicle || !extensionCalc?.valid || !newReturnDate) {
      setAvailResult(null);
      return;
    }

    let active = true;
    setCheckingAvail(true);
    const nextIso = new Date(newReturnDate).toISOString();

    availabilityService
      .checkAvailability(vehicle.id, booking.returnDate, nextIso, booking.id)
      .then((res) => {
        if (active) setAvailResult(res);
      })
      .catch((err) => {
        if (active) {
          setAvailResult({
            available: false,
            reason: err instanceof Error ? err.message : 'Unable to check extension availability.',
          });
        }
      })
      .finally(() => {
        if (active) setCheckingAvail(false);
      });

    return () => {
      active = false;
    };
  }, [booking, vehicle, newReturnDate, extensionCalc?.valid]);

  const handleConfirm = async () => {
    if (!booking || submitting || lockRef.current) return;
    setError('');

    if (!extensionCalc?.valid) {
      setError(extensionCalc?.error || 'Please choose a valid new return date and time.');
      return;
    }
    if (!availResult?.available) {
      setError(availResult?.reason || 'Extended period is unavailable.');
      return;
    }
    if (!reason.trim()) {
      setError('Please enter a reason for requesting a rental extension.');
      return;
    }

    lockRef.current = true;
    setSubmitting(true);
    try {
      await onSubmitExtension(booking, new Date(newReturnDate).toISOString(), reason.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit extension request.');
      lockRef.current = false;
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(booking)}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title={booking ? `Extend Rental • ${booking.referenceCode}` : 'Extend Rental'}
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
              Submit Extension Request
            </Button>
          </>
        )
      }
    >
      {booking && (
        <div className="space-y-4 text-xs" data-testid="booking-extension-modal">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <p className="font-bold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5">
              <CalendarPlus className="h-3.5 w-3.5 text-[#2563EB]" /> Current Active Return Schedule
            </p>
            <p className="text-slate-800 dark:text-slate-200 font-semibold" data-testid="extension-current-return">
              {formatDateTime(booking.returnDate)}
            </p>
            <p className="text-slate-500">
              Original Total: <strong className="text-slate-900 dark:text-white">{formatINR(booking.totalAmount)}</strong> • Original return date remains active until approved by owner or booking manager.
            </p>
          </div>

          <div>
            <label htmlFor="extension-return-date" className="block font-semibold uppercase text-slate-500 mb-1">
              New Return Date & Time
            </label>
            <input
              id="extension-return-date"
              aria-label="New return date and time"
              type="datetime-local"
              min={toInputDateTime(booking.returnDate)}
              value={newReturnDate}
              onChange={(e) => {
                setNewReturnDate(e.target.value);
                setError('');
              }}
              className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            />
          </div>

          {extensionCalc && !extensionCalc.valid ? (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-[#DC2626] flex items-center gap-2 font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{extensionCalc.error}</span>
            </div>
          ) : checkingAvail ? (
            <p className="text-slate-500 font-medium">Checking extended period availability & calculating additional charges...</p>
          ) : availResult?.available ? (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[#16A34A] flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Vehicle is available for the extended rental period.</span>
            </div>
          ) : availResult ? (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-[#DC2626] flex items-center gap-2 font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{availResult.reason || 'Extended period conflicts with another reservation or maintenance schedule.'}</span>
            </div>
          ) : null}

          {extensionCalc?.valid && (
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2" data-testid="extension-charge-breakdown">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Additional Rental Duration</span>
                <span className="font-bold text-slate-900 dark:text-white" data-testid="extension-additional-duration">
                  {extensionCalc.additionalDurationLabel}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Original Amount</span>
                <span className="font-semibold tabular-nums" data-testid="extension-original-amount">
                  {formatINR(extensionCalc.originalAmount)}
                </span>
              </div>
              <div className="flex justify-between gap-2 text-[#2563EB]">
                <span>Additional Rental Charges (incl. GST & active extras)</span>
                <span className="font-bold tabular-nums" data-testid="extension-additional-amount">
                  +{formatINR(extensionCalc.additionalAmount)}
                </span>
              </div>
              <div className="flex justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-sm font-extrabold">
                <span>Revised Total Amount</span>
                <span className="text-[#2563EB] tabular-nums" data-testid="extension-revised-total">
                  {formatINR(extensionCalc.revisedTotal)}
                </span>
              </div>
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="extension-reason" className="block font-semibold uppercase text-slate-500">
              Extension Reason <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              id="extension-reason"
              aria-label="Extension reason"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError('');
              }}
              placeholder="Explain why you need to extend your active rental..."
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
