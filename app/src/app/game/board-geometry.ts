/** Cible dans un repère de 700 unités centré sur zéro. Anneaux élargis pour le doigt. */
export const BOARD_ORDER = [
  20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5,
] as const;

export const BOARD_RADII = {
  bull: 34,
  outerBull: 74,
  tripleInner: 128,
  tripleOuter: 180,
  doubleInner: 248,
  doubleOuter: 300,
  edge: 349,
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
