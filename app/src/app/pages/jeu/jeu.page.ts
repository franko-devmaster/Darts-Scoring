import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { BoardComponent } from '../../components/board/board.component';
import { DialogComponent } from '../../components/dialog/dialog.component';
import { ScoreCardComponent } from '../../components/score-card/score-card.component';
import { GameDatastore } from '../../datastore/game.datastore';
import { Dart, dartLabel, dartsTotal } from '../../game/replay';
import { WakeLockService } from '../../services/wake-lock.service';

const VISIT_SLOTS = [0, 1, 2];

@Component({
  selector: 'app-jeu',
  imports: [BoardComponent, DialogComponent, ScoreCardComponent],
  templateUrl: './jeu.page.html',
  styleUrl: './jeu.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JeuPage {
  private readonly router = inject(Router);
  protected readonly store = inject(GameDatastore);
  protected readonly aimed = signal<Dart | null>(null);

  protected readonly volley = computed(() => this.store.state()?.volley ?? []);
  protected readonly total = computed(() => dartsTotal(this.volley()));
  protected readonly slots = computed(() => {
    const volley = this.volley();
    const aimed = this.aimed();
    return VISIT_SLOTS.map((slot) => {
      const aiming = slot === volley.length && aimed !== null;
      const dart = aiming ? aimed : volley[slot];
      return { label: dart ? dartLabel(dart) : '', aiming };
    });
  });
  protected readonly cards = computed(() => {
    const game = this.store.game();
    const state = this.store.state();
    if (!game || !state) return [];
    return game.players.map(({ name }, player) => ({
      name,
      remaining: state.remaining[player],
      active: state.turn === player,
      lastVisit: state.visits.filter((visit) => visit.player === player).at(-1),
    }));
  });
  /** Résumé de la volée précédente, visible jusqu'à la prochaine fléchette. */
  protected readonly recap = computed(() => {
    const visit = this.store.state()?.visits.at(-1);
    if (!visit || this.volley().length) return null;
    const name = this.store.game()?.players[visit.player].name;
    const detail = visit.bust
      ? 'volée annulée'
      : `${visit.darts.map(dartLabel).join(', ')} = ${visit.score}`;
    return { text: `${name} : ${detail}`, bust: visit.bust };
  });

  constructor() {
    const wakeLock = inject(WakeLockService);
    void wakeLock.enable();
    inject(DestroyRef).onDestroy(() => void wakeLock.disable());
  }

  protected throwDart(dart: Dart): void {
    void this.store.throwDart(dart);
    if (this.store.state()?.winner !== null)
      void this.router.navigateByUrl('/fin', { replaceUrl: true });
  }

  protected pause(): void {
    void this.router.navigateByUrl('/');
  }

  protected abandon(): void {
    void this.store.close();
    void this.router.navigateByUrl('/');
  }
}
