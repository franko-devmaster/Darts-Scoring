import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { SyncDatastore } from '../../datastore/sync.datastore';
import { SyncStatusComponent } from '../sync-status/sync-status.component';

const REFUSED = {
  format: 'Indiquez le dépôt sous la forme « compte/nom » et collez la clé entière.',
  offline: 'Pas de connexion à GitHub. Réessayez.',
  denied: 'Accès refusé. Vérifiez le nom du dépôt, la clé et son droit « Contents ».',
  public: 'Ce dépôt est public : vos données y seraient visibles. Rendez-le privé.',
  unreadable: 'Mettez d’abord l’application à jour.',
  failed: 'Activation impossible. Réessayez.',
};

/** Activation de la synchronisation, une fois par appareil. */
@Component({
  selector: 'app-sync-form',
  imports: [ReactiveFormsModule, SyncStatusComponent],
  template: `
    <h2>Synchronisation</h2>
    @if (store.enabled() && !editing()) {
      <p><app-sync-status data-testid="synchronisation" /></p>
      <p class="soft">
        Au lancement et après chaque partie. Hors ligne, l’envoi attend le retour du réseau. Les
        photos ne sont pas envoyées.
      </p>
      <div class="row">
        <button class="btn btn-main" [disabled]="store.running()" (click)="store.sync()">
          Synchroniser maintenant
        </button>
        <button class="btn" (click)="edit()">Changer la clé d’accès</button>
        <button class="btn" (click)="store.disable()">Désactiver</button>
      </div>
    } @else {
      <p class="soft">
        Partage joueurs et parties entre vos appareils par un dépôt GitHub privé. La clé se colle
        une fois sur chaque appareil.
      </p>
      <form (submit)="$event.preventDefault(); activate()">
        <label>
          Dépôt privé
          <input class="field" [formControl]="repo" autocapitalize="off" autocorrect="off" />
        </label>
        <label>
          Clé d’accès
          <input class="field" type="password" [formControl]="token" autocomplete="off" />
        </label>
        <div class="row">
          <button class="btn btn-main" [disabled]="busy()">Activer</button>
          @if (editing()) {
            <button class="btn" type="button" (click)="editing.set(false)">Annuler</button>
          }
        </div>
      </form>
      @if (message()) {
        <p role="alert">{{ message() }}</p>
      }
    }
  `,
  styles: `
    form,
    label {
      display: grid;
      gap: 6px;
    }

    form {
      gap: 14px;
    }

    .field {
      width: 100%;
      max-width: 420px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class SyncFormComponent {
  protected readonly store = inject(SyncDatastore);
  protected readonly repo = new FormControl('franko-devmaster/flechettes-donnees', {
    nonNullable: true,
  });
  protected readonly token = new FormControl('', { nonNullable: true });
  protected readonly editing = signal(false);
  protected readonly busy = signal(false);
  protected readonly message = signal('');

  protected edit(): void {
    this.repo.setValue(this.store.repo() ?? this.repo.value);
    this.message.set('');
    this.editing.set(true);
  }

  protected async activate(): Promise<void> {
    this.busy.set(true);
    const refused = await this.store.activate(this.repo.value, this.token.value);
    this.busy.set(false);
    this.message.set(refused ? REFUSED[refused] : '');
    if (refused) return;
    this.token.reset();
    this.editing.set(false);
  }
}
