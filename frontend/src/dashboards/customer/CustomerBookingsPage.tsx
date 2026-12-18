import React, { useState } from 'react';
import { CalendarPlus, Eye, FileText, Star } from 'lucide-react';
import { useMockRepository } from '../../mocks/mockRepository';
import { useAppStore } from '../../store/appStore';
import type { Booking } from '../../types/domain';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable, type ColumnDef } from '../../components/tables/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Button } from '../../components/ui/Button';
import { Drawer } from '../../components/ui/Drawer';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { BookingTimeline } from '../../components/common/BookingTimeline';
import { InvoicePreviewModal } from '../../components/common/InvoicePreviewModal';
import { RatingStars } from '../../components/ui/RatingStars';
import { formatDate, formatINR } from '../../utils/formatters';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';

export const CustomerBookingsPage: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const { bookings, transitionBookingStatus, requestBookingExtension, addReview } = useMockRepository();

  const myBookings = bookings.filter(
    (b) => b.customerId === (currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01')
  );

  const [selected, setSelected] = useState<Booking | null>(null);
  const [invoiceBooking, setInvoiceBooking] = useState<Booking | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [extendTarget, setExtendTarget] = useState<Booking | null>(null);
  const [newReturnDate, setNewReturnDate] = useState('2026-12-26T18:00');
  const [reviewTarget, setReviewTarget] = useState<Booking | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const columns: ColumnDef<Booking>[] = [
    {
      key: 'ref',
      header: 'Booking Ref',
      render: (b) => (
        <div>
          <p className="font-mono font-bold text-xs text-[#2563EB]">{b.referenceCode}</p>
          <p className="text-[11px] text-slate-400">OTP: {b.otpCode}</p>
        </div>
      ),
    },
    {
      key: 'vehicle',
      header: 'Vehicle',
      render: (b) => (
        <div>
          <p className="font-semibold">{b.vehicleName}</p>
          <p className="text-xs text-slate-500">{b.vehicleRegistration}</p>
        </div>
      ),
    },
    {
      key: 'dates',
      header: 'Trip Window',
      render: (b) => (
        <span className="text-xs">
          {formatDate(b.pickupDate)} → {formatDate(b.returnDate)}
        </span>
      ),
    },
    {
      key: 'amount',
      header: 'Total',
      render: (b) => <span className="font-bold tabular-nums">{formatINR(b.totalAmount)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (b) => <StatusBadge status={b.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (b) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="outline" leftIcon={<Eye className="h-3.5 w-3.5" />} onClick={() => setSelected(b)}>
            Details
          </Button>
          <Button size="sm" variant="ghost" leftIcon={<FileText className="h-3.5 w-3.5" />} onClick={() => setInvoiceBooking(b)}>
            Invoice
          </Button>
          {b.status === 'COMPLETED' && (
            <Button size="sm" variant="secondary" leftIcon={<Star className="h-3.5 w-3.5" />} onClick={() => setReviewTarget(b)}>
              Review
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Bookings & Trips"
        subtitle="Track live booking status, request trip extensions, cancel eligible bookings, and download GST invoices."
        actions={
          <Link to="/customer/book">
            <Button size="sm" leftIcon={<CalendarPlus className="h-4 w-4" />}>
              New Booking
            </Button>
          </Link>
        }
      />

      <DataTable
        data={myBookings}
        columns={columns}
        keyExtractor={(b) => b.id}
        searchKeys={(b) => `${b.referenceCode} ${b.vehicleName} ${b.status}`}
        searchPlaceholder="Search booking ref or vehicle..."
        onRowClick={(b) => setSelected(b)}
      />

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Booking ${selected.referenceCode}` : ''}
        subtitle={selected?.vehicleName}
      >
        {selected && (
          <div className="space-y-6 text-sm">
            <div className="flex items-center justify-between">
              <StatusBadge status={selected.status} />
              <span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                Pickup OTP: <strong>{selected.otpCode}</strong>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-900 p-4 rounded-xl text-xs">
              <div>
                <p className="text-slate-400">Pickup</p>
                <p className="font-semibold">{formatDate(selected.pickupDate)}</p>
              </div>
              <div>
                <p className="text-slate-400">Return</p>
                <p className="font-semibold">{formatDate(selected.returnDate)}</p>
              </div>
              <div>
                <p className="text-slate-400">Total Paid</p>
                <p className="font-bold text-[#2563EB]">{formatINR(selected.totalAmount)}</p>
              </div>
              <div>
                <p className="text-slate-400">Security Deposit</p>
                <p className="font-bold">{formatINR(selected.securityDeposit)}</p>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase text-slate-500 mb-3">Booking Status Timeline</h3>
              <BookingTimeline events={selected.timeline} />
            </div>

            <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              {['PENDING', 'CONFIRMED', 'READY_FOR_PICKUP'].includes(selected.status) && (
                <Button variant="danger" size="sm" onClick={() => setCancelTarget(selected)}>
                  Request Cancellation
                </Button>
              )}
              {['CONFIRMED', 'ACTIVE'].includes(selected.status) && (
                <Button variant="outline" size="sm" onClick={() => setExtendTarget(selected)}>
                  Request Extension
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setInvoiceBooking(selected)}>
                Preview Invoice
              </Button>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => {
          if (!cancelTarget) return;
          const res = transitionBookingStatus(cancelTarget.id, 'CANCELLED', currentUser?.name || 'Customer', 'Cancelled by customer');
          if (res.ok) {
            toast.success(`Booking ${cancelTarget.referenceCode} cancelled and simulated refund initiated.`);
            setSelected(null);
          } else {
            toast.error(res.error);
          }
        }}
        title="Cancel Booking?"
        description={`Are you sure you want to cancel reservation ${cancelTarget?.referenceCode}? Refund rules apply per policy.`}
        confirmLabel="Confirm Cancellation"
      />

      <Modal
        open={Boolean(extendTarget)}
        onClose={() => setExtendTarget(null)}
        title="Request Rental Extension"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setExtendTarget(null)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!extendTarget) return;
                requestBookingExtension(extendTarget.id, new Date(newReturnDate).toISOString());
                toast.success('Extension request sent to Booking Manager');
                setExtendTarget(null);
              }}
            >
              Submit Request
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-slate-500">Select new requested return date & time for {extendTarget?.referenceCode}:</p>
          <input
            type="datetime-local"
            value={newReturnDate}
            onChange={(e) => setNewReturnDate(e.target.value)}
            className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
          />
        </div>
      </Modal>

      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={`Rate ${reviewTarget?.vehicleName}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setReviewTarget(null)}>Close</Button>
            <Button
              onClick={() => {
                if (!reviewTarget || !reviewComment.trim()) {
                  toast.error('Please write a short review comment.');
                  return;
                }
                addReview({
                  id: `rev-${Date.now()}`,
                  vehicleId: reviewTarget.vehicleId,
                  vehicleName: reviewTarget.vehicleName,
                  bookingId: reviewTarget.id,
                  customerId: reviewTarget.customerId,
                  customerName: reviewTarget.customerName,
                  rating: reviewRating,
                  comment: reviewComment,
                  createdAt: new Date().toISOString().slice(0, 10),
                });
                toast.success('Thank you! Your review is now live.');
                setReviewComment('');
                setReviewTarget(null);
              }}
            >
              Submit Review
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase text-slate-500 mb-1.5">Your Rating</p>
            <RatingStars rating={reviewRating} interactive onSelect={setReviewRating} />
          </div>
          <textarea
            rows={4}
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
            placeholder="Share vehicle condition, pickup experience, and highway comfort..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
          />
        </div>
      </Modal>

      <InvoicePreviewModal
        open={Boolean(invoiceBooking)}
        onClose={() => setInvoiceBooking(null)}
        booking={invoiceBooking || undefined}
      />
    </div>
  );
};
