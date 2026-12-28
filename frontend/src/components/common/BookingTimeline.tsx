import React from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CircleDot,
  Clock,
  Slash,
  XCircle,
} from 'lucide-react';
import type { Booking, BookingStatusEvent } from '../../types/domain';
import {
  buildBookingLifecycleStages,
  computeBookingCountdowns,
  type LifecycleStageState,
} from '../../utils/bookingTimeline';
import { formatDateTime, formatINR } from '../../utils/formatters';
import { StatusBadge } from '../ui/StatusBadge';

export interface BookingTimelineProps {
  events: BookingStatusEvent[];
  booking?: Booking;
}

function getStageMarker(state: LifecycleStageState) {
  if (state === 'completed') {
    return {
      icon: <CheckCircle2 className="h-3.5 w-3.5" />,
      badgeClass: 'bg-emerald-100 text-[#16A34A] dark:bg-emerald-900/50',
      label: 'Completed',
    };
  }
  if (state === 'current') {
    return {
      icon: <CircleDot className="h-3.5 w-3.5" />,
      badgeClass: 'bg-[#2563EB] text-white',
      label: 'Current',
    };
  }
  if (state === 'terminated') {
    return {
      icon: <XCircle className="h-3.5 w-3.5" />,
      badgeClass: 'bg-red-100 text-[#DC2626] dark:bg-red-900/50',
      label: 'Terminated',
    };
  }
  if (state === 'skipped') {
    return {
      icon: <Slash className="h-3 w-3" />,
      badgeClass: 'bg-slate-100 text-slate-400 dark:bg-slate-800',
      label: 'Not Reached',
    };
  }
  return {
    icon: <Clock className="h-3 w-3" />,
    badgeClass: 'bg-slate-100 text-slate-400 dark:bg-slate-800',
    label: 'Upcoming',
  };
}

export const BookingTimeline: React.FC<BookingTimelineProps> = ({ events, booking }) => {
  if (!booking) {
    if (!events || events.length === 0) {
      return (
        <p className="text-xs text-slate-500" data-testid="timeline-empty-events">
          No booking status events recorded yet.
        </p>
      );
    }

    return (
      <ol className="relative border-l border-slate-200 dark:border-slate-700 ml-3 space-y-4">
        {events.map((ev, index) => {
          const isLast = index === events.length - 1;
          return (
            <li key={`${ev.status}-${index}`} className="ml-5">
              <span
                className={`absolute -left-2.5 flex h-5 w-5 items-center justify-center rounded-full ${
                  isLast ? 'bg-[#2563EB] text-white' : 'bg-emerald-100 text-[#16A34A] dark:bg-emerald-900/50'
                }`}
              >
                {isLast ? <Clock className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={ev.status} />
                <span className="text-xs text-slate-400">{formatDateTime(ev.timestamp)}</span>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-200 mt-1">{ev.note}</p>
              <p className="text-xs text-slate-500">By: {ev.actor}</p>
            </li>
          );
        })}
      </ol>
    );
  }

  const stages = buildBookingLifecycleStages(booking, events);
  const countdowns = computeBookingCountdowns(booking);
  const reschedules = booking.rescheduleHistory || (booking.rescheduleRequest ? [booking.rescheduleRequest] : []);
  const extensions = booking.extensionHistory || (booking.extensionRequest ? [booking.extensionRequest] : []);

  return (
    <div className="space-y-5" data-testid="booking-lifecycle-timeline">
      {/* Countdowns & Overdue Alert */}
      {(countdowns.pickupLabel || countdowns.returnLabel || countdowns.isOverdue) && (
        <div className="space-y-2">
          {countdowns.isOverdue && countdowns.overdueLabel && (
            <div
              role="alert"
              data-testid="booking-overdue-alert"
              className="p-3 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-[#DC2626] flex items-center gap-2 text-xs font-bold"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Overdue Rental Alert: {countdowns.overdueLabel}. Please coordinate vehicle return immediately to avoid additional late fees.
              </span>
            </div>
          )}
          {(countdowns.pickupLabel || countdowns.returnLabel) && (
            <div
              data-testid="booking-countdown-banner"
              className="p-3 rounded-xl border border-blue-100 dark:border-blue-900/50 bg-blue-50/70 dark:bg-blue-950/30 text-slate-700 dark:text-slate-200 flex flex-wrap items-center gap-2 text-xs font-semibold"
            >
              <CalendarClock className="h-4 w-4 text-[#2563EB] shrink-0" />
              <span>{countdowns.pickupLabel || countdowns.returnLabel}</span>
            </div>
          )}
        </div>
      )}

      {/* Vertical Lifecycle Stages */}
      <div>
        <h4 className="text-xs font-bold uppercase text-slate-500 mb-3">Rental Lifecycle Timeline</h4>
        <ol className="relative border-l border-slate-200 dark:border-slate-700 ml-3 space-y-4">
          {stages.map((stage) => {
            const marker = getStageMarker(stage.state);
            return (
              <li
                key={stage.key}
                data-testid={`lifecycle-stage-${stage.key}`}
                data-stage-state={stage.state}
                className="ml-5"
              >
                <span
                  className={`absolute -left-2.5 flex h-5 w-5 items-center justify-center rounded-full ${marker.badgeClass}`}
                >
                  {marker.icon}
                </span>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-sm font-bold ${
                        stage.state === 'upcoming' || stage.state === 'skipped'
                          ? 'text-slate-400 dark:text-slate-500'
                          : stage.state === 'terminated'
                            ? 'text-[#DC2626]'
                            : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {stage.label}
                    </span>
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {marker.label}
                    </span>
                  </div>
                  {stage.timestamp && (
                    <span className="text-xs text-slate-400" data-testid={`stage-ts-${stage.key}`}>
                      {formatDateTime(stage.timestamp)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{stage.description}</p>
                {stage.actor && (
                  <p className="text-[11px] text-slate-400">Actor: {stage.actor}</p>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {/* Rescheduling & Extension Updates */}
      {(reschedules.length > 0 || extensions.length > 0) && (
        <div className="space-y-2.5" data-testid="timeline-change-requests">
          <h4 className="text-xs font-bold uppercase text-slate-500">
            Rescheduling & Extension Updates
          </h4>
          {reschedules.map((req) => (
            <div
              key={req.id}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-xs space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-800 dark:text-slate-100">Reschedule Request</span>
                <StatusBadge status={req.status} />
              </div>
              <p className="text-slate-600 dark:text-slate-300">
                {formatDateTime(req.requestedPickupDate)} → {formatDateTime(req.requestedReturnDate)} • Reason: {req.reason}
              </p>
              <p className="text-slate-400">
                Requested: {formatDateTime(req.requestedAt)}
                {req.resolvedAt ? ` • Resolved: ${formatDateTime(req.resolvedAt)}` : ''}
              </p>
            </div>
          ))}
          {extensions.map((ext) => (
            <div
              key={ext.id}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-xs space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  Rental Extension (+{ext.additionalDurationLabel})
                </span>
                <StatusBadge status={ext.status} />
              </div>
              <p className="text-slate-600 dark:text-slate-300">
                Extend to {formatDateTime(ext.requestedReturnDate)} (+{formatINR(ext.additionalAmount)}) • Reason: {ext.reason}
              </p>
              <p className="text-slate-400">
                Requested: {formatDateTime(ext.requestedAt)}
                {ext.resolvedAt ? ` • Resolved: ${formatDateTime(ext.resolvedAt)}` : ''}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Raw Status History */}
      <div className="space-y-2" data-testid="booking-status-history">
        <h4 className="text-xs font-bold uppercase text-slate-500">Status History ({events.length})</h4>
        {events.length === 0 ? (
          <p className="text-xs text-slate-500">No historical events recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {events.map((ev, index) => (
              <div
                key={`${ev.status}-${ev.timestamp}-${index}`}
                className="p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={ev.status} />
                    <span className="font-medium text-slate-800 dark:text-slate-200">{ev.note}</span>
                  </div>
                  <p className="text-[11px] text-slate-400">By: {ev.actor}</p>
                </div>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {formatDateTime(ev.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
