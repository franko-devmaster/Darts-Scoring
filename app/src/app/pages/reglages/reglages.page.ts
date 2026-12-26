import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BUILD_INFO } from '../../../build-info';
import { AppUpdateService } from '../../services/app-update.service';

@Component({
  selector: 'app-reglages',
  imports: [RouterLink],
  templateUrl: './reglages.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReglagesPage {
  protected readonly build = BUILD_INFO;
  protected readonly update = inject(AppUpdateService);
}
