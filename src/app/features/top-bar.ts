import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { MatchStore } from '../core/match-store';
import { DialogService } from '../core/dialog.service';
import { parseClock } from '../core/match-logic';
import { Period } from '../core/models';

/** Cabecera fija: escudo, crono, marcador, faltas y tiempos muertos. */
@Component({
  selector: 'app-top-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <div class="brand">
        <div class="badge"><span>U. SANTA COLOMA</span><small>CFS</small></div>
        <div class="titles">
          <strong>Union Santa Coloma</strong>
          <small>Control Táctico y de Partido</small>
        </div>
      </div>
      <button class="new" (click)="newMatch.emit()">Nuevo</button>
    </header>

    <section class="timer">
      <div class="timer-main">
        <button class="clock" (click)="adjust()" aria-label="Ajustar crono">
          <span class="period">{{ store.period() }}ª PARTE</span>
          <span class="time mono">{{ store.clock() }}</span>
        </button>
        <div class="score mono" aria-label="Marcador">{{ store.compactScore() }}</div>
      </div>

      <div class="controls">
        <button class="go" [class.running]="store.running()" (click)="store.toggleTimer()">
          {{ store.running() ? '⏸ Stop' : '▶ Start' }}
        </button>
        <button class="ctl" (click)="reset()" aria-label="Reiniciar crono">🔄</button>
        <button class="ctl" (click)="switchPeriod()">⏭ {{ store.period() === 1 ? '2ª' : '1ª' }}</button>
        <button class="ctl" (click)="tactics.emit()" aria-label="Ir a táctica">♟️</button>
        <button class="ctl" (click)="adjust()">⏱️</button>
      </div>

      <div class="meta">
        <div class="fouls">
          <span class="k">Faltas</span>
          <span class="chip" [class.limit]="store.homeFoulsLimit()">U.S.C. <b>{{ store.homeFouls() }}</b></span>
          <span class="chip" [class.limit]="store.rivalFoulsLimit()">{{ store.rivalName().toUpperCase() }} <b>{{ store.rivalFouls() }}</b></span>
        </div>
        <div class="tms">
          <span class="k">T.M. U.S.C.</span>
          @for (p of periods; track p) {
            <button class="tm" [class.used]="store.timeouts().home[p]" (click)="store.toggleTimeout('home', p)">
              {{ p }}ªP {{ store.timeouts().home[p] ? '(Usado)' : '(Disp.)' }}
            </button>
          }
        </div>
        <div class="tms">
          <span class="k">T.M. {{ store.rivalName().slice(0, 6) }}</span>
          @for (p of periods; track p) {
            <button class="tm" [class.used]="store.timeouts().rival[p]" (click)="store.toggleTimeout('rival', p)">
              {{ p }}ªP {{ store.timeouts().rival[p] ? '(Usado)' : '(Disp.)' }}
            </button>
          }
        </div>
      </div>
    </section>
  `,
  styles: `
    :host {
      position: sticky; top: 0; z-index: 100; display: block;
      background: var(--dark); color: #fff;
      padding-top: max(env(safe-area-inset-top), var(--safe-area-inset-top, 0px));
      box-shadow: 0 6px 16px rgb(0 0 0 / .12);
    }
    header { display: flex; justify-content: space-between; align-items: center; padding: 8px 14px 4px; max-width: 1100px; margin: 0 auto; }
    .brand { display: flex; align-items: center; gap: 10px; }
    .badge { display: flex; flex-direction: column; align-items: center; border: 2px solid var(--yellow); border-radius: 8px; padding: 3px 7px; background: linear-gradient(135deg, var(--blue), var(--dark)); line-height: 1; }
    .badge span { font-size: 10px; font-weight: 900; letter-spacing: .04em; }
    .badge small { font-size: 8px; color: var(--yellow); font-weight: 800; }
    .titles { display: flex; flex-direction: column; }
    .titles strong { font-size: 13px; }
    .titles small { font-size: 10px; opacity: .6; }
    .new { background: rgb(239 68 68 / .15); color: #fca5a5; min-height: 32px; padding: 4px 12px; font-size: 12px; }

    .timer { max-width: 1100px; margin: 0 auto; padding: 6px 14px 10px; display: flex; flex-direction: column; gap: 10px; }
    .timer-main { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .clock { background: transparent; color: inherit; padding: 0; min-height: 0; display: flex; flex-direction: column; align-items: flex-start; text-align: left; }
    .period { font-size: 10px; font-weight: 800; letter-spacing: .1em; color: #94a3b8; }
    .time { font-size: 40px; font-weight: 800; color: var(--sky); line-height: 1; }
    .score { font-size: 34px; font-weight: 900; color: var(--yellow); background: #1e293b; border: 2px solid var(--sky); border-radius: 12px; padding: 4px 16px; letter-spacing: .06em; white-space: nowrap; }

    .controls { display: grid; grid-template-columns: 2fr repeat(4, 1fr); gap: 6px; }
    .controls button { background: #1e293b; color: #e2e8f0; }
    .controls .go { background: #2563eb; color: #fff; font-weight: 800; font-size: 15px; }
    .controls .go.running { background: #f59e0b; color: #1e1b4b; }

    .meta { display: flex; flex-wrap: wrap; gap: 8px 14px; border-top: 1px solid rgb(255 255 255 / .08); padding-top: 8px; font-size: 12px; }
    .fouls, .tms { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .k { font-size: 10px; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: .05em; }
    .chip { background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 4px 8px; font-weight: 700; }
    .chip b { margin-left: 4px; }
    .chip.limit { background: #7f1d1d; border-color: var(--red); color: #fff; }
    .tm { min-height: 30px; padding: 3px 8px; font-size: 11px; font-weight: 800; background: transparent; color: var(--sky); border: 1px dashed var(--sky); border-radius: 8px; }
    .tm.used { color: #64748b; border-color: #475569; background: #334155; text-decoration: line-through; }

    @media (min-width: 768px) {
      .timer { flex-direction: row; flex-wrap: wrap; align-items: center; }
      .timer-main { flex: 1; }
      .controls { flex: 1; }
      .meta { flex-basis: 100%; }
      .time { font-size: 46px; }
    }
  `,
})
export class TopBar {
  protected readonly store = inject(MatchStore);
  private readonly dialog = inject(DialogService);
  protected readonly periods: Period[] = [1, 2];

  readonly newMatch = output<void>();
  readonly tactics = output<void>();

  protected async adjust(): Promise<void> {
    const input = await this.dialog.prompt(`Ajustar tiempo (${this.store.period()}ª Parte)`, {
      message: 'Introduce el tiempo restante en formato MM:SS',
      value: this.store.clock(),
    });
    if (input === null || !input.trim()) return;
    const secs = parseClock(input);
    if (secs === null) {
      this.dialog.toast('Formato no válido. Usa MM:SS (máx. 20:00)', 'warn');
      return;
    }
    this.store.setClock(secs);
  }

  protected reset(): void {
    this.store.resetTimer();
  }

  protected switchPeriod(): void {
    this.store.switchPeriod();
  }
}
