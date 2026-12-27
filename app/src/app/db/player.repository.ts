import { inject, Injectable } from '@angular/core';
import { FlechettesDb, Player } from './flechettes-db';

@Injectable({ providedIn: 'root' })
export class PlayerRepository {
  private readonly db = inject(FlechettesDb);

  all(): Promise<Player[]> {
    return this.db.players.toArray();
  }

  async add(name: string): Promise<Player> {
    const player = { name, createdAt: new Date().toISOString() };
    return { ...player, id: await this.db.players.add(player as Player) };
  }

  async rename(id: number, name: string): Promise<void> {
    await this.db.players.update(id, { name });
  }

  /** Sans photo, retire celle du joueur. */
  async setPhoto(id: number, photo: string | undefined): Promise<void> {
    await this.db.players.update(id, { photo });
  }

  /** Efface le joueur et ses statistiques, ou rien. */
  async remove(id: number): Promise<void> {
    await this.db.transaction('rw', this.db.players, this.db.results, async () => {
      await this.db.players.delete(id);
      await this.db.results.where('playerId').equals(id).delete();
    });
  }
}
