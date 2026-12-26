import { computed, DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';

export type UpdateState = 'idle' | 'checking' | 'current' | 'ready' | 'failed' | 'unavailable';

/** Cherche et signale une nouvelle version. Elle n'est installée qu'à la demande, jamais pendant une partie. */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private readonly updates = inject(SwUpdate);
  private readonly document = inject(DOCUMENT);
  private readonly _state = signal<UpdateState>('idle');

  private confirmedCurrent = false;

  readonly state = this._state.asReadonly();
  readonly ready = computed(() => this._state() === 'ready');

  watch(): void {
    if (!this.updates.isEnabled) return;
    this.updates.versionUpdates.subscribe((event) => {
      if (event.type === 'VERSION_READY') this._state.set('ready');
      if (event.type === 'NO_NEW_VERSION_DETECTED') this.confirmedCurrent = true;
    });
    this.document.addEventListener('visibilitychange', () => {
      // Hors ligne, la vérification échoue : on réessaiera au prochain retour.
      if (this.document.visibilityState === 'visible')
        this.updates.checkForUpdate().catch(() => false);
    });
  }

  /** Recherche demandée par l'utilisateur : le résultat est toujours affiché. */
  async check(): Promise<void> {
    if (this._state() === 'ready' || this._state() === 'checking') return;
    if (!this.updates.isEnabled) {
      this._state.set('unavailable');
      return;
    }
    this._state.set('checking');
    this.confirmedCurrent = false;
    let result: UpdateState;
    try {
      // Hors ligne, checkForUpdate() répond aussi `false` : seul l'événement prouve qu'on est à jour.
      const found = await this.updates.checkForUpdate();
      result = found ? 'ready' : this.confirmedCurrent ? 'current' : 'failed';
    } catch {
      result = 'failed';
    }
    // VERSION_READY a pu arriver entre-temps : il l'emporte.
    this._state.update((state) => (state === 'checking' ? result : state));
  }

  apply(): void {
    this.document.location.reload();
  }
}
