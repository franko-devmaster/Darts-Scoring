import { registerLocaleData } from '@angular/common';
import localeFrCh from '@angular/common/locales/fr-CH';
import {
  ApplicationConfig,
  inject,
  isDevMode,
  LOCALE_ID,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';
import { GameDatastore } from './datastore/game.datastore';
import { PlayerDatastore } from './datastore/player.datastore';
import { SettingsDatastore } from './datastore/settings.datastore';
import { SyncDatastore } from './datastore/sync.datastore';

registerLocaleData(localeFrCh);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: LOCALE_ID, useValue: 'fr-CH' },
    // La partie en cours est relue avant la première navigation : les gardes de route en dépendent.
    provideAppInitializer(() => {
      navigator.storage?.persist?.().catch(() => false);
      return Promise.all([
        inject(GameDatastore).load(),
        inject(PlayerDatastore).load(),
        inject(SettingsDatastore).load(),
        inject(SyncDatastore).load(),
      ]);
    }),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
    ),
    provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode() }),
  ],
};
