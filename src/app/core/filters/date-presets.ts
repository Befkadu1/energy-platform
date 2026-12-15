import { DateRange } from '../../models/tenant.model';
import { addDays, clampRange, endOfMonth, formatMonth, startOfMonth } from '../../shared/utils/date.utils';

export type RangePreset = 'latest-day' | 'latest-week' | 'latest-month' | 'previous-month' | 'full-period' | 'custom';

export interface PresetOption {
  id: RangePreset;
  label: string;
}

/**
 * Resolve a preset against the reference date (the latest day with data).
 * Relative presets never use the computer clock, so historical demo data is
 * not presented as "today".
 */
export function resolvePreset(
  preset: RangePreset,
  referenceDate: string,
  coverage: DateRange,
  custom?: DateRange,
): DateRange {
  let range: DateRange;
  switch (preset) {
    case 'latest-day':
      range = { start: referenceDate, end: referenceDate };
      break;
    case 'latest-week':
      range = { start: addDays(referenceDate, -6), end: referenceDate };
      break;
    case 'latest-month':
      range = { start: startOfMonth(referenceDate), end: referenceDate };
      break;
    case 'previous-month': {
      const lastOfPrev = addDays(startOfMonth(referenceDate), -1);
      range = { start: startOfMonth(lastOfPrev), end: endOfMonth(lastOfPrev) };
      break;
    }
    case 'full-period':
      range = { ...coverage };
      break;
    case 'custom':
      range = custom ?? { start: startOfMonth(referenceDate), end: referenceDate };
      break;
  }
  return clampRange(range, coverage);
}

export function presetOptions(referenceDate: string): PresetOption[] {
  const lastOfPrev = addDays(startOfMonth(referenceDate), -1);
  return [
    { id: 'latest-day', label: 'Latest day' },
    { id: 'latest-week', label: 'Latest 7 days' },
    { id: 'latest-month', label: `Latest month (${formatMonth(referenceDate)})` },
    { id: 'previous-month', label: `Previous month (${formatMonth(lastOfPrev)})` },
    { id: 'full-period', label: 'Full data period' },
    { id: 'custom', label: 'Custom range…' },
  ];
}
