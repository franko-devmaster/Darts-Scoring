import { Checkout, Dart, dartPoints, isDouble } from './replay';

/** Doubles préférés pour finir : ceux qui laissent un autre double si on touche le simple. */
const FAVOURITE_DOUBLES = [20, 16, 8, 12, 18, 10, 4, 14, 6, 2, 19, 17, 15, 13, 11, 9, 7, 5, 3, 1];

interface Option {
  dart: Dart;
  points: number;
  /** Difficulté relative, pour départager des sorties aussi longues. */
  cost: number;
}

const TARGETS: Option[] = [
  ...FAVOURITE_DOUBLES.flatMap((v): Option[] => [
    { dart: { m: 1, v }, points: v, cost: 1 },
    { dart: { m: 3, v }, points: 3 * v, cost: v >= 17 ? 2 + (20 - v) * 0.3 : 4 + (20 - v) * 0.1 },
    { dart: { m: 2, v }, points: 2 * v, cost: 9 },
  ]),
  { dart: { m: 1, v: 25 }, points: 25, cost: 5 },
  { dart: { m: 1, v: 50 }, points: 50, cost: 5 },
];

interface Route {
  darts: Dart[];
  cost: number;
}

function finalCost({ dart, cost }: Option, out: Checkout): number {
  return out === 'double' && dart.m === 2 ? FAVOURITE_DOUBLES.indexOf(dart.v) * 0.3 : cost;
}

function better(a: Route | null, b: Route): Route {
  if (!a) return b;
  const shorter = b.darts.length - a.darts.length || b.cost - a.cost;
  return shorter < 0 ? b : a;
}

function search(remaining: number, dartsLeft: number, out: Checkout): Route | null {
  let best: Route | null = null;
  for (const option of TARGETS) {
    if (option.points === remaining && (out === 'single' || isDouble(option.dart))) {
      best = better(best, { darts: [option.dart], cost: finalCost(option, out) });
    }
  }
  if (best || dartsLeft < 2) return best;
  for (const { dart, cost } of TARGETS) {
    const rest = remaining - dartPoints(dart);
    if (rest < (out === 'double' ? 2 : 1)) continue;
    const next = search(rest, dartsLeft - 1, out);
    if (next) best = better(best, { darts: [dart, ...next.darts], cost: cost + next.cost });
  }
  return best;
}

/** Sortie conseillée avec les fléchettes restantes, vide si elle est impossible. */
export function suggestCheckout(remaining: number, dartsLeft: number, out: Checkout): Dart[] {
  if (remaining < 1 || dartsLeft < 1 || remaining > 60 * dartsLeft) return [];
  return search(remaining, dartsLeft, out)?.darts ?? [];
}
