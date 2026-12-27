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
import { IconComponent } from '../../components/icon/icon.component';
import { KeypadComponent } from '../../components/keypad/keypad.component';
import {
  ScoreCard,
  ScoreCardComponent,
  ScoreSlot,
} from '../../components/score-card/score-card.component';
import { GameDatastore } from '../../datastore/game.datastore';
import { PlayerDatastore } from '../../datastore/player.datastore';
import { SettingsDatastore } from '../../datastore/settings.datastore';
import { suggestCheckout } from '../../game/checkout';
import { Dart, dartLabel, dartsTotal, Visit } from '../../game/replay';
import { summarize } from '../../game/summary';
import { WakeLockService } from '../../services/wake-lock.service';

const VISIT_SLOTS = [0, 1, 2];
const INPUT_MODES = [
  { value: 'board', label: 'Cible' },
  { value: 'keypad', label: 'Chiffres' },
] as const;

function toSlot(dart: Dart | undefined, kind: ScoreSlot['kind'] = 'dart'): ScoreSlot {
  if (!dart) return { label: '', kind: 'empty' };
  return { label: dart.v ? dartLabel(dart) : '0', kind };
}

/** Ce que la carte du joueur annonce. S'il rejoue aussitôt, sa volée n'est visible nulle part ailleurs. */
function visitNews(visit: Visit, active: boolean): ScoreCard['news'] {
  if (visit.won)
    return {
      text: `${visit.won === 'set' ? 'Set gagné' : 'Manche gagnée'} avec ${visit.score}`,
      bust: false,
    };
  if (!active) return null;
  return visit.bust
    ? { text: 'Volée annulée', bust: true }
    : { text: `Volée ${visit.score}`, bust: false };
}

@Component({
  selector: 'app-jeu',
  imports: [BoardComponent, DialogComponent, IconComponent, KeypadComponent, ScoreCardComponent],
  templateUrl: './jeu.page.html',
  styleUrl: './jeu.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JeuPage {
  private readonly router = inject(Router);
  private readonly players = inject(PlayerDatastore);
  protected readonly store = inject(GameDatastore);
  protected readonly settings = inject(SettingsDatastore);
  protected readonly aimed = signal<Dart | null>(null);

  protected readonly modes = INPUT_MODES;

  protected readonly volley = computed(() => this.store.state()?.volley ?? []);
  private readonly advice = computed(() => {
    const game = this.store.game();
    const state = this.store.state();
    if (!game || !state) return [];
    return suggestCheckout(state.remaining[state.turn], 3 - state.volley.length, game.config.out);
  });
  /** Volée en cours ; les cases libres montrent la sortie conseillée. */
  private readonly slots = computed<ScoreSlot[]>(() => {
    const volley = this.volley();
    const aimed = this.aimed();
    return VISIT_SLOTS.map((slot) => {
      if (volley[slot]) return toSlot(volley[slot]);
      if (aimed && slot === volley.length) return toSlot(aimed, 'aiming');
      return toSlot(this.advice()[slot - volley.length], 'advice');
    });
  });
  /** La volée qui vient de finir, jusqu'à la prochaine fléchette. */
  private readonly justEnded = computed(() =>
    this.volley().length ? undefined : this.store.state()?.visits.at(-1),
  );
  protected readonly cards = computed<ScoreCard[]>(() => {
    const game = this.store.game();
    const state = this.store.state();
    if (!game || !state) return [];
    return game.players.map(({ id, name }, player) => {
      const active = state.turn === player;
      const last = state.visits.filter((visit) => visit.player === player).at(-1);
      const { average, darts } = summarize(state, player);
      return {
        name,
        photo: this.players.photoOf(id),
        guest: id === undefined,
        active,
        remaining: state.remaining[player],
        tally: this.store.multi() ? { sets: state.sets[player], legs: state.legs[player] } : null,
        slots: active ? this.slots() : VISIT_SLOTS.map((slot) => toSlot(last?.darts[slot])),
        total: active
          ? state.volley.length
            ? dartsTotal(state.volley)
            : null
          : (last?.score ?? null),
        bust: !active && !!last?.bust,
        news: last && last === this.justEnded() ? visitNews(last, active) : null,
        average,
        darts,
      };
    });
  });
  /** Annonce de la volée précédente pour VoiceOver ; à l'écran, les cartes la montrent. */
  protected readonly recap = computed(() => {
    const visit = this.justEnded();
    if (!visit) return '';
    const name = this.store.game()?.players[visit.player].name;
    if (visit.won)
      return `${name} gagne ${visit.won === 'set' ? 'le set' : 'la manche'} avec ${visit.score}`;
    return visit.bust
      ? `${name} : volée annulée`
      : `${name} : ${visit.darts.map(dartLabel).join(', ')} = ${visit.score}`;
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
