import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { GameDatastore } from './datastore/game.datastore';
import { AccueilPage } from './pages/accueil/accueil.page';
import { FinPage } from './pages/fin/fin.page';
import { JeuPage } from './pages/jeu/jeu.page';
import { PreparationPage } from './pages/preparation/preparation.page';
import { ReglagesPage } from './pages/reglages/reglages.page';
import { StatistiquesPage } from './pages/statistiques/statistiques.page';

/** `/jeu` demande une partie en cours, `/fin` une partie gagnée. */
const gameGuard =
  (finished: boolean): CanActivateFn =>
  () => {
    const state = inject(GameDatastore).state();
    const router = inject(Router);
    if (!state) return router.parseUrl('/');
    if ((state.winner !== null) === finished) return true;
    return router.parseUrl(finished ? '/jeu' : '/fin');
  };

export const routes: Routes = [
  { path: '', component: AccueilPage },
  { path: 'partie-rapide/501', component: PreparationPage, data: { mode: 'rapide', start: 501 } },
  { path: 'partie-rapide/301', component: PreparationPage, data: { mode: 'rapide', start: 301 } },
  { path: 'partie-en-sets', component: PreparationPage, data: { mode: 'sets' } },
  { path: 'championnat', component: PreparationPage, data: { mode: 'championnat' } },
  { path: 'jeu', component: JeuPage, canActivate: [gameGuard(false)] },
  { path: 'fin', component: FinPage, canActivate: [gameGuard(true)] },
  { path: 'statistiques', component: StatistiquesPage },
  { path: 'reglages', component: ReglagesPage },
  { path: '**', redirectTo: '' },
];
