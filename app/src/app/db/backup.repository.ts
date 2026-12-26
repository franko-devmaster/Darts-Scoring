import { inject, Injectable } from '@angular/core';
import { Backup, BACKUP_FORMAT } from './backup-format';
import { FlechettesDb } from './flechettes-db';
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
      settings: {
        setsDefaults: await this.settings.loadSetsDefaults(),
        lastPlayers: (await this.settings.loadLastPlayers()) ?? [],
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
      const { setsDefaults, lastPlayers } = backup.settings;
      if (setsDefaults) await this.settings.saveSetsDefaults(setsDefaults);
      await this.settings.saveLastPlayers(lastPlayers);
      await this.settings.saveLastExport(backup.exportedAt);
    });
  }
}
