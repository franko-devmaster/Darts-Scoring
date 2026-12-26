import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Visit } from '../../game/replay';

@Component({
  selector: 'app-score-card',
  template: `
    <div>
      <p class="name">{{ name() }}</p>
      <p class="last">
        @if (tally(); as tally) {
          Sets {{ tally.sets }}, manches {{ tally.legs }}
        } @else if (lastVisit(); as visit) {
          {{ visit.bust ? 'Volée annulée' : 'Volée ' + visit.score }}
        }
      </p>
    </div>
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
  /** Sets et manches gagnés ; en leur absence, la carte montre la dernière volée. */
  readonly tally = input<{ sets: number; legs: number } | null>(null);
  readonly active = input(false);
}
