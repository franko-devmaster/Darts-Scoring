import { inject, Injectable } from '@angular/core';
import { CurrentGame, FlechettesDb } from './flechettes-db';

const KEY = 1;

@Injectable({ providedIn: 'root' })
export class CurrentGameRepository {
  private readonly db = inject(FlechettesDb);

  load(): Promise<CurrentGame | undefined> {
    return this.db.currentGame.get(KEY);
  }

  async save(game: CurrentGame | null): Promise<void> {
    if (game) await this.db.currentGame.put(game, KEY);
    else await this.db.currentGame.delete(KEY);
  }
}
