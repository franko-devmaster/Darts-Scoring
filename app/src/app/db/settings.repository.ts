import { inject, Injectable } from '@angular/core';
import { GameConfig } from '../game/replay';
import { FlechettesDb } from './flechettes-db';

const SETS_DEFAULTS = 'setsDefaults';
const LAST_EXPORT = 'lastExport';
const DELETED_PLAYERS = 'deletedPlayers';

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

  async loadLastExport(): Promise<string | undefined> {
    return (await this.db.settings.get(LAST_EXPORT)) as string | undefined;
  }

  async saveLastExport(date: string): Promise<void> {
    await this.db.settings.put(date, LAST_EXPORT);
  }
}
