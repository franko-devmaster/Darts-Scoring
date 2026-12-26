import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Visit } from '../../game/replay';

@Component({
  selector: 'app-score-card',
  template: `
    <div>
      <p class="name">{{ name() }}</p>
      <p class="last">
        @if (lastVisit(); as visit) {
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
  readonly active = input(false);
}
