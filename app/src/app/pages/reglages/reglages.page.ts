import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BUILD_INFO } from '../../../build-info';
import { BackupFormComponent } from '../../components/backup-form/backup-form.component';
import { PlayersFormComponent } from '../../components/players-form/players-form.component';
import { SetsFormComponent } from '../../components/sets-form/sets-form.component';
import { SyncFormComponent } from '../../components/sync-form/sync-form.component';
import { SettingsDatastore } from '../../datastore/settings.datastore';
import { AppUpdateService } from '../../services/app-update.service';

@Component({
  selector: 'app-reglages',
  imports: [
    BackupFormComponent,
    PlayersFormComponent,
    RouterLink,
    SetsFormComponent,
    SyncFormComponent,
  ],
  templateUrl: './reglages.page.html',
  styleUrl: './reglages.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReglagesPage {
  protected readonly build = BUILD_INFO;
  protected readonly settings = inject(SettingsDatastore);
  protected readonly update = inject(AppUpdateService);
}
