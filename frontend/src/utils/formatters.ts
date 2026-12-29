import { format, parseISO, isValid } from 'date-fns';

export function formatINR(amount: number, compact = false): string {
  if (compact && Math.abs(amount) >= 100000) {
    const lakhs = amount / 100000;
    return `₹${lakhs.toFixed(lakhs >= 10 ? 1 : 2)}L`;
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatNumberIN(value: number): string {
  return new Intl.NumberFormat('en-IN').format(value);
}

export function formatDate(dateStr: string, pattern = 'dd MMM yyyy'): string {
  if (!dateStr) return '—';
  const parsed = parseISO(dateStr);
  if (isValid(parsed)) {
    return format(parsed, pattern);
  }
  const fallback = new Date(dateStr);
  return isValid(fallback) ? format(fallback, pattern) : dateStr;
}

export function formatDateTime(dateStr: string): string {
  return formatDate(dateStr, 'dd MMM yyyy, hh:mm a');
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
