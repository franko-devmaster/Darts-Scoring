import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { BackupDatastore } from '../../datastore/backup.datastore';
import { GameDatastore } from '../../datastore/game.datastore';
import { Backup, parseBackup } from '../../db/backup-format';
import { DialogComponent } from '../dialog/dialog.component';

const EXPORTED = {
  shared: 'Sauvegarde enregistrée.',
  downloaded: 'Sauvegarde téléchargée.',
  cancelled: '',
  failed: 'Sauvegarde impossible. Réessayez.',
};
const RESTORED = {
  done: 'Données restaurées.',
  playing: 'Terminez ou abandonnez d’abord la partie en cours.',
  failed: 'Restauration impossible. Vos données n’ont pas changé.',
};

const count = (value: number, one: string, many: string) => `${value} ${value > 1 ? many : one}`;

/** Sauvegarde et restauration de toutes les données. */
@Component({
  selector: 'app-backup-form',
  imports: [DatePipe, DialogComponent],
  template: `
    <h2>Données</h2>
    <p class="soft">
      @if (store.lastExport(); as date) {
        Dernière sauvegarde le {{ date | date: 'd MMMM y' }}.
      } @else {
        Aucune sauvegarde pour l’instant. Enregistrez-la hors de cet appareil ou dans iCloud Drive.
      }
    </p>
    <div class="row">
      <button class="btn btn-main" (click)="save()">Sauvegarder</button>
      <button class="btn" (click)="pick(file)">Restaurer une sauvegarde</button>
      <input
        #file
        type="file"
        hidden
        accept=".json,application/json"
        aria-label="Fichier de sauvegarde"
        (change)="read(file, confirm)"
      />
    </div>
    <p role="status" data-testid="sauvegarde">{{ message() }}</p>
    <app-dialog #confirm [question]="question()">
      <button class="btn btn-danger" (click)="restore()">Remplacer</button>
      <button class="btn btn-plain">Annuler</button>
    </app-dialog>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class BackupFormComponent {
  protected readonly store = inject(BackupDatastore);
  private readonly game = inject(GameDatastore);
  private readonly date = new DatePipe('fr-CH');
  private readonly backup = signal<Backup | null>(null);
  protected readonly message = signal('');
  protected readonly question = computed(() => {
    const backup = this.backup();
    if (!backup) return '';
    const players = count(backup.players.length, 'joueur', 'joueurs');
    const results = count(backup.results.length, 'résultat', 'résultats');
    const day = this.date.transform(backup.exportedAt, 'd MMMM y');
    return `Remplacer toutes les données par la sauvegarde du ${day} : ${players}, ${results} ?`;
  });

  constructor() {
    void this.store.refresh();
  }

  protected async save(): Promise<void> {
    this.message.set(EXPORTED[await this.store.export()]);
  }

  protected pick(file: HTMLInputElement): void {
    if (this.game.game()) this.message.set(RESTORED.playing);
    else file.click();
  }

  protected async read(input: HTMLInputElement, confirm: DialogComponent): Promise<void> {
    const text = await input.files?.[0]?.text().catch(() => '');
    // Vidé pour que choisir de nouveau le même fichier soit pris en compte.
    input.value = '';
    if (text === undefined) return;
    this.backup.set(parseBackup(text));
    this.message.set(
      this.backup()
        ? ''
        : 'Ce fichier n’est pas une sauvegarde valide. Vos données n’ont pas changé.',
    );
    if (this.backup()) confirm.open();
  }

  protected async restore(): Promise<void> {
    const backup = this.backup();
    if (backup) this.message.set(RESTORED[await this.store.restore(backup)]);
  }
}
