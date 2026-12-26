import { Dart, dartLabel, GameConfig, replay } from './replay';

const quick: GameConfig = { start: 501, out: 'double', legs: 1, sets: 1 };

/** « T20 D16 25 0 » en fléchettes. */
function darts(text: string): Dart[] {
  return text
    .split(' ')
    .filter(Boolean)
    .map((label) => {
      const m = label.startsWith('T') ? 3 : label.startsWith('D') ? 2 : 1;
      return { m, v: Number(label.replace(/[TD]/, '')) };
    });
}

const play = (config: Partial<GameConfig>, players: number, text: string) =>
  replay({ ...quick, ...config }, players, darts(text));

describe('replay', () => {
  it('when no dart is thrown should start with the first player', () => {
    const sut = play({}, 2, '');
    expect(sut.remaining).toEqual([501, 501]);
    expect(sut.turn).toBe(0);
    expect(sut.winner).toBeNull();
  });

  it('when a volley is under way should already deduct its darts', () => {
    const sut = play({}, 2, 'T20 20');
    expect(sut.remaining).toEqual([421, 501]);
    expect(sut.volley).toHaveLength(2);
    expect(sut.turn).toBe(0);
  });

  it('when three darts are thrown should pass to the next player', () => {
    const sut = play({}, 2, 'T20 T20 T20');
    expect(sut.remaining).toEqual([321, 501]);
    expect(sut.turn).toBe(1);
    expect(sut.visits[0]).toMatchObject({ player: 0, score: 180, bust: false, used: 3 });
  });

  it('when misses are thrown should count them as darts', () => {
    expect(play({}, 2, '0 0 0').turn).toBe(1);
  });

  it('when the last player has thrown should come back to the first', () => {
    expect(play({}, 3, '1 1 1 1 1 1 1 1 1').turn).toBe(0);
  });

  it.each([
    ['below zero', 'double', '20 T20'],
    ['one is left with a double out', 'double', '20 19'],
    ['zero is reached without a double', 'double', '20 20'],
    ['below zero with a single out', 'single', 'T20'],
  ] as const)('when %s should cancel the volley', (_, out, text) => {
    const sut = play({ start: 40, out }, 2, text);
    expect(sut.remaining).toEqual([40, 40]);
    expect(sut.turn).toBe(1);
    expect(sut.visits[0]).toMatchObject({ bust: true, score: 0, used: 3 });
    expect(sut.winner).toBeNull();
  });

  it('when a volley is cancelled should go back to its start, not to the leg start', () => {
    const sut = play({ start: 101 }, 1, '20 20 21 20 T20');
    expect(sut.remaining).toEqual([40]);
  });

  it.each([
    ['a double', 40, 'double', 'D20'],
    ['the 50', 50, 'double', '50'],
    ['a single with a single out', 20, 'single', '20'],
    ['a triple with a single out', 60, 'single', 'T20'],
  ] as const)('when zero is reached with %s should win at once', (_, start, out, text) => {
    const sut = play({ start, out }, 2, text);
    expect(sut.winner).toBe(0);
    expect(sut.visits[0].used).toBe(1);
  });

  it('when one is left with a single out should go on', () => {
    const sut = play({ start: 20, out: 'single' }, 2, '19');
    expect(sut.remaining[0]).toBe(1);
    expect(sut.turn).toBe(0);
  });

  it('when the 25 leaves zero with a double out should cancel the volley', () => {
    expect(play({ start: 25 }, 1, '25').visits[0].bust).toBe(true);
  });

  it('when a leg is won should record the finish and its darts', () => {
    const sut = play({ start: 301 }, 1, 'T20 T20 T20 T20 T19 2 D1');
    expect(sut.wins).toEqual([{ player: 0, finish: 2, darts: 7 }]);
  });

  it('when the game is won should ignore further darts', () => {
    expect(play({ start: 40 }, 2, 'D20 T20').visits).toHaveLength(1);
  });

  it('when a leg is won should let the next player start the next one', () => {
    const sut = play({ start: 40, legs: 2 }, 2, 'D20');
    expect(sut).toMatchObject({ legs: [1, 0], leg: 1, turn: 1, remaining: [40, 40], winner: null });
  });

  it('when a set is won should reset the legs and change the first player', () => {
    const sut = play({ start: 40, legs: 2, sets: 2 }, 2, 'D20 0 0 0 D20');
    expect(sut).toMatchObject({ sets: [1, 0], legs: [0, 0], set: 1, leg: 0, turn: 1 });
  });

  it('when a volley wins a leg or a set should tell which', () => {
    const { visits } = play({ start: 40, legs: 2, sets: 2 }, 1, 'D20 0 D20');
    expect(visits.map((visit) => visit.won)).toEqual(['leg', 'set']);
  });

  describe('with two clear legs in the deciding set', () => {
    /** Chaque chiffre est le gagnant d'une manche de 40 points. */
    const legs = (winners: string, config: Partial<GameConfig> = {}) => {
      const rules = { ...quick, start: 40, legs: 3, sets: 2, twoClearLegs: true, ...config };
      const thrown: Dart[] = [];
      for (const winner of winners) {
        while (replay(rules, 2, thrown).turn !== Number(winner)) thrown.push(...darts('0 0 0'));
        thrown.push(...darts('D20'));
      }
      return replay(rules, 2, thrown);
    };
    const oneSetEach = '000111';

    it('when the set is not the deciding one should win it by one leg', () => {
      expect(legs('01010')).toMatchObject({ sets: [1, 0], legs: [0, 0] });
    });

    it('when leading 3-0 or 3-1 should win', () => {
      expect(legs(oneSetEach + '000').winner).toBe(0);
      expect(legs(oneSetEach + '0100').winner).toBe(0);
    });

    it('when leading 3-2 should go on, then win at 4-2', () => {
      expect(legs(oneSetEach + '01010')).toMatchObject({ winner: null, legs: [3, 2] });
      expect(legs(oneSetEach + '010100').winner).toBe(0);
    });

    it('when at 5-5 should let the eleventh leg decide', () => {
      expect(legs(oneSetEach + '0101010101')).toMatchObject({ winner: null, legs: [5, 5] });
      expect(legs(oneSetEach + '01010101011').winner).toBe(1);
    });

    it('when the rule is off should win at 3-2', () => {
      expect(legs(oneSetEach + '01010', { twoClearLegs: false }).winner).toBe(0);
    });
  });

  it('when the last dart is removed should restore the state before a leg win', () => {
    const before = play({ start: 40, legs: 2 }, 2, '0');
    const after = darts('0 D20').slice(0, -1);
    expect(replay({ ...quick, start: 40, legs: 2 }, 2, after)).toEqual(before);
  });
});

describe('dartLabel', () => {
  it('should name singles, doubles, triples, bulls and misses', () => {
    expect(darts('20 D16 T19 25 50 0').map(dartLabel)).toEqual([
      '20',
      'D16',
      'T19',
      '25',
      '50',
      'Loupé',
    ]);
  });
});
