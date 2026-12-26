import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';

/** Signale une nouvelle version. Elle n'est installée qu'à la demande, jamais pendant une partie. */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private readonly updates = inject(SwUpdate);
  private readonly document = inject(DOCUMENT);
  private readonly _ready = signal(false);

  readonly ready = this._ready.asReadonly();

  watch(): void {
    if (!this.updates.isEnabled) return;
    this.updates.versionUpdates.subscribe((event) => {
      if (event.type === 'VERSION_READY') this._ready.set(true);
    });
    this.document.addEventListener('visibilitychange', () => {
      // Hors ligne, la vérification échoue : on réessaiera au prochain retour.
      if (this.document.visibilityState === 'visible') this.updates.checkForUpdate().catch(() => false);
    });
  }

  apply(): void {
    this.document.location.reload();
  }
}
