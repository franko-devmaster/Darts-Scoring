import { inject, Injectable } from '@angular/core';
import { GameConfig } from '../game/replay';
import { FlechettesDb } from './flechettes-db';

const SETS_DEFAULTS = 'setsDefaults';

@Injectable({ providedIn: 'root' })
export class SettingsRepository {
  private readonly db = inject(FlechettesDb);

  async loadSetsDefaults(): Promise<GameConfig | undefined> {
    return (await this.db.settings.get(SETS_DEFAULTS)) as GameConfig | undefined;
  }

  async saveSetsDefaults(config: GameConfig): Promise<void> {
    await this.db.settings.put(config, SETS_DEFAULTS);
  }
}
