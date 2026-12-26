import { WORLD_CHAMPIONSHIP_ROUNDS, worldChampionshipConfig } from './world-championship';

describe('worldChampionshipConfig', () => {
  it('should ask for more sets as the rounds go', () => {
    const sets = WORLD_CHAMPIONSHIP_ROUNDS.map((_, round) => worldChampionshipConfig(round).sets);
    expect(sets).toEqual([3, 3, 4, 4, 5, 6, 7]);
  });

  it('should require two clear legs from the second round on', () => {
    expect(worldChampionshipConfig(0).twoClearLegs).toBe(false);
    expect(worldChampionshipConfig(1).twoClearLegs).toBe(true);
  });
});
