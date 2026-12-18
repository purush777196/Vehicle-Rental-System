import React from 'react';
import { Star } from 'lucide-react';
import { cn } from '../../utils/formatters';

export const RatingStars: React.FC<{ rating: number; count?: number; interactive?: boolean; onSelect?: (r: number) => void }> = ({
  rating,
  count,
  interactive = false,
  onSelect,
}) => {
  return (
    <div className="inline-flex items-center gap-1.5">
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            disabled={!interactive}
            onClick={() => interactive && onSelect?.(star)}
            className={cn(interactive ? 'cursor-pointer hover:scale-110 transition-transform' : 'cursor-default')}
            aria-label={`${star} star`}
          >
            <Star
              className={cn(
                'h-4 w-4',
                star <= Math.round(rating) ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-slate-300 dark:text-slate-600'
              )}
            />
          </button>
        ))}
      </div>
      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">{rating.toFixed(1)}</span>
      {typeof count === 'number' && <span className="text-xs text-slate-400">({count})</span>}
    </div>
  );
};

export interface StepItem {
  label: string;
  description?: string;
}

export const Stepper: React.FC<{ steps: StepItem[]; currentStep: number }> = ({ steps, currentStep }) => {
  return (
    <ol className="flex flex-wrap items-center gap-3 w-full">
      {steps.map((step, idx) => {
        const done = idx < currentStep;
        const active = idx === currentStep;
        return (
          <li key={step.label} className="flex items-center gap-2.5 flex-1 min-w-[130px]">
            <span
              className={cn(
                'h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0',
                done
                  ? 'bg-[#16A34A] text-white'
                  : active
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
              )}
            >
              {idx + 1}
            </span>
            <div className="min-w-0">
              <p className={cn('text-xs font-bold truncate', active ? 'text-[#2563EB]' : 'text-slate-700 dark:text-slate-200')}>
                {step.label}
              </p>
              {step.description && <p className="text-[11px] text-slate-400 truncate">{step.description}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
};
