import { Dart, replay } from './replay';
import { summarize } from './summary';

const d = (m: 1 | 2 | 3, v: number): Dart => ({ m, v });

describe('summarize', () => {
  it('should count a cancelled volley as three darts and no point', () => {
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
      average: 300 / 7,
      bestVisit: 60,
      bestFinish: 40,
    });
  });

  it('when the player has not thrown should have no average', () => {
    const state = replay({ start: 40, out: 'double', legs: 1, sets: 1 }, 2, [d(2, 20)]);
    expect(summarize(state, 1)).toEqual({
      sets: 0,
      legs: 0,
      average: null,
      bestVisit: 0,
      bestFinish: null,
    });
  });
});
