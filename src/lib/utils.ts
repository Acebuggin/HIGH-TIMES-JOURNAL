import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { formatInTimeZone } from 'date-fns-tz';
import { format, parseISO } from 'date-fns';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function money(value: number | null | undefined, options: { sign?: boolean; compact?: boolean; currency?: string } = {}): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const { sign = false, compact = false, currency = 'USD' } = options;
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: compact && abs >= 10000 ? 0 : 2,
    maximumFractionDigits: compact && abs >= 10000 ? 0 : 2,
    notation: compact && abs >= 100000 ? 'compact' : 'standard',
  }).format(abs);
  if (value < 0) return `-${formatted}`;
  return sign ? `+${formatted}` : formatted;
}

export function signedMoney(value: number | null | undefined, currency = 'USD'): string {
  return money(value, { sign: true, currency });
}

export function pct(value: number | null | undefined, digits = 0): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(digits)}%`;
}

export function number(value: number | null | undefined, digits = 2): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(value);
}

export function compactNumber(value: number): string {
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

export function formatDate(iso: string | Date, timezone: string, pattern = 'MMM d, yyyy'): string {
  try {
    return formatInTimeZone(typeof iso === 'string' ? new Date(iso) : iso, timezone, pattern);
  } catch {
    return '—';
  }
}

export function formatTime(iso: string | Date, timezone: string, pattern = 'h:mm a'): string {
  return formatDate(iso, timezone, pattern);
}

export function formatDateTime(iso: string, timezone: string): string {
  return `${formatDate(iso, timezone, 'MMM d, yyyy')} · ${formatTime(iso, timezone)}`;
}

export function shortDate(iso: string, timezone: string): string {
  return formatDate(iso, timezone, 'MMM d');
}

export function weekdayShort(dateKey: string): string {
  return format(parseISO(`${dateKey}T12:00:00`), 'EEE');
}

export function todayKey(timezone: string): string {
  return formatInTimeZone(new Date(), timezone, 'yyyy-MM-dd');
}

export function toDateKey(iso: string, timezone: string): string {
  return formatInTimeZone(new Date(iso), timezone, 'yyyy-MM-dd');
}

export function toZonedInput(iso: string, timezone: string): string {
  return formatInTimeZone(new Date(iso), timezone, "yyyy-MM-dd'T'HH:mm");
}

export function bytes(value: number): string {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

export function friendlyError(error: unknown): string {
  if (!(error instanceof Error)) return 'Something went wrong.';
  return error.message
    .replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
    .replace(/^Error: /, '');
}

export function percentChange(current: number, previous: number): number | null {
  if (!previous) return null;
  return (current - previous) / Math.abs(previous);
}

export function downloadBlob(content: BlobPart, filename: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
