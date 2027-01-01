import { inject, Injectable } from '@angular/core';
import { Backup, BACKUP_FORMAT } from './backup-format';
import { FlechettesDb } from './flechettes-db';
import { merge, Merge } from './merge';
import { SettingsRepository } from './settings.repository';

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
      await Promise.all([players.clear(), results.clear()]);
      await players.bulkAdd(merged.players);
      await results.bulkAdd(merged.results);
      await this.settings.saveDeletedPlayers(merged.deletedPlayers);
      return merged;
    });
  }
}
