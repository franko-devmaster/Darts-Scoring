import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { GameDatastore } from '../../datastore/game.datastore';
import { summarize } from '../../game/summary';

@Component({
  selector: 'app-fin',
  imports: [DecimalPipe],
  templateUrl: './fin.page.html',
  styleUrl: './fin.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FinPage {
  protected readonly store = inject(GameDatastore);
  private readonly router = inject(Router);

  protected readonly title = computed(() => {
    const players = this.store.game()?.players ?? [];
    const winner = this.store.state()?.winner ?? 0;
    return players.length === 1
      ? 'Entraînement terminé'
      : `${players[winner]?.name ?? ''} gagne la partie`;
  });
  protected readonly rows = computed(() => {
    const state = this.store.state();
    if (!state) return [];
    return (this.store.game()?.players ?? []).map(({ name }, player) => ({
      name,
      ...summarize(state, player),
    }));
  });

  protected correct(): void {
    void this.store.undo();
    void this.router.navigateByUrl('/jeu', { replaceUrl: true });
  }

  protected rematch(): void {
    void this.store.rematch();
    void this.router.navigateByUrl('/jeu', { replaceUrl: true });
  }

  protected leave(): void {
    void this.store.close();
    void this.router.navigateByUrl('/', { replaceUrl: true });
  }
}
