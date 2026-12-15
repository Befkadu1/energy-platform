import { monthKey } from './date.utils';

export function sum(values: readonly number[]): number {
  let total = 0;
  for (const v of values) {
    total += v;
  }
  return total;
}

export function sumBy<T>(items: readonly T[], pick: (item: T) => number): number {
  let total = 0;
  for (const item of items) {
    total += pick(item);
  }
  return total;
}

/** Ratio that returns null instead of Infinity / NaN. */
export function safeRatio(numerator: number, denominator: number): number | null {
  return denominator > 0 ? numerator / denominator : null;
}

export interface Bucket<T> {
  key: string;
  items: T[];
}

/** Group dated items into calendar months, preserving order. */
export function groupByMonth<T extends { date: string }>(items: readonly T[]): Bucket<T>[] {
  return groupBy(items, (i) => monthKey(i.date));
}

/** Group into consecutive 7-day buckets starting at the first item. */
export function groupByWeek<T extends { date: string }>(items: readonly T[]): Bucket<T>[] {
  const buckets: Bucket<T>[] = [];
  items.forEach((item, index) => {
    if (index % 7 === 0) {
      buckets.push({ key: item.date, items: [] });
    }
    buckets[buckets.length - 1].items.push(item);
  });
  return buckets;
}

export function groupBy<T>(items: readonly T[], keyOf: (item: T) => string): Bucket<T>[] {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const list = map.get(key);
    if (list) {
      list.push(item);
    } else {
      map.set(key, [item]);
    }
  }
  return [...map.entries()].map(([key, list]) => ({ key, items: list }));
}

/** Trailing moving average; positions with fewer than `window` points use what is available. */
export function movingAverage(values: readonly number[], window: number): number[] {
  const out: number[] = [];
  let running = 0;
  values.forEach((v, i) => {
    running += v;
    if (i >= window) {
      running -= values[i - window];
    }
    out.push(running / Math.min(i + 1, window));
  });
  return out;
}

/** Percent change from previous to current (null when previous is 0). */
export function percentChange(current: number, previous: number): number | null {
  return previous !== 0 ? (current - previous) / previous : null;
}
