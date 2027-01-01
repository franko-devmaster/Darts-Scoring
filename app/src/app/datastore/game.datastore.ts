import { computed, inject, Injectable, signal } from '@angular/core';
import { CurrentGameRepository } from '../db/current-game.repository';
import { CurrentGame, GamePlayer, Result } from '../db/flechettes-db';
import { Dart, GameConfig, replay } from '../game/replay';
import { playerResult } from '../game/stats';

@Injectable({ providedIn: 'root' })
export class GameDatastore {
  private readonly repository = inject(CurrentGameRepository);
  private readonly _game = signal<CurrentGame | null>(null);
  private readonly _saveFailed = signal(false);
  private readonly _archived = signal(0);
  private saving: Promise<void> = Promise.resolve();
  /** Résultats dont l'écriture a échoué, repris avec la suivante. */
  private unsaved: Result[] = [];

  readonly game = this._game.asReadonly();
  /** Nombre d'archivages réussis depuis le lancement. */
  readonly archived = this._archived.asReadonly();
  /** Vrai si la dernière écriture a échoué : la partie continue, mais ne survivrait pas à une fermeture. */
  readonly saveFailed = this._saveFailed.asReadonly();
  readonly state = computed(() => {
    const game = this._game();
    return game && replay(game.config, game.players.length, game.darts);
  });

  /** Vrai si la partie compte plusieurs manches ou plusieurs sets. */
  readonly multi = computed(() => {
    const config = this._game()?.config;
    return !!config && config.legs * config.sets > 1;
  });

  async load(): Promise<void> {
    try {
      this._game.set((await this.repository.load()) ?? null);
    } catch {
      this._saveFailed.set(true);
    }
  }

  start(config: GameConfig, players: GamePlayer[]): Promise<void> {
    const archived = this.results();
    return this.set(
      { config, players: players.map(({ id, name }) => (id ? { id, name } : { name })), darts: [] },
      archived,
    );
  }

  throwDart(dart: Dart): Promise<void> {
    const game = this._game();
    if (!game || this.state()?.winner !== null) return Promise.resolve();
    return this.set({ ...game, darts: [...game.darts, dart] });
  }

  undo(): Promise<void> {
    const game = this._game();
    if (!game?.darts.length) return Promise.resolve();
    return this.set({ ...game, darts: game.darts.slice(0, -1) });
  }

  rematch(): Promise<void> {
    const game = this._game();
    return game ? this.start(game.config, game.players) : Promise.resolve();
  }

  /** Quitte la partie : terminée, elle est archivée pour les joueurs enregistrés ; sinon elle est effacée. */
  close(): Promise<void> {
    return this.set(null, this.results());
  }

  /** Attend la fin des écritures demandées jusqu'ici. */
  saved(): Promise<void> {
    return this.saving;
  }

  private results(): Result[] {
    const game = this._game();
    const state = this.state();
    if (!game || !state || state.winner === null) return [];
    const date = new Date().toISOString();
    return game.players.flatMap(({ id }, player) =>
      id ? [{ playerId: id, date, ...playerResult(game.config, state, player) }] : [],
    );
  }

  /** L'écran change tout de suite ; les écritures se suivent dans l'ordre. */
  private set(game: CurrentGame | null, results: Result[] = []): Promise<void> {
    this._game.set(game);
    this.saving = this.saving.then(async () => {
      const batch = [...this.unsaved, ...results];
      try {
        await this.repository.save(game, batch);
        this.unsaved = [];
        if (batch.length) this._archived.update((count) => count + 1);
        this._saveFailed.set(false);
      } catch {
        this.unsaved = batch;
        this._saveFailed.set(true);
      }
    });
    return this.saving;
  }
}
