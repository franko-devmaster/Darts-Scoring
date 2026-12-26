import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

export interface ChoiceOption<T> {
  value: T;
  label: string;
}

/** Un choix parmi quelques valeurs, toutes visibles. */
@Component({
  selector: 'app-choice',
  template: `
    <h2>{{ label() }}</h2>
    <div class="row" role="group" [attr.aria-label]="label()">
      @for (option of options(); track option.value) {
        <button
          class="btn"
          [class.btn-on]="option.value === value()"
          [attr.aria-pressed]="option.value === value()"
          (click)="value.set(option.value)"
        >
          {{ option.label }}
        </button>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class ChoiceComponent<T> {
  readonly label = input.required<string>();
  readonly options = input.required<readonly ChoiceOption<T>[]>();
  readonly value = model<T | null>(null);
}

export const OUT_OPTIONS = [
  { value: 'single', label: 'Simple' },
  { value: 'double', label: 'Double' },
] as const;
