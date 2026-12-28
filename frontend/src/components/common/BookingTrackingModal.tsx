import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { bookingService } from '../../services/bookingService';
import type { Booking, BookingStatusEvent } from '../../types/domain';
import { formatDateTime } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { StatusBadge } from '../ui/StatusBadge';
import { BookingTimeline } from './BookingTimeline';

export interface BookingTrackingModalProps {
  bookingId: string | null;
  viewer?: { customerId?: string; role?: string };
  onClose: () => void;
}

export const BookingTrackingModal: React.FC<BookingTrackingModalProps> = ({
  bookingId,
  viewer,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [booking, setBooking] = useState<Booking | null>(null);
  const [events, setEvents] = useState<BookingStatusEvent[]>([]);

  const loadTimeline = useCallback(async () => {
    if (!bookingId) return;
    setLoading(true);
    setError('');
    try {
      const res = await bookingService.getBookingTimeline(bookingId, viewer);
      setBooking(res.booking);
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load booking timeline.');
    } finally {
      setLoading(false);
    }
  }, [bookingId, viewer]);

  useEffect(() => {
    if (!bookingId) {
      setBooking(null);
      setEvents([]);
      setError('');
      return;
    }
    void loadTimeline();
  }, [bookingId, loadTimeline]);

  return (
    <Modal
      open={Boolean(bookingId)}
      onClose={onClose}
      title={booking ? `Track Booking • ${booking.referenceCode}` : 'Track Booking'}
      subtitle={
        booking
          ? `${booking.vehicleName} (${booking.vehicleRegistration}) • ${formatDateTime(booking.pickupDate)} → ${formatDateTime(booking.returnDate)}`
          : undefined
      }
      size="lg"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />}
            disabled={loading}
            onClick={() => void loadTimeline()}
          >
            Refresh Status
          </Button>
          <Button type="button" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      <div className="space-y-4" data-testid="booking-tracking-modal">
        {loading && !booking && (
          <div className="space-y-3 animate-pulse" data-testid="timeline-loading">
            <div className="h-10 rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-48 rounded-xl bg-slate-200 dark:bg-slate-800" />
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-center space-y-2"
          >
            <AlertCircle className="h-6 w-6 text-[#DC2626] mx-auto" />
            <p className="text-xs font-semibold text-[#DC2626]">{error}</p>
            <Button type="button" size="sm" variant="outline" onClick={() => void loadTimeline()}>
              Retry
            </Button>
          </div>
        )}

        {!loading && !error && !booking && (
          <div
            data-testid="timeline-empty"
            className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl"
          >
            No timeline details found for this reservation.
          </div>
        )}

        {booking && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-slate-500 font-semibold">Live Status:</span>
                <StatusBadge status={booking.status} />
                <span className="text-slate-500 ml-2 font-semibold">Payment:</span>
                <StatusBadge status={booking.paymentStatus} />
              </div>
              <span className="text-slate-500">
                Pickup OTP: <strong className="font-mono text-slate-900 dark:text-white">{booking.otpCode}</strong>
              </span>
            </div>

            <BookingTimeline booking={booking} events={events} />
          </>
        )}
      </div>
    </Modal>
  );
};
