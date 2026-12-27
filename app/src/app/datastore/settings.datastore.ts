import { inject, Injectable, signal } from '@angular/core';
import { InputMode } from '../db/flechettes-db';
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
  private readonly _inputMode = signal<InputMode>('board');
  private readonly _saveFailed = signal(false);

  /** Valeurs proposées à chaque nouvelle partie en sets. */
  readonly setsDefaults = this._setsDefaults.asReadonly();
  /** Dernière saisie choisie : cible ou chiffres. */
  readonly inputMode = this._inputMode.asReadonly();
  readonly saveFailed = this._saveFailed.asReadonly();

  async load(): Promise<void> {
    try {
      const stored = await this.repository.loadSetsDefaults();
      if (stored) this._setsDefaults.set(stored);
      this._inputMode.set((await this.repository.loadInputMode()) ?? 'board');
    } catch {
      this._saveFailed.set(true);
    }
  }

  async setSetsDefaults(config: GameConfig): Promise<void> {
    this._setsDefaults.set(config);
    await this.write(this.repository.saveSetsDefaults(config));
  }

  async setInputMode(mode: InputMode): Promise<void> {
    this._inputMode.set(mode);
    await this.write(this.repository.saveInputMode(mode));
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
