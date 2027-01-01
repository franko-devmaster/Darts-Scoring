import { inject, Injectable } from '@angular/core';
import { GameConfig } from '../game/replay';
import { SyncAccess } from '../services/github-file.service';
import { FlechettesDb } from './flechettes-db';

const SETS_DEFAULTS = 'setsDefaults';
const LAST_EXPORT = 'lastExport';
const DELETED_PLAYERS = 'deletedPlayers';
const SYNC_ACCESS = 'syncAccess';
const LAST_SYNC = 'lastSync';

@Injectable({ providedIn: 'root' })
export class SettingsRepository {
  private readonly db = inject(FlechettesDb);

  async loadSetsDefaults(): Promise<GameConfig | undefined> {
    return (await this.db.settings.get(SETS_DEFAULTS)) as GameConfig | undefined;
  }

  async saveSetsDefaults(config: GameConfig): Promise<void> {
    await this.db.settings.put(config, SETS_DEFAULTS);
  }

  async loadDeletedPlayers(): Promise<string[]> {
    return ((await this.db.settings.get(DELETED_PLAYERS)) as string[] | undefined) ?? [];
  }

  async saveDeletedPlayers(identities: string[]): Promise<void> {
    await this.db.settings.put(identities, DELETED_PLAYERS);
  }

  /** Jamais dans une sauvegarde : la clé reste sur l'appareil. */
  async loadSyncAccess(): Promise<SyncAccess | undefined> {
    return (await this.db.settings.get(SYNC_ACCESS)) as SyncAccess | undefined;
  }

  async saveSyncAccess(access: SyncAccess): Promise<void> {
    await this.db.settings.put(access, SYNC_ACCESS);
  }

  async loadLastSync(): Promise<string | undefined> {
    return (await this.db.settings.get(LAST_SYNC)) as string | undefined;
  }

  async saveLastSync(date: string): Promise<void> {
    await this.db.settings.put(date, LAST_SYNC);
  }

  async clearSync(): Promise<void> {
    await this.db.settings.bulkDelete([SYNC_ACCESS, LAST_SYNC]);
  }

  async loadLastExport(): Promise<string | undefined> {
    return (await this.db.settings.get(LAST_EXPORT)) as string | undefined;
  }

  async saveLastExport(date: string): Promise<void> {
    await this.db.settings.put(date, LAST_EXPORT);
  }
}
