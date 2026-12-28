import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  addDays,
  addHours,
  differenceInHours,
  endOfDay,
  format,
  isAfter,
  isBefore,
  isValid,
  parseISO,
  startOfDay,
} from 'date-fns';
import {
  Activity,
  AlertCircle,
  Calendar,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
  Star,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMockRepository } from '../../mocks/mockRepository';
import { useAppStore } from '../../store/appStore';
import { availabilityService, type AvailabilityCheckResult } from '../../services/availabilityService';
import { bookingService, isCustomerBookingExtendable, isCustomerBookingReschedulable } from '../../services/bookingService';
import { invoiceService } from '../../services/invoiceService';
import { reviewService } from '../../services/reviewService';
import { isApprovedActiveVehicle } from '../../services/vehicleService';
import type { Booking, BookingStatus, Vehicle } from '../../types/domain';
import {
  BOOKING_ADDONS,
  formatRentalDuration,
  INSURANCE_PLANS,
  type PriceCalculationResult,
} from '../../utils/bookingCalculator';
import { downloadBookingSummary } from '../../utils/bookingSummary';
import { downloadInvoicePdf } from '../../utils/invoicePdf';
import { isCustomerBookingCancellable } from '../../utils/cancellationPolicy';
import { formatDateTime, formatINR } from '../../utils/formatters';
import { CATEGORY_IMAGE_MAP } from '../../utils/vehicleImages';
import { PageHeader } from '../../components/common/PageHeader';
import { BookingCancellationModal } from '../../components/common/BookingCancellationModal';
import { BookingExtensionModal } from '../../components/common/BookingExtensionModal';
import { BookingPriceSummary } from '../../components/common/BookingPriceSummary';
import { BookingRescheduleModal } from '../../components/common/BookingRescheduleModal';
import { BookingTimeline } from '../../components/common/BookingTimeline';
import { BookingTrackingModal } from '../../components/common/BookingTrackingModal';
import { InvoicePreviewModal } from '../../components/common/InvoicePreviewModal';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { VehicleReviewModal } from '../../components/common/VehicleReviewModal';

type BookingTab = 'ALL' | 'UPCOMING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
type SortOption = 'newest' | 'oldest' | 'amount_desc' | 'amount_asc';

const PAGE_SIZE = 5;

const TAB_DEFINITIONS: Array<{ id: BookingTab; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'UPCOMING', label: 'Upcoming' },
  { id: 'ACTIVE', label: 'Active' },
  { id: 'COMPLETED', label: 'Completed' },
  { id: 'CANCELLED', label: 'Cancelled' },
];

const UPCOMING_STATUSES: BookingStatus[] = ['PENDING', 'CONFIRMED', 'READY_FOR_PICKUP'];
const ACTIVE_STATUSES: BookingStatus[] = ['ACTIVE', 'RETURN_PENDING'];
const CANCELLED_STATUSES: BookingStatus[] = ['CANCELLED', 'REJECTED', 'NO_SHOW'];

function matchesBookingTab(status: BookingStatus, tab: BookingTab): boolean {
  if (tab === 'ALL') return true;
  if (tab === 'UPCOMING') return UPCOMING_STATUSES.includes(status);
  if (tab === 'ACTIVE') return ACTIVE_STATUSES.includes(status);
  if (tab === 'COMPLETED') return status === 'COMPLETED';
  return CANCELLED_STATUSES.includes(status);
}

function getBookingDurationLabel(booking: Booking): string {
  const start = parseISO(booking.pickupDate);
  const end = parseISO(booking.returnDate);
  if (isValid(start) && isValid(end)) {
    const hrs = Math.max(1, differenceInHours(end, start));
    const formatted = formatRentalDuration(hrs);
    if (formatted) return formatted;
  }
  return `${booking.durationUnits} (${booking.durationType.toLowerCase()})`;
}

function computeRebookDates(booking: Booking): { pickup: string; returnDate: string } {
  const start = parseISO(booking.pickupDate);
  const end = parseISO(booking.returnDate);
  const origHours = isValid(start) && isValid(end) ? Math.max(4, differenceInHours(end, start)) : 48;
  const freshStart = addHours(addDays(startOfDay(new Date()), 3), 9);
  const freshEnd = addHours(freshStart, origHours);
  return {
    pickup: format(freshStart, "yyyy-MM-dd'T'HH:mm"),
    returnDate: format(freshEnd, "yyyy-MM-dd'T'HH:mm"),
  };
}

interface RebookValidationState {
  sourceBooking: Booking;
  vehicle: Vehicle | null;
  pickup: string;
  returnDate: string;
  checking: boolean;
  availability: AvailabilityCheckResult | null;
  quote: PriceCalculationResult | null;
  error: string;
}

export const CustomerBookingsPage: React.FC = () => {
  const navigate = useNavigate();
  const currentUser = useAppStore((s) => s.currentUser);
  const { vehicles, reviews } = useMockRepository();

  const customerId = currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01';

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  // Filters, tabs, sorting, pagination
  const [activeTab, setActiveTab] = useState<BookingTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [page, setPage] = useState(1);

  // Modals
  const [selected, setSelected] = useState<Booking | null>(null);
  const [invoiceBooking, setInvoiceBooking] = useState<Booking | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<Booking | null>(null);
  const [extendTarget, setExtendTarget] = useState<Booking | null>(null);
  const [trackBookingId, setTrackBookingId] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<Booking | null>(null);
  const [rebookState, setRebookState] = useState<RebookValidationState | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');

    bookingService
      .listCustomerBookings(customerId)
      .then((data) => {
        if (active) {
          setBookings(data);
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load booking history.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [customerId, reloadTick]);

  // Dynamic booking statistics for current customer
  const stats = useMemo(() => {
    const upcomingCount = bookings.filter((b) => UPCOMING_STATUSES.includes(b.status)).length;
    const activeCount = bookings.filter((b) => ACTIVE_STATUSES.includes(b.status)).length;
    const completedCount = bookings.filter((b) => b.status === 'COMPLETED').length;
    const cancelledCount = bookings.filter((b) => CANCELLED_STATUSES.includes(b.status)).length;
    const totalSpend = bookings
      .filter((b) => !['CANCELLED', 'REJECTED'].includes(b.status))
      .reduce((sum, b) => sum + b.totalAmount, 0);
    return {
      total: bookings.length,
      upcoming: upcomingCount,
      active: activeCount,
      completed: completedCount,
      cancelled: cancelledCount,
      totalSpend,
    };
  }, [bookings]);

  const tabCount = (tab: BookingTab) => {
    if (tab === 'ALL') return stats.total;
    if (tab === 'UPCOMING') return stats.upcoming;
    if (tab === 'ACTIVE') return stats.active;
    if (tab === 'COMPLETED') return stats.completed;
    return stats.cancelled;
  };

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const fromParsed = fromDate ? startOfDay(parseISO(fromDate)) : null;
    const toParsed = toDate ? endOfDay(parseISO(toDate)) : null;

    const result = bookings.filter((b) => {
      if (!matchesBookingTab(b.status, activeTab)) return false;
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (q) {
        const haystack = `${b.referenceCode} ${b.vehicleName}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (fromParsed && isValid(fromParsed)) {
        const returnDt = parseISO(b.returnDate);
        if (isValid(returnDt) && isBefore(returnDt, fromParsed)) return false;
      }
      if (toParsed && isValid(toParsed)) {
        const pickupDt = parseISO(b.pickupDate);
        if (isValid(pickupDt) && isAfter(pickupDt, toParsed)) return false;
      }
      return true;
    });

    const sorted = [...result];
    sorted.sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.createdAt || a.pickupDate).getTime() - new Date(b.createdAt || b.pickupDate).getTime();
      }
      if (sortBy === 'amount_desc') {
        return b.totalAmount - a.totalAmount;
      }
      if (sortBy === 'amount_asc') {
        return a.totalAmount - b.totalAmount;
      }
      return new Date(b.createdAt || b.pickupDate).getTime() - new Date(a.createdAt || a.pickupDate).getTime();
    });

    return sorted;
  }, [bookings, activeTab, statusFilter, searchQuery, fromDate, toDate, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredBookings.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedBookings = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredBookings.slice(start, start + PAGE_SIZE);
  }, [filteredBookings, currentPage]);

  const hasActiveFilters =
    activeTab !== 'ALL' ||
    searchQuery.trim() !== '' ||
    statusFilter !== 'ALL' ||
    fromDate !== '' ||
    toDate !== '' ||
    sortBy !== 'newest';

  const resetFilters = () => {
    setActiveTab('ALL');
    setSearchQuery('');
    setStatusFilter('ALL');
    setFromDate('');
    setToDate('');
    setSortBy('newest');
    setPage(1);
  };

  const getVehicleImage = (booking: Booking) => {
    const vehicle = vehicles.find((v) => v.id === booking.vehicleId);
    return vehicle?.images?.[0] || CATEGORY_IMAGE_MAP[booking.vehicleCategory];
  };

  const handleDownloadSummary = (booking: Booking) => {
    const filename = downloadBookingSummary({
      booking,
      customerEmail: currentUser?.email,
      durationLabel: getBookingDurationLabel(booking),
    });
    toast.success(`Downloaded ${filename}`);
  };

  const runBookAgainValidation = async (
    sourceBooking: Booking,
    vehicle: Vehicle | null,
    pickup: string,
    returnDate: string
  ) => {
    if (!vehicle || !isApprovedActiveVehicle(vehicle)) {
      setRebookState({
        sourceBooking,
        vehicle: vehicle || null,
        pickup,
        returnDate,
        checking: false,
        availability: {
          available: false,
          reason: 'This vehicle is currently unavailable or awaiting fleet approval.',
        },
        quote: null,
        error: 'Vehicle is currently unavailable for rebooking.',
      });
      return;
    }

    setRebookState({
      sourceBooking,
      vehicle,
      pickup,
      returnDate,
      checking: true,
      availability: null,
      quote: null,
      error: '',
    });

    try {
      const [avail, quote] = await Promise.all([
        availabilityService.checkAvailability(vehicle.id, pickup, returnDate),
        bookingService.calculateQuote({
          vehicle,
          pickupDate: pickup,
          returnDate,
          durationType: sourceBooking.durationType,
          selectedAddonIds: sourceBooking.addons,
          addonQuantities: sourceBooking.addonQuantities,
          additionalDriver: sourceBooking.additionalDriver,
          insurancePlan: sourceBooking.insurancePlan,
        }),
      ]);

      setRebookState((prev) =>
        prev
          ? {
              ...prev,
              checking: false,
              availability: avail,
              quote,
              error: !quote.validDates ? quote.errorMessage || 'Invalid dates selected.' : '',
            }
          : null
      );
    } catch (err) {
      setRebookState((prev) =>
        prev
          ? {
              ...prev,
              checking: false,
              error: err instanceof Error ? err.message : 'Unable to validate availability and pricing.',
            }
          : null
      );
    }
  };

  const handleBookAgainClick = (booking: Booking) => {
    const vehicle = vehicles.find((v) => v.id === booking.vehicleId) || null;
    const { pickup, returnDate } = computeRebookDates(booking);
    void runBookAgainValidation(booking, vehicle, pickup, returnDate);
  };

  const formatSelectedAddons = (booking: Booking) => {
    if (!booking.addons || booking.addons.length === 0) return 'None selected';
    return booking.addons
      .map((id) => {
        const addon = BOOKING_ADDONS.find((a) => a.id === id);
        const qty = booking.addonQuantities?.[id] ?? 1;
        const name = addon ? addon.name : id;
        return qty > 1 ? `${name} ×${qty}` : name;
      })
      .join(', ');
  };

  const getInsurancePlanLabel = (booking: Booking) => {
    const plan = INSURANCE_PLANS.find((p) => p.id === booking.insurancePlan);
    return plan ? `${plan.name} (${plan.tierLabel || plan.id})` : booking.insurancePlan;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Bookings & Trips"
        subtitle="View your booking history, inspect live timelines, download summaries, or rebook with fresh availability and INR pricing."
        actions={
          <Link to="/customer/book">
            <Button size="sm" leftIcon={<CalendarPlus className="h-4 w-4" />}>
              New Booking
            </Button>
          </Link>
        }
      />

      {/* Dynamic Booking Statistics Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3" data-testid="customer-booking-stats">
        <Card className="p-3.5">
          <p className="text-[11px] uppercase font-semibold text-slate-500">Total Bookings</p>
          <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{stats.total}</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] uppercase font-semibold text-slate-500">Upcoming</p>
          <p className="text-xl font-extrabold text-[#2563EB] mt-0.5">{stats.upcoming}</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] uppercase font-semibold text-slate-500">Active</p>
          <p className="text-xl font-extrabold text-emerald-600 mt-0.5">{stats.active}</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] uppercase font-semibold text-slate-500">Completed</p>
          <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{stats.completed}</p>
        </Card>
        <Card className="p-3.5 col-span-2 sm:col-span-1">
          <p className="text-[11px] uppercase font-semibold text-slate-500">Total Spend</p>
          <p className="text-xl font-extrabold text-[#2563EB] mt-0.5 tabular-nums">{formatINR(stats.totalSpend)}</p>
        </Card>
      </div>

      {/* Category Tabs */}
      <div
        role="tablist"
        aria-label="Booking category tabs"
        className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3"
      >
        {TAB_DEFINITIONS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveTab(tab.id);
                setPage(1);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                active
                  ? 'bg-[#2563EB] text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label} ({tabCount(tab.id)})
            </button>
          );
        })}
      </div>

      {/* Search, Date Range, Status Filter & Sorting Bar */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-4 space-y-1">
            <label htmlFor="bookings-search" className="block text-[11px] font-semibold uppercase text-slate-500">
              Search Reference or Vehicle
            </label>
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="bookings-search"
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by booking reference or vehicle name..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
            </div>
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label htmlFor="bookings-status-filter" className="block text-[11px] font-semibold uppercase text-slate-500">
              Status
            </label>
            <select
              id="bookings-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="READY_FOR_PICKUP">Ready for Pickup</option>
              <option value="ACTIVE">Active</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label htmlFor="bookings-from-date" className="block text-[11px] font-semibold uppercase text-slate-500">
              From Date
            </label>
            <input
              id="bookings-from-date"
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
            <label htmlFor="bookings-to-date" className="block text-[11px] font-semibold uppercase text-slate-500">
              To Date
            </label>
            <input
              id="bookings-to-date"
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
            <label htmlFor="bookings-sort" className="block text-[11px] font-semibold uppercase text-slate-500">
              Sort By
            </label>
            <select
              id="bookings-sort"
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
            Showing <strong>{filteredBookings.length}</strong> of <strong>{bookings.length}</strong> bookings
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
        <div className="space-y-3" data-testid="bookings-loading">
          {[1, 2, 3].map((idx) => (
            <Card key={idx} className="p-5 animate-pulse">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="w-full sm:w-40 h-24 rounded-xl bg-slate-200 dark:bg-slate-800" />
                <div className="flex-1 space-y-2.5">
                  <div className="h-4 w-48 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-3 w-72 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-3 w-36 rounded bg-slate-200 dark:bg-slate-800" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !loadError && filteredBookings.length === 0 && (
        <Card className="py-12 px-6 text-center space-y-3" data-testid="bookings-empty">
          <Calendar className="h-10 w-10 text-slate-400 mx-auto" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {bookings.length === 0 ? 'No Bookings Yet' : 'No Matching Bookings Found'}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {bookings.length === 0
              ? 'You have not placed any vehicle reservations yet. Browse our verified fleet to start your first trip.'
              : 'No reservations match your active tab, search query, or date filters.'}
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

      {/* Responsive Booking History Cards */}
      {!loading && !loadError && paginatedBookings.length > 0 && (
        <div className="space-y-4">
          {paginatedBookings.map((b) => {
            const fallbackImg = CATEGORY_IMAGE_MAP[b.vehicleCategory];
            return (
              <Card
                key={b.id}
                data-testid={`booking-card-${b.referenceCode}`}
                className="p-4 sm:p-5 hover:border-blue-300 dark:hover:border-blue-800 transition-colors"
              >
                <div className="flex flex-col md:flex-row gap-4">
                  <img
                    src={getVehicleImage(b)}
                    alt={b.vehicleName}
                    onError={(e) => {
                      if (e.currentTarget.src !== fallbackImg) {
                        e.currentTarget.src = fallbackImg;
                      }
                    }}
                    className="w-full md:w-44 h-36 md:h-28 object-cover rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0"
                  />

                  <div className="flex-1 min-w-0 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="font-mono font-bold text-xs px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-[#2563EB]"
                            data-testid={`booking-ref-${b.referenceCode}`}
                          >
                            {b.referenceCode}
                          </span>
                          <span className="text-[11px] text-slate-500">OTP: {b.otpCode}</span>
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
                          {b.vehicleName}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {b.vehicleCategory} • Reg: {b.vehicleRegistration}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="text-right mr-1">
                          <p className="text-[11px] uppercase text-slate-400 font-semibold">Total Amount</p>
                          <p className="text-base font-extrabold text-[#2563EB] tabular-nums">
                            {formatINR(b.totalAmount)}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <div className="flex items-center gap-1.5" data-testid={`booking-status-${b.referenceCode}`}>
                            <span className="text-[10px] uppercase text-slate-400 font-semibold">Booking:</span>
                            <StatusBadge status={b.status} />
                          </div>
                          <div className="flex items-center gap-1.5" data-testid={`payment-status-${b.referenceCode}`}>
                            <span className="text-[10px] uppercase text-slate-400 font-semibold">
                              {b.status === 'CANCELLED' ? 'Refund:' : 'Payment:'}
                            </span>
                            <StatusBadge status={b.paymentStatus} />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/70 p-2.5 rounded-xl">
                      <div>
                        <span className="text-slate-400 block text-[11px]">Pickup</span>
                        <span className="font-semibold">{formatDateTime(b.pickupDate)}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Return</span>
                        <span className="font-semibold">{formatDateTime(b.returnDate)}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Duration</span>
                        <span className="font-semibold inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-[#2563EB]" /> {getBookingDurationLabel(b)}
                        </span>
                      </div>
                    </div>

                    {b.status === 'CANCELLED' && (b.cancellationReason || b.refundAmount !== undefined) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-red-50/70 dark:bg-red-950/20 border border-red-100 dark:border-red-900/40 px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300">
                        <span>
                          Cancelled{b.cancellationReason ? `: ${b.cancellationReason}` : ''}
                          {b.cancelledAt ? ` • ${formatDateTime(b.cancelledAt)}` : ''}
                        </span>
                        {b.refundAmount !== undefined && (
                          <span className="font-semibold text-[#16A34A]">
                            Estimated Refund: {formatINR(b.refundAmount)}
                            {b.cancellationFeeAmount ? ` (Fee: ${formatINR(b.cancellationFeeAmount)})` : ''}
                          </span>
                        )}
                      </div>
                    )}

                    {b.rescheduleRequest && (
                      <div
                        data-testid={`reschedule-banner-${b.referenceCode}`}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 px-3 py-2 rounded-xl text-slate-700 dark:text-slate-200"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">Reschedule Request:</span>
                          <StatusBadge status={b.rescheduleRequest.status} />
                          <span>
                            Requested: {formatDateTime(b.rescheduleRequest.requestedPickupDate)} →{' '}
                            {formatDateTime(b.rescheduleRequest.requestedReturnDate)}
                          </span>
                        </div>
                        <span className="font-semibold text-[#2563EB]">
                          Price Diff:{' '}
                          {b.rescheduleRequest.priceDifference > 0
                            ? `+${formatINR(b.rescheduleRequest.priceDifference)}`
                            : b.rescheduleRequest.priceDifference < 0
                              ? `-${formatINR(Math.abs(b.rescheduleRequest.priceDifference))}`
                              : formatINR(0)}
                        </span>
                      </div>
                    )}

                    {(b.extensionRequest || (b.extensionStatus && b.extensionStatus !== 'NONE')) && (
                      <div
                        data-testid={`extension-banner-${b.referenceCode}`}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 px-3 py-2 rounded-xl text-slate-700 dark:text-slate-200"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">Extension Request:</span>
                          <StatusBadge status={b.extensionRequest?.status || b.extensionStatus || 'PENDING'} />
                          {(b.extensionRequest?.requestedReturnDate || b.extensionRequestedTo) && (
                            <span>
                              Requested Return:{' '}
                              {formatDateTime(
                                b.extensionRequest?.requestedReturnDate || b.extensionRequestedTo || ''
                              )}
                            </span>
                          )}
                        </div>
                        {b.extensionRequest && (
                          <span className="font-semibold text-[#2563EB]">
                            +{formatINR(b.extensionRequest.additionalAmount)} ({b.extensionRequest.additionalDurationLabel})
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                        onClick={() => setSelected(b)}
                      >
                        Details
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        leftIcon={<Activity className="h-3.5 w-3.5" />}
                        onClick={() => setTrackBookingId(b.id)}
                      >
                        Track Booking
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        leftIcon={<Download className="h-3.5 w-3.5" />}
                        onClick={() => handleDownloadSummary(b)}
                      >
                        Download Summary
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                        onClick={() => handleBookAgainClick(b)}
                      >
                        Book Again
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        leftIcon={<FileText className="h-3.5 w-3.5" />}
                        onClick={() => setInvoiceBooking(b)}
                      >
                        Invoice
                      </Button>
                      {b.status === 'COMPLETED' &&
                        (reviews.some((r) => r.bookingId === b.id) ? (
                          <span
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-[#16A34A] text-xs font-semibold"
                            data-testid={`reviewed-badge-${b.referenceCode}`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Reviewed
                          </span>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            leftIcon={<Star className="h-3.5 w-3.5" />}
                            onClick={() => setReviewTarget(b)}
                          >
                            Write Review
                          </Button>
                        ))}
                      {isCustomerBookingReschedulable(b) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          leftIcon={<CalendarClock className="h-3.5 w-3.5" />}
                          onClick={() => setRescheduleTarget(b)}
                        >
                          Reschedule Booking
                        </Button>
                      )}
                      {isCustomerBookingExtendable(b) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          leftIcon={<CalendarPlus className="h-3.5 w-3.5" />}
                          onClick={() => setExtendTarget(b)}
                        >
                          Extend Rental
                        </Button>
                      )}
                      {isCustomerBookingCancellable(b) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          leftIcon={<XCircle className="h-3.5 w-3.5" />}
                          onClick={() => setCancelTarget(b)}
                        >
                          Cancel Booking
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}

          <Pagination
            page={currentPage}
            totalPages={totalPages}
            totalItems={filteredBookings.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Booking Details Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Booking Details • ${selected.referenceCode}` : ''}
        subtitle={selected ? `${selected.vehicleName} (${selected.vehicleRegistration})` : undefined}
        size="lg"
      >
        {selected && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-col sm:flex-row gap-4 items-start">
              <img
                src={getVehicleImage(selected)}
                alt={selected.vehicleName}
                className="w-full sm:w-44 h-28 object-cover rounded-xl bg-slate-100 dark:bg-slate-800"
              />
              <div className="flex-1 space-y-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-slate-500">Booking Status:</span>
                  <StatusBadge status={selected.status} />
                  <span className="text-slate-500 ml-2">
                    {selected.status === 'CANCELLED' ? 'Refund Status:' : 'Payment Status:'}
                  </span>
                  <StatusBadge status={selected.paymentStatus} />
                </div>
                <p className="text-slate-600 dark:text-slate-300">
                  Pickup OTP: <strong className="font-mono">{selected.otpCode}</strong> • Created:{' '}
                  <strong>{formatDateTime(selected.createdAt)}</strong>
                </p>
                <p className="text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>
                    {selected.pickupLocation} → {selected.returnLocation}
                  </span>
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  Schedule: <strong>{formatDateTime(selected.pickupDate)}</strong> →{' '}
                  <strong>{formatDateTime(selected.returnDate)}</strong> ({getBookingDurationLabel(selected)})
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  Insurance: <strong>{getInsurancePlanLabel(selected)}</strong> • Add-ons:{' '}
                  <strong>{formatSelectedAddons(selected)}</strong>
                </p>
                {selected.status === 'CANCELLED' && (selected.cancellationReason || selected.cancelledAt) && (
                  <p className="text-[#DC2626] font-medium">
                    Cancellation Reason: {selected.cancellationReason || 'Cancelled'}
                    {selected.cancelledAt ? ` • On ${formatDateTime(selected.cancelledAt)}` : ''}
                    {selected.refundAmount !== undefined ? ` • Refund: ${formatINR(selected.refundAmount)}` : ''}
                  </p>
                )}
              </div>
            </div>

            <BookingPriceSummary
              title="Payment & Cost Breakdown"
              booking={selected}
              durationType={selected.durationType}
              insurancePlan={selected.insurancePlan}
              selectedAddonIds={selected.addons}
              addonQuantities={selected.addonQuantities}
              additionalDriver={selected.additionalDriver}
              couponCode={selected.couponCode}
            />

            {selected.rescheduleHistory && selected.rescheduleHistory.length > 0 && (
              <div data-testid="reschedule-history-section">
                <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">
                  Rescheduling History ({selected.rescheduleHistory.length})
                </h3>
                <div className="space-y-2">
                  {selected.rescheduleHistory.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-xs space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusBadge status={item.status} />
                        <span className="text-slate-400">{formatDateTime(item.requestedAt)}</span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-200">
                        Requested: <strong>{formatDateTime(item.requestedPickupDate)}</strong> →{' '}
                        <strong>{formatDateTime(item.requestedReturnDate)}</strong>
                      </p>
                      <p className="text-slate-500">
                        Reason: {item.reason} • Original: {formatINR(item.originalTotalAmount)} → Revised:{' '}
                        <strong>{formatINR(item.revisedTotalAmount)}</strong>
                      </p>
                      {item.resolutionNote && (
                        <p className="text-slate-500 italic">{item.resolutionNote}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selected.extensionHistory && selected.extensionHistory.length > 0 && (
              <div data-testid="extension-history-section">
                <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">
                  Rental Extension History ({selected.extensionHistory.length})
                </h3>
                <div className="space-y-2">
                  {selected.extensionHistory.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-xs space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusBadge status={item.status} />
                        <span className="text-slate-400">{formatDateTime(item.requestedAt)}</span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-200">
                        Extended To: <strong>{formatDateTime(item.requestedReturnDate)}</strong> (+{item.additionalDurationLabel})
                      </p>
                      <p className="text-slate-500">
                        Reason: {item.reason} • Additional: +{formatINR(item.additionalAmount)} • Revised Total:{' '}
                        <strong>{formatINR(item.revisedTotalAmount)}</strong>
                      </p>
                      {item.resolutionNote && (
                        <p className="text-slate-500 italic">{item.resolutionNote}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h3 className="text-xs font-bold uppercase text-slate-500 mb-3">Booking Status Timeline</h3>
              <BookingTimeline booking={selected} events={selected.timeline} />
            </div>

            <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Activity className="h-3.5 w-3.5" />}
                onClick={() => {
                  const id = selected.id;
                  setSelected(null);
                  setTrackBookingId(id);
                }}
              >
                Track Booking
              </Button>
              {isCustomerBookingReschedulable(selected) && (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<CalendarClock className="h-3.5 w-3.5" />}
                  onClick={() => setRescheduleTarget(selected)}
                >
                  Reschedule Booking
                </Button>
              )}
              {isCustomerBookingCancellable(selected) && (
                <Button
                  variant="danger"
                  size="sm"
                  leftIcon={<XCircle className="h-3.5 w-3.5" />}
                  onClick={() => setCancelTarget(selected)}
                >
                  Cancel Booking
                </Button>
              )}
              {isCustomerBookingExtendable(selected) && (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<CalendarPlus className="h-3.5 w-3.5" />}
                  onClick={() => setExtendTarget(selected)}
                >
                  Extend Rental
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Download className="h-3.5 w-3.5" />}
                onClick={() => handleDownloadSummary(selected)}
              >
                Download Booking Summary
              </Button>
              <Button variant="outline" size="sm" onClick={() => setInvoiceBooking(selected)}>
                Preview Invoice
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Download className="h-3.5 w-3.5" />}
                onClick={async () => {
                  const res = await invoiceService.generateInvoice(selected.id, customerId);
                  if (!res.ok || !res.invoice) {
                    toast.error(res.error || 'Unable to download invoice.');
                    return;
                  }
                  const filename = downloadInvoicePdf(res.invoice);
                  toast.success(`Downloaded ${filename}`);
                }}
              >
                Download Invoice
              </Button>
              {selected.status === 'COMPLETED' && !reviews.some((r) => r.bookingId === selected.id) && (
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Star className="h-3.5 w-3.5" />}
                  onClick={() => {
                    const target = selected;
                    setSelected(null);
                    setReviewTarget(target);
                  }}
                >
                  Write Review
                </Button>
              )}
              <Button
                size="sm"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={() => {
                  const target = selected;
                  setSelected(null);
                  handleBookAgainClick(target);
                }}
              >
                Book Again
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Book Again Validation Modal (Fresh Availability & Pricing) */}
      <Modal
        open={Boolean(rebookState)}
        onClose={() => setRebookState(null)}
        title={`Book Again • ${rebookState?.sourceBooking.vehicleName || ''}`}
        subtitle="Fresh availability check and live INR pricing validation"
        size="md"
        footer={
          rebookState && (
            <>
              <Button variant="outline" onClick={() => setRebookState(null)}>
                Cancel
              </Button>
              <Button
                disabled={
                  rebookState.checking ||
                  !rebookState.vehicle ||
                  !rebookState.availability?.available ||
                  !rebookState.quote?.validDates
                }
                onClick={() => {
                  if (!rebookState.vehicle) return;
                  const targetUrl = `/customer/book?vehicleId=${rebookState.vehicle.id}&pickup=${encodeURIComponent(
                    rebookState.pickup
                  )}&return=${encodeURIComponent(rebookState.returnDate)}`;
                  setRebookState(null);
                  navigate(targetUrl);
                }}
              >
                Proceed to Booking
              </Button>
            </>
          )
        }
      >
        {rebookState && (
          <div className="space-y-4 text-xs" data-testid="book-again-modal">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="rebook-pickup" className="block font-semibold uppercase text-slate-500 mb-1">
                  New Pickup Date & Time
                </label>
                <input
                  id="rebook-pickup"
                  type="datetime-local"
                  value={rebookState.pickup}
                  onChange={(e) =>
                    void runBookAgainValidation(
                      rebookState.sourceBooking,
                      rebookState.vehicle,
                      e.target.value,
                      rebookState.returnDate
                    )
                  }
                  className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="rebook-return" className="block font-semibold uppercase text-slate-500 mb-1">
                  New Return Date & Time
                </label>
                <input
                  id="rebook-return"
                  type="datetime-local"
                  value={rebookState.returnDate}
                  onChange={(e) =>
                    void runBookAgainValidation(
                      rebookState.sourceBooking,
                      rebookState.vehicle,
                      rebookState.pickup,
                      e.target.value
                    )
                  }
                  className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                />
              </div>
            </div>

            {rebookState.checking ? (
              <p className="text-slate-500 font-medium">Checking live availability and current INR rates...</p>
            ) : rebookState.availability?.available ? (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[#16A34A] flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Vehicle is available for your selected dates.</span>
              </div>
            ) : (
              <div
                className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-[#DC2626] flex items-center gap-2 font-semibold"
                role="alert"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{rebookState.availability?.reason || rebookState.error || 'Dates unavailable.'}</span>
              </div>
            )}

            {rebookState.quote && rebookState.quote.validDates && (
              <BookingPriceSummary
                title="Fresh INR Price Quote"
                quote={rebookState.quote}
                durationType={rebookState.sourceBooking.durationType}
                insurancePlan={rebookState.sourceBooking.insurancePlan}
                selectedAddonIds={rebookState.sourceBooking.addons}
                addonQuantities={rebookState.sourceBooking.addonQuantities}
                additionalDriver={rebookState.sourceBooking.additionalDriver}
              />
            )}
          </div>
        )}
      </Modal>

      <BookingTrackingModal
        bookingId={trackBookingId}
        viewer={{ customerId, role: currentUser?.role || 'CUSTOMER' }}
        onClose={() => setTrackBookingId(null)}
      />

      <BookingRescheduleModal
        booking={rescheduleTarget}
        vehicle={rescheduleTarget ? vehicles.find((v) => v.id === rescheduleTarget.vehicleId) || null : null}
        onClose={() => setRescheduleTarget(null)}
        onSubmitReschedule={async (target, newPickupDate, newReturnDate, reason) => {
          const res = await bookingService.requestReschedule({
            bookingId: target.id,
            customerId,
            actor: currentUser?.name || 'Customer',
            newPickupDate,
            newReturnDate,
            reason,
          });
          if (!res.ok) {
            const msg = res.error || 'Unable to submit rescheduling request.';
            toast.error(msg);
            throw new Error(msg);
          }
          toast.success(`Reschedule request submitted for ${target.referenceCode} (Status: PENDING).`);
          setRescheduleTarget(null);
          setSelected(null);
          setReloadTick((t) => t + 1);
        }}
      />

      <BookingCancellationModal
        booking={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onConfirmCancel={async (target, reason, remarks) => {
          const res = await bookingService.cancelBooking({
            bookingId: target.id,
            customerId,
            actor: currentUser?.name || 'Customer',
            reason,
            remarks,
          });
          if (!res.ok) {
            const msg = res.error || 'Unable to cancel booking.';
            toast.error(msg);
            throw new Error(msg);
          }
          toast.success(
            `Booking ${target.referenceCode} cancelled.${
              res.booking?.refundAmount !== undefined
                ? ` Estimated refund: ${formatINR(res.booking.refundAmount)}.`
                : ''
            }`
          );
          setCancelTarget(null);
          setSelected(null);
          setReloadTick((t) => t + 1);
        }}
      />

      <BookingExtensionModal
        booking={extendTarget}
        vehicle={extendTarget ? vehicles.find((v) => v.id === extendTarget.vehicleId) || null : null}
        onClose={() => setExtendTarget(null)}
        onSubmitExtension={async (target, newReturnIso, reason) => {
          const res = await bookingService.requestExtension({
            bookingId: target.id,
            customerId,
            actor: currentUser?.name || 'Customer',
            newReturnDate: newReturnIso,
            reason,
          });
          if (!res.ok) {
            const msg = res.error || 'Unable to submit extension request.';
            toast.error(msg);
            throw new Error(msg);
          }
          toast.success(`Rental extension requested for ${target.referenceCode} (Status: PENDING).`);
          setExtendTarget(null);
          setSelected(null);
          setReloadTick((t) => t + 1);
        }}
      />

      <VehicleReviewModal
        open={Boolean(reviewTarget)}
        mode="create"
        vehicleName={reviewTarget?.vehicleName || ''}
        bookingRef={reviewTarget?.referenceCode}
        onClose={() => setReviewTarget(null)}
        onSubmit={async (values) => {
          if (!reviewTarget) return;
          const res = await reviewService.submitReview({
            bookingId: reviewTarget.id,
            customerId,
            customerName: currentUser?.name || reviewTarget.customerName,
            rating: values.rating,
            categoryRatings: values.categoryRatings,
            title: values.title,
            comment: values.comment,
          });
          if (!res.ok) {
            const msg = res.error || 'Unable to submit review.';
            toast.error(msg);
            throw new Error(msg);
          }
          toast.success('Thank you! Your verified rental review is now live.');
          setReviewTarget(null);
        }}
      />

      <InvoicePreviewModal
        open={Boolean(invoiceBooking)}
        onClose={() => setInvoiceBooking(null)}
        booking={invoiceBooking || undefined}
      />
    </div>
  );
};
