import { Dart } from './replay';
import { DatedResult, dailyAverages, withinPeriod } from './trend';

const darts = (...values: number[]): Dart[] => values.map((v) => ({ m: 1, v }));
const played = (date: Date, ...values: number[]): DatedResult => ({
  date: date.toISOString(),
  start: 501,
  out: 'single',
  solo: false,
  won: false,
  sets: 0,
  legs: [darts(...values)],
});

describe('withinPeriod', () => {
  const now = new Date(2026, 11, 31, 15);
  const results = [
    new Date(2026, 11, 24, 0, 5),
    new Date(2026, 11, 23, 23, 55),
    new Date(2026, 11, 1),
    new Date(2026, 9, 1),
    new Date(2026, 0, 1),
    new Date(2025, 0, 1),
  ].map((date) => ({ date: date.toISOString() }));

  it.each([
    ['week', 1],
    ['month', 3],
    ['quarter', 4],
    ['year', 5],
    ['all', 6],
  ] as const)('when the period is %s should keep the %i latest results', (period, count) => {
    expect(withinPeriod(results, period, now)).toEqual(results.slice(0, count));
  });
});

describe('dailyAverages', () => {
  it('should merge the games of a local day and sort the days', () => {
    const late = played(new Date(2026, 11, 30, 23, 30), 20, 20, 20);
    const early = played(new Date(2026, 11, 30, 0, 30), 10, 10, 10);
    const before = played(new Date(2026, 11, 27, 12), 5, 5, 5);
    expect(dailyAverages([late, before, early])).toEqual([
      { day: new Date(2026, 11, 27).getTime(), average: 15 },
      { day: new Date(2026, 11, 30).getTime(), average: 45 },
    ]);
  });

  it('when every volley of the day is cancelled should have no point', () => {
    const bust = { ...played(new Date(2026, 11, 30), 20), start: 10 };
    expect(dailyAverages([bust])).toEqual([]);
  });
});
