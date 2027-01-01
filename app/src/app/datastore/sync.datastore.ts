import { computed, DOCUMENT, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { parseBackup } from '../db/backup-format';
import { BackupRepository } from '../db/backup.repository';
import { SettingsRepository } from '../db/settings.repository';
import { nextShared } from '../db/shared-file';
import {
  GithubFileService,
  SyncAccess,
  SyncError,
  SyncFailure,
} from '../services/github-file.service';
import { GameDatastore } from './game.datastore';
import { PlayerDatastore } from './player.datastore';

const ATTEMPTS = 4;

/** Accepte aussi l'adresse du dépôt, telle que le navigateur la donne. */
const repoName = (text: string) =>
  text
    .trim()
    .replace(/^https:\/\/github\.com\//, '')
    .replace(/(\.git)?\/?$/, '');

/** Échange avec le fichier partagé, sans jamais bloquer la saisie ni afficher de message en jeu. */
@Injectable({ providedIn: 'root' })
export class SyncDatastore {
  private readonly github = inject(GithubFileService);
  private readonly repository = inject(BackupRepository);
  private readonly settings = inject(SettingsRepository);
  private readonly game = inject(GameDatastore);
  private readonly players = inject(PlayerDatastore);
  private readonly document = inject(DOCUMENT);
  private readonly access = signal<SyncAccess | null>(null);
  private readonly _lastSync = signal<string | null>(null);
  private readonly _running = signal(false);
  private readonly _error = signal<SyncError | null>(null);
  private current: Promise<void> | null = null;
  private again = false;

  readonly enabled = computed(() => !!this.access());
  readonly repo = computed(() => this.access()?.repo ?? null);
  readonly lastSync = this._lastSync.asReadonly();
  readonly running = this._running.asReadonly();
  /** Raison du dernier échec, null après une réussite. */
  readonly error = this._error.asReadonly();

  async load(): Promise<void> {
    try {
      this.access.set((await this.settings.loadSyncAccess()) ?? null);
      this._lastSync.set((await this.settings.loadLastSync()) ?? null);
    } catch {
      // Sans réglages lisibles, l'application fonctionne sans synchronisation.
    }
  }

  /** Synchronise au lancement, après chaque partie archivée, au retour au premier plan et du réseau. */
  watch(): void {
    effect(() => {
      this.game.archived();
      untracked(() => void this.sync());
    });
    this.document.addEventListener('visibilitychange', () => {
      if (this.document.visibilityState === 'visible') void this.sync();
    });
    this.document.defaultView?.addEventListener('online', () => void this.sync());
  }

  /** Vérifie et retient l'accès, puis synchronise. L'accès précédent reste en cas de refus. */
  async activate(repo: string, token: string): Promise<SyncError | 'format' | null> {
    const access = { repo: repoName(repo), token: token.trim() };
    if (!/^[\w.-]+\/[\w.-]+$/.test(access.repo) || !/^\w+$/.test(access.token)) return 'format';
    try {
      await this.github.check(access);
      await this.settings.saveSyncAccess(access);
    } catch (error) {
      return error instanceof SyncFailure ? error.reason : 'failed';
    }
    this.access.set(access);
    await this.sync();
    return null;
  }

  /** Oublie la clé. Les données restent ici et dans le dépôt. */
  async disable(): Promise<void> {
    try {
      await this.settings.clearSync();
    } catch {
      this._error.set('failed');
      return;
    }
    this.access.set(null);
    this._lastSync.set(null);
    this._error.set(null);
  }

  /** Une seule à la fois ; une demande arrivée entre-temps en relance une ensuite. */
  sync(): Promise<void> {
    if (this.current) {
      this.again = true;
      return this.current;
    }
    this.current = this.run().finally(() => (this.current = null));
    return this.current;
  }

  private async run(): Promise<void> {
    do {
      this.again = false;
      const access = this.access();
      if (!access) return;
      this._running.set(true);
      try {
        await this.exchange(access);
        if (this.access() !== access) continue;
        const date = new Date().toISOString();
        await this.settings.saveLastSync(date);
        this._lastSync.set(date);
        this._error.set(null);
      } catch (error) {
        this._error.set(error instanceof SyncFailure ? error.reason : 'failed');
      } finally {
        this._running.set(false);
      }
    } while (this.again);
  }

  private async exchange(access: SyncAccess): Promise<void> {
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      const file = await this.github.read(access);
      const shared = file && parseBackup(file.text);
      // Un fichier écrit par une version plus récente n'est jamais écrasé.
      if (file && !shared) throw new SyncFailure('unreadable');
      await this.game.saved();
      const next = nextShared(shared, await this.repository.read());
      if (next) {
        const outcome = await this.github.write(access, JSON.stringify(next), file?.sha);
        if (outcome === 'conflict') continue;
      }
      const received = next ?? shared;
      // Les joueurs de la partie en cours gardent leur numéro ; sinon, la réception attend sa fin.
      const playing = (this.game.game()?.players ?? []).flatMap(({ id }) => (id ? [id] : []));
      if (received && (await this.repository.receive(received, playing))) await this.players.load();
      return;
    }
    throw new SyncFailure('failed');
  }
}
