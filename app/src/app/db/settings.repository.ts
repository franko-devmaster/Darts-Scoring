import { inject, Injectable } from '@angular/core';
import { GameConfig } from '../game/replay';
import { FlechettesDb, InputMode } from './flechettes-db';

const SETS_DEFAULTS = 'setsDefaults';
const INPUT_MODE = 'inputMode';
const LAST_EXPORT = 'lastExport';

@Injectable({ providedIn: 'root' })
export class SettingsRepository {
  private readonly db = inject(FlechettesDb);

  async loadSetsDefaults(): Promise<GameConfig | undefined> {
    return (await this.db.settings.get(SETS_DEFAULTS)) as GameConfig | undefined;
  }

  async saveSetsDefaults(config: GameConfig): Promise<void> {
    await this.db.settings.put(config, SETS_DEFAULTS);
  }

  async loadInputMode(): Promise<InputMode | undefined> {
    return (await this.db.settings.get(INPUT_MODE)) as InputMode | undefined;
  }

  async saveInputMode(mode: InputMode): Promise<void> {
    await this.db.settings.put(mode, INPUT_MODE);
  }

  async loadLastExport(): Promise<string | undefined> {
    return (await this.db.settings.get(LAST_EXPORT)) as string | undefined;
  }

  async saveLastExport(date: string): Promise<void> {
    await this.db.settings.put(date, LAST_EXPORT);
  }
}
