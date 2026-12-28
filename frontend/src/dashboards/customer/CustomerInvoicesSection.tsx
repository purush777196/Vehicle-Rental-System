import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { endOfDay, isAfter, isBefore, isValid, parseISO, startOfDay } from 'date-fns';
import {
  AlertCircle,
  Download,
  Eye,
  FilePlus2,
  FileText,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMockRepository } from '../../mocks/mockRepository';
import { invoiceService } from '../../services/invoiceService';
import { useAppStore } from '../../store/appStore';
import type { CustomerInvoice, InvoicePaymentStatus } from '../../types/domain';
import { formatDateTime, formatINR } from '../../utils/formatters';
import { downloadInvoicePdf } from '../../utils/invoicePdf';
import { InvoicePreviewModal } from '../../components/common/InvoicePreviewModal';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Pagination } from '../../components/ui/Pagination';
import { StatusBadge } from '../../components/ui/StatusBadge';

type InvoiceStatusFilter = 'ALL' | InvoicePaymentStatus;
const PAGE_SIZE = 5;

export const CustomerInvoicesSection: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const { bookings } = useMockRepository();
  const customerId = currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01';

  const [invoices, setInvoices] = useState<CustomerInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Search & filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<InvoiceStatusFilter>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [previewInvoice, setPreviewInvoice] = useState<CustomerInvoice | null>(null);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const list = await invoiceService.listCustomerInvoices(customerId);
      setInvoices(list);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load invoices.');
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    void fetchInvoices();
  }, [fetchInvoices, reloadTick]);

  const unbilledBookings = useMemo(() => {
    const billedIds = new Set(invoices.map((i) => i.bookingId));
    return bookings.filter(
      (b) => b.customerId === customerId && b.status !== 'REJECTED' && !billedIds.has(b.id)
    );
  }, [bookings, customerId, invoices]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const fromParsed = fromDate ? startOfDay(parseISO(fromDate)) : null;
    const toParsed = toDate ? endOfDay(parseISO(toDate)) : null;

    return invoices.filter((inv) => {
      if (statusFilter !== 'ALL' && inv.paymentStatus !== statusFilter) return false;
      if (q) {
        const hay = `${inv.invoiceNumber} ${inv.bookingRef} ${inv.vehicleName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const issued = parseISO(inv.issuedAt);
      if (fromParsed && isValid(fromParsed) && isValid(issued) && isBefore(issued, fromParsed)) {
        return false;
      }
      if (toParsed && isValid(toParsed) && isValid(issued) && isAfter(issued, toParsed)) {
        return false;
      }
      return true;
    });
  }, [invoices, searchQuery, statusFilter, fromDate, toDate]);

  const totalPages = Math.max(1, Math.ceil(filteredInvoices.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedInvoices = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredInvoices.slice(start, start + PAGE_SIZE);
  }, [filteredInvoices, currentPage]);

  const hasFilters = searchQuery.trim() !== '' || statusFilter !== 'ALL' || fromDate !== '' || toDate !== '';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const handleGenerateInvoice = async (bookingId: string) => {
    if (generatingId) return;
    setGeneratingId(bookingId);
    try {
      const res = await invoiceService.generateInvoice(bookingId, customerId);
      if (!res.ok || !res.invoice) {
        toast.error(res.error || 'Could not generate invoice.');
        return;
      }
      if (res.alreadyExists) {
        toast.info(`Invoice ${res.invoice.invoiceNumber} already exists for this booking.`);
      } else {
        toast.success(`Demo Invoice ${res.invoice.invoiceNumber} generated.`);
      }
      setReloadTick((t) => t + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to generate invoice.');
    } finally {
      setGeneratingId(null);
    }
  };

  const handleDownloadPdf = (invoice: CustomerInvoice) => {
    const filename = downloadInvoicePdf(invoice);
    toast.success(`Downloaded ${filename}`);
  };

  return (
    <section className="space-y-4" data-testid="my-invoices-section">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">My Invoices</h2>
          <p className="text-xs text-slate-500">
            Generate unique demo tax invoices for eligible bookings, inspect itemized INR charges, and download PDF copies.
          </p>
        </div>
        {unbilledBookings.length > 0 && (
          <Button
            type="button"
            size="sm"
            leftIcon={<FilePlus2 className="h-4 w-4" />}
            loading={generatingId === unbilledBookings[0].id}
            onClick={() => void handleGenerateInvoice(unbilledBookings[0].id)}
          >
            Generate Invoice ({unbilledBookings[0].referenceCode})
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-4 space-y-1">
            <label htmlFor="invoices-search" className="block text-[11px] font-semibold uppercase text-slate-500">
              Search Invoice or Booking Ref
            </label>
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="invoices-search"
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search invoice #, booking ref, or vehicle..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
            </div>
          </div>

          <div className="lg:col-span-3 space-y-1">
            <label htmlFor="invoices-status-filter" className="block text-[11px] font-semibold uppercase text-slate-500">
              Payment Status
            </label>
            <select
              id="invoices-status-filter"
              aria-label="Invoice status filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as InvoiceStatusFilter);
                setPage(1);
              }}
              className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              <option value="ALL">All Payment Statuses</option>
              <option value="PAID">Paid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="UNPAID">Unpaid</option>
            </select>
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label htmlFor="invoices-from-date" className="block text-[11px] font-semibold uppercase text-slate-500">
              Issue From
            </label>
            <input
              id="invoices-from-date"
              aria-label="Invoice issue from date"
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
            <label htmlFor="invoices-to-date" className="block text-[11px] font-semibold uppercase text-slate-500">
              Issue To
            </label>
            <input
              id="invoices-to-date"
              aria-label="Invoice issue to date"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            />
          </div>

          <div className="lg:col-span-1 flex justify-end">
            {hasFilters && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={resetFilters}
              >
                Reset
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Error State */}
      {loadError && (
        <Card className="p-6 border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-center space-y-2" role="alert">
          <AlertCircle className="h-6 w-6 text-[#DC2626] mx-auto" />
          <p className="text-xs font-semibold text-[#DC2626]">{loadError}</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => setReloadTick((t) => t + 1)}
          >
            Retry
          </Button>
        </Card>
      )}

      {/* Loading State */}
      {loading && !loadError && (
        <div className="space-y-2.5" data-testid="invoices-loading">
          {[1, 2].map((idx) => (
            <Card key={idx} className="p-4 animate-pulse space-y-2">
              <div className="h-4 w-48 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-3 w-64 rounded bg-slate-200 dark:bg-slate-800" />
            </Card>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !loadError && filteredInvoices.length === 0 && (
        <Card className="py-10 px-6 text-center space-y-2.5" data-testid="invoices-empty">
          <FileText className="h-9 w-9 text-slate-400 mx-auto" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {invoices.length === 0 ? 'No Invoices Generated Yet' : 'No Matching Invoices Found'}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {invoices.length === 0
              ? 'Generate a demo tax invoice for any eligible booking above or from Booking Details.'
              : 'No invoices match your search query, payment status, or date range.'}
          </p>
          {hasFilters && (
            <Button type="button" size="sm" variant="outline" onClick={resetFilters}>
              Clear Invoice Filters
            </Button>
          )}
        </Card>
      )}

      {/* Invoices List */}
      {!loading && !loadError && paginatedInvoices.length > 0 && (
        <Card className="p-4 sm:p-5 space-y-4">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {paginatedInvoices.map((inv) => (
              <div
                key={inv.id}
                data-testid={`invoice-row-${inv.invoiceNumber}`}
                className="py-4 first:pt-1 last:pb-1 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-sm"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-xs px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-[#2563EB]">
                      {inv.invoiceNumber}
                    </span>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Booking: {inv.bookingRef}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Issued: {formatDateTime(inv.issuedAt)}
                    </span>
                  </div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {inv.vehicleName} • {inv.rentalDurationLabel}
                  </p>
                  <p className="text-xs text-slate-500">
                    Billed To: {inv.customerName} • Deposit: {formatINR(inv.securityDeposit)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="text-left lg:text-right">
                    <p className="text-base font-extrabold text-[#2563EB] tabular-nums">
                      {formatINR(inv.totalAmount)}
                    </p>
                    <p className="text-[11px] text-slate-500">Paid: {formatINR(inv.paidAmount)}</p>
                  </div>

                  <div data-testid={`invoice-status-${inv.invoiceNumber}`}>
                    <StatusBadge status={inv.paymentStatus} />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      leftIcon={<Eye className="h-3.5 w-3.5" />}
                      onClick={() => setPreviewInvoice(inv)}
                    >
                      Preview
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      leftIcon={<Download className="h-3.5 w-3.5" />}
                      onClick={() => handleDownloadPdf(inv)}
                    >
                      Download PDF
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <Pagination
            page={currentPage}
            totalPages={totalPages}
            totalItems={filteredInvoices.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </Card>
      )}

      <InvoicePreviewModal
        open={Boolean(previewInvoice)}
        onClose={() => setPreviewInvoice(null)}
        invoice={previewInvoice || undefined}
      />
    </section>
  );
};
