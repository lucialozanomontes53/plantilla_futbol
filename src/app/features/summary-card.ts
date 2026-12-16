import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatchStore } from '../core/match-store';
import { ExportService } from '../core/export.service';
import { DialogService } from '../core/dialog.service';

/** Resumen final (se actualiza solo) y exportación a Excel / PDF. */
@Component({
  selector: 'app-summary-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>Resumen final</h2>
    <div class="box">
      <div class="result">Resultado final: {{ store.scoreLine() }}</div>
      <div class="muted">
        Jornada: {{ store.match().jornada }} · Lugar: {{ store.match().lugar }} · Fecha: {{ store.match().fecha || '—' }}
      </div>
    </div>
    <div class="row">
      <button class="success" [disabled]="busy()" (click)="run('excel')">Excel</button>
      <button class="danger" [disabled]="busy()" (click)="run('pdf')">PDF</button>
      @if (busy()) { <span class="muted">Generando…</span> }
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; }
    .box { border: 1px solid var(--line); border-radius: 10px; padding: 12px; background: #fafbfc; display: flex; flex-direction: column; gap: 4px; }
    .result { font-weight: 800; }
    .row button { flex: 1; }
  `,
})
export class SummaryCard {
  protected readonly store = inject(MatchStore);
  private readonly exporter = inject(ExportService);
  private readonly dialog = inject(DialogService);
  protected readonly busy = signal(false);

  protected async run(kind: 'excel' | 'pdf'): Promise<void> {
    this.busy.set(true);
    try {
      if (kind === 'excel') await this.exporter.excel(this.store.state());
      else await this.exporter.pdf(this.store.state());
    } catch (err) {
      // Cancelar la hoja de compartir también lanza error: no lo tratamos como fallo.
      const msg = String((err as Error)?.message ?? err);
      if ((err as DOMException)?.name !== 'AbortError' && !/cancel/i.test(msg)) this.dialog.toast('No se pudo generar el informe', 'warn');
    } finally {
      this.busy.set(false);
    }
  }
}
