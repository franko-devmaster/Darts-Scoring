import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BoardComponent } from '../../components/board/board.component';
import { GameDatastore } from '../../datastore/game.datastore';
import { AppUpdateService } from '../../services/app-update.service';

@Component({
  selector: 'app-accueil',
  imports: [BoardComponent, RouterLink],
  templateUrl: './accueil.page.html',
  styleUrl: './accueil.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccueilPage {
  protected readonly store = inject(GameDatastore);
  protected readonly update = inject(AppUpdateService);
}
