import { groupByMonth, movingAverage, percentChange, safeRatio } from './aggregate.utils';

describe('aggregate utils', () => {
  it('groups by calendar month', () => {
    const buckets = groupByMonth([{ date: '2018-01-31' }, { date: '2018-02-01' }, { date: '2018-02-02' }]);
    expect(buckets.map((b) => [b.key, b.items.length])).toEqual([
      ['2018-01', 1],
      ['2018-02', 2],
    ]);
  });

  it('computes a trailing moving average', () => {
    expect(movingAverage([2, 4, 6, 8], 2)).toEqual([2, 3, 5, 7]);
  });

  it('avoids division by zero', () => {
    expect(safeRatio(10, 0)).toBeNull();
    expect(percentChange(10, 0)).toBeNull();
    expect(safeRatio(10, 4)).toBe(2.5);
  });
});
