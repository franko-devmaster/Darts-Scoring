import { Backup, parseBackup } from './backup-format';

const backup = (): Backup => ({
  app: 'flechettes',
  format: 1,
  exportedAt: '2026-12-26T10:00:00.000Z',
  players: [
    {
      id: 4,
      name: 'Anna',
      createdAt: '2026-12-01T10:00:00.000Z',
      aliases: ['2026-12-05T10:00:00.000Z'],
      renamedAt: '2026-12-06T10:00:00.000Z',
      photo: 'data:image/jpeg;base64,/9j/4A==',
    },
  ],
  results: [
    {
      playerId: 4,
      date: '2026-12-02T10:00:00.000Z',
      start: 101,
      out: 'double',
      solo: false,
      won: true,
      sets: 1,
      legs: [
        [
          { m: 3, v: 17 },
          { m: 1, v: 50 },
        ],
      ],
    },
  ],
  deletedPlayers: ['2026-11-01T10:00:00.000Z'],
  settings: { setsDefaults: { start: 301, out: 'single', legs: 2, sets: 4 } },
});

describe('parseBackup', () => {
  it('should read back what was written', () => {
    expect(parseBackup(JSON.stringify(backup()))).toEqual(backup());
  });

  it('when the settings were never changed should accept their absence', () => {
    const file = { ...backup(), settings: {} };
    expect(parseBackup(JSON.stringify(file))?.settings).toEqual({});
  });

  it('when it comes from a version with other settings should still accept it', () => {
    const file = {
      ...backup(),
      settings: { ...backup().settings, lastPlayers: [4], inputMode: 'board' },
    };
    expect(parseBackup(JSON.stringify(file))).toEqual(backup());
  });

  it('when a player has no photo should accept it', () => {
    const { id, name, createdAt } = backup().players[0];
    const file = { ...backup(), players: [{ id, name, createdAt }] };
    expect(parseBackup(JSON.stringify(file))).toEqual(file);
  });

  it('when it comes from before 1.5.0 should find no deleted player', () => {
    const file = { ...backup(), deletedPlayers: undefined };
    expect(parseBackup(JSON.stringify(file))).toEqual({ ...backup(), deletedPlayers: [] });
  });

  it('should drop unknown fields', () => {
    const file = { ...backup(), extra: 1, players: [{ ...backup().players[0], extra: 1 }] };
    expect(parseBackup(JSON.stringify(file))).toEqual(backup());
  });

  const leg = (dart: unknown) => ({ results: [{ ...backup().results[0], legs: [[dart]] }] });
  const withPhoto = (photo: string) => ({ players: [{ ...backup().players[0], photo }] });
  it.each<[string, object]>([
    ['another application', { app: 'macave' }],
    ['a newer format', { format: 2 }],
    ['a wrong date', { exportedAt: 'hier' }],
    ['a wrong alias', { players: [{ ...backup().players[0], aliases: [1] }] }],
    ['a wrong deleted player', { deletedPlayers: ['hier'] }],
    ['no players', { players: undefined }],
    ['an empty name', { players: [{ ...backup().players[0], name: ' ' }] }],
    ['a name too long', { players: [{ ...backup().players[0], name: 'x'.repeat(17) }] }],
    ['the same player twice', { players: [backup().players[0], backup().players[0]] }],
    ['a remote photo', withPhoto('https://example.com/a.jpg')],
    ['an SVG photo', withPhoto('data:image/svg+xml;base64,AAAA')],
    ['a huge photo', withPhoto('data:image/jpeg;base64,' + 'A'.repeat(200_000))],
    ['a result without its player', { players: [] }],
    ['an impossible zone', leg({ m: 1, v: 23 })],
    ['a triple bull', leg({ m: 3, v: 50 })],
    ['a text instead of a number', leg({ m: '3', v: 20 })],
    ['impossible defaults', { settings: { setsDefaults: { start: 501 } } }],
  ])('when the file has %s should refuse it', (_, change) => {
    expect(parseBackup(JSON.stringify({ ...backup(), ...change }))).toBeNull();
  });

  it.each(['', 'null', '[]', '{', '"texte"'])('when the text is %j should refuse it', (text) => {
    expect(parseBackup(text)).toBeNull();
  });
});
