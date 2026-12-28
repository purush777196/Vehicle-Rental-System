import type { Booking, PaymentTransaction } from '../types/domain';
import { formatDateTime, formatINR } from './formatters';

export interface NormalizedPaymentRow {
  tx: PaymentTransaction;
  booking?: Booking;
  vehicleName: string;
  displayStatus: 'SUCCESS' | 'PENDING' | 'FAILED' | 'REFUNDED';
  refundStatus: string;
  refundAmount: number;
  rentalCharges: number;
  taxAmount: number;
  discountAmount: number;
  securityDeposit: number;
}

export function buildPaymentReceiptText(row: NormalizedPaymentRow): string {
  const { tx, booking } = row;
  const lines = [
    '====================================================',
    'DRIVESPHERE MOBILITY - PAYMENT RECEIPT (DEMO)',
    '====================================================',
    `Transaction ID    : ${tx.referenceId}`,
    `Invoice Number    : ${tx.invoiceNumber}`,
    `Booking Reference : ${tx.bookingRef}`,
    `Vehicle           : ${row.vehicleName}`,
    `Payment Date      : ${formatDateTime(tx.createdAt)}`,
    `Payment Method    : ${tx.method.replace(/_/g, ' ')}`,
    `Transaction Type  : ${tx.type.replace(/_/g, ' ')}`,
    `Transaction Status: ${row.displayStatus}`,
    '',
    'COST BREAKDOWN (INR)',
    `Rental Charges    : ${formatINR(row.rentalCharges)}`,
    `Discounts         : -${formatINR(row.discountAmount)}`,
    `Taxes (GST)       : ${formatINR(row.taxAmount)}`,
    `Amount Paid/Entry : ${formatINR(tx.amount)}`,
    `Security Deposit  : ${formatINR(row.securityDeposit)} (Refundable)`,
    ...(row.refundAmount > 0
      ? [
          '',
          `Refund Status     : ${row.refundStatus}`,
          `Refund Amount     : ${formatINR(row.refundAmount)}`,
        ]
      : []),
    ...(booking?.notes ? ['', `Booking Notes     : ${booking.notes}`] : []),
    '====================================================',
  ];
  return lines.join('\n');
}

export function downloadPaymentReceipt(row: NormalizedPaymentRow): string {
  const content = buildPaymentReceiptText(row);
  const filename = `DriveSphere-Receipt-${row.tx.referenceId}.txt`;
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filename;
}
