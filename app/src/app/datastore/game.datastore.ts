import { computed, inject, Injectable, signal } from '@angular/core';
import { CurrentGameRepository } from '../db/current-game.repository';
import { CurrentGame, GamePlayer } from '../db/flechettes-db';
import { Dart, GameConfig, replay } from '../game/replay';

@Injectable({ providedIn: 'root' })
export class GameDatastore {
  private readonly repository = inject(CurrentGameRepository);
  private readonly _game = signal<CurrentGame | null>(null);
  private readonly _saveFailed = signal(false);
  private saving: Promise<void> = Promise.resolve();

  readonly game = this._game.asReadonly();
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
    return this.set({ config, players, darts: [] });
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

  /** Quitte la partie, terminée ou abandonnée. Rien n'est conservé pour les invités. */
  close(): Promise<void> {
    return this.set(null);
  }

  /** L'écran change tout de suite ; les écritures se suivent dans l'ordre. */
  private set(game: CurrentGame | null): Promise<void> {
    this._game.set(game);
    this.saving = this.saving
      .then(() => this.repository.save(game))
      .then(
        () => this._saveFailed.set(false),
        () => this._saveFailed.set(true),
      );
    return this.saving;
  }
}
