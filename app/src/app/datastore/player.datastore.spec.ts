import { TestBed } from '@angular/core/testing';
import { FlechettesDb } from '../db/flechettes-db';
import { PlayerRepository } from '../db/player.repository';
import { PlayerDatastore } from './player.datastore';

async function reopen(): Promise<PlayerDatastore> {
  TestBed.resetTestingModule();
  const store = TestBed.inject(PlayerDatastore);
  await store.load();
  return store;
}
const names = (store: PlayerDatastore) => store.players().map((player) => player.name);

describe('PlayerDatastore', () => {
  let sut: PlayerDatastore;

  beforeEach(async () => {
    await TestBed.inject(FlechettesDb).delete();
    sut = await reopen();
  });

  it('add should survive closing the app, in alphabetical order', async () => {
    await sut.add(' Zoé ');
    await sut.add('Émile');
    await sut.add('Marc');
    expect(names(sut)).toEqual(['Émile', 'Marc', 'Zoé']);
    expect(names(await reopen())).toEqual(['Émile', 'Marc', 'Zoé']);
  });

  it('add when the name is empty or taken should refuse it', async () => {
    await sut.add('Zoé');
    expect(await sut.add('  ')).toBe('empty');
    expect(await sut.add('zoe')).toBe('duplicate');
    expect(names(sut)).toEqual(['Zoé']);
  });

  it('rename should keep the identity and accept a change of case', async () => {
    await sut.add('zoé');
    const { id } = sut.players()[0];
    expect(await sut.rename(id, 'Zoé')).toBeNull();
    expect((await reopen()).players()[0]).toMatchObject({
      id,
      name: 'Zoé',
      renamedAt: expect.any(String),
    });
  });

  it('setPhoto should survive closing the app, and be removable', async () => {
    await sut.add('Anna');
    const { id } = sut.players()[0];
    await sut.setPhoto(id, 'data:image/jpeg;base64,AAAA');
    expect(sut.photoOf(id)).toBe('data:image/jpeg;base64,AAAA');
    sut = await reopen();
    expect(sut.photoOf(id)).toBe('data:image/jpeg;base64,AAAA');
    await sut.setPhoto(id);
    expect((await reopen()).players()[0].photo).toBeUndefined();
    expect(sut.photoOf(undefined)).toBeUndefined();
  });

  it('setPhoto when storage fails should report it and keep the previous one', async () => {
    await sut.add('Anna');
    const { id } = sut.players()[0];
    vi.spyOn(TestBed.inject(PlayerRepository), 'setPhoto').mockRejectedValue(new Error('quota'));
    expect(await sut.setPhoto(id, 'data:image/jpeg;base64,AAAA')).toBe('storage');
    expect(sut.photoOf(id)).toBeUndefined();
  });

  it('remove should delete the results of that player only', async () => {
    await sut.add('Anna');
    await sut.add('Marc');
    const [anna, marc] = sut.players();
    const db = TestBed.inject(FlechettesDb);
    const result = { date: '', start: 501, out: 'double', solo: true, won: true, sets: 1 } as const;
    await db.results.bulkAdd([
      { ...result, playerId: anna.id, legs: [] },
      { ...result, playerId: marc.id, legs: [] },
    ]);
    await sut.remove(anna.id);
    expect(names(await reopen())).toEqual(['Marc']);
    const left = await TestBed.inject(FlechettesDb).results.toArray();
    expect(left.map((row) => row.playerId)).toEqual([marc.id]);
  });

  it('add when storage fails should report it and add nothing', async () => {
    vi.spyOn(TestBed.inject(PlayerRepository), 'add').mockRejectedValue(new Error('quota'));
    expect(await sut.add('Anna')).toBe('storage');
    expect(names(sut)).toEqual([]);
  });
});
