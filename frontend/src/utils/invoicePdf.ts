import type { CustomerInvoice } from '../types/domain';
import { formatDateTime } from './formatters';

function formatPdfINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `INR ${safe.toLocaleString('en-IN')}`;
}

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export function buildInvoiceLines(invoice: CustomerInvoice): string[] {
  return [
    'DRIVESPHERE MOBILITY PVT. LTD. - TAX INVOICE (DEMO)',
    'GSTIN: 29AABCD1289F1Z5 | Indiranagar, Bengaluru 560038',
    `Invoice Number: ${invoice.invoiceNumber}   Booking Ref: ${invoice.bookingRef}`,
    `Issued At: ${formatDateTime(invoice.issuedAt)}   Status: ${invoice.paymentStatus.replace(/_/g, ' ')}`,
    '------------------------------------------------------------',
    `Billed To: ${invoice.customerName} (${invoice.customerPhone})`,
    ...(invoice.customerEmail ? [`Email: ${invoice.customerEmail}`] : []),
    ...(invoice.customerAddress ? [`Address: ${invoice.customerAddress}`] : []),
    `Vehicle: ${invoice.vehicleName} (${invoice.vehicleRegistration})`,
    `Rental Duration: ${invoice.rentalDurationLabel}`,
    `Pickup: ${formatDateTime(invoice.pickupDate)} | ${invoice.pickupLocation}`,
    `Return: ${formatDateTime(invoice.returnDate)} | ${invoice.returnLocation}`,
    '------------------------------------------------------------',
    `Base Rental Charges        : ${formatPdfINR(invoice.baseAmount)}`,
    `Add-ons & Extra Driver     : ${formatPdfINR(invoice.addonsAmount)}`,
    `Insurance (${invoice.insurancePlan})       : ${formatPdfINR(invoice.insuranceAmount)}`,
    ...(invoice.extensionAmount > 0
      ? [`Extension Charges          : ${formatPdfINR(invoice.extensionAmount)}`]
      : []),
    ...(invoice.lateFeeAmount > 0
      ? [`Late Return Fee            : ${formatPdfINR(invoice.lateFeeAmount)}`]
      : []),
    ...(invoice.damageChargeAmount > 0
      ? [`Damage Charges             : ${formatPdfINR(invoice.damageChargeAmount)}`]
      : []),
    `Discounts                  : -${formatPdfINR(invoice.discountAmount)}`,
    `Applicable Taxes (GST)     : ${formatPdfINR(invoice.taxAmount)}`,
    `Total Invoice Amount       : ${formatPdfINR(invoice.totalAmount)}`,
    `Amount Paid                : ${formatPdfINR(invoice.paidAmount)}`,
    `Refundable Security Deposit: ${formatPdfINR(invoice.securityDeposit)} (Separate)`,
    '------------------------------------------------------------',
    'Demo Invoice Notice: Generated for DriveSphere simulation.',
  ];
}

export function generateInvoicePdfBytes(invoice: CustomerInvoice): Uint8Array {
  const lines = buildInvoiceLines(invoice);
  const contentLines = ['BT', '/F1 10 Tf', '48 760 Td', '15 TL'];
  lines.forEach((line, idx) => {
    const escaped = escapePdfText(line);
    if (idx === 0) {
      contentLines.push(`(${escaped}) Tj`);
    } else {
      contentLines.push(`T* (${escaped}) Tj`);
    }
  });
  contentLines.push('ET');
  const streamContent = contentLines.join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new TextEncoder().encode(pdf);
}

export function downloadInvoicePdf(invoice: CustomerInvoice): string {
  const bytes = generateInvoicePdfBytes(invoice);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const filename = `DriveSphere-Invoice-${invoice.invoiceNumber}.pdf`;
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
