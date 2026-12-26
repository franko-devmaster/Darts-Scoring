import { Routes } from '@angular/router';
import { AccueilPage } from './pages/accueil/accueil.page';
import { ReglagesPage } from './pages/reglages/reglages.page';

export const routes: Routes = [
  { path: '', component: AccueilPage },
  { path: 'reglages', component: ReglagesPage },
  { path: '**', redirectTo: '' },
];
