import { TestBed } from '@angular/core/testing';
import { parseBackup } from '../db/backup-format';
import { FlechettesDb } from '../db/flechettes-db';
import { FileShareService } from '../services/file-share.service';
import { BackupDatastore, backupDue } from './backup.datastore';
import { GameDatastore } from './game.datastore';
import { PlayerDatastore } from './player.datastore';
import { SettingsDatastore } from './settings.datastore';

describe('backupDue', () => {
  const now = new Date('2026-12-26T00:00:00Z');
  it.each([
    ['nothing was played', null, [], false],
    ['the first game is recent', null, ['2026-12-20T00:00:00Z'], false],
    ['the first game is old', null, ['2026-12-20T00:00:00Z', '2026-11-01T00:00:00Z'], true],
    ['the backup is recent', '2026-12-10T00:00:00Z', ['2026-12-20T00:00:00Z'], false],
    ['the backup is old, with games since', '2026-11-01T00:00:00Z', ['2026-12-20T00:00:00Z'], true],
    [
      'the backup is old, without games since',
      '2026-11-01T00:00:00Z',
      ['2026-10-20T00:00:00Z'],
      false,
    ],
  ])('when %s', (_, lastExport, dates, expected) => {
    expect(backupDue(lastExport, dates, now)).toBe(expected);
  });
});

describe('BackupDatastore', () => {
  let sut: BackupDatastore;
  let delivered: File | null;
  const outcome = vi.fn();
  const defaults = { start: 301, out: 'single', legs: 1, sets: 4 } as const;
  const tables = async () => {
    const db = TestBed.inject(FlechettesDb);
    return { players: await db.players.toArray(), results: await db.results.toArray() };
  };

  beforeEach(async () => {
    await TestBed.inject(FlechettesDb).delete();
    TestBed.resetTestingModule();
    delivered = null;
    outcome.mockReset().mockReturnValue('shared');
    const deliver = async (file: File) => {
      delivered = file;
      return outcome();
    };
    TestBed.configureTestingModule({
      providers: [{ provide: FileShareService, useValue: { deliver } }],
    });
    sut = TestBed.inject(BackupDatastore);
    await TestBed.inject(PlayerDatastore).add('Anna');
    const [anna] = TestBed.inject(PlayerDatastore).players();
    await TestBed.inject(SettingsDatastore).setSetsDefaults(defaults);
    const game = TestBed.inject(GameDatastore);
    void game.start({ start: 40, out: 'double', legs: 1, sets: 1 }, [anna, { name: 'Invitée' }]);
    void game.throwDart({ m: 2, v: 20 });
    void game.close();
  });

  const exported = async () => {
    const text = (await delivered?.text()) ?? '';
    return { text, backup: parseBackup(text) };
  };

  it('export then restore should bring everything back', async () => {
    expect(await sut.export()).toBe('shared');
    const before = await tables();
    expect(before.results).toHaveLength(1);
    const { text, backup } = await exported();
    expect(text).not.toContain('Invitée');
    expect(sut.lastExport()).toBe(backup?.exportedAt);

    const players = TestBed.inject(PlayerDatastore);
    await players.remove(players.players()[0].id);
    await players.add('Zoé');
    await TestBed.inject(SettingsDatastore).setSetsDefaults({ ...defaults, start: 101 });
    if (!backup) throw new Error('Sauvegarde illisible');
    expect(await sut.restore(backup)).toBe('done');
    const after = await tables();
    expect(after.players).toEqual(before.players);
    expect(after.results.map(({ playerId, legs }) => ({ playerId, legs }))).toEqual(
      before.results.map(({ playerId, legs }) => ({ playerId, legs })),
    );
    expect(players.players().map(({ name }) => name)).toEqual(['Anna']);
    expect(TestBed.inject(SettingsDatastore).setsDefaults()).toEqual(defaults);
  });

  it('export when cancelled should not count as a backup', async () => {
    outcome.mockReturnValue('cancelled');
    expect(await sut.export()).toBe('cancelled');
    expect(sut.lastExport()).toBeNull();
  });

  it('restore when a game is in progress should change nothing', async () => {
    await sut.export();
    const { backup } = await exported();
    await TestBed.inject(GameDatastore).start({ start: 40, out: 'double', legs: 1, sets: 1 }, [
      { name: 'Léo' },
    ]);
    if (!backup) throw new Error('Sauvegarde illisible');
    expect(await sut.restore({ ...backup, players: [], results: [] })).toBe('playing');
    expect((await tables()).players).toHaveLength(1);
  });

  it('restore when a write fails halfway should keep the previous data', async () => {
    await sut.export();
    const { backup } = await exported();
    const before = await tables();
    vi.spyOn(TestBed.inject(FlechettesDb).results, 'bulkAdd').mockRejectedValue(new Error('quota'));
    if (!backup) throw new Error('Sauvegarde illisible');
    expect(await sut.restore({ ...backup, players: [] })).toBe('failed');
    expect(await tables()).toEqual(before);
  });

  it('merge should add the games of the other device and survive closing the app', async () => {
    await sut.export();
    const { backup } = await exported();
    if (!backup) throw new Error('Sauvegarde illisible');
    const [anna] = backup.players;
    const other = {
      ...backup,
      players: [
        { ...anna, id: 9 },
        { id: 1, name: 'Zoé', createdAt: '2026-12-01T10:00:00.000Z' },
      ],
      results: [
        { ...backup.results[0], playerId: 9 },
        { ...backup.results[0], playerId: 1 },
      ],
      settings: { setsDefaults: { ...defaults, start: 101 } },
    };
    expect(await sut.preview(other)).toMatchObject({ addedPlayers: 1, addedResults: 1 });
    expect((await tables()).results).toHaveLength(1);
    expect(await sut.merge(other)).toMatchObject({ addedPlayers: 1, addedResults: 1 });
    expect(await sut.merge(other)).toMatchObject({ addedPlayers: 0, addedResults: 0 });
    const { players, results } = await tables();
    expect(players.map(({ name }) => name).sort()).toEqual(['Anna', 'Zoé']);
    expect(results).toHaveLength(2);
    const names = TestBed.inject(PlayerDatastore)
      .players()
      .map(({ name }) => name);
    expect(names).toEqual(['Anna', 'Zoé']);
    expect(TestBed.inject(SettingsDatastore).setsDefaults()).toEqual(defaults);
  });

  it('merge after deleting a player here should not bring them back', async () => {
    await sut.export();
    const { backup } = await exported();
    if (!backup) throw new Error('Sauvegarde illisible');
    const players = TestBed.inject(PlayerDatastore);
    await players.remove(players.players()[0].id);
    expect(await sut.merge(backup)).toMatchObject({ addedPlayers: 0, addedResults: 0 });
    expect(await tables()).toEqual({ players: [], results: [] });
    await sut.export();
    expect((await exported()).backup?.deletedPlayers).toEqual([backup.players[0].createdAt]);
  });

  it('merge when a game is in progress should change nothing', async () => {
    await sut.export();
    const { backup } = await exported();
    if (!backup) throw new Error('Sauvegarde illisible');
    await TestBed.inject(GameDatastore).start({ start: 40, out: 'double', legs: 1, sets: 1 }, [
      { name: 'Léo' },
    ]);
    const before = await tables();
    expect(await sut.merge({ ...backup, deletedPlayers: [backup.players[0].createdAt] })).toBe(
      'playing',
    );
    expect(await tables()).toEqual(before);
  });

  it('merge when a write fails halfway should keep the previous data', async () => {
    await sut.export();
    const { backup } = await exported();
    if (!backup) throw new Error('Sauvegarde illisible');
    const before = await tables();
    vi.spyOn(TestBed.inject(FlechettesDb).results, 'bulkAdd').mockRejectedValue(new Error('quota'));
    expect(await sut.merge({ ...backup, deletedPlayers: [backup.players[0].createdAt] })).toBe(
      'failed',
    );
    expect(await tables()).toEqual(before);
  });
});
