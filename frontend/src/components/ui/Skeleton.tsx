import React from 'react';
import { cn } from '../../utils/formatters';

export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800', className)} />
);

export const ProgressBar: React.FC<{ value: number; max?: number; color?: 'blue' | 'green' | 'amber' | 'red'; label?: string }> = ({
  value,
  max = 100,
  color = 'blue',
  label,
}) => {
  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  const colorMap = {
    blue: 'bg-[#2563EB]',
    green: 'bg-[#16A34A]',
    amber: 'bg-[#F59E0B]',
    red: 'bg-[#DC2626]',
  };
  return (
    <div className="w-full space-y-1">
      {label && (
        <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
          <span>{label}</span>
          <span className="font-semibold tabular-nums">{pct}%</span>
        </div>
      )}
      <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div className={cn('h-full rounded-full transition-all duration-300', colorMap[color])} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};
