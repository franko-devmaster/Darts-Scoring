import { formatDate } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, LOCALE_ID } from '@angular/core';
import { SyncDatastore } from '../../datastore/sync.datastore';

const ERRORS = {
  offline: 'Hors ligne.',
  denied: 'Synchronisation refusée : vérifiez la clé d’accès dans Réglages.',
  public: 'Synchronisation arrêtée : le dépôt est public.',
  unreadable: 'Synchronisation impossible : mettez l’application à jour dans Réglages.',
  failed: 'Synchronisation impossible pour l’instant.',
};

/** État de la synchronisation en une ligne, vide si elle n'est pas activée. */
@Component({
  selector: 'app-sync-status',
  template: '{{ text() }}',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status' },
})
export class SyncStatusComponent {
  private readonly sync = inject(SyncDatastore);
  private readonly locale = inject(LOCALE_ID);

  protected readonly text = computed(() => {
    if (!this.sync.enabled()) return '';
    if (this.sync.running()) return 'Synchronisation en cours…';
    const date = this.sync.lastSync();
    const error = this.sync.error();
    const last = date ? this.when(date) : null;
    if (error) return `${ERRORS[error]}${last ? ` Dernière synchronisation ${last}.` : ''}`;
    return last ? `Synchronisé ${last}.` : '';
  });

  private when(date: string): string {
    const today = formatDate(new Date(), 'yyyyMMdd', this.locale);
    const sameDay = formatDate(date, 'yyyyMMdd', this.locale) === today;
    return formatDate(date, sameDay ? "'à' HH:mm" : "'le' d MMMM 'à' HH:mm", this.locale);
  }
}
