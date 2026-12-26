import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  BOARD_ORDER,
  BOARD_RADII,
  Point,
  polar,
  RINGS,
  SECTOR_ANGLE,
  wedgePath,
  Zone,
  zoneAt,
} from '../../game/board-geometry';
import { Dart } from '../../game/replay';

const NUMBER_RADIUS = (BOARD_RADII.doubleOuter + BOARD_RADII.edge) / 2;

/**
 * Cible dessinée. En mode interactif, la zone s'allume au contact, suit le doigt,
 * et la fléchette compte quand il se lève. Un seul doigt est suivi.
 */
@Component({
  selector: 'app-board',
  templateUrl: './board.component.html',
  styleUrl: './board.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.interactive]': 'interactive()' },
})
export class BoardComponent {
  readonly interactive = input(false);
  /** Fléchettes de la volée, affichées à l'endroit touché. */
  readonly marks = input<readonly Dart[]>([]);
  /** Zone sous le doigt, null quand il se lève. */
  readonly aimed = output<Dart | null>();
  readonly thrown = output<Dart>();

  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  private pointer: number | null = null;

  protected readonly zone = signal<Zone | null>(null);
  protected readonly radii = BOARD_RADII;
  protected readonly viewBox = [-1, -1, 2, 2].map((n) => n * BOARD_RADII.edge).join(' ');
  protected readonly segments = Object.entries(RINGS).flatMap(([ring, { inner, outer }]) =>
    BOARD_ORDER.map((_, index) => ({
      path: wedgePath(index, inner, outer),
      css: `${ring} ${index % 2 ? 'odd' : 'even'}`,
    })),
  );
  protected readonly numbers = BOARD_ORDER.map((value, index) => {
    const { x, y } = polar(NUMBER_RADIUS, index * SECTOR_ANGLE);
    return { value, x, y: y + 10 };
  });

  protected down(event: PointerEvent): void {
    if (!this.interactive() || this.pointer !== null || event.button !== 0) return;
    event.preventDefault();
    this.pointer = event.pointerId;
    this.svg().nativeElement.setPointerCapture(event.pointerId);
    this.aim(event);
  }

  protected move(event: PointerEvent): void {
    if (event.pointerId === this.pointer) this.aim(event);
  }

  protected up(event: PointerEvent): void {
    if (event.pointerId !== this.pointer) return;
    const { dart } = zoneAt(this.toBoard(event));
    this.release();
    this.thrown.emit(dart);
  }

  protected cancel(event: PointerEvent): void {
    if (event.pointerId === this.pointer) this.release();
  }

  /**
   * Sans cela, le navigateur envoie un clic après le toucher. La fléchette gagnante ayant déjà
   * affiché l'écran de fin, ce clic tomberait sur un de ses boutons. À annuler dès le contact :
   * au lever, la cible n'existe plus quand `touchend` arrive.
   */
  protected noClick(event: TouchEvent): void {
    if (this.interactive() && event.cancelable) event.preventDefault();
  }

  private aim(event: PointerEvent): void {
    const zone = zoneAt(this.toBoard(event));
    this.zone.set(zone);
    this.aimed.emit(zone.dart);
  }

  private release(): void {
    this.pointer = null;
    this.zone.set(null);
    this.aimed.emit(null);
  }

  private toBoard(event: PointerEvent): Point {
    const box = this.svg().nativeElement.getBoundingClientRect();
    const scale = (2 * BOARD_RADII.edge) / box.width;
    return {
      x: (event.clientX - box.left) * scale - BOARD_RADII.edge,
      y: (event.clientY - box.top) * scale - BOARD_RADII.edge,
    };
  }
}
