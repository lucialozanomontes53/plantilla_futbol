import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { MatchStore } from './core/match-store';
import { DialogService } from './core/dialog.service';
import { TopBar } from './features/top-bar';
import { MatchPanel, MatchTab } from './features/match-panel';
import { Scoreboard } from './features/scoreboard';
import { ShotMap } from './features/shot-map';
import { LivePanel } from './features/live-panel';
import { RosterEditor } from './features/roster-editor';
import { SummaryCard } from './features/summary-card';
import { DialogHost } from './shared/dialog-host';
import { PwaService } from './core/pwa.service';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TopBar, MatchPanel, Scoreboard, ShotMap, LivePanel, RosterEditor, SummaryCard, DialogHost],
  template: `
    @if (pwa.updateReady() && !store.running()) {
      <div class="update">
        <span>Hay una versión nueva</span>
        <button class="sm primary" (click)="pwa.applyUpdate()">Actualizar</button>
      </div>
    }
    <app-top-bar (newMatch)="newMatch()" (tactics)="goTactics()" />
    <main>
      <app-match-panel class="card" [(tab)]="tab" (summary)="scrollTo('app-summary-card')" />
      <app-scoreboard class="card" />
      <app-shot-map class="card" />
      <app-live-panel class="card" />
      <app-roster-editor class="card" />
      <app-summary-card class="card" />
    </main>
    <app-dialog-host />
  `,
  styles: `
    main { max-width: 1100px; margin: 12px auto 0; padding: 0 12px; display: flex; flex-direction: column; gap: 12px; }
    .update { position: fixed; left: 12px; right: 12px; bottom: calc(12px + max(env(safe-area-inset-bottom), var(--safe-area-inset-bottom, 0px))); z-index: 900; display: flex; align-items: center; justify-content: space-between; gap: 8px; background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 8px 8px 8px 14px; box-shadow: 0 6px 20px rgb(0 0 0 / .12); max-width: 480px; margin: 0 auto; font-size: 14px; }
    app-match-panel, app-summary-card { scroll-margin-top: 230px; }
  `,
})
export class App {
  protected readonly store = inject(MatchStore);
  protected readonly pwa = inject(PwaService);
  private readonly dialog = inject(DialogService);
  protected readonly tab = signal<MatchTab>('matchData');
  private wakeLock: { release(): Promise<void> } | null = null;

  constructor() {
    this.pwa.init();

    // Aviso de fin de periodo (vibración + mensaje interno).
    effect(() => {
      const ended = this.store.periodEnded();
      if (!ended) return;
      navigator.vibrate?.([300, 150, 300]);
      void this.dialog.alert(`¡Final de la ${ended.period}ª parte!`);
    });

    // Mantener la pantalla encendida mientras corre el crono (Wake Lock API nativa).
    effect(() => {
      const running = this.store.running();
      void this.setWakeLock(running);
    });

    // El sistema libera el bloqueo al pasar a segundo plano: se vuelve a pedir al volver.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.store.running()) {
        this.wakeLock = null;
        void this.setWakeLock(true);
      }
    });
  }

  private async setWakeLock(on: boolean): Promise<void> {
    try {
      const wl = (navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock;
      if (on && wl && !this.wakeLock) this.wakeLock = await wl.request('screen');
      if (!on && this.wakeLock) { await this.wakeLock.release(); this.wakeLock = null; }
    } catch {
      /* no soportado: se ignora */
    }
  }

  protected goTactics(): void {
    this.tab.set('tactics');
    this.scrollTo('app-match-panel');
  }

  protected scrollTo(selector: string): void {
    document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected async newMatch(): Promise<void> {
    const choice = await this.dialog.choose('Nuevo partido', [
      { value: 'keep', label: 'Nuevo partido (conservar plantilla y rivales)', tone: 'primary' },
      { value: 'all', label: 'Borrar todo y restaurar plantilla inicial', tone: 'danger' },
    ], 'Se borrarán crono, marcador, incidencias y estadísticas.');
    if (choice === 'keep') this.store.newMatchKeepRoster();
    if (choice === 'all') this.store.resetAll();
    if (choice) this.tab.set('matchData');
  }
}
