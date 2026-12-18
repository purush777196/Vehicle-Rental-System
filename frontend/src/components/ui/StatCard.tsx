import React from 'react';
import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { cn } from '../../utils/formatters';

export interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: string;
  trendPositive?: boolean;
  icon: React.ReactNode;
  accentColor?: 'blue' | 'amber' | 'green' | 'red' | 'slate';
}

const ACCENT_MAP: Record<NonNullable<StatCardProps['accentColor']>, string> = {
  blue: 'bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-400',
  amber: 'bg-amber-50 text-[#D97706] dark:bg-amber-950/60 dark:text-amber-400',
  green: 'bg-emerald-50 text-[#16A34A] dark:bg-emerald-950/60 dark:text-emerald-400',
  red: 'bg-red-50 text-[#DC2626] dark:bg-red-950/60 dark:text-red-400',
  slate: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  trend,
  trendPositive = true,
  icon,
  accentColor = 'blue',
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 shadow-card hover:shadow-elevated transition-shadow"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 truncate">
            {title}
          </p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums tracking-tight">
            {value}
          </p>
        </div>
        <div className={cn('p-2.5 rounded-xl shrink-0', ACCENT_MAP[accentColor])}>{icon}</div>
      </div>
      {(subtitle || trend) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          {subtitle && <span className="text-slate-500 dark:text-slate-400 truncate">{subtitle}</span>}
          {trend && (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 font-semibold shrink-0',
                trendPositive ? 'text-[#16A34A]' : 'text-[#DC2626]'
              )}
            >
              {trendPositive ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
              {trend}
            </span>
          )}
        </div>
      )}
    </motion.div>
  );
};
