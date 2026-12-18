import type { Booking } from '../types/domain';
import { BOOKING_ADDONS, INSURANCE_PLANS } from './bookingCalculator';
import { formatDateTime, formatINR } from './formatters';

export interface BookingSummaryFormatInput {
  booking: Booking;
  customerEmail?: string;
  durationLabel?: string;
}

export function buildBookingSummaryText({
  booking,
  customerEmail,
  durationLabel,
}: BookingSummaryFormatInput): string {
  const plan = INSURANCE_PLANS.find((p) => p.id === booking.insurancePlan);
  const addonLines = booking.addons.map((id) => {
    const addon = BOOKING_ADDONS.find((a) => a.id === id);
    const qty = booking.addonQuantities?.[id] ?? 1;
    const label = addon ? addon.name : id;
    return qty > 1 ? `${label} x${qty}` : label;
  });

  const lines = [
    '====================================================',
    'DRIVESPHERE VEHICLE RENTAL SYSTEM - BOOKING SUMMARY',
    '====================================================',
    `Booking Reference : ${booking.referenceCode}`,
    `Handover OTP      : ${booking.otpCode}`,
    `Created Timestamp : ${formatDateTime(booking.createdAt)}`,
    `Booking Status    : ${booking.status} (CONFIRMED only after manager approval)`,
    `Payment Status    : ${booking.paymentStatus}`,
    '',
    'CUSTOMER INFORMATION',
    `Name              : ${booking.customerName}`,
    `Mobile            : ${booking.customerPhone}`,
    ...(customerEmail ? [`Email             : ${customerEmail}`] : []),
    '',
    'VEHICLE & SCHEDULE',
    `Vehicle           : ${booking.vehicleName} (${booking.vehicleCategory})`,
    `Registration      : ${booking.vehicleRegistration}`,
    `Pickup Location   : ${booking.pickupLocation}`,
    `Pickup Date/Time  : ${formatDateTime(booking.pickupDate)}`,
    `Return Location   : ${booking.returnLocation}`,
    `Return Date/Time  : ${formatDateTime(booking.returnDate)}`,
    `Rental Duration   : ${durationLabel || `${booking.durationUnits} (${booking.durationType})`}`,
    '',
    'PROTECTION & ADD-ONS',
    `Insurance Plan    : ${plan ? `${plan.name} (${plan.tierLabel || plan.id}) - ${plan.coverageLimit}` : booking.insurancePlan}`,
    `Selected Add-ons  : ${addonLines.length > 0 ? addonLines.join(', ') : 'None'}`,
    ...(booking.additionalDriver
      ? [`Additional Driver : ${booking.additionalDriverName || 'Authorized Co-Driver'}`]
      : []),
    '',
    'COST BREAKDOWN (INR)',
    `Base Rental       : ${formatINR(booking.baseAmount)}`,
    `Add-ons & Driver  : ${formatINR(booking.addonsAmount)}`,
    `Insurance         : ${formatINR(booking.insuranceAmount)}`,
    `Discounts         : -${formatINR(booking.discountAmount)}`,
    `Taxes (GST)       : ${formatINR(booking.taxAmount)}`,
    `Final Total Paid  : ${formatINR(booking.totalAmount)}`,
    `Security Deposit  : ${formatINR(booking.securityDeposit)} (Refundable)`,
    '====================================================',
  ];

  return lines.join('\n');
}

export function downloadBookingSummary(input: BookingSummaryFormatInput): string {
  const content = buildBookingSummaryText(input);
  const filename = `DriveSphere-Booking-${input.booking.referenceCode}.txt`;
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
  return filename;
}
