import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { TrendPoint } from '../../game/trend';

export interface TrendSeries {
  name: string;
  /** Rang de création du joueur, qui donne sa couleur. */
  rank: number;
  points: TrendPoint[];
}

const COLORS = 8;
/** Couleur d'un joueur, la même dans le graphique et dans le tableau. */
export const playerColor = (rank: number): string => `var(--color-series-${(rank % COLORS) + 1})`;
/** Les couleurs reviennent : puce creuse et ligne en tirets. */
export const colorReused = (rank: number): boolean => rank >= COLORS;

/** Au-delà, les points de chaque jour se touchent. */
const MARKED_DAYS = 40;

/** Une ligne par joueur. La légende donne les valeurs du jour choisi, le dernier par défaut. */
@Component({
  selector: 'app-trend-chart',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './trend-chart.component.html',
  styleUrl: './trend-chart.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrendChartComponent {
  readonly series = input.required<readonly TrendSeries[]>();

  protected readonly days = computed(() =>
    [...new Set(this.series().flatMap(({ points }) => points.map(({ day }) => day)))].sort(
      (a, b) => a - b,
    ),
  );
  protected readonly selected = linkedSignal(() => this.days().at(-1) ?? 0);
  protected readonly selectedX = computed(() => this.x(this.selected()));

  private readonly scale = computed(() => {
    const values = this.series().flatMap(({ points }) => points.map(({ average }) => average));
    const low = Math.min(...values);
    const high = Math.max(...values);
    const step = high - low > 40 ? 20 : 10;
    const min = Math.floor(low / step) * step;
    return { min, step, max: Math.max(min + step, Math.ceil(high / step) * step) };
  });
  protected readonly ticks = computed(() => {
    const { min, max, step } = this.scale();
    return Array.from({ length: (max - min) / step + 1 }, (_, index) => {
      const value = min + index * step;
      return { value, y: this.y(value) };
    });
  });

  protected readonly lines = computed(() =>
    this.series().map(({ name, rank, points }) => {
      const spots = points.map(({ day, average }) => `${this.x(day)} ${this.y(average)}`);
      return {
        name,
        color: playerColor(rank),
        reused: colorReused(rank),
        path: spots.length ? `M${spots.join('L')}` : '',
        // Un trait de longueur nulle à bout rond : un point qui ne se déforme pas avec le tracé.
        dots:
          this.days().length <= MARKED_DAYS || spots.length === 1
            ? spots.map((spot) => `M${spot}h0`).join('')
            : '',
        value: points.find(({ day }) => day === this.selected())?.average ?? null,
      };
    }),
  );

  protected pick(event: PointerEvent): void {
    const box = (event.currentTarget as Element).getBoundingClientRect();
    const x = (100 * (event.clientX - box.left)) / box.width;
    const distance = (day: number) => Math.abs(this.x(day) - x);
    this.selected.set(this.days().reduce((a, b) => (distance(b) < distance(a) ? b : a)));
  }

  /** Positions en pour cent du tracé. */
  private x(day: number): number {
    const days = this.days();
    const first = days[0];
    const span = (days.at(-1) ?? first) - first;
    return span ? (100 * (day - first)) / span : 50;
  }

  private y(value: number): number {
    const { min, max } = this.scale();
    return 100 - (100 * (value - min)) / (max - min);
  }
}
