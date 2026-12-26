import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BUILD_INFO } from '../../../build-info';
import { PlayersFormComponent } from '../../components/players-form/players-form.component';
import { SetsFormComponent } from '../../components/sets-form/sets-form.component';
import { SettingsDatastore } from '../../datastore/settings.datastore';
import { AppUpdateService } from '../../services/app-update.service';

@Component({
  selector: 'app-reglages',
  imports: [PlayersFormComponent, RouterLink, SetsFormComponent],
  templateUrl: './reglages.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReglagesPage {
  protected readonly build = BUILD_INFO;
  protected readonly settings = inject(SettingsDatastore);
  protected readonly update = inject(AppUpdateService);
}
