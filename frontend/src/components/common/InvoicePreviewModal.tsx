import React from 'react';
import { Printer } from 'lucide-react';
import type { Booking } from '../../types/domain';
import { formatDate, formatINR } from '../../utils/formatters';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

export interface InvoicePreviewModalProps {
  open: boolean;
  onClose: () => void;
  booking?: Booking;
  invoiceNumber?: string;
}

export const InvoicePreviewModal: React.FC<InvoicePreviewModalProps> = ({
  open,
  onClose,
  booking,
  invoiceNumber,
}) => {
  if (!booking) return null;
  const invNo = invoiceNumber || `INV-DS-${booking.referenceCode}`;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tax Invoice Preview (Demo)"
      subtitle={`GSTIN: 29AABCD1289F1Z5 • ${invNo}`}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button leftIcon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
            Print / Save PDF
          </Button>
        </>
      }
    >
      <div className="space-y-6 text-sm">
        <div className="flex flex-wrap justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <p className="text-lg font-extrabold text-[#0F172A] dark:text-white">DriveSphere Mobility Pvt. Ltd.</p>
            <p className="text-xs text-slate-500">100 Feet Road, Indiranagar, Bengaluru 560038</p>
            <p className="text-xs text-slate-500">Project ID: TCMAJA1289 (Simulated Demo Invoice)</p>
          </div>
          <div className="text-right">
            <p className="font-bold text-slate-900 dark:text-white">{invNo}</p>
            <p className="text-xs text-slate-500">Booking Ref: {booking.referenceCode}</p>
            <p className="text-xs text-slate-500">Issued: {formatDate(booking.createdAt)}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-900/60 p-4 rounded-xl">
          <div>
            <p className="text-xs uppercase font-semibold text-slate-400">Billed To</p>
            <p className="font-bold text-slate-900 dark:text-white mt-0.5">{booking.customerName}</p>
            <p className="text-xs text-slate-500">{booking.customerPhone}</p>
          </div>
          <div>
            <p className="text-xs uppercase font-semibold text-slate-400">Vehicle & Trip</p>
            <p className="font-bold text-slate-900 dark:text-white mt-0.5">{booking.vehicleName}</p>
            <p className="text-xs text-slate-500">
              {booking.vehicleRegistration} • {formatDate(booking.pickupDate)} → {formatDate(booking.returnDate)}
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="flex justify-between px-4 py-2.5">
            <span>Base Rental ({booking.durationUnits} days)</span>
            <span className="font-semibold tabular-nums">{formatINR(booking.baseAmount)}</span>
          </div>
          <div className="flex justify-between px-4 py-2.5">
            <span>Add-ons & Accessories</span>
            <span className="font-semibold tabular-nums">{formatINR(booking.addonsAmount)}</span>
          </div>
          <div className="flex justify-between px-4 py-2.5">
            <span>Insurance ({booking.insurancePlan})</span>
            <span className="font-semibold tabular-nums">{formatINR(booking.insuranceAmount)}</span>
          </div>
          {booking.discountAmount > 0 && (
            <div className="flex justify-between px-4 py-2.5 text-[#16A34A]">
              <span>Promotional Discount</span>
              <span className="font-semibold tabular-nums">-{formatINR(booking.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between px-4 py-2.5">
            <span>GST (18%)</span>
            <span className="font-semibold tabular-nums">{formatINR(booking.taxAmount)}</span>
          </div>
          {booking.lateFeeAmount > 0 && (
            <div className="flex justify-between px-4 py-2.5 text-[#DC2626]">
              <span>Late Return Fee</span>
              <span className="font-semibold tabular-nums">{formatINR(booking.lateFeeAmount)}</span>
            </div>
          )}
          <div className="flex justify-between px-4 py-3 bg-slate-50 dark:bg-slate-900/70 font-extrabold text-base">
            <span>Total Invoice Amount</span>
            <span className="tabular-nums text-[#2563EB]">{formatINR(booking.totalAmount)}</span>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          Refundable Security Deposit Held Separately: <strong>{formatINR(booking.securityDeposit)}</strong>
        </p>
      </div>
    </Modal>
  );
};
