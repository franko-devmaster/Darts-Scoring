import { ChangeDetectionStrategy, Component, output, signal } from '@angular/core';
import { Dart, dartLabel, dartPoints } from '../../game/replay';

const MULTIPLIERS = [
  { m: 1, name: 'Simple' },
  { m: 2, name: 'Double' },
  { m: 3, name: 'Triple' },
] as const;
/** 1 à 20, cinq par ligne. */
const ROWS = [0, 5, 10, 15].map((first) => [1, 2, 3, 4, 5].map((n) => first + n));

/** Tableau de chiffres. Le multiplicateur revient à Simple après chaque fléchette. */
@Component({
  selector: 'app-keypad',
  template: `
    <div class="line" role="group" aria-label="Multiplicateur">
      @for (item of multipliers; track item.m) {
        <button
          class="btn multiplier"
          [class.btn-on]="m() === item.m"
          [attr.aria-pressed]="m() === item.m"
          (click)="m.set(item.m)"
        >
          {{ item.name }}
        </button>
      }
    </div>
    @for (row of rows; track $index) {
      <div class="line">
        @for (v of row; track v) {
          <button class="btn key" [attr.aria-label]="name(v)" (click)="press({ m: m(), v })">
            {{ label({ m: m(), v }) }}
            @if (m() > 1) {
              <small>{{ points({ m: m(), v }) }}</small>
            }
          </button>
        }
      </div>
    }
    <div class="line">
      <button class="btn key bull" aria-label="25" (click)="press({ m: 1, v: 25 })">
        25 <small>Bulle</small>
      </button>
      <button class="btn key bull" aria-label="50" (click)="press({ m: 1, v: 50 })">
        50 <small>Plein centre</small>
      </button>
    </div>
  `,
  styleUrl: './keypad.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KeypadComponent {
  readonly thrown = output<Dart>();

  protected readonly m = signal<Dart['m']>(1);
  protected readonly multipliers = MULTIPLIERS;
  protected readonly rows = ROWS;
  protected readonly label = dartLabel;
  protected readonly points = dartPoints;

  protected name(v: number): string {
    return `${MULTIPLIERS[this.m() - 1].name} ${v}`;
  }

  protected press(dart: Dart): void {
    this.m.set(1);
    this.thrown.emit(dart);
  }
}
