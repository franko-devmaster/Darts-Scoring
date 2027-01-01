import { inject, Injectable, signal } from '@angular/core';
import { Backup } from '../db/backup-format';
import { Merge } from '../db/merge';
import { BackupRepository } from '../db/backup.repository';
import { ResultRepository } from '../db/result.repository';
import { SettingsRepository } from '../db/settings.repository';
import { FileShareService } from '../services/file-share.service';
import { GameDatastore } from './game.datastore';
import { PlayerDatastore } from './player.datastore';
import { SettingsDatastore } from './settings.datastore';

const REMINDER_MS = 30 * 24 * 60 * 60 * 1000;

/** Vrai si une partie non sauvegardée existe et que la dernière sauvegarde, ou à défaut la première partie, a plus de 30 jours. */
export function backupDue(lastExport: string | null, dates: string[], now: Date): boolean {
  const pending = dates.filter((date) => !lastExport || date > lastExport).sort();
  if (!pending.length) return false;
  return now.getTime() - Date.parse(lastExport ?? pending[0]) > REMINDER_MS;
}

@Injectable({ providedIn: 'root' })
export class BackupDatastore {
  private readonly repository = inject(BackupRepository);
  private readonly settingsRepository = inject(SettingsRepository);
  private readonly results = inject(ResultRepository);
  private readonly files = inject(FileShareService);
  private readonly game = inject(GameDatastore);
  private readonly players = inject(PlayerDatastore);
  private readonly settings = inject(SettingsDatastore);
  private readonly _lastExport = signal<string | null>(null);
  private readonly _due = signal(false);

  readonly lastExport = this._lastExport.asReadonly();
  /** Vrai s'il faut rappeler de sauvegarder. */
  readonly due = this._due.asReadonly();

  async refresh(): Promise<void> {
    try {
      await this.game.saved();
      const lastExport = (await this.settingsRepository.loadLastExport()) ?? null;
      const dates = (await this.results.all()).map(({ date }) => date);
      this._lastExport.set(lastExport);
      this._due.set(backupDue(lastExport, dates, new Date()));
    } catch {
      // Sans lecture possible, pas de rappel : les autres écrans signalent déjà le problème.
    }
  }

  async export(): Promise<'shared' | 'downloaded' | 'cancelled' | 'failed'> {
    try {
      await this.game.saved();
      const backup = await this.repository.read();
      const name = `flechettes-${backup.exportedAt.slice(0, 10)}.json`;
      const file = new File([JSON.stringify(backup)], name, { type: 'application/json' });
      const outcome = await this.files.deliver(file);
      if (outcome !== 'cancelled') {
        await this.settingsRepository.saveLastExport(backup.exportedAt);
        await this.refresh();
      }
      return outcome;
    } catch {
      return 'failed';
    }
  }

  /** Remplace toutes les données. Refusé pendant une partie, dont les joueurs pourraient disparaître. */
  async restore(backup: Backup): Promise<'done' | 'playing' | 'failed'> {
    const outcome = await this.write(async () => {
      await this.repository.replace(backup);
      return 'done' as const;
    });
    await this.settings.load();
    return outcome;
  }

  /** Ce que la fusion changerait, null si les données sont illisibles. */
  async preview(backup: Backup): Promise<Merge | null> {
    try {
      await this.game.saved();
      return await this.repository.preview(backup);
    } catch {
      return null;
    }
  }

  /** Ajoute ce que la sauvegarde a en plus. Refusé pendant une partie, comme la restauration. */
  merge(backup: Backup): Promise<Merge | 'playing' | 'failed'> {
    return this.write(() => this.repository.merge(backup));
  }

  private async write<T>(change: () => Promise<T>): Promise<T | 'playing' | 'failed'> {
    if (this.game.game()) return 'playing';
    try {
      await this.game.saved();
      const outcome = await change();
      await Promise.all([this.players.load(), this.refresh()]);
      return outcome;
    } catch {
      return 'failed';
    }
  }
}
