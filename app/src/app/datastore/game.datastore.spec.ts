import 'fake-indexeddb/auto';
import { TestBed } from '@angular/core/testing';
import { CurrentGameRepository } from '../db/current-game.repository';
import { FlechettesDb } from '../db/flechettes-db';
import { GameConfig } from '../game/replay';
import { GameDatastore } from './game.datastore';

const config: GameConfig = { start: 40, out: 'double', legs: 1, sets: 1 };
const players = [{ name: 'Anna' }, { name: 'Marc' }];

/** Une nouvelle instance qui relit la base, comme après une fermeture. */
async function reopen(): Promise<GameDatastore> {
  TestBed.resetTestingModule();
  const store = TestBed.inject(GameDatastore);
  await store.load();
  return store;
}

describe('GameDatastore', () => {
  let sut: GameDatastore;

  beforeEach(async () => {
    await TestBed.inject(FlechettesDb).delete();
    sut = await reopen();
  });

  it('load when nothing is stored should have no game', () => {
    expect(sut.game()).toBeNull();
    expect(sut.state()).toBeNull();
  });

  it('throwDart should survive closing the app', async () => {
    await sut.start(config, players);
    await sut.throwDart({ m: 1, v: 20, x: 3, y: 4 });
    const reopened = await reopen();
    expect(reopened.game()).toEqual({ config, players, darts: [{ m: 1, v: 20, x: 3, y: 4 }] });
    expect(reopened.state()?.remaining).toEqual([20, 40]);
  });

  it('throwDart when called without waiting should store every dart in order', async () => {
    await sut.start(config, players);
    void sut.throwDart({ m: 1, v: 1 });
    void sut.throwDart({ m: 1, v: 2 });
    await sut.throwDart({ m: 1, v: 3 });
    expect((await reopen()).game()?.darts.map((dart) => dart.v)).toEqual([1, 2, 3]);
  });

  it('throwDart when the game is won should be ignored', async () => {
    await sut.start(config, players);
    await sut.throwDart({ m: 2, v: 20 });
    await sut.throwDart({ m: 1, v: 5 });
    expect(sut.game()?.darts).toHaveLength(1);
  });

  it('undo should remove the last dart, even the winning one', async () => {
    await sut.start(config, players);
    await sut.throwDart({ m: 2, v: 20 });
    expect(sut.state()?.winner).toBe(0);
    await sut.undo();
    expect(sut.state()?.winner).toBeNull();
    await sut.undo();
    expect(sut.game()?.darts).toEqual([]);
  });

  it('rematch should keep the players and the config', async () => {
    await sut.start(config, players);
    await sut.throwDart({ m: 2, v: 20 });
    await sut.rematch();
    expect(sut.game()).toEqual({ config, players, darts: [] });
  });

  it('close should leave nothing in the database', async () => {
    await sut.start(config, players);
    await sut.close();
    expect(await TestBed.inject(FlechettesDb).currentGame.count()).toBe(0);
  });

  it('throwDart when storage fails should go on and report it', async () => {
    vi.spyOn(TestBed.inject(CurrentGameRepository), 'save').mockRejectedValue(new Error('quota'));
    await sut.start(config, players);
    await sut.throwDart({ m: 1, v: 20 });
    expect(sut.state()?.remaining[0]).toBe(20);
    expect(sut.saveFailed()).toBe(true);
  });
});
