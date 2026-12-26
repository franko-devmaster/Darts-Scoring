import { formatNumber } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, LOCALE_ID } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StatsDatastore } from '../../datastore/stats.datastore';
import { FormatBest, PlayerStats } from '../../game/stats';

@Component({
  selector: 'app-statistiques',
  imports: [RouterLink],
  templateUrl: './statistiques.page.html',
  styleUrl: './statistiques.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatistiquesPage {
  protected readonly store = inject(StatsDatastore);
  private readonly locale = inject(LOCALE_ID);

  /** Chaque ligne rend une ou plusieurs valeurs, une par format pour les records. */
  protected readonly rows: { label: string; values: (stats: PlayerStats) => string[] }[] = [
    { label: 'Parties jouées', values: (stats) => [`${stats.games}`] },
    { label: 'Parties gagnées', values: (stats) => [`${stats.gamesWon}`] },
    { label: 'Sets gagnés', values: (stats) => [`${stats.setsWon}`] },
    { label: 'Manches gagnées', values: (stats) => [`${stats.legsWon}`] },
    { label: 'Moyenne par volée', values: (stats) => [this.decimal(stats.average)] },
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
    void this.store.load();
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
