import { Injectable, inject, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';

/**
 * Utilidades de PWA:
 * - Detecta nuevas versiones publicadas y ofrece recargar (banner discreto).
 * - Pide almacenamiento persistente para que el navegador no borre los datos del partido.
 */
@Injectable({ providedIn: 'root' })
export class PwaService {
  private readonly sw = inject(SwUpdate);
  readonly updateReady = signal(false);

  init(): void {
    void navigator.storage?.persist?.().catch(() => undefined);
    if (!this.sw.isEnabled) return;
    this.sw.versionUpdates.subscribe((e) => {
      if (e.type === 'VERSION_READY') this.updateReady.set(true);
    });
    // Comprobar actualizaciones al volver a la app
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void this.sw.checkForUpdate().catch(() => undefined);
    });
  }

  async applyUpdate(): Promise<void> {
    await this.sw.activateUpdate().catch(() => undefined);
    location.reload();
  }
}
