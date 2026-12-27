import { dartLabel } from './replay';
import {
  BOARD_ORDER,
  BOARD_RADII,
  polar,
  RINGS,
  SECTOR_ANGLE,
  wedgePath,
  zoneAt,
} from './board-geometry';

describe('board-geometry', () => {
  it('BOARD_ORDER should contain each number from 1 to 20 once', () => {
    expect([...BOARD_ORDER].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 20 }, (_, i) => i + 1),
    );
  });

  it('BOARD_RADII should grow from the centre to the edge', () => {
    const radii = Object.values(BOARD_RADII);
    expect(radii).toEqual([...radii].sort((a, b) => a - b));
  });

  it('polar when angle is zero should point to the top', () => {
    const point = polar(100, 0);
    expect(point.x).toBeCloseTo(0);
    expect(point.y).toBeCloseTo(-100);
  });

  it('polar when a quarter turn should point to the 6, on the right', () => {
    const point = polar(100, BOARD_ORDER.indexOf(6) * SECTOR_ANGLE);
    expect(point.x).toBeCloseTo(100);
    expect(point.y).toBeCloseTo(0);
  });

  it('wedgePath should start on the inner radius, half a sector before the centre line', () => {
    const start = polar(128, -SECTOR_ANGLE / 2);
    expect(wedgePath(0, 128, 180)).toMatch(
      new RegExp(`^M${start.x.toFixed(2)} ${start.y.toFixed(2)}A128 128 .*Z$`),
    );
  });
});

describe('zoneAt', () => {
  const label = (radius: number, angle = 0) => dartLabel(zoneAt(polar(radius, angle)).dart);

  it.each([
    [0, '50'],
    [33, '50'],
    [35, '25'],
    [73, '25'],
    [75, '20'],
    [139, '20'],
    [141, 'T20'],
    [191, 'T20'],
    [193, '20'],
    [247, '20'],
    [249, 'D20'],
    [299, 'D20'],
    [301, 'Loupé'],
  ])('when at %i above the centre should be %s', (radius, expected) => {
    expect(label(radius)).toBe(expected);
  });

  it('should find every sector at its centre and near both edges', () => {
    BOARD_ORDER.forEach((value, index) => {
      for (const offset of [-0.49, 0, 0.49]) {
        expect(zoneAt(polar(150, (index + offset) * SECTOR_ANGLE)).dart).toMatchObject({
          m: 3,
          v: value,
        });
      }
    });
  });

  it('should highlight the touched segment, and nothing for a miss', () => {
    expect(zoneAt(polar(270, 0)).path).toBe(wedgePath(0, RINGS.double.inner, RINGS.double.outer));
    expect(zoneAt(polar(320, 0)).path).toBe('');
  });
});
