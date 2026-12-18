import React, { useState } from 'react';
import {
  BellRing,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  LayoutDashboard,
  ListChecks,
  MapPin,
  Printer,
  ShieldCheck,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { ENV } from '../../config/env';
import type { Booking, Vehicle } from '../../types/domain';
import { BOOKING_ADDONS, INSURANCE_PLANS } from '../../utils/bookingCalculator';
import { downloadBookingSummary } from '../../utils/bookingSummary';
import { formatDateTime } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { StatusBadge } from '../ui/StatusBadge';
import { BookingPriceSummary } from './BookingPriceSummary';

export interface BookingConfirmationCardProps {
  booking: Booking;
  vehicle?: Vehicle;
  customerEmail?: string;
  durationLabel?: string;
  onViewBookings: () => void;
  onBackToDashboard: () => void;
}

export const BookingConfirmationCard: React.FC<BookingConfirmationCardProps> = ({
  booking,
  vehicle,
  customerEmail,
  durationLabel,
  onViewBookings,
  onBackToDashboard,
}) => {
  const [copied, setCopied] = useState(false);

  const selectedPlan = INSURANCE_PLANS.find((p) => p.id === booking.insurancePlan);
  const selectedAddonLabels = booking.addons.map((id) => {
    const addon = BOOKING_ADDONS.find((a) => a.id === id);
    const qty = booking.addonQuantities?.[id] ?? 1;
    const label = addon ? addon.name : id;
    return qty > 1 ? `${label} ×${qty}` : label;
  });

  const handleCopyReference = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(booking.referenceCode);
      }
      setCopied(true);
      toast.success(`Reference ${booking.referenceCode} copied to clipboard.`);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error('Unable to copy booking reference automatically.');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadSummary = () => {
    const filename = downloadBookingSummary({
      booking,
      customerEmail,
      durationLabel,
    });
    toast.success(`Downloaded ${filename}`);
  };

  return (
    <Card
      className="py-8 px-5 sm:px-8 space-y-6 print:border-0 print:shadow-none"
      data-testid="booking-confirmation-screen"
    >
      {/* Animated Success Header */}
      <div className="text-center space-y-3">
        <div
          className="relative inline-flex items-center justify-center h-16 w-16 mx-auto"
          data-testid="animated-confirmation-icon"
        >
          <span className="absolute inset-0 rounded-full bg-emerald-400/25 motion-safe:animate-ping print:hidden" />
          <span className="relative inline-flex items-center justify-center h-16 w-16 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 motion-safe:animate-bounce">
            <CheckCircle2 className="h-9 w-9 text-[#16A34A]" />
          </span>
        </div>

        <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          {ENV.USE_MOCK_API ? 'Demo Booking Submitted!' : 'Booking Request Submitted!'}
        </h2>
        <p className="text-xs text-slate-500 max-w-xl mx-auto">
          Your reservation for <strong>{booking.vehicleName}</strong> has been saved and synchronized with the Booking Manager dashboard. New requests remain in <strong>PENDING</strong> status until verified and confirmed through the approval workflow.
        </p>

        {/* Booking Reference + Copy + OTP */}
        <div className="inline-flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 font-medium">Booking Reference:</span>
          <strong className="font-mono text-base text-[#2563EB]" data-testid="booking-reference-code">
            {booking.referenceCode}
          </strong>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleCopyReference()}
            leftIcon={copied ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
            className="print:hidden"
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <span className="text-xs text-slate-400">|</span>
          <span className="text-xs text-slate-500">
            Handover OTP: <strong className="font-mono text-slate-900 dark:text-white">{booking.otpCode}</strong>
          </span>
        </div>
      </div>

      {/* Status & Creation Timestamp Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500">Booking Status</span>
          <span data-testid="confirmation-booking-status">
            <StatusBadge status={booking.status} />
          </span>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500">Payment Status</span>
          <span data-testid="confirmation-payment-status">
            <StatusBadge status={booking.paymentStatus} />
          </span>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-[#2563EB]" /> Created On
          </span>
          <span className="text-xs font-bold text-slate-900 dark:text-white" data-testid="booking-created-at">
            {formatDateTime(booking.createdAt)}
          </span>
        </div>
      </div>

      {/* Detailed Confirmation Sections & Price Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-left">
        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
              <p className="font-bold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-[#2563EB]" /> Customer Details
              </p>
              <p className="font-bold text-sm text-slate-900 dark:text-white">{booking.customerName}</p>
              <p className="text-slate-600 dark:text-slate-300">{booking.customerPhone}</p>
              {customerEmail && <p className="text-slate-500">{customerEmail}</p>}
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
              <p className="font-bold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5">
                <Car className="h-3.5 w-3.5 text-[#2563EB]" /> Vehicle Details
              </p>
              <p className="font-bold text-sm text-slate-900 dark:text-white">{booking.vehicleName}</p>
              <p className="text-slate-600 dark:text-slate-300">
                {booking.vehicleCategory} • Reg: <span className="font-mono">{booking.vehicleRegistration}</span>
              </p>
              {vehicle && (
                <p className="text-slate-500">
                  {vehicle.fuelType} • {vehicle.transmission} • {vehicle.seatingCapacity} seats
                </p>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
            <p className="font-bold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#2563EB]" /> Schedule & Locations
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-0.5">
                <p className="text-slate-500 font-semibold">Pickup</p>
                <p className="font-bold text-slate-900 dark:text-white">{formatDateTime(booking.pickupDate)}</p>
                <p className="text-slate-600 dark:text-slate-300 inline-flex items-start gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#2563EB] shrink-0 mt-0.5" />
                  <span>{booking.pickupLocation}</span>
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="text-slate-500 font-semibold">Return</p>
                <p className="font-bold text-slate-900 dark:text-white">{formatDateTime(booking.returnDate)}</p>
                <p className="text-slate-600 dark:text-slate-300 inline-flex items-start gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#2563EB] shrink-0 mt-0.5" />
                  <span>{booking.returnLocation}</span>
                </p>
              </div>
            </div>
            <p className="pt-2 border-t border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-300">
              Rental Duration:{' '}
              <strong data-testid="confirmation-duration">
                {durationLabel || `${booking.durationUnits} (${booking.durationType})`}
              </strong>{' '}
              • Rate Plan: <strong>{booking.durationType}</strong>
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
            <p className="font-bold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" /> Insurance & Selected Add-ons
            </p>
            <p className="text-slate-700 dark:text-slate-200">
              Insurance:{' '}
              <strong>
                {selectedPlan ? `${selectedPlan.name} (${selectedPlan.tierLabel || selectedPlan.id})` : booking.insurancePlan}
              </strong>
              {selectedPlan ? ` — ${selectedPlan.coverageLimit}` : ''}
            </p>
            <p className="text-slate-700 dark:text-slate-200">
              Add-ons:{' '}
              <strong>{selectedAddonLabels.length > 0 ? selectedAddonLabels.join(', ') : 'None selected'}</strong>
            </p>
            {booking.additionalDriver && (
              <p className="text-slate-700 dark:text-slate-200">
                Additional Driver: <strong>{booking.additionalDriverName || 'Authorized Co-Driver'}</strong>
              </p>
            )}
          </div>

          <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200">
            <BellRing className="h-4 w-4 text-[#2563EB] shrink-0" />
            <span>
              Confirmation notification recorded for your account and queued for Booking Manager review.
            </span>
          </div>
        </div>

        <div className="lg:col-span-5">
          <BookingPriceSummary
            title="Confirmed Cost Breakdown"
            booking={booking}
            durationType={booking.durationType}
            insurancePlan={booking.insurancePlan}
            selectedAddonIds={booking.addons}
            addonQuantities={booking.addonQuantities}
            additionalDriver={booking.additionalDriver}
            couponCode={booking.couponCode}
          />
        </div>
      </div>

      {/* Confirmation Actions */}
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2 print:hidden">
        <Button
          type="button"
          variant="outline"
          leftIcon={<Printer className="h-4 w-4" />}
          onClick={handlePrint}
        >
          Print Summary
        </Button>
        <Button
          type="button"
          variant="outline"
          leftIcon={<Download className="h-4 w-4" />}
          onClick={handleDownloadSummary}
        >
          Download Booking Summary
        </Button>
        <Button
          type="button"
          leftIcon={<ListChecks className="h-4 w-4" />}
          onClick={onViewBookings}
        >
          View My Bookings
        </Button>
        <Button
          type="button"
          variant="secondary"
          leftIcon={<LayoutDashboard className="h-4 w-4" />}
          onClick={onBackToDashboard}
        >
          Back to Dashboard
        </Button>
      </div>
    </Card>
  );
};
