import React from 'react';
import { Download, Printer } from 'lucide-react';
import { useMockRepository } from '../../mocks/mockRepository';
import type { Booking, CustomerInvoice } from '../../types/domain';
import { formatDateTime, formatINR } from '../../utils/formatters';
import { downloadInvoicePdf } from '../../utils/invoicePdf';
import { toast } from 'sonner';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { StatusBadge } from '../ui/StatusBadge';

export interface InvoicePreviewModalProps {
  open: boolean;
  onClose: () => void;
  booking?: Booking;
  invoice?: CustomerInvoice;
  invoiceNumber?: string;
}

export const InvoicePreviewModal: React.FC<InvoicePreviewModalProps> = ({
  open,
  onClose,
  booking,
  invoice,
  invoiceNumber,
}) => {
  const { customers } = useMockRepository();

  if (!invoice && !booking) return null;

  const resolvedInvoice: CustomerInvoice =
    invoice ||
    (() => {
      const b = booking!;
      const customer = customers.find((c) => c.id === b.customerId);
      return {
        id: `inv-preview-${b.id}`,
        invoiceNumber: invoiceNumber || `INV-DS-${b.referenceCode}`,
        bookingId: b.id,
        bookingRef: b.referenceCode,
        customerId: b.customerId,
        customerName: b.customerName,
        customerEmail: customer?.email,
        customerPhone: b.customerPhone,
        customerAddress: customer
          ? [customer.address, customer.city, customer.state, customer.pinCode]
              .filter(Boolean)
              .join(', ')
          : undefined,
        vehicleName: b.vehicleName,
        vehicleRegistration: b.vehicleRegistration,
        rentalDurationLabel: `${b.durationUnits} (${b.durationType.toLowerCase()})`,
        pickupLocation: b.pickupLocation,
        returnLocation: b.returnLocation,
        pickupDate: b.pickupDate,
        returnDate: b.returnDate,
        baseAmount: b.baseAmount,
        addonsAmount: b.addonsAmount,
        insurancePlan: b.insurancePlan,
        insuranceAmount: b.insuranceAmount,
        extensionAmount:
          b.extensionHistory
            ?.filter((e) => e.status === 'APPROVED')
            .reduce((s, e) => s + e.additionalAmount, 0) ?? 0,
        lateFeeAmount: b.lateFeeAmount,
        damageChargeAmount: b.damageChargeAmount,
        discountAmount: b.discountAmount,
        taxAmount: b.taxAmount,
        securityDeposit: b.securityDeposit,
        totalAmount: b.totalAmount,
        paidAmount: b.paymentStatus === 'PAID' ? b.totalAmount : 0,
        paymentStatus: b.paymentStatus === 'PAID' ? 'PAID' : 'UNPAID',
        issuedAt: b.createdAt,
        isDemo: true,
      };
    })();

  const handleDownloadPdf = () => {
    const filename = downloadInvoicePdf(resolvedInvoice);
    toast.success(`Downloaded ${filename}`);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={resolvedInvoice.isDemo ? 'Tax Invoice Preview (Demo Invoice)' : 'Tax Invoice'}
      subtitle={`GSTIN: 29AABCD1289F1Z5 • ${resolvedInvoice.invoiceNumber}`}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            variant="outline"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={handleDownloadPdf}
          >
            Download PDF
          </Button>
          <Button leftIcon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
            Print / Save PDF
          </Button>
        </>
      }
    >
      <div className="space-y-5 text-sm" data-testid="invoice-preview-content">
        <div className="flex flex-wrap justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <p className="text-lg font-extrabold text-[#0F172A] dark:text-white">
              DriveSphere Mobility Pvt. Ltd.
            </p>
            <p className="text-xs text-slate-500">100 Feet Road, Indiranagar, Bengaluru 560038</p>
            <p className="text-xs text-amber-700 dark:text-amber-300 font-medium mt-0.5">
              Demo Invoice Notice: Generated in frontend demo mode; production invoices are computed server-side.
            </p>
          </div>
          <div className="text-right space-y-1">
            <p className="font-mono font-bold text-slate-900 dark:text-white" data-testid="preview-invoice-number">
              {resolvedInvoice.invoiceNumber}
            </p>
            <p className="text-xs text-slate-500">Booking Ref: {resolvedInvoice.bookingRef}</p>
            <p className="text-xs text-slate-500">Issued: {formatDateTime(resolvedInvoice.issuedAt)}</p>
            <div className="flex justify-end">
              <StatusBadge status={resolvedInvoice.paymentStatus} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-900/60 p-4 rounded-xl text-xs">
          <div className="space-y-0.5">
            <p className="uppercase font-semibold text-slate-400">Billed To</p>
            <p className="font-bold text-sm text-slate-900 dark:text-white">{resolvedInvoice.customerName}</p>
            <p className="text-slate-600 dark:text-slate-300">{resolvedInvoice.customerPhone}</p>
            {resolvedInvoice.customerEmail && (
              <p className="text-slate-500">{resolvedInvoice.customerEmail}</p>
            )}
            {resolvedInvoice.customerAddress && (
              <p className="text-slate-500">{resolvedInvoice.customerAddress}</p>
            )}
          </div>
          <div className="space-y-0.5">
            <p className="uppercase font-semibold text-slate-400">Vehicle & Trip Details</p>
            <p className="font-bold text-sm text-slate-900 dark:text-white">{resolvedInvoice.vehicleName}</p>
            <p className="text-slate-600 dark:text-slate-300">
              Reg: {resolvedInvoice.vehicleRegistration} • Duration: {resolvedInvoice.rentalDurationLabel}
            </p>
            <p className="text-slate-500">
              Pickup: {formatDateTime(resolvedInvoice.pickupDate)} ({resolvedInvoice.pickupLocation})
            </p>
            <p className="text-slate-500">
              Return: {formatDateTime(resolvedInvoice.returnDate)} ({resolvedInvoice.returnLocation})
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm">
          <div className="flex justify-between px-4 py-2.5">
            <span>Base Rental ({resolvedInvoice.rentalDurationLabel})</span>
            <span className="font-semibold tabular-nums">{formatINR(resolvedInvoice.baseAmount)}</span>
          </div>
          <div className="flex justify-between px-4 py-2.5">
            <span>Add-ons & Extra Driver</span>
            <span className="font-semibold tabular-nums">{formatINR(resolvedInvoice.addonsAmount)}</span>
          </div>
          <div className="flex justify-between px-4 py-2.5">
            <span>Insurance ({resolvedInvoice.insurancePlan})</span>
            <span className="font-semibold tabular-nums">{formatINR(resolvedInvoice.insuranceAmount)}</span>
          </div>
          {resolvedInvoice.extensionAmount > 0 && (
            <div className="flex justify-between px-4 py-2.5 text-[#2563EB]">
              <span>Approved Extension Charges (included in total)</span>
              <span className="font-semibold tabular-nums">{formatINR(resolvedInvoice.extensionAmount)}</span>
            </div>
          )}
          {resolvedInvoice.discountAmount > 0 && (
            <div className="flex justify-between px-4 py-2.5 text-[#16A34A]">
              <span>Promotional Discount</span>
              <span className="font-semibold tabular-nums">-{formatINR(resolvedInvoice.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between px-4 py-2.5">
            <span>Applicable Taxes (GST 18%)</span>
            <span className="font-semibold tabular-nums">{formatINR(resolvedInvoice.taxAmount)}</span>
          </div>
          {resolvedInvoice.lateFeeAmount > 0 && (
            <div className="flex justify-between px-4 py-2.5 text-[#DC2626]">
              <span>Late Return Fee</span>
              <span className="font-semibold tabular-nums">{formatINR(resolvedInvoice.lateFeeAmount)}</span>
            </div>
          )}
          {resolvedInvoice.damageChargeAmount > 0 && (
            <div className="flex justify-between px-4 py-2.5 text-[#DC2626]">
              <span>Damage Charges</span>
              <span className="font-semibold tabular-nums">{formatINR(resolvedInvoice.damageChargeAmount)}</span>
            </div>
          )}
          <div className="flex justify-between px-4 py-3 bg-slate-50 dark:bg-slate-900/70 font-extrabold text-base">
            <span>Total Invoice Amount</span>
            <span className="tabular-nums text-[#2563EB]" data-testid="preview-invoice-total">
              {formatINR(resolvedInvoice.totalAmount)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/60 px-4 py-2.5 rounded-xl">
          <span>
            Paid Amount: <strong>{formatINR(resolvedInvoice.paidAmount)}</strong>
          </span>
          <span>
            Refundable Security Deposit (Separate): <strong>{formatINR(resolvedInvoice.securityDeposit)}</strong>
          </span>
        </div>
      </div>
    </Modal>
  );
};
