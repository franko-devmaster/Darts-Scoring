import { inject, Injectable, signal } from '@angular/core';
import { SettingsRepository } from '../db/settings.repository';
import { GameConfig } from '../game/replay';

@Injectable({ providedIn: 'root' })
export class SettingsDatastore {
  private readonly repository = inject(SettingsRepository);
  private readonly _setsDefaults = signal<GameConfig>({
    start: 501,
    out: 'double',
    legs: 3,
    sets: 2,
  });
  private readonly _saveFailed = signal(false);

  /** Valeurs proposées à chaque nouvelle partie en sets. */
  readonly setsDefaults = this._setsDefaults.asReadonly();
  private readonly _lastPlayers = signal<number[]>([]);
  /** Joueurs enregistrés de la dernière partie, dans l'ordre. */
  readonly lastPlayers = this._lastPlayers.asReadonly();
  readonly saveFailed = this._saveFailed.asReadonly();

  async load(): Promise<void> {
    try {
      const stored = await this.repository.loadSetsDefaults();
      if (stored) this._setsDefaults.set(stored);
      this._lastPlayers.set((await this.repository.loadLastPlayers()) ?? []);
    } catch {
      this._saveFailed.set(true);
    }
  }

  async setSetsDefaults(config: GameConfig): Promise<void> {
    this._setsDefaults.set(config);
    await this.write(this.repository.saveSetsDefaults(config));
  }

  async setLastPlayers(ids: number[]): Promise<void> {
    this._lastPlayers.set(ids);
    await this.write(this.repository.saveLastPlayers(ids));
  }

  private async write(saving: Promise<void>): Promise<void> {
    try {
      await saving;
      this._saveFailed.set(false);
    } catch {
      this._saveFailed.set(true);
    }
  }
}
