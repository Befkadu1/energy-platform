import { DateRange } from '../../models/tenant.model';
import { addDays, clampRange, daysBetweenInclusive, formatDay, formatDayShort } from './date.utils';
import { groupByWeek, safeRatio, sumBy } from './aggregate.utils';

/**
 * Charts need context: a single selected day is shown inside a window of at
 * least `minDays` days ending on the selection (selection highlighted).
 */
export function contextWindow(range: DateRange, coverage: DateRange, minDays = 14): DateRange {
  if (daysBetweenInclusive(range) >= minDays) {
    return range;
  }
  const window = clampRange({ start: addDays(range.end, -(minDays - 1)), end: range.end }, coverage);
  if (daysBetweenInclusive(window) < minDays) {
    return clampRange({ start: window.start, end: addDays(window.start, minDays - 1) }, coverage);
  }
  return window;
}

/** Category labels for a daily axis – include the year for long windows. */
export function dayLabels(dates: string[]): string[] {
  return dates.length > 92 ? dates.map(formatDay) : dates.map(formatDayShort);
}

/** Highlight indexes of `range` inside the window dates (null when the whole window is selected). */
export function highlightIndexes(dates: string[], range: DateRange): { from: number; to: number } | null {
  const from = dates.findIndex((d) => d >= range.start);
  let to = -1;
  dates.forEach((d, i) => {
    if (d <= range.end) to = i;
  });
  if (from < 0 || to < 0 || (from === 0 && to === dates.length - 1)) {
    return null;
  }
  return { from, to };
}

/**
 * Intensity series (numerator / denominator). Daily windows use a trailing
 * 7-day rolling ratio (computed on all data so the first days have history);
 * windows longer than 92 days are aggregated weekly. Both avoid spikes from
 * single stop/start days.
 */
export function intensitySeries<T extends { date: string }>(
  all: T[],
  window: DateRange,
  numerator: (p: T) => number,
  denominator: (p: T) => number,
  rollingDays = 7,
): { labels: string[]; values: (number | null)[]; basis: string } {
  const inWindow = all.filter((p) => p.date >= window.start && p.date <= window.end);
  if (inWindow.length > 92) {
    const weeks = groupByWeek(inWindow);
    return {
      labels: weeks.map((w) => `Wk of ${formatDay(w.key)}`),
      values: weeks.map((w) => round1(safeRatio(sumBy(w.items, numerator), sumBy(w.items, denominator)))),
      basis: 'Weekly',
    };
  }
  const values: (number | null)[] = [];
  all.forEach((p, i) => {
    if (p.date < window.start || p.date > window.end) return;
    const slice = all.slice(Math.max(0, i - rollingDays + 1), i + 1);
    values.push(round1(safeRatio(sumBy(slice, numerator), sumBy(slice, denominator))));
  });
  return { labels: dayLabels(inWindow.map((p) => p.date)), values, basis: `${rollingDays}-day rolling` };
}

function round1(v: number | null): number | null {
  return v === null ? null : Math.round(v * 10) / 10;
}
