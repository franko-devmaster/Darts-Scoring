import { inject, Injectable } from '@angular/core';
import { CurrentGame, FlechettesDb, Result } from './flechettes-db';

const KEY = 1;

@Injectable({ providedIn: 'root' })
export class CurrentGameRepository {
  private readonly db = inject(FlechettesDb);

  load(): Promise<CurrentGame | undefined> {
    return this.db.currentGame.get(KEY);
  }

  /** Remplace la partie en cours et archive la précédente d'un seul bloc : jamais perdue ni comptée deux fois. */
  async save(game: CurrentGame | null, results: Result[] = []): Promise<void> {
    const { currentGame, players, results: archive } = this.db;
    await this.db.transaction('rw', currentGame, players, archive, async () => {
      if (game) await currentGame.put(game, KEY);
      else await currentGame.delete(KEY);
      if (!results.length) return;
      // Un joueur supprimé pendant la partie ne laisse pas de résultat.
      const known = new Set(await players.toCollection().primaryKeys());
      await archive.bulkAdd(results.filter((result) => known.has(result.playerId)));
    });
  }
}
