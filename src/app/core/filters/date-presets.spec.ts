import { resolvePreset } from './date-presets';

const coverage = { start: '2017-07-01', end: '2018-06-30' };
const ref = '2018-06-30';

describe('resolvePreset', () => {
  it('anchors relative presets on the reference date, not the clock', () => {
    expect(resolvePreset('latest-day', ref, coverage)).toEqual({ start: ref, end: ref });
    expect(resolvePreset('latest-week', ref, coverage)).toEqual({ start: '2018-06-24', end: ref });
    expect(resolvePreset('latest-month', ref, coverage)).toEqual({ start: '2018-06-01', end: ref });
    expect(resolvePreset('previous-month', ref, coverage)).toEqual({ start: '2018-05-01', end: '2018-05-31' });
    expect(resolvePreset('full-period', ref, coverage)).toEqual(coverage);
  });

  it('clamps custom ranges to the available data', () => {
    expect(resolvePreset('custom', ref, coverage, { start: '2017-01-01', end: '2019-01-01' })).toEqual(coverage);
  });

  it('handles a reference date at the start of a month', () => {
    expect(resolvePreset('previous-month', '2018-03-01', coverage)).toEqual({ start: '2018-02-01', end: '2018-02-28' });
  });
});
