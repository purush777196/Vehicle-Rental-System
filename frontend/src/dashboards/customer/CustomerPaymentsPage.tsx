import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { endOfDay, isAfter, isBefore, isValid, parseISO, startOfDay } from 'date-fns';
import {
  AlertCircle,
  CreditCard,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMockRepository } from '../../mocks/mockRepository';
import { paymentService } from '../../services/paymentService';
import { useAppStore } from '../../store/appStore';
import type { Booking, PaymentTransaction } from '../../types/domain';
import { exportToCsv } from '../../utils/csvExport';
import { formatDateTime, formatINR } from '../../utils/formatters';
import {
  downloadPaymentReceipt,
  type NormalizedPaymentRow,
} from '../../utils/paymentReceipt';
import { CustomerInvoicesSection } from './CustomerInvoicesSection';
import { InvoicePreviewModal } from '../../components/common/InvoicePreviewModal';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';
import { StatusBadge } from '../../components/ui/StatusBadge';

type PaymentStatusFilter = 'ALL' | 'SUCCESS' | 'PENDING' | 'FAILED' | 'REFUNDED';
type SortOption = 'newest' | 'oldest' | 'amount_desc' | 'amount_asc';

const PAGE_SIZE = 5;

export const CustomerPaymentsPage: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const { bookings } = useMockRepository();

  const customerId = currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01';

  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<PaymentStatusFilter>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [page, setPage] = useState(1);

  // Modals
  const [selectedRow, setSelectedRow] = useState<NormalizedPaymentRow | null>(null);
  const [invoiceBooking, setInvoiceBooking] = useState<Booking | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');

    paymentService
      .listCustomerPayments(customerId)
      .then((data) => {
        if (active) setPayments(data);
      })
      .catch((err) => {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load payment transactions.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [customerId, reloadTick]);

  const normalizedRows: NormalizedPaymentRow[] = useMemo(() => {
    return payments.map((tx) => {
      const booking = bookings.find((b) => b.id === tx.bookingId || b.referenceCode === tx.bookingRef);
      const displayStatus: NormalizedPaymentRow['displayStatus'] =
        tx.status === 'FAILED'
          ? 'FAILED'
          : tx.status === 'PENDING' || tx.status === 'PROCESSING'
            ? 'PENDING'
            : tx.status === 'REFUNDED' || tx.type === 'REFUND' || booking?.paymentStatus === 'REFUNDED'
              ? 'REFUNDED'
              : 'SUCCESS';

      const refundAmount =
        tx.refundAmount ??
        (tx.type === 'REFUND' || tx.status === 'REFUNDED'
          ? tx.amount
          : booking?.paymentStatus === 'REFUNDED'
            ? booking.refundAmount ?? booking.totalAmount
            : 0);

      const refundStatus =
        displayStatus === 'REFUNDED'
          ? 'REFUNDED'
          : booking?.paymentStatus === 'REFUNDED'
            ? 'REFUNDED'
            : 'NONE';

      const rentalCharges = booking
        ? booking.baseAmount + booking.addonsAmount + booking.insuranceAmount
        : Math.max(0, tx.amount - tx.taxAmount);

      return {
        tx,
        booking,
        vehicleName: tx.vehicleName || booking?.vehicleName || 'DriveSphere Fleet Vehicle',
        displayStatus,
        refundStatus,
        refundAmount,
        rentalCharges,
        taxAmount: booking?.taxAmount ?? tx.taxAmount ?? 0,
        discountAmount: booking?.discountAmount ?? 0,
        securityDeposit: booking?.securityDeposit ?? 0,
      };
    });
  }, [payments, bookings]);

  // Summary Totals (INR)
  const summary = useMemo(() => {
    let totalPaid = 0;
    let pendingAmount = 0;
    let refundedAmount = 0;

    for (const row of normalizedRows) {
      if (row.displayStatus === 'SUCCESS') {
        totalPaid += row.tx.amount;
      } else if (row.displayStatus === 'PENDING') {
        pendingAmount += row.tx.amount;
      } else if (row.displayStatus === 'REFUNDED') {
        refundedAmount += row.refundAmount > 0 ? row.refundAmount : row.tx.amount;
      }
    }

    return { totalPaid, pendingAmount, refundedAmount };
  }, [normalizedRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const fromParsed = fromDate ? startOfDay(parseISO(fromDate)) : null;
    const toParsed = toDate ? endOfDay(parseISO(toDate)) : null;

    const list = normalizedRows.filter((row) => {
      if (statusFilter !== 'ALL' && row.displayStatus !== statusFilter) return false;
      if (q) {
        const hay = `${row.tx.referenceId} ${row.tx.id} ${row.tx.invoiceNumber} ${row.tx.bookingRef}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const dt = parseISO(row.tx.createdAt);
      if (fromParsed && isValid(fromParsed) && isValid(dt) && isBefore(dt, fromParsed)) {
        return false;
      }
      if (toParsed && isValid(toParsed) && isValid(dt) && isAfter(dt, toParsed)) {
        return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.tx.createdAt).getTime() - new Date(b.tx.createdAt).getTime();
      }
      if (sortBy === 'amount_desc') {
        return b.tx.amount - a.tx.amount;
      }
      if (sortBy === 'amount_asc') {
        return a.tx.amount - b.tx.amount;
      }
      return new Date(b.tx.createdAt).getTime() - new Date(a.tx.createdAt).getTime();
    });

    return sorted;
  }, [normalizedRows, statusFilter, searchQuery, fromDate, toDate, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, currentPage]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'ALL' ||
    fromDate !== '' ||
    toDate !== '' ||
    sortBy !== 'newest';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setFromDate('');
    setToDate('');
    setSortBy('newest');
    setPage(1);
  };

  const handleDownloadReceipt = (row: NormalizedPaymentRow) => {
    const filename = downloadPaymentReceipt(row);
    toast.success(`Downloaded ${filename}`);
  };

  const handleExportCsv = () => {
    if (filteredRows.length === 0) {
      toast.info('No transactions to export.');
      return;
    }
    exportToCsv(
      'drivesphere-customer-payments.csv',
      filteredRows.map((row) => ({
        TransactionId: row.tx.referenceId,
        InvoiceNumber: row.tx.invoiceNumber,
        BookingReference: row.tx.bookingRef,
        VehicleName: row.vehicleName,
        Type: row.tx.type,
        PaymentMethod: row.tx.method,
        Status: row.displayStatus,
        AmountINR: row.tx.amount,
        TaxINR: row.taxAmount,
        DiscountINR: row.discountAmount,
        SecurityDepositINR: row.securityDeposit,
        RefundAmountINR: row.refundAmount,
        PaymentDate: row.tx.createdAt,
      }))
    );
    toast.success('Transactions exported as CSV.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments, Invoices & Refund Tracking"
        subtitle="Track simulated payments, inspect itemized charges, download receipts, and export transaction history."
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<FileSpreadsheet className="h-4 w-4" />}
            disabled={filteredRows.length === 0}
            onClick={handleExportCsv}
          >
            Export CSV
          </Button>
        }
      />

      {/* Payment Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" data-testid="payment-summary-cards">
        <Card className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase text-slate-500">Total Amount Paid</p>
            <p className="text-2xl font-extrabold text-[#16A34A] tabular-nums mt-0.5" data-testid="summary-total-paid">
              {formatINR(summary.totalPaid)}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center text-[#16A34A]">
            <IndianRupee className="h-5 w-5" />
          </div>
        </Card>

        <Card className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase text-slate-500">Pending Payments</p>
            <p className="text-2xl font-extrabold text-amber-600 tabular-nums mt-0.5" data-testid="summary-pending">
              {formatINR(summary.pendingAmount)}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center text-amber-600">
            <CreditCard className="h-5 w-5" />
          </div>
        </Card>

        <Card className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase text-slate-500">Refunded Amounts</p>
            <p className="text-2xl font-extrabold text-[#2563EB] tabular-nums mt-0.5" data-testid="summary-refunded">
              {formatINR(summary.refundedAmount)}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center text-[#2563EB]">
            <RotateCcw className="h-5 w-5" />
          </div>
        </Card>
      </div>

      {/* Filters, Search & Sort Bar */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-4 space-y-1">
            <label htmlFor="payments-search" className="block text-[11px] font-semibold uppercase text-slate-500">
              Search Transaction ID or Booking Ref
            </label>
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="payments-search"
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search transaction ID or booking ref..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
            </div>
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label htmlFor="payments-status-filter" className="block text-[11px] font-semibold uppercase text-slate-500">
              Status
            </label>
            <select
              id="payments-status-filter"
              aria-label="Payment status filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as PaymentStatusFilter);
                setPage(1);
              }}
              className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              <option value="ALL">All Statuses</option>
              <option value="SUCCESS">Success</option>
              <option value="PENDING">Pending</option>
              <option value="FAILED">Failed</option>
              <option value="REFUNDED">Refunded</option>
            </select>
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label htmlFor="payments-from-date" className="block text-[11px] font-semibold uppercase text-slate-500">
              From Date
            </label>
            <input
              id="payments-from-date"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            />
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label htmlFor="payments-to-date" className="block text-[11px] font-semibold uppercase text-slate-500">
              To Date
            </label>
            <input
              id="payments-to-date"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            />
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label htmlFor="payments-sort" className="block text-[11px] font-semibold uppercase text-slate-500">
              Sort By
            </label>
            <select
              id="payments-sort"
              aria-label="Sort transactions"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as SortOption);
                setPage(1);
              }}
              className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="amount_desc">Amount: High to Low</option>
              <option value="amount_asc">Amount: Low to High</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Showing <strong>{filteredRows.length}</strong> of <strong>{normalizedRows.length}</strong> transactions
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Filters
            </button>
          )}
        </div>
      </Card>

      {/* Error State */}
      {loadError && (
        <Card className="p-6 border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-center space-y-3" role="alert">
          <AlertCircle className="h-8 w-8 text-[#DC2626] mx-auto" />
          <p className="text-sm font-semibold text-[#DC2626]">{loadError}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => setReloadTick((t) => t + 1)}
          >
            Retry
          </Button>
        </Card>
      )}

      {/* Loading State */}
      {loading && !loadError && (
        <div className="space-y-3" data-testid="payments-loading">
          {[1, 2, 3].map((idx) => (
            <Card key={idx} className="p-5 animate-pulse space-y-2.5">
              <div className="h-4 w-52 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-3 w-72 rounded bg-slate-200 dark:bg-slate-800" />
            </Card>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !loadError && filteredRows.length === 0 && (
        <Card className="py-12 px-6 text-center space-y-3" data-testid="payments-empty">
          <CreditCard className="h-10 w-10 text-slate-400 mx-auto" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {normalizedRows.length === 0 ? 'No Payment Transactions Yet' : 'No Matching Transactions Found'}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {normalizedRows.length === 0
              ? 'Your simulated payments, security deposits, and refund records will appear here once you book a vehicle.'
              : 'Try adjusting your search query, status filter, or date range.'}
          </p>
          <div className="flex justify-center gap-2 pt-2">
            {hasActiveFilters && (
              <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                Clear Filters
              </Button>
            )}
            <Link to="/customer/browse">
              <Button type="button" size="sm">
                Browse Vehicles
              </Button>
            </Link>
          </div>
        </Card>
      )}

      {/* Transaction History List */}
      {!loading && !loadError && paginatedRows.length > 0 && (
        <Card className="p-4 sm:p-5 space-y-4">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {paginatedRows.map((row) => (
              <div
                key={row.tx.id}
                data-testid={`payment-row-${row.tx.referenceId}`}
                className="py-4 first:pt-1 last:pb-1 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-sm"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-xs px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-[#2563EB]">
                      {row.tx.referenceId}
                    </span>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Booking: {row.tx.bookingRef}
                    </span>
                    <span className="text-[11px] text-slate-400">{row.tx.invoiceNumber}</span>
                  </div>
                  <p className="font-bold text-slate-900 dark:text-white">{row.vehicleName}</p>
                  <p className="text-xs text-slate-500">
                    {formatDateTime(row.tx.createdAt)} • {row.tx.method.replace(/_/g, ' ')} •{' '}
                    {row.tx.type.replace(/_/g, ' ')}
                  </p>
                  {row.refundAmount > 0 && (
                    <p className="text-xs font-semibold text-[#2563EB]">
                      Refund Status: {row.refundStatus} • Refund Amount: {formatINR(row.refundAmount)}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="text-left lg:text-right mr-1">
                    <p className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                      {formatINR(row.tx.amount)}
                    </p>
                    <p className="text-[11px] text-slate-400">Tax incl. {formatINR(row.taxAmount)}</p>
                  </div>

                  <div data-testid={`payment-badge-${row.tx.referenceId}`}>
                    <StatusBadge status={row.displayStatus} />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      leftIcon={<Eye className="h-3.5 w-3.5" />}
                      onClick={() => setSelectedRow(row)}
                    >
                      Details
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      leftIcon={<Download className="h-3.5 w-3.5" />}
                      onClick={() => handleDownloadReceipt(row)}
                    >
                      Receipt
                    </Button>
                    {row.booking && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        leftIcon={<FileText className="h-3.5 w-3.5" />}
                        onClick={() => setInvoiceBooking(row.booking!)}
                      >
                        Invoice
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <Pagination
            page={currentPage}
            totalPages={totalPages}
            totalItems={filteredRows.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </Card>
      )}

      {/* Transaction Details Modal */}
      <Modal
        open={Boolean(selectedRow)}
        onClose={() => setSelectedRow(null)}
        title={selectedRow ? `Transaction Details • ${selectedRow.tx.referenceId}` : ''}
        subtitle={selectedRow ? `${selectedRow.vehicleName} • Booking ${selectedRow.tx.bookingRef}` : undefined}
        size="lg"
        footer={
          selectedRow && (
            <>
              <Button
                type="button"
                variant="outline"
                leftIcon={<Download className="h-3.5 w-3.5" />}
                onClick={() => handleDownloadReceipt(selectedRow)}
              >
                Download Receipt
              </Button>
              {selectedRow.booking && (
                <Button
                  type="button"
                  variant="outline"
                  leftIcon={<FileText className="h-3.5 w-3.5" />}
                  onClick={() => {
                    const target = selectedRow.booking!;
                    setSelectedRow(null);
                    setInvoiceBooking(target);
                  }}
                >
                  Preview Tax Invoice
                </Button>
              )}
              <Button type="button" onClick={() => setSelectedRow(null)}>
                Close
              </Button>
            </>
          )
        }
      >
        {selectedRow && (
          <div className="space-y-4 text-xs" data-testid="transaction-details-modal">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-slate-400">Transaction ID</p>
                <p className="font-mono font-bold text-slate-900 dark:text-white">{selectedRow.tx.referenceId}</p>
              </div>
              <div>
                <p className="text-slate-400">Invoice Number</p>
                <p className="font-mono font-bold text-slate-900 dark:text-white">{selectedRow.tx.invoiceNumber}</p>
              </div>
              <div>
                <p className="text-slate-400">Payment Date</p>
                <p className="font-semibold text-slate-900 dark:text-white">{formatDateTime(selectedRow.tx.createdAt)}</p>
              </div>
              <div>
                <p className="text-slate-400">Payment Method & Status</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-semibold">{selectedRow.tx.method.replace(/_/g, ' ')}</span>
                  <StatusBadge status={selectedRow.displayStatus} />
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-slate-500">Rental Charges (Base, Add-ons & Insurance)</span>
                <span className="font-semibold tabular-nums" data-testid="detail-rental-charges">
                  {formatINR(selectedRow.rentalCharges)}
                </span>
              </div>
              <div className="flex justify-between px-4 py-2.5 text-[#16A34A]">
                <span>Discounts</span>
                <span className="font-semibold tabular-nums" data-testid="detail-discounts">
                  {selectedRow.discountAmount > 0 ? `-${formatINR(selectedRow.discountAmount)}` : formatINR(0)}
                </span>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-slate-500">Taxes (GST)</span>
                <span className="font-semibold tabular-nums" data-testid="detail-taxes">
                  {formatINR(selectedRow.taxAmount)}
                </span>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-slate-500">Refundable Security Deposit</span>
                <span className="font-semibold tabular-nums" data-testid="detail-deposit">
                  {formatINR(selectedRow.securityDeposit)}
                </span>
              </div>
              <div className="flex justify-between px-4 py-3 bg-slate-50 dark:bg-slate-900 font-extrabold text-sm">
                <span>Transaction Amount</span>
                <span className="text-[#2563EB] tabular-nums" data-testid="detail-total-amount">
                  {formatINR(selectedRow.tx.amount)}
                </span>
              </div>
            </div>

            {selectedRow.refundAmount > 0 && (
              <div
                className="p-3.5 rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/70 dark:bg-blue-950/30 flex flex-wrap items-center justify-between gap-2"
                data-testid="detail-refund-box"
              >
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Refund Status:</span>
                  <StatusBadge status={selectedRow.refundStatus} />
                </div>
                <span className="font-extrabold text-[#2563EB] tabular-nums">
                  Refund Amount: {formatINR(selectedRow.refundAmount)}
                </span>
              </div>
            )}

            <p className="text-[11px] text-slate-400">
              Note: Simulated transaction record for DriveSphere demo mode. No payment card numbers or banking credentials are stored client-side.
            </p>
          </div>
        )}
      </Modal>

      <CustomerInvoicesSection />

      <InvoicePreviewModal
        open={Boolean(invoiceBooking)}
        onClose={() => setInvoiceBooking(null)}
        booking={invoiceBooking || undefined}
      />
    </div>
  );
};
