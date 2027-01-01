import { formatNumber } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  LOCALE_ID,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ChoiceComponent, ChoiceOption } from '../../components/choice/choice.component';
import {
  colorReused,
  playerColor,
  TrendChartComponent,
  TrendSeries,
} from '../../components/trend-chart/trend-chart.component';
import { StatsDatastore } from '../../datastore/stats.datastore';
import { SyncDatastore } from '../../datastore/sync.datastore';
import { FormatBest, PlayerStats } from '../../game/stats';
import { Period } from '../../game/trend';

/** Une ligne rend une ou plusieurs valeurs, une par format pour les records. */
interface Row {
  label: string;
  values: (stats: PlayerStats) => string[];
}

@Component({
  selector: 'app-statistiques',
  imports: [ChoiceComponent, RouterLink, TrendChartComponent],
  templateUrl: './statistiques.page.html',
  styleUrl: './statistiques.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatistiquesPage {
  protected readonly store = inject(StatsDatastore);
  private readonly locale = inject(LOCALE_ID);

  protected readonly periods: readonly ChoiceOption<Period>[] = [
    { value: 'week', label: '7 jours' },
    { value: 'month', label: '1 mois' },
    { value: 'quarter', label: '3 mois' },
    { value: 'year', label: '1 an' },
    { value: 'all', label: 'Tout' },
  ];
  protected readonly playerColor = playerColor;
  protected readonly colorReused = colorReused;
  protected readonly advanced = signal(false);
  protected readonly rows = computed(() =>
    this.advanced() ? [...this.simpleRows, ...this.advancedRows] : this.simpleRows,
  );
  /** Seuls les joueurs qui ont joué pendant la période ont une ligne. */
  protected readonly series = computed<TrendSeries[]>(() =>
    this.store
      .stats()
      .map(({ name, trend, rank }) => ({ name, rank, points: trend }))
      .filter(({ points }) => points.length),
  );

  private readonly simpleRows: Row[] = [
    { label: 'Parties jouées', values: (stats) => [`${stats.games}`] },
    { label: 'Parties gagnées', values: (stats) => [`${stats.gamesWon}`] },
    { label: 'Manches gagnées', values: (stats) => [`${stats.legsWon}`] },
    { label: 'Moyenne par volée', values: (stats) => [this.decimal(stats.average)] },
    { label: 'Meilleure volée', values: (stats) => [`${stats.bestVisit ?? '-'}`] },
  ];

  private readonly advancedRows: Row[] = [
    { label: 'Sets gagnés', values: (stats) => [`${stats.setsWon}`] },
    {
      label: 'Moyenne, 9 premières fléchettes',
      values: (stats) => [this.decimal(stats.firstNineAverage)],
    },
    { label: 'Triple 20', values: (stats) => [this.percent(stats.triple20)] },
    { label: 'Double 20', values: (stats) => [this.percent(stats.double20)] },
    { label: 'Doubles', values: (stats) => [this.percent(stats.doubles)] },
    { label: 'Triples', values: (stats) => [this.percent(stats.triples)] },
    { label: 'Loupées', values: (stats) => [this.percent(stats.missed)] },
    { label: 'Volées de 100 et plus', values: (stats) => [`${stats.visits100}`] },
    { label: 'Volées de 140 et plus', values: (stats) => [`${stats.visits140}`] },
    { label: 'Volées à 180', values: (stats) => [`${stats.visits180}`] },
    {
      label: 'Réussite à la finition, sortie double',
      values: (stats) => [this.percent(stats.checkoutRate)],
    },
    { label: 'Meilleure finition', values: (stats) => this.records(stats.bestFinishes) },
    {
      label: 'Manche la plus courte, en fléchettes',
      values: (stats) => this.records(stats.shortestLegs),
    },
  ];

  constructor() {
    this.store.period.set('quarter');
    const sync = inject(SyncDatastore);
    // Relues aussi quand une synchronisation vient d'apporter des parties.
    effect(() => {
      sync.lastSync();
      untracked(() => void this.store.load());
    });
  }

  private decimal(value: number | null): string {
    return value === null ? '-' : formatNumber(value, this.locale, '1.1-1');
  }

  private percent(value: number | null): string {
    return value === null ? '-' : `${this.decimal(100 * value)} %`;
  }

  private records(records: FormatBest[]): string[] {
    if (!records.length) return ['-'];
    return [...records]
      .sort((a, b) => b.start - a.start || a.out.localeCompare(b.out))
      .map(
        ({ start, out, value }) => `${value} (${start} ${out === 'double' ? 'double' : 'simple'})`,
      );
  }
}
