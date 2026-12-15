import { HourlyPoint } from '../../models/energy.model';
import { hashString, seededRandom } from './random.utils';

/**
 * Distribute a daily total over 24 hours using a load shape plus seeded
 * variation. The returned values are integers that add up EXACTLY to the
 * (rounded) daily total. This is a SIMULATED profile – the source data is daily.
 *
 * @param dailyTotal total for the day (e.g. kWh)
 * @param shape 24 relative weights (any scale); defaults to a flat profile
 * @param seed key used to make the variation deterministic
 * @param variation relative random variation applied per hour (0..1)
 */
export function simulateHourlyProfile(
  dailyTotal: number,
  shape: readonly number[] = new Array(24).fill(1),
  seed = 'profile',
  variation = 0.06,
): HourlyPoint[] {
  if (shape.length !== 24) {
    throw new Error('Hourly shape must contain 24 weights');
  }
  const total = Math.max(0, Math.round(dailyTotal));
  const rand = seededRandom(hashString(seed));
  const weights = shape.map((w) => Math.max(0, w) * (1 + (rand() * 2 - 1) * variation));
  const weightSum = weights.reduce((a, b) => a + b, 0);
  if (total === 0 || weightSum === 0) {
    return weights.map((_, hour) => ({ hour, kwh: 0 }));
  }

  // Largest-remainder rounding keeps the sum exact.
  const raw = weights.map((w) => (w / weightSum) * total);
  const floors = raw.map(Math.floor);
  let remainder = total - floors.reduce((a, b) => a + b, 0);
  const order = raw
    .map((value, hour) => ({ hour, frac: value - Math.floor(value) }))
    .sort((a, b) => b.frac - a.frac);
  for (const { hour } of order) {
    if (remainder <= 0) break;
    floors[hour] += 1;
    remainder -= 1;
  }
  return floors.map((kwh, hour) => ({ hour, kwh }));
}

/**
 * Plant-level load shape: continuous processes (kiln) are flat, grinding
 * shifts load slightly away from the evening, packing follows day shifts.
 */
export const PLANT_LOAD_SHAPE: readonly number[] = [
  0.98, 0.98, 0.97, 0.97, 0.97, 0.98, 1.0, 1.03, 1.05, 1.06, 1.06, 1.05,
  1.03, 1.04, 1.05, 1.05, 1.03, 1.0, 0.95, 0.93, 0.94, 0.96, 0.97, 0.98,
];
