import { Dart, GameConfig, GameState, isDouble, replay } from './replay';

/** Partie terminée, vue par un seul joueur. Les fléchettes suffisent : rien de dérivé n'est gardé. */
export interface PlayerResult {
  start: number;
  out: GameConfig['out'];
  solo: boolean;
  won: boolean;
  sets: number;
  /** Fléchettes du joueur, manche par manche. */
  legs: Dart[][];
}

export interface PlayerStats {
  games: number;
  gamesWon: number;
  setsWon: number;
  legsWon: number;
  /** Une volée sans point, annulée ou toute loupée, n'entre pas dans les moyennes. */
  average: number | null;
  firstNineAverage: number | null;
  /** Parts des fléchettes lancées, de 0 à 1. */
  triple20: number | null;
  double20: number | null;
  doubles: number | null;
  triples: number | null;
  missed: number | null;
  bestVisit: number | null;
  visits100: number;
  visits140: number;
  visits180: number;
  /** Doubles gagnants sur les fléchettes lancées avec un reste finissable en une, en sortie double. */
  checkoutRate: number | null;
  bestFinishes: FormatBest[];
  shortestLegs: FormatBest[];
}

/** Record pour un score de départ et un type de sortie. */
export interface FormatBest {
  start: number;
  out: GameConfig['out'];
  value: number;
}

export function playerResult(config: GameConfig, state: GameState, player: number): PlayerResult {
  const legs: Dart[][] = [];
  for (const visit of state.visits) {
    if (visit.player !== player) continue;
    (legs[visit.leg] ??= []).push(...visit.darts.map(({ m, v }) => ({ m, v })));
  }
  return {
    start: config.start,
    out: config.out,
    solo: state.remaining.length === 1,
    won: state.winner === player,
    sets: state.sets[player],
    // Une manche gagnée par un autre avant que le joueur ne lance ne laisse rien.
    legs: legs.filter((darts) => darts.length),
  };
}

const ratio = (part: number, whole: number): number | null => (whole ? part / whole : null);
const oneDartFinish = (remaining: number): boolean =>
  remaining === 50 || (remaining >= 2 && remaining <= 40 && remaining % 2 === 0);

function keepBest(
  records: FormatBest[],
  { start, out }: PlayerResult,
  value: number,
  best: (a: number, b: number) => number,
): void {
  const record = records.find((item) => item.start === start && item.out === out);
  if (record) record.value = best(record.value, value);
  else records.push({ start, out, value });
}

export function playerStats(results: readonly PlayerResult[]): PlayerStats {
  const shared = results.filter((result) => !result.solo);
  const thrown: Dart[] = [];
  const scores: number[] = [];
  const all = { points: 0, used: 0 };
  const firstNine = { points: 0, used: 0 };
  const bestFinishes: FormatBest[] = [];
  const shortestLegs: FormatBest[] = [];
  let legsWon = 0;
  let attempts = 0;
  let hits = 0;

  for (const result of results) {
    for (const darts of result.legs) {
      const leg = replay({ start: result.start, out: result.out, legs: 1, sets: 1 }, 1, darts);
      let remaining = result.start;
      leg.visits.forEach((visit, index) => {
        thrown.push(...visit.darts);
        scores.push(visit.score);
        for (const total of !visit.score ? [] : index < 3 ? [all, firstNine] : [all]) {
          total.points += visit.score;
          total.used += visit.used;
        }
        let left = remaining;
        for (const dart of visit.darts) {
          if (result.out === 'double' && oneDartFinish(left)) attempts++;
          left -= dart.m * dart.v;
        }
        remaining -= visit.score;
      });
      for (const win of leg.wins) {
        if (!result.solo) legsWon++;
        if (result.out === 'double') hits++;
        keepBest(bestFinishes, result, win.finish, Math.max);
        keepBest(shortestLegs, result, win.darts, Math.min);
      }
    }
  }

  const share = (matches: (dart: Dart) => boolean) =>
    ratio(thrown.filter(matches).length, thrown.length);
  const atLeast = (points: number) => scores.filter((score) => score >= points).length;
  return {
    games: results.length,
    gamesWon: shared.filter((result) => result.won).length,
    setsWon: shared.reduce((sum, result) => sum + result.sets, 0),
    legsWon,
    average: ratio(3 * all.points, all.used),
    firstNineAverage: ratio(3 * firstNine.points, firstNine.used),
    triple20: share((dart) => dart.m === 3 && dart.v === 20),
    double20: share((dart) => dart.m === 2 && dart.v === 20),
    doubles: share(isDouble),
    triples: share((dart) => dart.m === 3),
    missed: share((dart) => dart.v === 0),
    bestVisit: scores.length ? Math.max(...scores) : null,
    visits100: atLeast(100),
    visits140: atLeast(140),
    visits180: atLeast(180),
    checkoutRate: ratio(hits, attempts),
    bestFinishes,
    shortestLegs,
  };
}
