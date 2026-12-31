import { Dart, replay } from './replay';
import { summarize } from './summary';

const d = (m: 1 | 2 | 3, v: number): Dart => ({ m, v });

describe('summarize', () => {
  it('should count the darts of a cancelled volley, but not in the average', () => {
    const state = replay({ start: 100, out: 'double', legs: 1, sets: 1 }, 1, [
      d(3, 20),
      d(3, 20), // volée annulée
      d(1, 20),
      d(1, 20),
      d(1, 20),
      d(2, 20),
    ]);
    expect(summarize(state, 0)).toEqual({
      sets: 1,
      legs: 1,
      darts: 7,
      average: 300 / 4,
      bestVisit: 60,
      bestFinish: 40,
    });
  });

  it('during a volley should count its darts for the active player only', () => {
    const state = replay({ start: 501, out: 'double', legs: 1, sets: 1 }, 2, [
      ...[d(3, 20), d(3, 20), d(3, 20)],
      ...[d(1, 20), d(1, 20), d(1, 20)],
      d(1, 20),
    ]);
    expect(summarize(state, 0)).toMatchObject({ darts: 4, average: 150 });
    expect(summarize(state, 1)).toMatchObject({ darts: 3, average: 60 });
  });

  it('should cover every leg of the game', () => {
    const state = replay({ start: 40, out: 'double', legs: 2, sets: 1 }, 1, [d(2, 20), d(1, 20)]);
    expect(summarize(state, 0)).toMatchObject({ legs: 1, darts: 2, average: 90 });
  });

  it('when the player has not thrown should have no average', () => {
    const state = replay({ start: 40, out: 'double', legs: 1, sets: 1 }, 2, [d(2, 20)]);
    expect(summarize(state, 1)).toEqual({
      sets: 0,
      legs: 0,
      darts: 0,
      average: null,
      bestVisit: 0,
      bestFinish: null,
    });
  });
});
