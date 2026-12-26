import { suggestCheckout } from './checkout';
import { dartLabel, isDouble, dartsTotal } from './replay';

const labels = (...args: Parameters<typeof suggestCheckout>) =>
  suggestCheckout(...args)
    .map(dartLabel)
    .join(' ');

describe('suggestCheckout', () => {
  it.each([
    [170, 'T20 T20 50'],
    [167, 'T20 T19 50'],
    [141, 'T20 T19 D12'],
    [100, 'T20 D20'],
    [81, 'T19 D12'],
    [60, '20 D20'],
    [50, '50'],
    [40, 'D20'],
    [32, 'D16'],
    [3, '1 D1'],
    [2, 'D1'],
  ])('when %i is left with a double out should give the usual route', (remaining, expected) => {
    expect(labels(remaining, 3, 'double')).toBe(expected);
  });

  it('should be exact and end on a double for every finish up to 170, except the seven impossible ones', () => {
    const impossible: number[] = [];
    for (let remaining = 2; remaining <= 180; remaining++) {
      const route = suggestCheckout(remaining, 3, 'double');
      if (!route.length) {
        impossible.push(remaining);
        continue;
      }
      expect(dartsTotal(route)).toBe(remaining);
      expect(isDouble(route[route.length - 1])).toBe(true);
    }
    expect(impossible).toEqual([
      159, 162, 163, 165, 166, 168, 169, 171, 172, 173, 174, 175, 176, 177, 178, 179, 180,
    ]);
  });

  it('when too few darts are left should give nothing', () => {
    expect(labels(100, 1, 'double')).toBe('');
    expect(labels(100, 2, 'double')).toBe('T20 D20');
    expect(labels(501, 3, 'double')).toBe('');
  });

  it('when the out is single should prefer the simplest target', () => {
    expect(labels(20, 3, 'single')).toBe('20');
    expect(labels(57, 3, 'single')).toBe('T19');
    expect(labels(1, 3, 'single')).toBe('1');
    expect(labels(180, 3, 'single')).toBe('T20 T20 T20');
  });
});
