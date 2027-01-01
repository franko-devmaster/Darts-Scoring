import { Dart, GameConfig, replay } from './replay';
import { playerResult, PlayerResult, playerStats } from './stats';

const config: GameConfig = { start: 101, out: 'double', legs: 1, sets: 1 };
const darts = (text: string): Dart[] =>
  text.split(' ').map((label) => ({
    m: label.startsWith('T') ? 3 : label.startsWith('D') ? 2 : 1,
    v: Number(label.replace(/[TD]/, '')),
  }));
const resultOf = (thrown: string, player = 0, players = 2, rules: Partial<GameConfig> = {}) => {
  const game = { ...config, ...rules };
  return playerResult(game, replay(game, players, darts(thrown)), player);
};
const solo = (thrown: string, rules: Partial<GameConfig> = {}): PlayerResult =>
  resultOf(thrown, 0, 1, rules);

describe('playerResult', () => {
  it('should keep only the darts of the player, leg by leg', () => {
    const thrown = 'T17 50 1 2 3 T17 50';
    expect(resultOf(thrown, 0, 2, { legs: 2 })).toEqual({
      start: 101,
      out: 'double',
      solo: false,
      won: true,
      sets: 1,
      legs: [darts('T17 50'), darts('T17 50')],
    });
    expect(resultOf(thrown, 1, 2, { legs: 2 })).toMatchObject({
      won: false,
      sets: 0,
      legs: [darts('1 2 3')],
    });
  });

  it('should drop the touched point', () => {
    const state = replay(config, 1, [{ m: 3, v: 17, x: 1, y: 2 }, ...darts('50')]);
    expect(playerResult(config, state, 0).legs[0][0]).toEqual({ m: 3, v: 17 });
  });
});

describe('playerStats', () => {
  it('when there is no game should have no average nor rate', () => {
    expect(playerStats([])).toMatchObject({
      games: 0,
      average: null,
      bestVisit: null,
      triple20: null,
      checkoutRate: null,
      bestFinishes: [],
    });
  });

  it('should count wins, sets and legs over several games', () => {
    const won = resultOf('T17 50 0 0 0 T17 50', 0, 2, { legs: 2 });
    const lost = resultOf('T17 50 0 0 0 T17 50', 1, 2, { legs: 2 });
    expect(playerStats([won, lost])).toMatchObject({
      games: 2,
      gamesWon: 1,
      setsWon: 1,
      legsWon: 2,
    });
  });

  it('when alone should count the game and its darts, but no win', () => {
    expect(playerStats([solo('T17 50')])).toMatchObject({
      games: 1,
      gamesWon: 0,
      setsWon: 0,
      legsWon: 0,
      average: 151.5,
      bestFinishes: [{ start: 101, out: 'double', value: 101 }],
    });
  });

  it('should leave the cancelled volleys out of the averages, not out of the leg length', () => {
    // 60, puis volée annulée en deux fléchettes, puis 41.
    const stats = playerStats([solo('20 20 20 1 50 1 D20')]);
    expect(stats.average).toBeCloseTo((3 * 101) / 5);
    expect(stats.firstNineAverage).toBeCloseTo((3 * 101) / 5);
    expect(stats.shortestLegs[0].value).toBe(8);
  });

  it('should leave the volleys without any point out of the averages', () => {
    // 60, puis trois loupées, puis 1 et D20.
    const stats = playerStats([solo('20 20 20 0 0 0 1 D20')]);
    expect(stats.average).toBeCloseTo((3 * 101) / 5);
    expect(stats.firstNineAverage).toBeCloseTo((3 * 101) / 5);
    expect(stats.missed).toBe(3 / 8);
    expect(stats.shortestLegs[0].value).toBe(8);
  });

  it('should limit the first nine darts to three volleys of each leg', () => {
    const stats = playerStats([solo('20 0 0 20 0 0 20 0 0 1 D20')]);
    expect(stats.firstNineAverage).toBe(20);
    expect(stats.average).toBeCloseTo((3 * 101) / 11);
  });

  it('should share the darts actually thrown, with the bull as a double', () => {
    const stats = playerStats([solo('T20 0 1 D20', { start: 101 })]);
    expect(stats).toMatchObject({ triple20: 0.25, double20: 0.25, doubles: 0.25, missed: 0.25 });
    expect(playerStats([solo('T17 50')])).toMatchObject({ doubles: 0.5, triples: 0.5 });
  });

  it('should count a 180 as a 100 and a 140 too', () => {
    const stats = playerStats([solo('T20 T20 T20 T20 T20 0 T20 T19 D12', { start: 501 - 60 })]);
    expect(stats).toMatchObject({ visits100: 3, visits140: 2, visits180: 1, bestVisit: 180 });
  });

  it('should measure the finish on darts thrown at a one-dart finish', () => {
    // Reste 40 : deux loupées, puis 20 simple ; reste 20 : D10. Quatre essais, une réussite.
    expect(playerStats([solo('T20 1 0 0 20 D10')]).checkoutRate).toBe(0.25);
    expect(playerStats([solo('T20 1 40', { out: 'single' })]).checkoutRate).toBeNull();
  });

  it('should keep the records apart for each format', () => {
    const stats = playerStats([
      solo('T17 50'),
      solo('20 20 20 1 D20'),
      solo('T17 50', { out: 'single' }),
    ]);
    expect(stats.bestFinishes).toEqual([
      { start: 101, out: 'double', value: 101 },
      { start: 101, out: 'single', value: 101 },
    ]);
    expect(stats.shortestLegs[0].value).toBe(2);
  });
});
