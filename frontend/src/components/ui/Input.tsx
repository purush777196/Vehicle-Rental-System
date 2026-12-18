import React from 'react';
import { cn } from '../../utils/formatters';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftAddon?: React.ReactNode;
  rightAddon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, leftAddon, rightAddon, className, id, ...rest }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
    return (
      <div className="space-y-1.5 w-full">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftAddon && <span className="absolute left-3 text-slate-400 pointer-events-none">{leftAddon}</span>}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={Boolean(error)}
            className={cn(
              'w-full h-10 rounded-xl border bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 transition-colors',
              error
                ? 'border-[#DC2626] focus:ring-[#DC2626]'
                : 'border-slate-300 dark:border-slate-700 focus:border-[#2563EB]',
              leftAddon ? 'pl-9' : 'px-3.5',
              rightAddon ? 'pr-10' : 'pr-3.5',
              className
            )}
            {...rest}
          />
          {rightAddon && <span className="absolute right-3">{rightAddon}</span>}
        </div>
        {error && <p className="text-xs text-[#DC2626] font-medium" role="alert">{error}</p>}
        {!error && hint && <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
