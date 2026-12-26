import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { GameConfig } from '../../game/replay';
import { ChoiceComponent, OUT_OPTIONS } from '../choice/choice.component';

const numbers = (values: number[]) => values.map((value) => ({ value, label: String(value) }));

/** Format d'une partie en sets, dans la préparation et dans Réglages. */
@Component({
  selector: 'app-sets-form',
  imports: [ChoiceComponent],
  template: `
    <app-choice
      label="Score de départ"
      [options]="starts"
      [value]="config().start"
      (valueChange)="patch({ start: $event ?? 501 })"
    />
    <app-choice
      label="Sortie"
      [options]="outs"
      [value]="config().out"
      (valueChange)="patch({ out: $event ?? 'double' })"
    />
    <app-choice
      label="Sets à gagner pour la partie"
      [options]="sets"
      [value]="config().sets"
      (valueChange)="patch({ sets: $event ?? 1 })"
    />
    <app-choice
      label="Manches à gagner par set"
      [options]="legs"
      [value]="config().legs"
      (valueChange)="patch({ legs: $event ?? 1 })"
    />
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr));
      gap: 24px 48px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SetsFormComponent {
  readonly config = model.required<GameConfig>();

  protected readonly starts = numbers([501, 401, 301, 201, 101]);
  protected readonly outs = OUT_OPTIONS;
  protected readonly sets = numbers([1, 2, 3, 4, 5, 6, 7]);
  protected readonly legs = numbers([1, 2, 3, 4, 5]);

  protected patch(change: Partial<GameConfig>): void {
    this.config.update((config) => ({ ...config, ...change }));
  }
}
