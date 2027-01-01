import { inject, Injectable } from '@angular/core';
import { Backup, BACKUP_FORMAT } from './backup-format';
import { FlechettesDb } from './flechettes-db';
import { Dataset, merge, Merge } from './merge';
import { SettingsRepository } from './settings.repository';
import { sameContent } from './shared-file';

@Injectable({ providedIn: 'root' })
export class BackupRepository {
  private readonly db = inject(FlechettesDb);
  private readonly settings = inject(SettingsRepository);

  async read(): Promise<Backup> {
    const { players, results, settings } = this.db;
    return this.db.transaction('r', players, results, settings, async () => ({
      app: 'flechettes' as const,
      format: BACKUP_FORMAT,
      exportedAt: new Date().toISOString(),
      players: await players.toArray(),
      results: await results.toArray(),
      deletedPlayers: await this.settings.loadDeletedPlayers(),
      settings: {
        setsDefaults: await this.settings.loadSetsDefaults(),
      },
    }));
  }

  /** Remplace toutes les données, ou n'en change aucune. */
  async replace(backup: Backup): Promise<void> {
    const { players, results, settings } = this.db;
    await this.db.transaction('rw', players, results, settings, async () => {
      await Promise.all([players.clear(), results.clear(), settings.clear()]);
      await players.bulkAdd(backup.players);
      await results.bulkAdd(backup.results);
      await this.settings.saveDeletedPlayers(backup.deletedPlayers);
      const { setsDefaults } = backup.settings;
      if (setsDefaults) await this.settings.saveSetsDefaults(setsDefaults);
      await this.settings.saveLastExport(backup.exportedAt);
    });
  }

  /** Ce que la fusion changerait, sans rien écrire. */
  async preview(backup: Backup): Promise<Merge> {
    return merge(await this.read(), backup);
  }

  /** Ajoute les données de la sauvegarde à celles d'ici, ou n'en change aucune. Les réglages restent. */
  async merge(backup: Backup): Promise<Merge> {
    const { players, results, settings } = this.db;
    return this.db.transaction('rw', players, results, settings, async () => {
      const merged = await this.preview(backup);
      await this.store(merged);
      return merged;
    });
  }

  /**
   * Fusion demandée par la synchronisation. N'écrit que s'il y a du nouveau, et rien si un joueur
   * de `playing` perdait son numéro. Vrai si les données ont changé.
   */
  async receive(shared: Dataset, playing: number[]): Promise<boolean> {
    const { players, results, settings } = this.db;
    return this.db.transaction('rw', players, results, settings, async () => {
      const local = await this.read();
      const merged = merge(local, shared);
      const kept = new Set(merged.players.map(({ id }) => id));
      if (sameContent(local, merged) || !playing.every((id) => kept.has(id))) return false;
      await this.store(merged);
      return true;
    });
  }

  private async store(merged: Merge): Promise<void> {
    const { players, results } = this.db;
    await Promise.all([players.clear(), results.clear()]);
    await players.bulkAdd(merged.players);
    await results.bulkAdd(merged.results);
    await this.settings.saveDeletedPlayers(merged.deletedPlayers);
  }
}
