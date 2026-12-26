import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BOARD_ORDER, BOARD_RADII, polar, SECTOR_ANGLE, wedgePath } from '../../game/board-geometry';

const R = BOARD_RADII;
const RINGS = [
  { name: 'single', inner: R.outerBull, outer: R.tripleInner },
  { name: 'multiple', inner: R.tripleInner, outer: R.tripleOuter },
  { name: 'single', inner: R.tripleOuter, outer: R.doubleInner },
  { name: 'multiple', inner: R.doubleInner, outer: R.doubleOuter },
];

@Component({
  selector: 'app-board',
  template: `
    <svg viewBox="-350 -350 700 700" role="img" aria-label="Cible de fléchettes">
      <circle class="edge" [attr.r]="radii.edge" />
      @for (segment of segments; track $index) {
        <path [attr.d]="segment.path" [class]="segment.css" />
      }
      <circle class="outer-bull" [attr.r]="radii.outerBull" />
      <circle class="bull" [attr.r]="radii.bull" />
      @for (number of numbers; track number.value) {
        <text [attr.x]="number.x" [attr.y]="number.y">{{ number.value }}</text>
      }
    </svg>
  `,
  styleUrl: './board.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BoardComponent {
  protected readonly radii = R;
  protected readonly segments = RINGS.flatMap(({ name, inner, outer }) =>
    BOARD_ORDER.map((_, index) => ({
      path: wedgePath(index, inner, outer),
      css: `${name} ${index % 2 ? 'odd' : 'even'}`,
    })),
  );
  protected readonly numbers = BOARD_ORDER.map((value, index) => {
    const { x, y } = polar(325, index * SECTOR_ANGLE);
    return { value, x, y: y + 14 };
  });
}
