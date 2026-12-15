import { DateRange } from '../../models/tenant.model';

const DAY_MS = 86_400_000;

/** Parse an ISO date (yyyy-mm-dd) as a UTC date to avoid time-zone drift. */
export function parseIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Convert a local Date (e.g. from a date picker) to ISO without shifting the day. */
export function localDateToIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Convert an ISO date to a local Date (for date pickers). */
export function isoToLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, days: number): string {
  return toIso(new Date(parseIso(iso).getTime() + days * DAY_MS));
}

export function daysBetweenInclusive(range: DateRange): number {
  return Math.round((parseIso(range.end).getTime() - parseIso(range.start).getTime()) / DAY_MS) + 1;
}

export function startOfMonth(iso: string): string {
  return iso.slice(0, 8) + '01';
}

export function endOfMonth(iso: string): string {
  const d = parseIso(iso);
  return toIso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)));
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function clampRange(range: DateRange, bounds: DateRange): DateRange {
  const start = range.start < bounds.start ? bounds.start : range.start > bounds.end ? bounds.end : range.start;
  const end = range.end > bounds.end ? bounds.end : range.end < bounds.start ? bounds.start : range.end;
  return start <= end ? { start, end } : { start: end, end: start };
}

export function inRange(iso: string, range: DateRange): boolean {
  return iso >= range.start && iso <= range.end;
}

/** The equal-length period immediately before the given range. */
export function previousPeriod(range: DateRange): DateRange {
  const len = daysBetweenInclusive(range);
  return { start: addDays(range.start, -len), end: addDays(range.start, -1) };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "30 Jun 2018" */
export function formatDay(iso: string): string {
  const d = parseIso(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** "Sat, 30 Jun 2018" */
export function formatDayLong(iso: string): string {
  return `${WEEKDAYS[parseIso(iso).getUTCDay()]}, ${formatDay(iso)}`;
}

/** "30 Jun" */
export function formatDayShort(iso: string): string {
  const d = parseIso(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** "Jun 2018" from "2018-06" or a full ISO date. */
export function formatMonth(isoOrKey: string): string {
  const [y, m] = isoOrKey.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/** "Jun '18" */
export function formatMonthShort(isoOrKey: string): string {
  const [y, m] = isoOrKey.split('-').map(Number);
  return `${MONTHS[m - 1]} '${String(y).slice(2)}`;
}

export function formatRange(range: DateRange): string {
  if (range.start === range.end) {
    return formatDay(range.start);
  }
  return `${formatDay(range.start)} – ${formatDay(range.end)}`;
}
