import {
  ApplicationConfig,
  isDevMode,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';
import { Capacitor } from '@capacitor/core';

// Zoneless explícito (sin zone.js) y sin router: la app es una sola pantalla.
// El service worker (offline + instalable) solo se activa en la versión web/PWA;
// en las apps nativas de Capacitor los archivos ya van dentro de la app.
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode() && !Capacitor.isNativePlatform(),
      registrationStrategy: 'registerImmediately',
    }),
  ],
};
