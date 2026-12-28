import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ShieldAlert } from 'lucide-react';
import type { Booking } from '../../types/domain';
import {
  calculateCancellationBreakdown,
  CANCELLATION_POLICY_RULES,
  CANCELLATION_REASONS,
} from '../../utils/cancellationPolicy';
import { formatDateTime, formatINR } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export interface BookingCancellationModalProps {
  booking: Booking | null;
  onClose: () => void;
  onConfirmCancel: (booking: Booking, reason: string, remarks?: string) => Promise<void>;
}

export const BookingCancellationModal: React.FC<BookingCancellationModalProps> = ({
  booking,
  onClose,
  onConfirmCancel,
}) => {
  const [reason, setReason] = useState('');
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const lockRef = useRef(false);

  useEffect(() => {
    if (!booking) return;
    setReason('');
    setRemarks('');
    setError('');
    setSubmitting(false);
    lockRef.current = false;
  }, [booking]);

  const breakdown = useMemo(
    () => (booking ? calculateCancellationBreakdown(booking) : null),
    [booking]
  );

  const handleConfirm = async () => {
    if (!booking || !breakdown || submitting || lockRef.current) return;
    setError('');

    if (!breakdown.eligible) {
      setError(breakdown.ineligibilityReason || 'This booking cannot be cancelled.');
      return;
    }
    if (!reason.trim()) {
      setError('Please select a cancellation reason before proceeding.');
      return;
    }

    lockRef.current = true;
    setSubmitting(true);
    try {
      await onConfirmCancel(booking, reason, remarks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel booking.');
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
      title={booking ? `Cancel Booking • ${booking.referenceCode}` : 'Cancel Booking'}
      subtitle={booking ? `${booking.vehicleName} (${booking.vehicleRegistration})` : undefined}
      size="md"
      footer={
        booking && (
          <>
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
              Keep Booking
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={submitting}
              disabled={!breakdown?.eligible || submitting}
              onClick={() => void handleConfirm()}
            >
              Confirm Cancellation
            </Button>
          </>
        )
      }
    >
      {booking && breakdown && (
        <div className="space-y-4 text-xs" data-testid="booking-cancellation-modal">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
            <p className="text-slate-500">
              Scheduled Pickup: <strong className="text-slate-900 dark:text-white">{formatDateTime(booking.pickupDate)}</strong>
            </p>
            <p className="text-slate-500">
              Current Status: <strong>{booking.status}</strong> • Payment Status: <strong>{booking.paymentStatus}</strong>
            </p>
          </div>

          {/* Policy Overview */}
          <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 shrink-0" /> DriveSphere Cancellation & Refund Policy
              </p>
              <Link to="/cancellation-policy" className="text-[#2563EB] font-semibold hover:underline">
                View Full Policy
              </Link>
            </div>
            <ul className="space-y-1 text-slate-700 dark:text-slate-300 list-disc list-inside">
              {CANCELLATION_POLICY_RULES.map((rule) => (
                <li key={rule.id}>
                  <strong>{rule.title}:</strong> {rule.description}
                </li>
              ))}
            </ul>
          </div>

          {/* Fee & Estimated Refund Breakdown */}
          {breakdown.eligible ? (
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Applicable Policy Tier</span>
                <span className="font-bold text-slate-900 dark:text-white" data-testid="cancellation-tier">
                  {breakdown.tierTitle}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Total Paid Rental Amount</span>
                <span className="font-semibold tabular-nums">{formatINR(breakdown.paidAmount)}</span>
              </div>
              <div className="flex justify-between gap-2 text-[#DC2626]">
                <span>Cancellation Charge ({breakdown.feePercent}%)</span>
                <span className="font-bold tabular-nums" data-testid="cancellation-fee">
                  {formatINR(breakdown.cancellationFee)}
                </span>
              </div>
              <div className="flex justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-sm font-extrabold text-[#16A34A]">
                <span>Estimated Refundable Amount</span>
                <span className="tabular-nums" data-testid="cancellation-refund">
                  {formatINR(breakdown.estimatedRefund)}
                </span>
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-[#DC2626] font-semibold">
              {breakdown.ineligibilityReason}
            </div>
          )}

          {/* Reason Selection & Remarks */}
          {breakdown.eligible && (
            <div className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="cancellation-reason" className="block font-semibold uppercase text-slate-500">
                  Cancellation Reason <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  id="cancellation-reason"
                  aria-label="Cancellation reason"
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setError('');
                  }}
                  className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                >
                  <option value="">Select a reason...</option>
                  {CANCELLATION_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="cancellation-remarks" className="block font-semibold uppercase text-slate-500">
                  Additional Remarks (Optional)
                </label>
                <textarea
                  id="cancellation-remarks"
                  aria-label="Cancellation remarks"
                  rows={3}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Share optional context for our Booking Manager team..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
                />
              </div>
            </div>
          )}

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
