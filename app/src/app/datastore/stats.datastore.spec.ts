import { TestBed } from '@angular/core/testing';
import { FlechettesDb } from '../db/flechettes-db';
import { GameDatastore } from './game.datastore';
import { PlayerDatastore } from './player.datastore';
import { StatsDatastore } from './stats.datastore';

describe('StatsDatastore', () => {
  it('load right after leaving a game should include it, for registered players only', async () => {
    await TestBed.inject(FlechettesDb).delete();
    TestBed.resetTestingModule();
    const players = TestBed.inject(PlayerDatastore);
    await players.add('Zoé');
    await players.add('Anna');
    const [anna] = players.players();
    const game = TestBed.inject(GameDatastore);
    void game.start({ start: 40, out: 'double', legs: 1, sets: 1 }, [anna, { name: 'Invité' }]);
    void game.throwDart({ m: 2, v: 20 });
    void game.close();

    const sut = TestBed.inject(StatsDatastore);
    await sut.load();
    expect(sut.stats().map(({ name, stats }) => [name, stats.gamesWon])).toEqual([
      ['Anna', 1],
      ['Zoé', 0],
    ]);
    expect(sut.stats().map(({ rank }) => rank)).toEqual([1, 0]);
  });
});
