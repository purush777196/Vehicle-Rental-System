import React from 'react';
import { ShieldCheck } from 'lucide-react';
import type { Booking } from '../../types/domain';
import {
  BOOKING_ADDONS,
  GST_TAX_PERCENT,
  type PriceCalculationResult,
} from '../../utils/bookingCalculator';
import { formatINR } from '../../utils/formatters';
import { Card } from '../ui/Card';

export interface BookingPriceSummaryProps {
  title?: string;
  quote?: PriceCalculationResult | null;
  booking?: Booking | null;
  durationType?: 'HOURLY' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
  insurancePlan?: 'BASIC' | 'STANDARD' | 'ZERO_DEP';
  selectedAddonIds?: string[];
  addonQuantities?: Record<string, number>;
  additionalDriver?: boolean;
  couponCode?: string;
  className?: string;
}

export const BookingPriceSummary: React.FC<BookingPriceSummaryProps> = ({
  title = 'Itemized Rental Charges',
  quote,
  booking,
  durationType = booking?.durationType || 'DAILY',
  insurancePlan = booking?.insurancePlan || 'STANDARD',
  selectedAddonIds = booking?.addons || [],
  addonQuantities = booking?.addonQuantities || {},
  additionalDriver = booking?.additionalDriver || false,
  couponCode = booking?.couponCode,
  className,
}) => {
  const isFromBooking = Boolean(booking && !quote);

  const baseAmount = quote ? quote.baseAmount : booking?.baseAmount ?? 0;
  const weekendSurcharge = quote ? quote.weekendSurcharge : 0;
  const addonsAmount = quote ? quote.addonsAmount : booking?.addonsAmount ?? 0;
  const additionalDriverAmount = quote ? quote.additionalDriverAmount : 0;
  const insuranceAmount = quote ? quote.insuranceAmount : booking?.insuranceAmount ?? 0;
  const subtotal = quote
    ? quote.subtotal
    : Math.max(0, baseAmount + addonsAmount + insuranceAmount);
  const discountAmount = quote ? quote.discountAmount : booking?.discountAmount ?? 0;
  const taxAmount = quote ? quote.taxAmount : booking?.taxAmount ?? 0;
  const totalPayable = quote ? quote.totalPayable : booking?.totalAmount ?? 0;
  const securityDeposit = quote ? quote.securityDeposit : booking?.securityDeposit ?? 0;
  const durationUnits = quote ? quote.durationUnits : booking?.durationUnits ?? 1;
  const billableDays = quote ? quote.billableDays : booking?.durationUnits ?? 1;
  const durationLabel = quote?.durationLabel;
  const validDates = quote ? quote.validDates : Boolean(booking);

  const addonNames = selectedAddonIds
    .map((id) => {
      const addon = BOOKING_ADDONS.find((a) => a.id === id);
      if (!addon) return null;
      const qty = addonQuantities[id] ?? 1;
      return qty > 1 ? `${addon.name} ×${qty}` : addon.name;
    })
    .filter((n): n is string => Boolean(n));

  if (!validDates) {
    return (
      <Card className={className}>
        <h3 className="font-bold text-base mb-2">{title}</h3>
        <p className="text-xs text-[#DC2626] font-medium">
          {quote?.errorMessage || 'Select a valid rental schedule to view the itemized INR cost breakdown.'}
        </p>
      </Card>
    );
  }

  const unitWord =
    durationType === 'HOURLY'
      ? durationUnits === 1
        ? 'hr'
        : 'hrs'
      : durationType === 'WEEKLY'
        ? durationUnits === 1
          ? 'wk'
          : 'wks'
        : durationType === 'MONTHLY'
          ? durationUnits === 1
            ? 'mo'
            : 'mos'
          : billableDays === 1
            ? 'day'
            : 'days';

  return (
    <Card className={`space-y-3 text-sm ${className || ''}`} data-testid="booking-price-summary">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold text-base text-slate-900 dark:text-white">{title}</h3>
        {durationLabel && (
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-[#2563EB]">
            {durationLabel}
          </span>
        )}
      </div>

      <div className="space-y-2 text-xs border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex justify-between gap-2">
          <span className="text-slate-600 dark:text-slate-300">
            Base Rental ({durationUnits} {unitWord} • {durationType.toLowerCase()})
          </span>
          <span className="font-semibold tabular-nums" data-testid="price-base">
            {formatINR(baseAmount)}
          </span>
        </div>

        {weekendSurcharge > 0 && (
          <div className="flex justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-300">Weekend Surge Multiplier</span>
            <span className="font-semibold tabular-nums">{formatINR(weekendSurcharge)}</span>
          </div>
        )}

        <div className="flex justify-between gap-2">
          <span className="text-slate-600 dark:text-slate-300">
            {addonNames.length > 0
              ? `Add-ons (${addonNames.join(', ')})${isFromBooking && additionalDriver ? ' + Additional Driver' : ''}`
              : isFromBooking && additionalDriver
                ? 'Add-ons & Additional Driver'
                : 'Selected Add-ons'}
          </span>
          <span className="font-semibold tabular-nums" data-testid="price-addons">
            {formatINR(addonsAmount)}
          </span>
        </div>

        {!isFromBooking && (additionalDriver || additionalDriverAmount > 0) && (
          <div className="flex justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-300">Additional Driver</span>
            <span className="font-semibold tabular-nums" data-testid="price-additional-driver">
              {formatINR(additionalDriverAmount)}
            </span>
          </div>
        )}

        <div className="flex justify-between gap-2">
          <span className="text-slate-600 dark:text-slate-300">Insurance ({insurancePlan})</span>
          <span className="font-semibold tabular-nums" data-testid="price-insurance">
            {formatINR(insuranceAmount)}
          </span>
        </div>

        <div className="flex justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 font-semibold text-slate-800 dark:text-slate-100">
          <span>Subtotal</span>
          <span className="tabular-nums" data-testid="price-subtotal">
            {formatINR(subtotal)}
          </span>
        </div>

        <div className="flex justify-between gap-2 text-[#16A34A]">
          <span>Discounts{couponCode ? ` (${couponCode})` : ''}</span>
          <span className="font-semibold tabular-nums" data-testid="price-discount">
            {discountAmount > 0 ? `-${formatINR(discountAmount)}` : formatINR(0)}
          </span>
        </div>

        <div className="flex justify-between gap-2">
          <span className="text-slate-600 dark:text-slate-300">
            Taxes (GST {quote?.taxRatePercent ?? GST_TAX_PERCENT}%)
          </span>
          <span className="font-semibold tabular-nums" data-testid="price-tax">
            {formatINR(taxAmount)}
          </span>
        </div>
      </div>

      <div className="flex justify-between items-center font-extrabold text-base">
        <span>Final Payable Amount</span>
        <span className="text-[#2563EB] tabular-nums" data-testid="price-total">
          {formatINR(totalPayable)}
        </span>
      </div>

      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
        <span className="text-slate-600 dark:text-slate-300 font-medium inline-flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-[#16A34A]" /> Refundable Security Deposit
        </span>
        <span className="font-bold text-slate-900 dark:text-white tabular-nums" data-testid="price-deposit">
          {formatINR(securityDeposit)}
        </span>
      </div>
    </Card>
  );
};
