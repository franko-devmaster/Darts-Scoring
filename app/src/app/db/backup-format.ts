import { Dart, GameConfig } from '../game/replay';
import { Player, Result } from './flechettes-db';

export const BACKUP_FORMAT = 1;

/** Sauvegarde complète. La partie en cours n'y figure pas : elle peut contenir des invités. */
export interface Backup {
  app: 'flechettes';
  format: typeof BACKUP_FORMAT;
  exportedAt: string;
  players: Player[];
  results: Result[];
  /** `createdAt` des joueurs supprimés, pour qu'une fusion ne les ramène pas. */
  deletedPlayers: string[];
  settings: { setsDefaults?: GameConfig };
}

/** Très au-dessus d'une photo réduite par `PhotoService`. */
const PHOTO_MAX_LENGTH = 200_000;

type Row = Record<string, unknown>;

/** Lève une erreur au premier champ inattendu : le fichier est refusé en entier. */
function check(condition: boolean): asserts condition {
  if (!condition) throw new Error('Sauvegarde invalide');
}
function row(value: unknown): Row {
  check(typeof value === 'object' && value !== null && !Array.isArray(value));
  return value as Row;
}
function list<T>(value: unknown, read: (item: unknown) => T): T[] {
  check(Array.isArray(value));
  return value.map(read);
}
function int(value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): number {
  check(typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max);
  return value;
}
function bool(value: unknown): boolean {
  check(typeof value === 'boolean');
  return value;
}
function date(value: unknown): string {
  check(typeof value === 'string' && !Number.isNaN(Date.parse(value)));
  return value;
}
function out(value: unknown): GameConfig['out'] {
  check(value === 'single' || value === 'double');
  return value;
}

function dart(value: unknown): Dart {
  const { m, v } = row(value);
  const points = int(v, 0, 50);
  const single = points === 0 || points === 25 || points === 50;
  check(single || points <= 20);
  return { m: int(m, 1, single ? 1 : 3) as Dart['m'], v: points };
}

function photo(value: unknown): string {
  check(typeof value === 'string' && value.length <= PHOTO_MAX_LENGTH);
  check(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value));
  return value;
}

function player(value: unknown): Player {
  const { id, name, createdAt, aliases, renamedAt, photo: image } = row(value);
  check(typeof name === 'string' && name.trim().length > 0 && name.length <= 16);
  return {
    id: int(id, 1),
    name,
    createdAt: date(createdAt),
    ...(aliases !== undefined && { aliases: list(aliases, date) }),
    ...(renamedAt !== undefined && { renamedAt: date(renamedAt) }),
    ...(image !== undefined && { photo: photo(image) }),
  };
}

function result(value: unknown): Result {
  const item = row(value);
  return {
    playerId: int(item['playerId'], 1),
    date: date(item['date']),
    start: int(item['start'], 2),
    out: out(item['out']),
    solo: bool(item['solo']),
    won: bool(item['won']),
    sets: int(item['sets'], 0),
    legs: list(item['legs'], (darts) => list(darts, dart)),
  };
}

function config(value: unknown): GameConfig {
  const item = row(value);
  return {
    start: int(item['start'], 2),
    out: out(item['out']),
    legs: int(item['legs'], 1, 5),
    sets: int(item['sets'], 1, 7),
  };
}

/** Relit un fichier de sauvegarde, null s'il est invalide ou d'un format plus récent. */
export function parseBackup(text: string): Backup | null {
  try {
    const file = row(JSON.parse(text));
    check(file['app'] === 'flechettes' && file['format'] === BACKUP_FORMAT);
    const players = list(file['players'], player);
    const ids = new Set(players.map(({ id }) => id));
    check(ids.size === players.length);
    const results = list(file['results'], result);
    check(results.every(({ playerId }) => ids.has(playerId)));
    const settings = row(file['settings']);
    return {
      app: 'flechettes',
      format: BACKUP_FORMAT,
      exportedAt: date(file['exportedAt']),
      players,
      results,
      // Absent avant la 1.5.0.
      deletedPlayers: list(file['deletedPlayers'] ?? [], date),
      settings: {
        ...(settings['setsDefaults'] !== undefined && {
          setsDefaults: config(settings['setsDefaults']),
        }),
      },
    };
  } catch {
    return null;
  }
}
