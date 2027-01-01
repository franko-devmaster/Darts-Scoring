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

  it('should leave a volley without any point out of the average, also while it is thrown', () => {
    const config = { start: 501, out: 'double', legs: 1, sets: 1 } as const;
    const thrown = [d(1, 20), d(1, 20), d(1, 20), d(1, 0), d(1, 0)];
    expect(summarize(replay(config, 1, thrown), 0)).toMatchObject({ darts: 5, average: 60 });
    expect(summarize(replay(config, 1, [...thrown, d(1, 0)]), 0)).toMatchObject({
      darts: 6,
      average: 60,
    });
    expect(summarize(replay(config, 1, [...thrown, d(1, 20)]), 0).average).toBe(40);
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
