import { Backup, BACKUP_FORMAT } from './backup-format';
import { Dataset, merge } from './merge';
import { Player } from './flechettes-db';

const EMPTY: Dataset = { players: [], results: [], deletedPlayers: [] };

function withoutPhoto(player: Player, id: number): Player {
  const copy = { ...player, id };
  delete copy.photo;
  return copy;
}

/** Écriture unique d'un même contenu : sans photo, et sans rien de propre à un appareil. */
function canonical({ players, results, deletedPlayers }: Dataset): Dataset {
  const sorted = [...players].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  const ids = new Map(sorted.map(({ id }, i) => [id, i + 1]));
  return {
    players: sorted.map((player, i) => withoutPhoto(player, i + 1)),
    results: results
      .map((result) => {
        const copy = { ...result, playerId: ids.get(result.playerId) ?? 0 };
        delete copy.id;
        return copy;
      })
      .sort((a, b) => (a.date === b.date ? a.playerId - b.playerId : a.date < b.date ? -1 : 1)),
    deletedPlayers: [...deletedPlayers].sort(),
  };
}

export const sameContent = (a: Dataset, b: Dataset): boolean =>
  JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));

/**
 * Nouveau fichier partagé, null s'il contient déjà tout. En cas d'écart sur une même partie, le
 * fichier l'emporte : deux appareils ne se corrigent pas l'un l'autre sans fin.
 */
export function nextShared(shared: Dataset | null, local: Dataset): Backup | null {
  const next = merge(shared ?? EMPTY, local);
  if (shared && sameContent(shared, next)) return null;
  return {
    app: 'flechettes',
    format: BACKUP_FORMAT,
    exportedAt: new Date().toISOString(),
    ...canonical(next),
    settings: {},
  };
}
