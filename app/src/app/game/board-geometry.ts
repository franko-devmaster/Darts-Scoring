import { Dart } from './replay';

/** Cible dans un repère centré sur zéro. Anneaux élargis pour le doigt, couronne des chiffres réduite. */
export const BOARD_ORDER = [
  20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5,
] as const;

export const BOARD_RADII = {
  bull: 34,
  outerBull: 74,
  tripleInner: 140,
  tripleOuter: 192,
  doubleInner: 248,
  doubleOuter: 300,
  edge: 332,
} as const;

export const SECTOR_ANGLE = (2 * Math.PI) / BOARD_ORDER.length;

export interface Point {
  x: number;
  y: number;
}

/** Point à la distance `radius`, l'angle partant du haut dans le sens horaire. */
export function polar(radius: number, angle: number): Point {
  return { x: radius * Math.sin(angle), y: -radius * Math.cos(angle) };
}

/** Tracé SVG d'une portion d'anneau pour le secteur d'indice `index`. */
export function wedgePath(index: number, inner: number, outer: number): string {
  const from = (index - 0.5) * SECTOR_ANGLE;
  const to = (index + 0.5) * SECTOR_ANGLE;
  const at = (radius: number, angle: number) => {
    const { x, y } = polar(radius, angle);
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  };
  return (
    `M${at(inner, from)}A${inner} ${inner} 0 0 1 ${at(inner, to)}` +
    `L${at(outer, to)}A${outer} ${outer} 0 0 0 ${at(outer, from)}Z`
  );
}

export type RingName = 'inner' | 'triple' | 'outer' | 'double';

export const RINGS: Record<RingName, { inner: number; outer: number; m: 1 | 2 | 3 }> = {
  inner: { inner: BOARD_RADII.outerBull, outer: BOARD_RADII.tripleInner, m: 1 },
  triple: { inner: BOARD_RADII.tripleInner, outer: BOARD_RADII.tripleOuter, m: 3 },
  outer: { inner: BOARD_RADII.tripleOuter, outer: BOARD_RADII.doubleInner, m: 1 },
  double: { inner: BOARD_RADII.doubleInner, outer: BOARD_RADII.doubleOuter, m: 2 },
};

export interface Zone {
  dart: Dart;
  /** Tracé à mettre en évidence, vide pour un loupé. */
  path: string;
}

const disc = (radius: number): string =>
  `M${-radius} 0A${radius} ${radius} 0 1 1 ${radius} 0A${radius} ${radius} 0 1 1 ${-radius} 0Z`;

/** Zone touchée au point donné, dans le repère de la cible. */
export function zoneAt({ x, y }: Point): Zone {
  const radius = Math.hypot(x, y);
  const at = { x: Math.round(x), y: Math.round(y) };
  if (radius <= BOARD_RADII.bull)
    return { dart: { m: 1, v: 50, ...at }, path: disc(BOARD_RADII.bull) };
  if (radius <= BOARD_RADII.outerBull) {
    return {
      dart: { m: 1, v: 25, ...at },
      path: disc(BOARD_RADII.outerBull) + disc(BOARD_RADII.bull),
    };
  }
  const ring = Object.values(RINGS).find(({ outer }) => radius <= outer);
  if (!ring) return { dart: { m: 1, v: 0, ...at }, path: '' };

  const angle = Math.atan2(x, -y) + 2 * Math.PI;
  const index = Math.round(angle / SECTOR_ANGLE) % BOARD_ORDER.length;
  return {
    dart: { m: ring.m, v: BOARD_ORDER[index], ...at },
    path: wedgePath(index, ring.inner, ring.outer),
  };
}
