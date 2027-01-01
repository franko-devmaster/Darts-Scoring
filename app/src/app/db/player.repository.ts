import { inject, Injectable } from '@angular/core';
import { FlechettesDb, Player } from './flechettes-db';
import { SettingsRepository } from './settings.repository';

@Injectable({ providedIn: 'root' })
export class PlayerRepository {
  private readonly db = inject(FlechettesDb);
  private readonly settings = inject(SettingsRepository);

  all(): Promise<Player[]> {
    return this.db.players.toArray();
  }

  async add(name: string): Promise<Player> {
    const player = { name, createdAt: new Date().toISOString() };
    return { ...player, id: await this.db.players.add(player as Player) };
  }

  async rename(id: number, name: string): Promise<void> {
    await this.db.players.update(id, { name, renamedAt: new Date().toISOString() });
  }

  /** Sans photo, retire celle du joueur. */
  async setPhoto(id: number, photo: string | undefined): Promise<void> {
    await this.db.players.update(id, { photo });
  }

  /** Efface le joueur et ses statistiques, ou rien. Son identité est retenue pour les fusions. */
  async remove(id: number): Promise<void> {
    const { players, results, settings } = this.db;
    await this.db.transaction('rw', players, results, settings, async () => {
      const player = await players.get(id);
      if (!player) return;
      const deleted = await this.settings.loadDeletedPlayers();
      const { createdAt, aliases = [] } = player;
      await this.settings.saveDeletedPlayers([...deleted, createdAt, ...aliases]);
      await players.delete(id);
      await results.where('playerId').equals(id).delete();
    });
  }
}
