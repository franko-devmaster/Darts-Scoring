import { TestBed } from '@angular/core/testing';
import { Backup, parseBackup } from '../db/backup-format';
import { BackupRepository } from '../db/backup.repository';
import { FlechettesDb } from '../db/flechettes-db';
import { GithubFileService, RemoteFile, SyncFailure } from '../services/github-file.service';
import { BackupDatastore } from './backup.datastore';
import { GameDatastore } from './game.datastore';
import { PlayerDatastore } from './player.datastore';
import { SyncDatastore } from './sync.datastore';

const quick = { start: 40, out: 'double', legs: 1, sets: 1 } as const;
const result = { ...quick, solo: false, won: true, legs: [] };
const other: Backup = {
  app: 'flechettes',
  format: 1,
  exportedAt: '2026-12-10T10:00:00.000Z',
  players: [{ id: 1, name: 'Zoé', createdAt: '2026-12-01T10:00:00.000Z' }],
  results: [{ ...result, legs: [], playerId: 1, date: '2026-12-09T10:00:00.000Z' }],
  deletedPlayers: [],
  settings: {},
};

describe('SyncDatastore', () => {
  let file: RemoteFile | null;
  let sut: SyncDatastore;
  let players: PlayerDatastore;
  let game: GameDatastore;
  const github = {
    check: vi.fn<GithubFileService['check']>(),
    read: vi.fn<GithubFileService['read']>(),
    write: vi.fn<GithubFileService['write']>(),
  };
  const shared = () => parseBackup(file?.text ?? '');
  const names = () => players.players().map(({ name }) => name);

  async function open(): Promise<void> {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: GithubFileService, useValue: github }],
    });
    sut = TestBed.inject(SyncDatastore);
    players = TestBed.inject(PlayerDatastore);
    game = TestBed.inject(GameDatastore);
    await Promise.all([sut.load(), players.load(), game.load()]);
  }
  async function play(): Promise<void> {
    void game.start(quick, [players.players()[0], { name: 'Invitée' }]);
    void game.throwDart({ m: 2, v: 20 });
    await game.close();
  }

  beforeEach(async () => {
    file = null;
    github.check.mockReset().mockResolvedValue();
    github.read.mockReset().mockImplementation(async () => file);
    github.write.mockReset().mockImplementation(async (_, text, sha) => {
      if (sha !== file?.sha) return 'conflict';
      file = { text, sha: `${Number(sha ?? 0) + 1}` };
      return 'saved';
    });
    await TestBed.inject(FlechettesDb).delete();
    await open();
    await players.add('Anna');
    await play();
  });

  it('activate should send the data, without guest nor key, and survive closing the app', async () => {
    expect(await sut.activate(' https://github.com/moi/donnees.git ', ' cle ')).toBeNull();
    expect(shared()?.results).toHaveLength(1);
    expect(file?.text).not.toContain('Invitée');
    expect(sut.lastSync()).not.toBeNull();
    await open();
    expect(sut.repo()).toBe('moi/donnees');
    expect(JSON.stringify(await TestBed.inject(BackupRepository).read())).not.toContain('cle');
  });

  it('activate when refused should send nothing and stay off', async () => {
    expect(await sut.activate('donnees', 'cle')).toBe('format');
    expect(await sut.activate('moi/donnees', 'ma clé')).toBe('format');
    github.check.mockRejectedValue(new SyncFailure('public'));
    expect(await sut.activate('moi/donnees', 'cle')).toBe('public');
    expect(sut.enabled()).toBe(false);
    expect(github.write).not.toHaveBeenCalled();
  });

  it('sync should bring the games of the other devices and send those of this one', async () => {
    file = { text: JSON.stringify(other), sha: '5' };
    await sut.activate('moi/donnees', 'cle');
    expect(names()).toEqual(['Anna', 'Zoé']);
    expect(shared()?.results).toHaveLength(2);
    expect(await TestBed.inject(FlechettesDb).results.count()).toBe(2);
  });

  it('sync when nothing changed should not write again', async () => {
    await sut.activate('moi/donnees', 'cle');
    await sut.sync();
    expect(github.read).toHaveBeenCalledTimes(2);
    expect(github.write).toHaveBeenCalledTimes(1);
  });

  it('sync when another device writes in between should keep both', async () => {
    github.write.mockImplementationOnce(async () => {
      file = { text: JSON.stringify(other), sha: '5' };
      return 'conflict';
    });
    await sut.activate('moi/donnees', 'cle');
    expect(sut.error()).toBeNull();
    expect(shared()?.players.map(({ name }) => name)).toEqual(['Zoé', 'Anna']);
  });

  it('sync when offline should keep everything and catch up later', async () => {
    await sut.activate('moi/donnees', 'cle');
    const date = sut.lastSync();
    github.read.mockRejectedValueOnce(new SyncFailure('offline'));
    await play();
    await sut.sync();
    expect(sut.error()).toBe('offline');
    expect(sut.lastSync()).toBe(date);
    await sut.sync();
    expect(sut.error()).toBeNull();
    expect(shared()?.results).toHaveLength(2);
  });

  it('sync when the file comes from a newer version should never overwrite it', async () => {
    file = { text: JSON.stringify({ ...other, format: 2 }), sha: '5' };
    await sut.activate('moi/donnees', 'cle');
    expect(sut.error()).toBe('unreadable');
    expect(github.write).not.toHaveBeenCalled();
  });

  it('sync should keep the photos of this device', async () => {
    const photo = 'data:image/jpeg;base64,AAAA';
    await players.setPhoto(players.players()[0].id, photo);
    file = { text: JSON.stringify(other), sha: '5' };
    await sut.activate('moi/donnees', 'cle');
    expect(file.text).not.toContain('image');
    expect(players.players().map((player) => player.photo)).toEqual([photo, undefined]);
  });

  it('sync when a player of the current game was deleted elsewhere should wait for its end', async () => {
    await sut.activate('moi/donnees', 'cle');
    const [anna] = players.players();
    await game.start(quick, [anna]);
    const deleted = { ...other, deletedPlayers: [anna.createdAt] };
    file = { text: JSON.stringify(deleted), sha: '5' };
    await sut.sync();
    expect(names()).toEqual(['Anna']);
    await game.close();
    await sut.sync();
    expect(names()).toEqual(['Zoé']);
  });

  it('watch should sync at launch and after each archived game', async () => {
    await sut.activate('moi/donnees', 'cle');
    await open();
    TestBed.runInInjectionContext(() => sut.watch());
    TestBed.tick();
    await vi.waitFor(() => expect(github.read).toHaveBeenCalledTimes(2));
    await play();
    TestBed.tick();
    await vi.waitFor(() => expect(shared()?.results).toHaveLength(2));
  });

  it('restore when synchronised should be refused', async () => {
    await sut.activate('moi/donnees', 'cle');
    expect(
      await TestBed.inject(BackupDatastore).restore({ ...other, players: [], results: [] }),
    ).toBe('synced');
    expect(names()).toEqual(['Anna']);
  });

  it('disable should forget the key and keep the data', async () => {
    await sut.activate('moi/donnees', 'cle');
    await sut.disable();
    await open();
    expect(sut.enabled()).toBe(false);
    expect(names()).toEqual(['Anna']);
  });
});
