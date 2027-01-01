import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { BackupDatastore } from '../../datastore/backup.datastore';
import { GameDatastore } from '../../datastore/game.datastore';
import { SyncDatastore } from '../../datastore/sync.datastore';
import { Backup, parseBackup } from '../../db/backup-format';
import { Merge } from '../../db/merge';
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
  synced: 'Désactivez d’abord la synchronisation.',
  failed: 'Import impossible. Vos données n’ont pas changé.',
};

const count = (value: number, one: string, many: string) => `${value} ${value > 1 ? many : one}`;

/** « 1 joueur et 12 résultats », vide si la fusion n'ajoute rien. */
const additions = ({ addedPlayers, addedResults }: Merge) =>
  [
    ...(addedPlayers ? [count(addedPlayers, 'joueur', 'joueurs')] : []),
    ...(addedResults ? [count(addedResults, 'résultat', 'résultats')] : []),
  ].join(' et ');

/** Sauvegarde, restauration et fusion des données. */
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
      <button class="btn" (click)="pick(file)">Importer une sauvegarde</button>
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
      <button class="btn btn-wide btn-main" (click)="merge()">Fusionner</button>
      @if (!sync.enabled()) {
        <button class="btn btn-wide btn-danger" (click)="restore()">Remplacer</button>
      }
      <button class="btn btn-wide btn-plain">Annuler</button>
    </app-dialog>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class BackupFormComponent {
  protected readonly store = inject(BackupDatastore);
  protected readonly sync = inject(SyncDatastore);
  private readonly game = inject(GameDatastore);
  private readonly date = new DatePipe('fr-CH');
  private readonly backup = signal<Backup | null>(null);
  private readonly changes = signal<Merge | null>(null);
  protected readonly message = signal('');
  protected readonly question = computed(() => {
    const backup = this.backup();
    const changes = this.changes();
    if (!backup || !changes) return '';
    const players = count(backup.players.length, 'joueur', 'joueurs');
    const results = count(backup.results.length, 'résultat', 'résultats');
    const day = this.date.transform(backup.exportedAt, 'd MMMM y');
    const added = additions(changes);
    return [
      `Sauvegarde du ${day} : ${players}, ${results}.`,
      added ? `Fusionner ajoute ${added}.` : 'Fusionner n’ajoute rien : tout est déjà là.',
      ...(changes.removed.length
        ? [`Fusionner supprime aussi, comme sur l’autre appareil : ${changes.removed.join(', ')}.`]
        : []),
      this.sync.enabled()
        ? 'Pour tout remplacer, désactivez d’abord la synchronisation.'
        : 'Remplacer efface d’abord les données de cet appareil.',
    ].join(' ');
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
    const backup = parseBackup(text);
    if (!backup) {
      this.message.set('Ce fichier n’est pas une sauvegarde valide. Vos données n’ont pas changé.');
      return;
    }
    const changes = await this.store.preview(backup);
    this.backup.set(backup);
    this.changes.set(changes);
    this.message.set(changes ? '' : RESTORED.failed);
    if (changes) confirm.open();
  }

  protected async merge(): Promise<void> {
    const backup = this.backup();
    if (!backup) return;
    const outcome = await this.store.merge(backup);
    if (typeof outcome === 'string') this.message.set(RESTORED[outcome]);
    else this.message.set(`Fusion terminée. Ajouté : ${additions(outcome) || 'rien'}.`);
  }

  protected async restore(): Promise<void> {
    const backup = this.backup();
    if (backup) this.message.set(RESTORED[await this.store.restore(backup)]);
  }
}
