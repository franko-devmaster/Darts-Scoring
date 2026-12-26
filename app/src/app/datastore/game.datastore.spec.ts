import { TestBed } from '@angular/core/testing';
import { CurrentGameRepository } from '../db/current-game.repository';
import { FlechettesDb, Player } from '../db/flechettes-db';
import { PlayerRepository } from '../db/player.repository';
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

  describe('with registered players', () => {
    let anna: Player;
    const results = () => TestBed.inject(FlechettesDb).results.toArray();
    const win = () => sut.throwDart({ m: 2, v: 20 });

    beforeEach(async () => {
      anna = await TestBed.inject(PlayerRepository).add('Anna');
      await sut.start(config, [anna, { name: 'Marc' }]);
    });

    it('close when the game is won should archive it once, without any trace of the guest', async () => {
      await win();
      expect(await results()).toHaveLength(0);
      await sut.close();
      await sut.close();
      const stored = await results();
      expect(stored).toHaveLength(1);
      expect(stored[0]).toMatchObject({ playerId: anna.id, won: true, legs: [[{ m: 2, v: 20 }]] });
      expect(JSON.stringify(stored)).not.toContain('Marc');
    });

    it('close when the game is abandoned should archive nothing', async () => {
      await sut.throwDart({ m: 1, v: 20 });
      await sut.close();
      expect(await results()).toHaveLength(0);
    });

    it('rematch and start should archive the finished game', async () => {
      await win();
      await sut.rematch();
      await win();
      await sut.start(config, players);
      expect(await results()).toHaveLength(2);
    });

    it('undo after the winning dart should leave nothing to archive', async () => {
      await win();
      await sut.undo();
      await sut.close();
      expect(await results()).toHaveLength(0);
    });

    it('close when the player was deleted meanwhile should archive nothing', async () => {
      await win();
      await TestBed.inject(PlayerRepository).remove(anna.id);
      await sut.close();
      expect(await results()).toHaveLength(0);
    });

    it('rematch when storage fails should archive with the next write', async () => {
      await win();
      vi.spyOn(TestBed.inject(CurrentGameRepository), 'save').mockRejectedValueOnce(new Error());
      await sut.rematch();
      expect(sut.saveFailed()).toBe(true);
      await sut.throwDart({ m: 1, v: 1 });
      expect(sut.saveFailed()).toBe(false);
      expect(await results()).toHaveLength(1);
    });
  });

  it('throwDart when storage fails should go on and report it', async () => {
    vi.spyOn(TestBed.inject(CurrentGameRepository), 'save').mockRejectedValue(new Error('quota'));
    await sut.start(config, players);
    await sut.throwDart({ m: 1, v: 20 });
    expect(sut.state()?.remaining[0]).toBe(20);
    expect(sut.saveFailed()).toBe(true);
  });
});
