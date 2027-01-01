import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SyncStatusComponent } from '../../components/sync-status/sync-status.component';
import { BackupDatastore } from '../../datastore/backup.datastore';
import { GameDatastore } from '../../datastore/game.datastore';
import { AppUpdateService } from '../../services/app-update.service';

@Component({
  selector: 'app-accueil',
  imports: [RouterLink, SyncStatusComponent],
  templateUrl: './accueil.page.html',
  styleUrl: './accueil.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccueilPage {
  protected readonly store = inject(GameDatastore);
  protected readonly update = inject(AppUpdateService);
  protected readonly backup = inject(BackupDatastore);
  protected readonly finished = computed(() => (this.store.state()?.winner ?? null) !== null);

  constructor() {
    void this.backup.refresh();
  }
}
