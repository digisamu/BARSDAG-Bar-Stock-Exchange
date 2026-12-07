/**
 * Numbers and clock times follow the browser's language (4,50 or 4.50). Day and month names are always English,
 * like the rest of the interface, so a date never reads half in one language and half in another.
 */
const WORDS = 'en-GB';

/** "$4.50" for a one-character symbol, "4.50 AZN" for a code, "4.50" without a currency. */
export function money(value: number, currency: string): string {
  const amount = value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (!currency) return amount;
  return [...currency].length === 1 ? currency + amount : `${amount} ${currency}`;
}

/** Plain price without the currency, for charts and dense tables. */
export function price(value: number): string {
  return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** "+4.2%", "−1.5%", "0.0%" (with a real minus sign). */
export function percent(value: number): string {
  const text = Math.abs(value).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
  if (value > 0) return '+' + text;
  if (value < 0) return '−' + text;
  return text;
}

export type Direction = 'up' | 'down' | 'flat';

export function direction(change: number): Direction {
  if (change > 0) return 'up';
  if (change < 0) return 'down';
  return 'flat';
}

export const ARROWS: Record<Direction, string> = { up: '▲', down: '▼', flat: '◆' };

export function clock(time: number | Date, withSeconds = false): string {
  return new Date(time).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' } : {}),
  });
}

/** Server times are local wall-clock times without a zone, e.g. "2026-12-05T22:31:04". */
export function localTime(iso: string): string {
  return clock(new Date(iso));
}

/** "6 Dec, 01:03" */
export function localDateTime(iso: string): string {
  const date = new Date(iso);
  return `${date.toLocaleDateString(WORDS, { day: 'numeric', month: 'short' })}, ${clock(date)}`;
}

/** "Saturday 5 December" for a yyyy-mm-dd day. */
export function longDay(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(WORDS, { weekday: 'long', day: 'numeric', month: 'long' });
}

export function count(value: number): string {
  return value.toLocaleString();
}

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024).toLocaleString()} KB`;
  return `${(bytes / 1024 / 1024).toLocaleString(undefined, { maximumFractionDigits: 1 })} MB`;
}

/** A date as yyyy-mm-dd in local time, for date inputs and the API. */
export function isoDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayIso(): string {
  return isoDay(new Date());
}

/** The yyyy-mm-dd day `days` before or after another one. */
export function shiftDay(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  return isoDay(date);
}
