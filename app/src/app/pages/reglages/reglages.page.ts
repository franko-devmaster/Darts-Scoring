import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BUILD_INFO } from '../../../build-info';
import { AppUpdateService } from '../../services/app-update.service';
import { WakeLockService } from '../../services/wake-lock.service';

@Component({
  selector: 'app-reglages',
  imports: [RouterLink],
  templateUrl: './reglages.page.html',
  styleUrl: './reglages.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReglagesPage {
  protected readonly build = BUILD_INFO;
  protected readonly update = inject(AppUpdateService);
  protected readonly wakeLock = inject(WakeLockService);

  constructor() {
    inject(DestroyRef).onDestroy(() => void this.wakeLock.disable());
  }
}
