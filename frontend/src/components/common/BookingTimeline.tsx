import React from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import type { BookingStatusEvent } from '../../types/domain';
import { formatDateTime } from '../../utils/formatters';
import { StatusBadge } from '../ui/StatusBadge';

export const BookingTimeline: React.FC<{ events: BookingStatusEvent[] }> = ({ events }) => {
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
};
