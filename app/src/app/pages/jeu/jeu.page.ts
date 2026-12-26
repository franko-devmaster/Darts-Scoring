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
import { suggestCheckout } from '../../game/checkout';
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
  private readonly advice = computed(() => {
    const game = this.store.game();
    const state = this.store.state();
    if (!game || !state) return [];
    return suggestCheckout(state.remaining[state.turn], 3 - state.volley.length, game.config.out);
  });
  /** Volée en cours ; les cases libres montrent la sortie conseillée. */
  protected readonly slots = computed(() => {
    const volley = this.volley();
    const aimed = this.aimed();
    return VISIT_SLOTS.map((slot) => {
      const aiming = slot === volley.length && aimed !== null;
      const dart = aiming ? aimed : volley[slot];
      const advised = dart ? undefined : this.advice()[slot - volley.length];
      const shown = dart ?? advised;
      return { label: shown ? dartLabel(shown) : '', aiming, advice: !!advised };
    });
  });
  protected readonly cards = computed(() => {
    const game = this.store.game();
    const state = this.store.state();
    if (!game || !state) return [];
    return game.players.map(({ name }, player) => ({
      name,
      remaining: state.remaining[player],
      tally: this.store.multi() ? { sets: state.sets[player], legs: state.legs[player] } : null,
      active: state.turn === player,
      lastVisit: state.visits.filter((visit) => visit.player === player).at(-1),
    }));
  });
  /** Résumé de la volée précédente, visible jusqu'à la prochaine fléchette. */
  protected readonly recap = computed(() => {
    const visit = this.store.state()?.visits.at(-1);
    if (!visit || this.volley().length) return null;
    const name = this.store.game()?.players[visit.player].name;
    const total = `${visit.darts.map(dartLabel).join(', ')} = ${visit.score}`;
    const text = visit.won
      ? `${name} gagne ${visit.won === 'set' ? 'le set' : 'la manche'} avec ${visit.score}`
      : `${name} : ${visit.bust ? 'volée annulée' : total}`;
    return { text, bust: visit.bust, won: visit.won !== null };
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
