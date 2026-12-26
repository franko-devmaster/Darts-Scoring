import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { PlayerDatastore, PlayerError } from '../../datastore/player.datastore';
import { Player } from '../../db/flechettes-db';
import { DialogComponent } from '../dialog/dialog.component';

const MESSAGES: Record<PlayerError, string> = {
  empty: 'Le prénom ne peut pas être vide.',
  duplicate: 'Ce prénom est déjà utilisé.',
  storage: 'Enregistrement impossible sur cet appareil.',
};

/** Seul endroit où un joueur enregistré se crée, se renomme et se supprime. */
@Component({
  selector: 'app-players-form',
  imports: [DialogComponent, ReactiveFormsModule],
  template: `
    <h2>Joueurs</h2>
    @for (player of store.players(); track player.id) {
      <div class="row">
        <input
          #field
          class="field"
          maxlength="16"
          autocomplete="off"
          enterkeyhint="done"
          [value]="player.name"
          [attr.aria-label]="'Prénom de ' + player.name"
          (change)="rename(player, field)"
          (keydown.enter)="field.blur()"
        />
        <button
          class="btn"
          [attr.aria-label]="'Supprimer ' + player.name"
          (click)="removing.set(player); confirm.open()"
        >
          Supprimer
        </button>
      </div>
    }
    <form class="row" (submit)="$event.preventDefault(); add()">
      <input
        class="field"
        [formControl]="newName"
        maxlength="16"
        placeholder="Nouveau prénom"
        aria-label="Nouveau prénom"
        autocomplete="off"
        enterkeyhint="done"
      />
      <button class="btn btn-main">Ajouter un joueur</button>
    </form>
    @if (message()) {
      <p role="alert">{{ message() }}</p>
    }
    <app-dialog
      #confirm
      [question]="'Supprimer ' + (removing()?.name ?? '') + ' et toutes ses statistiques ?'"
    >
      <button class="btn btn-danger" (click)="remove()">Supprimer</button>
      <button class="btn btn-plain">Annuler</button>
    </app-dialog>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class PlayersFormComponent {
  protected readonly store = inject(PlayerDatastore);
  protected readonly newName = new FormControl('', { nonNullable: true });
  protected readonly removing = signal<Player | null>(null);
  protected readonly message = signal('');

  protected async add(): Promise<void> {
    if (this.report(await this.store.add(this.newName.value))) this.newName.reset();
  }

  protected async rename(player: Player, field: HTMLInputElement): Promise<void> {
    const done = this.report(await this.store.rename(player.id, field.value));
    field.value = done ? field.value.trim() : player.name;
  }

  protected async remove(): Promise<void> {
    const player = this.removing();
    if (player) this.report(await this.store.remove(player.id));
  }

  private report(error: PlayerError | null): boolean {
    this.message.set(error ? MESSAGES[error] : '');
    return !error;
  }
}
