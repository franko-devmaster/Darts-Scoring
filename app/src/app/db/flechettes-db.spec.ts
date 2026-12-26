import { TestBed } from '@angular/core/testing';
import { Dexie } from 'dexie';
import { FlechettesDb } from './flechettes-db';

describe('FlechettesDb', () => {
  it('when opened over the 0.1 database should keep the game in progress', async () => {
    await Dexie.delete('flechettes');
    const old = new Dexie('flechettes');
    old.version(1).stores({ currentGame: '' });
    const game = { config: { start: 501 }, players: [{ name: 'Anna' }], darts: [{ m: 3, v: 20 }] };
    await old.table('currentGame').put(game, 1);
    old.close();

    const sut = TestBed.inject(FlechettesDb);
    expect(await sut.currentGame.get(1)).toEqual(game);
    expect(await sut.settings.count()).toBe(0);
    expect(await sut.players.count()).toBe(0);
  });
});
