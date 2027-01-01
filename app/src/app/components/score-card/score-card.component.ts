import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AvatarComponent } from '../avatar/avatar.component';

export interface ScoreSlot {
  label: string;
  /** `advice` : sortie conseillée. */
  kind: 'dart' | 'advice' | 'empty';
}

export interface ScoreCard {
  name: string;
  photo?: string;
  guest: boolean;
  active: boolean;
  /** Joueurs à passer avant son tour, 0 pour l'actif. */
  wait: number;
  remaining: number;
  /** Sets et manches gagnés, dans une partie qui en compte plusieurs. */
  tally: { sets: number; legs: number } | null;
  /** Volée en cours du joueur actif, sinon sa dernière volée. */
  slots: ScoreSlot[];
  total: number | null;
  bust: boolean;
  /** Événement de la volée qui vient de finir. */
  news: { text: string; bust: boolean } | null;
  /** Sur toute la partie. */
  average: number | null;
  darts: number;
}

/** Carte d'un joueur. Toutes ont la même taille : l'actif se distingue par la couleur et le libellé. */
@Component({
  selector: 'app-score-card',
  imports: [AvatarComponent, DecimalPipe],
  template: `
    @let c = card();
    <div class="layout">
      <div class="who">
        <app-avatar [name]="c.name" [photo]="c.photo" />
        <div class="identity">
          <p class="name">{{ c.name }}</p>
          <p class="info">
            @if (c.active) {
              <span>Joueur actif</span>
            } @else if (c.guest && !c.news) {
              <span>Invité</span>
            }
            @if (c.news; as news) {
              <span class="news" [class.bust]="news.bust">{{ news.text }}</span>
            }
          </p>
        </div>
        @if (c.tally; as tally) {
          <p class="tally">
            <span
              ><b>{{ tally.sets }}</b> {{ tally.sets > 1 ? 'sets' : 'set' }}</span
            >
            <span
              ><b>{{ tally.legs }}</b> {{ tally.legs > 1 ? 'manches' : 'manche' }}</span
            >
          </p>
        }
      </div>
      <p class="remaining">{{ c.remaining }}</p>
      <div class="visit">
        <div class="slots">
          @for (slot of c.slots; track $index) {
            <span class="slot" [class]="slot.kind">
              @if (slot.kind === 'advice') {
                <span class="visually-hidden">Sortie </span>
              }
              {{ slot.label }}
            </span>
          }
        </div>
        <p class="total" [class.bust]="c.bust">
          @if (c.bust) {
            Annulée
          } @else if (c.total !== null) {
            {{ c.total }}
          } @else if (c.slots[0].kind === 'advice') {
            <small>Sortie possible</small>
          }
        </p>
      </div>
      <p class="stats">
        <b>{{ c.average === null ? '-' : (c.average | number: '1.1-1') }}</b>
        <small class="stats-label">moyenne</small>
        <span>{{ c.darts }} {{ c.darts > 1 ? 'fléchettes' : 'fléchette' }}</span>
      </p>
    </div>
  `,
  styleUrl: './score-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.active]': 'card().active',
    '[class.with-tally]': '!!card().tally',
    '[attr.aria-current]': 'card().active || null',
  },
})
export class ScoreCardComponent {
  readonly card = input.required<ScoreCard>();
}
