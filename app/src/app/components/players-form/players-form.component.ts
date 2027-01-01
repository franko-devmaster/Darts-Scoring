import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { PlayerDatastore, PlayerError } from '../../datastore/player.datastore';
import { Player } from '../../db/flechettes-db';
import { PhotoService } from '../../services/photo.service';
import { AvatarComponent } from '../avatar/avatar.component';
import { DialogComponent } from '../dialog/dialog.component';
import { IconComponent } from '../icon/icon.component';

const MESSAGES: Record<PlayerError, string> = {
  empty: 'Le prénom ne peut pas être vide.',
  duplicate: 'Ce prénom est déjà utilisé.',
  storage: 'Enregistrement impossible sur cet appareil.',
};

/** Seul endroit où un joueur enregistré se crée, se renomme et se supprime. */
@Component({
  selector: 'app-players-form',
  imports: [AvatarComponent, DialogComponent, IconComponent, ReactiveFormsModule],
  template: `
    <h2>Joueurs</h2>
    @for (player of store.players(); track player.id) {
      <div class="row">
        <button
          class="photo"
          [attr.aria-label]="'Photo de ' + player.name"
          (click)="editing.set(player); player.photo ? photoDialog.open() : picker.click()"
        >
          <app-avatar [name]="player.name" [photo]="player.photo" />
          <app-icon name="camera" />
        </button>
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
    <input
      #picker
      hidden
      type="file"
      accept="image/*"
      data-testid="photo"
      (change)="changePhoto(picker)"
    />
    <app-dialog #photoDialog [question]="'Photo : ' + (editing()?.name ?? '')">
      <app-avatar class="large" [name]="editing()?.name ?? ''" [photo]="editing()?.photo" />
      <button class="btn btn-wide btn-main" (click)="picker.click()">Changer la photo</button>
      <button class="btn btn-wide btn-danger" (click)="removePhoto()">Supprimer la photo</button>
      <button class="btn btn-wide btn-plain">Fermer</button>
    </app-dialog>
    <app-dialog
      #confirm
      [question]="
        'Supprimer ' +
        (removing()?.name ?? '') +
        ' et toutes ses statistiques ? La suppression s’étend aux appareils qui fusionnent ensuite vos données.'
      "
    >
      <button class="btn btn-danger" (click)="remove()">Supprimer</button>
      <button class="btn btn-plain">Annuler</button>
    </app-dialog>
  `,
  styles: `
    .photo {
      --avatar: 60px;

      position: relative;
      margin-right: 6px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: none;
      cursor: pointer;

      app-icon {
        position: absolute;
        right: -6px;
        bottom: -4px;
        padding: 3px;
        border-radius: 50%;
        background: var(--color-button);
        color: var(--color-deep);
      }
    }

    .large {
      --avatar: 180px;

      margin: 0 auto 10px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class PlayersFormComponent {
  protected readonly store = inject(PlayerDatastore);
  private readonly photos = inject(PhotoService);
  protected readonly newName = new FormControl('', { nonNullable: true });
  protected readonly removing = signal<Player | null>(null);
  protected readonly editing = signal<Player | null>(null);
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

  protected async changePhoto(picker: HTMLInputElement): Promise<void> {
    const file = picker.files?.[0];
    const player = this.editing();
    picker.value = '';
    if (!file || !player) return;
    const photo = await this.photos.reduce(file);
    if (photo) this.report(await this.store.setPhoto(player.id, photo));
    else this.message.set('Cette photo ne peut pas être lue.');
  }

  protected async removePhoto(): Promise<void> {
    const player = this.editing();
    if (player) this.report(await this.store.setPhoto(player.id));
  }

  private report(error: PlayerError | null): boolean {
    this.message.set(error ? MESSAGES[error] : '');
    return !error;
  }
}
