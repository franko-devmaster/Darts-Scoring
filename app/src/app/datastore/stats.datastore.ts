import { computed, inject, Injectable, signal } from '@angular/core';
import { Result } from '../db/flechettes-db';
import { ResultRepository } from '../db/result.repository';
import { playerStats } from '../game/stats';
import { dailyAverages, Period, withinPeriod } from '../game/trend';
import { GameDatastore } from './game.datastore';
import { PlayerDatastore } from './player.datastore';

@Injectable({ providedIn: 'root' })
export class StatsDatastore {
  private readonly repository = inject(ResultRepository);
  private readonly game = inject(GameDatastore);
  private readonly players = inject(PlayerDatastore);
  private readonly results = signal<Result[]>([]);
  private readonly _loadFailed = signal(false);

  readonly loadFailed = this._loadFailed.asReadonly();
  readonly period = signal<Period>('quarter');
  private readonly inPeriod = computed(() =>
    withinPeriod(this.results(), this.period(), new Date()),
  );
  /** Aucune partie, toutes périodes confondues. */
  readonly empty = computed(() => !this.results().length);
  readonly periodEmpty = computed(() => !this.inPeriod().length);
  /** Une entrée par joueur enregistré, même sans partie. */
  readonly stats = computed(() =>
    this.players.players().map(({ id, name, createdAt }, _, all) => {
      const results = this.inPeriod().filter((result) => result.playerId === id);
      return {
        id,
        name,
        // Ordre de création : mêmes couleurs sur tous les appareils, et un ajout ne change rien.
        rank: all.filter(
          (other) =>
            other.createdAt < createdAt || (other.createdAt === createdAt && other.id < id),
        ).length,
        stats: playerStats(results),
        trend: dailyAverages(results),
      };
    }),
  );

  async load(): Promise<void> {
    try {
      // La partie qu'on vient de quitter est peut-être encore en cours d'archivage.
      await this.game.saved();
      this.results.set(await this.repository.all());
      this._loadFailed.set(false);
    } catch {
      this._loadFailed.set(true);
    }
  }
}
