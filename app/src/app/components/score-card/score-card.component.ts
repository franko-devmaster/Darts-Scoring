import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Visit } from '../../game/replay';

/** Carte d'un joueur. Toutes ont la même taille : l'actif se distingue par la couleur et le libellé. */
@Component({
  selector: 'app-score-card',
  template: `
    <p class="name">{{ name() }}</p>
    <p class="info">
      @if (active()) {
        Joueur actif
      } @else if (lastVisit(); as visit) {
        {{ visit.bust ? 'Volée annulée' : 'Volée ' + visit.score }}
      }
    </p>
    @if (tally(); as tally) {
      <p class="tally">
        <span
          ><b>{{ tally.sets }}</b> {{ tally.sets > 1 ? 'sets' : 'set' }}</span
        >
        <span
          ><b>{{ tally.legs }}</b> {{ tally.legs > 1 ? 'manches' : 'manche' }}</span
        >
      </p>
    }
    <p class="remaining">{{ remaining() }}</p>
  `,
  styleUrl: './score-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.active]': 'active()', '[attr.aria-current]': 'active() || null' },
})
export class ScoreCardComponent {
  readonly name = input.required<string>();
  readonly remaining = input.required<number>();
  readonly lastVisit = input<Visit>();
  /** Sets et manches gagnés, dans une partie qui en compte plusieurs. */
  readonly tally = input<{ sets: number; legs: number } | null>(null);
  readonly active = input(false);
}
