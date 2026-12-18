import React, { useEffect, useMemo, useState } from 'react';
import {
  addDays,
  addMonths,
  differenceInHours,
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  isBefore,
  isValid,
  parseISO,
  startOfDay,
  startOfMonth,
  subMonths,
} from 'date-fns';
import { Calendar, ChevronLeft, ChevronRight, Clock, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import {
  availabilityService,
  type AvailabilityCheckResult,
  type UnavailablePeriod,
} from '../../services/availabilityService';
import { useMockRepository } from '../../mocks/mockRepository';
import type { Vehicle } from '../../types/domain';
import { calculateBookingPrice } from '../../utils/bookingCalculator';
import { cn, formatINR } from '../../utils/formatters';
import { Button } from '../ui/Button';

export interface VehicleAvailabilityCalendarProps {
  vehicle: Vehicle;
  onContinueBooking: (pickupDate: string, returnDate: string) => void;
}

type DayStatus = 'PAST' | 'BOOKED' | 'BLOCKED' | 'MAINTENANCE' | 'AVAILABLE';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatDateTimeInput(date: Date, time = '09:00'): string {
  return `${format(date, 'yyyy-MM-dd')}T${time}`;
}

function getTimePart(dateTimeStr: string, fallback = '09:00'): string {
  const match = dateTimeStr.match(/T(\d{2}:\d{2})/);
  return match ? match[1] : fallback;
}

function formatDurationLabel(pickupIso: string, returnIso: string): string {
  const start = parseISO(pickupIso);
  const end = parseISO(returnIso);
  if (!isValid(start) || !isValid(end)) return '';
  const totalHours = differenceInHours(end, start);
  if (totalHours <= 0) return '';
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days === 0) return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  if (hours === 0) return `${days} ${days === 1 ? 'day' : 'days'} (${totalHours} hrs)`;
  return `${days} ${days === 1 ? 'day' : 'days'}, ${hours} ${hours === 1 ? 'hr' : 'hrs'}`;
}

function getDayStatus(
  day: Date,
  todayStart: Date,
  periods: UnavailablePeriod[],
  vehicleStatus: Vehicle['status']
): DayStatus {
  if (isBefore(day, todayStart)) return 'PAST';
  if (vehicleStatus === 'MAINTENANCE' || vehicleStatus === 'INACTIVE') return 'BLOCKED';

  const key = format(day, 'yyyy-MM-dd');
  const match = periods.find((p) => key >= p.startDate && key <= p.endDate);
  if (match) return match.type;
  return 'AVAILABLE';
}

export const VehicleAvailabilityCalendar: React.FC<VehicleAvailabilityCalendarProps> = ({
  vehicle,
  onContinueBooking,
}) => {
  const { bookings, maintenance } = useMockRepository();
  const todayStart = useMemo(() => startOfDay(new Date()), []);

  const defaultPickup = useMemo(() => formatDateTimeInput(addDays(todayStart, 2), '09:00'), [todayStart]);
  const defaultReturn = useMemo(() => formatDateTimeInput(addDays(todayStart, 4), '09:00'), [todayStart]);

  const [currentMonth, setCurrentMonth] = useState<Date>(() => startOfMonth(todayStart));
  const [pickupDate, setPickupDate] = useState<string>(defaultPickup);
  const [returnDate, setReturnDate] = useState<string>(defaultReturn);
  const [periods, setPeriods] = useState<UnavailablePeriod[]>([]);
  const [rangeError, setRangeError] = useState<string>('');
  const [availabilityResult, setAvailabilityResult] = useState<AvailabilityCheckResult>({
    available: true,
  });
  const [checkingAvailability, setCheckingAvailability] = useState(false);

  const monthKey = format(currentMonth, 'yyyy-MM');

  // Load booked / blocked / maintenance periods for calendar month
  useEffect(() => {
    let active = true;
    availabilityService
      .getVehicleCalendar(vehicle.id, monthKey)
      .then((data) => {
        if (active) setPeriods(data.periods);
      })
      .catch(() => {
        if (active) setPeriods([]);
      });
    return () => {
      active = false;
    };
  }, [vehicle.id, monthKey, bookings, maintenance]);

  // Date & time validation
  const dateValidation = useMemo(() => {
    if (!pickupDate || !returnDate) {
      return { valid: false, message: 'Select pickup and return dates on the calendar or inputs above.' };
    }
    const start = parseISO(pickupDate);
    const end = parseISO(returnDate);
    if (!isValid(start) || !isValid(end)) {
      return { valid: false, message: 'Please provide valid pickup and return dates.' };
    }
    if (isBefore(start, todayStart)) {
      return { valid: false, message: 'Pickup date cannot be in the past.' };
    }
    if (end.getTime() <= start.getTime()) {
      return { valid: false, message: 'Return date & time must be after pickup date & time.' };
    }
    if (differenceInHours(end, start) < 2) {
      return { valid: false, message: 'Minimum rental duration is 2 hours.' };
    }
    return { valid: true, message: '' };
  }, [pickupDate, returnDate, todayStart]);

  // Check backend / mock availability whenever dates change
  useEffect(() => {
    if (!dateValidation.valid) {
      setAvailabilityResult({ available: false, reason: dateValidation.message });
      return;
    }

    let active = true;
    setCheckingAvailability(true);
    availabilityService
      .checkAvailability(vehicle.id, pickupDate, returnDate)
      .then((res) => {
        if (active) setAvailabilityResult(res);
      })
      .catch((err) => {
        if (active) {
          setAvailabilityResult({
            available: false,
            reason: err instanceof Error ? err.message : 'Unable to verify availability.',
          });
        }
      })
      .finally(() => {
        if (active) setCheckingAvailability(false);
      });

    return () => {
      active = false;
    };
  }, [vehicle.id, pickupDate, returnDate, dateValidation, bookings, maintenance]);

  const monthDays = useMemo(() => {
    const start = startOfMonth(currentMonth);
    const end = endOfMonth(currentMonth);
    return eachDayOfInterval({ start, end });
  }, [currentMonth]);

  const leadingEmptyDays = getDay(startOfMonth(currentMonth));
  const pickupDayKey = pickupDate ? pickupDate.slice(0, 10) : '';
  const returnDayKey = returnDate ? returnDate.slice(0, 10) : '';

  const rangeContainsUnavailable = (startKey: string, endKey: string): boolean => {
    const start = parseISO(startKey);
    const end = parseISO(endKey);
    if (!isValid(start) || !isValid(end)) return false;
    const days = eachDayOfInterval({ start, end });
    return days.some((d) => getDayStatus(d, todayStart, periods, vehicle.status) !== 'AVAILABLE');
  };

  const handleDayClick = (day: Date) => {
    const status = getDayStatus(day, todayStart, periods, vehicle.status);
    if (status !== 'AVAILABLE') {
      toast.error('Selected date is unavailable for booking.');
      return;
    }

    setRangeError('');
    const clickedKey = format(day, 'yyyy-MM-dd');

    // Start a fresh selection if none selected or both already selected or clicked before pickup
    if (!pickupDayKey || (pickupDayKey && returnDayKey) || clickedKey < pickupDayKey) {
      const pTime = getTimePart(pickupDate, '09:00');
      setPickupDate(`${clickedKey}T${pTime}`);
      setReturnDate('');
      return;
    }

    // Complete range selection
    if (rangeContainsUnavailable(pickupDayKey, clickedKey)) {
      const msg = 'Selected rental period overlaps an unavailable or maintenance date.';
      setRangeError(msg);
      toast.error(msg);
      return;
    }

    const rTime = clickedKey === pickupDayKey ? '18:00' : getTimePart(returnDate, '09:00');
    setReturnDate(`${clickedKey}T${rTime}`);
  };

  const handleClearSelection = () => {
    setPickupDate('');
    setReturnDate('');
    setRangeError('');
  };

  const quote = useMemo(
    () =>
      calculateBookingPrice({
        vehicle,
        pickupDate,
        returnDate,
        durationType: 'DAILY',
        selectedAddonIds: [],
        insurancePlan: 'STANDARD',
      }),
    [vehicle, pickupDate, returnDate]
  );

  const durationLabel = useMemo(
    () => (dateValidation.valid ? formatDurationLabel(pickupDate, returnDate) : ''),
    [dateValidation.valid, pickupDate, returnDate]
  );

  const isBookable =
    vehicle.status === 'AVAILABLE' &&
    dateValidation.valid &&
    availabilityResult.available &&
    !rangeError &&
    quote.validDates;

  const minDateTimeInput = format(todayStart, "yyyy-MM-dd'T'00:00");

  return (
    <div className="space-y-4" data-testid="vehicle-availability-calendar">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
          <Calendar className="h-4 w-4 text-[#2563EB]" /> Availability Calendar
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setCurrentMonth((prev) => subMonths(prev, 1))}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-xs font-bold text-slate-900 dark:text-white min-w-[110px] text-center">
            {format(currentMonth, 'MMMM yyyy')}
          </span>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setCurrentMonth((prev) => addMonths(prev, 1))}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase text-slate-400">
          {WEEKDAYS.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: leadingEmptyDays }).map((_, i) => (
            <span key={`empty-${i}`} className="h-9" />
          ))}
          {monthDays.map((day) => {
            const key = format(day, 'yyyy-MM-dd');
            const status = getDayStatus(day, todayStart, periods, vehicle.status);
            const isStart = pickupDayKey === key;
            const isEnd = returnDayKey === key;
            const isInRange = Boolean(
              pickupDayKey && returnDayKey && key > pickupDayKey && key < returnDayKey
            );
            const isDisabled = status !== 'AVAILABLE';

            return (
              <button
                key={key}
                type="button"
                disabled={isDisabled}
                aria-label={`${format(day, 'MMMM d, yyyy')} - ${status.toLowerCase()}`}
                aria-pressed={isStart || isEnd || isInRange}
                onClick={() => handleDayClick(day)}
                className={cn(
                  'h-9 rounded-lg text-xs font-semibold transition-colors flex flex-col items-center justify-center relative',
                  isStart || isEnd
                    ? 'bg-[#2563EB] text-white shadow-sm'
                    : isInRange
                      ? 'bg-blue-100 dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-300'
                      : status === 'AVAILABLE'
                        ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border hover:border-[#2563EB]'
                        : status === 'BOOKED'
                          ? 'bg-amber-100/80 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 cursor-not-allowed line-through'
                          : status === 'BLOCKED' || status === 'MAINTENANCE'
                            ? 'bg-red-100/80 dark:bg-red-950/40 text-red-700 dark:text-red-300 cursor-not-allowed line-through'
                            : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                )}
              >
                {format(day, 'd')}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-[10px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-white border border-slate-300 dark:bg-slate-900 dark:border-slate-700" />
            Available
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-200 dark:bg-amber-900" />
            Booked
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-red-200 dark:bg-red-900" />
            Blocked / Maintenance
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#2563EB]" />
            Selected
          </span>
        </div>
      </div>

      {/* Date/Time Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="details-pickup" className="text-[11px] font-semibold text-slate-500">
            Pickup Date & Time
          </label>
          <input
            id="details-pickup"
            type="datetime-local"
            min={minDateTimeInput}
            value={pickupDate}
            onChange={(e) => {
              setRangeError('');
              setPickupDate(e.target.value);
            }}
            className="w-full h-9 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
          />
        </div>
        <div>
          <label htmlFor="details-return" className="text-[11px] font-semibold text-slate-500">
            Return Date & Time
          </label>
          <input
            id="details-return"
            type="datetime-local"
            min={pickupDate || minDateTimeInput}
            value={returnDate}
            onChange={(e) => {
              setRangeError('');
              setReturnDate(e.target.value);
            }}
            className="w-full h-9 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
          />
        </div>
      </div>

      {/* Availability Status */}
      <div
        role="status"
        data-testid="availability-status-banner"
        className={cn(
          'p-2.5 rounded-xl text-xs font-semibold',
          isBookable
            ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
            : 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300'
        )}
      >
        {rangeError
          ? rangeError
          : !dateValidation.valid
            ? dateValidation.message
            : checkingAvailability
              ? 'Checking availability...'
              : vehicle.status !== 'AVAILABLE'
                ? `Currently ${vehicle.status.replace(/_/g, ' ').toLowerCase()}`
                : availabilityResult.available
                  ? 'Available for selected rental period'
                  : availabilityResult.reason || `Unavailable (${availabilityResult.conflictRef})`}
      </div>

      {/* Duration & Estimated Charges */}
      {dateValidation.valid && quote.validDates && (
        <div className="space-y-2 text-xs border-t border-slate-200 dark:border-slate-800 pt-4">
          <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#2563EB]" /> Total Rental Duration
            </span>
            <span className="font-bold text-slate-900 dark:text-white" data-testid="rental-duration-summary">
              {durationLabel}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Rental ({quote.billableDays} {quote.billableDays === 1 ? 'day' : 'days'})</span>
            <span className="font-semibold tabular-nums">{formatINR(quote.baseAmount)}</span>
          </div>
          {quote.weekendSurcharge > 0 && (
            <div className="flex justify-between">
              <span>Weekend Surcharge</span>
              <span className="font-semibold tabular-nums">{formatINR(quote.weekendSurcharge)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Standard Shield Insurance</span>
            <span className="font-semibold tabular-nums">{formatINR(quote.insuranceAmount)}</span>
          </div>
          <div className="flex justify-between">
            <span>GST (18%)</span>
            <span className="font-semibold tabular-nums">{formatINR(quote.taxAmount)}</span>
          </div>
          <div className="flex justify-between text-base font-extrabold pt-2 border-t border-slate-200 dark:border-slate-800">
            <span>Estimated Total</span>
            <span className="text-[#2563EB] tabular-nums" data-testid="estimated-total-inr">
              {formatINR(quote.totalPayable)}
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Production availability and final INR charges are revalidated server-side before booking confirmation.
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <Button
          type="button"
          variant="outline"
          size="lg"
          leftIcon={<RotateCcw className="h-4 w-4" />}
          onClick={handleClearSelection}
          disabled={!pickupDate && !returnDate}
          className="sm:w-auto"
        >
          Clear Selection
        </Button>
        <Button
          type="button"
          size="lg"
          className="flex-1"
          disabled={!isBookable}
          onClick={() => onContinueBooking(pickupDate, returnDate)}
        >
          Continue Booking
        </Button>
      </div>
    </div>
  );
};
