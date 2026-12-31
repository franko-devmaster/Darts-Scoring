import { PlayerResult, playerStats } from './stats';

/** Durée en jours, aujourd'hui compris en plus. */
export const PERIOD_DAYS = { week: 7, month: 30, quarter: 91, year: 365, all: Infinity } as const;
export type Period = keyof typeof PERIOD_DAYS;

export type DatedResult = PlayerResult & { date: string };

export interface TrendPoint {
  /** Minuit, heure locale, en millisecondes. */
  day: number;
  average: number;
}

const midnight = (date: Date, daysBefore = 0): number =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysBefore).getTime();

export function withinPeriod<T extends { date: string }>(
  results: readonly T[],
  period: Period,
  now: Date,
): T[] {
  if (period === 'all') return [...results];
  const from = midnight(now, PERIOD_DAYS[period]);
  return results.filter(({ date }) => Date.parse(date) >= from);
}

/** Moyenne par volée de chaque jour de jeu, du plus ancien au plus récent. */
export function dailyAverages(results: readonly DatedResult[]): TrendPoint[] {
  const days = new Map<number, DatedResult[]>();
  for (const result of results) {
    const day = midnight(new Date(result.date));
    days.set(day, [...(days.get(day) ?? []), result]);
  }
  return [...days]
    .sort(([a], [b]) => a - b)
    .flatMap(([day, played]) => {
      const { average } = playerStats(played);
      return average === null ? [] : [{ day, average }];
    });
}
