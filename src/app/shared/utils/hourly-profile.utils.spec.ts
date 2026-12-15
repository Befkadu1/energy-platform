import { PLANT_LOAD_SHAPE, simulateHourlyProfile } from './hourly-profile.utils';

describe('simulateHourlyProfile', () => {
  it('returns 24 hours that add up exactly to the daily total', () => {
    for (const total of [0, 1, 23, 333_333, 412_987.6]) {
      const hours = simulateHourlyProfile(total, PLANT_LOAD_SHAPE, `seed-${total}`);
      expect(hours.length).toBe(24);
      expect(hours.reduce((a, h) => a + h.kwh, 0)).toBe(Math.round(total));
      expect(hours.every((h) => h.kwh >= 0 && Number.isInteger(h.kwh))).toBe(true);
    }
  });

  it('is deterministic for the same seed', () => {
    expect(simulateHourlyProfile(1000, PLANT_LOAD_SHAPE, 'a')).toEqual(simulateHourlyProfile(1000, PLANT_LOAD_SHAPE, 'a'));
  });
});
