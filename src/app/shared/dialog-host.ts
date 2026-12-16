import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { DialogService } from '../core/dialog.service';

@Component({
  selector: 'app-dialog-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (dialog.current(); as d) {
      <div class="backdrop" (click)="cancel()"></div>
      <form class="sheet" role="dialog" aria-modal="true" [attr.aria-label]="d.title" (submit)="$event.preventDefault(); submit()" #formEl>
        <h3>{{ d.title }}</h3>
        @if (d.message) { <p class="msg">{{ d.message }}</p> }

        @for (f of d.fields; track f.key) {
          <label>
            @if (f.label) { <span>{{ f.label }}</span> }
            <input [name]="f.key" [value]="f.value ?? ''" [placeholder]="f.placeholder ?? ''"
                   [attr.inputmode]="f.inputMode ?? 'text'" autocomplete="off" />
          </label>
        }

        <div class="buttons">
          @for (c of d.choices; track c.value) {
            <button type="button" [class]="c.tone ?? 'neutral'" (click)="dialog.close({ choice: c.value, values: {} })">{{ c.label }}</button>
          }
          @if (d.submitLabel) { <button type="submit" class="primary">{{ d.submitLabel }}</button> }
          @if (d.cancelLabel) { <button type="button" class="ghost" (click)="cancel()">{{ d.cancelLabel }}</button> }
        </div>
      </form>
    }

    <div class="toasts" aria-live="polite">
      @for (t of dialog.toasts(); track t.id) {
        <div class="toast" [class.warn]="t.tone === 'warn'">{{ t.text }}</div>
      }
    </div>
  `,
  styles: `
    .backdrop { position: fixed; inset: 0; background: rgb(15 23 42 / .45); z-index: 1000; animation: fade .15s ease; }
    .sheet {
      position: fixed; left: 0; right: 0; bottom: 0; z-index: 1001;
      background: var(--card); border-radius: 16px 16px 0 0;
      padding: 20px 16px calc(16px + max(env(safe-area-inset-bottom), var(--safe-area-inset-bottom, 0px)));
      max-width: 520px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px;
      animation: up .18s ease-out;
    }
    h3 { margin: 0; font-size: 17px; }
    .msg { margin: 0; color: var(--muted); white-space: pre-line; }
    label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--muted); font-weight: 600; }
    input { font-size: 17px; padding: 12px; }
    .buttons { display: flex; flex-direction: column; gap: 8px; margin-top: 4px; }
    .buttons button { padding: 14px; font-size: 15px; }
    .toasts { position: fixed; left: 0; right: 0; bottom: calc(16px + max(env(safe-area-inset-bottom), var(--safe-area-inset-bottom, 0px))); display: flex; flex-direction: column; align-items: center; gap: 6px; z-index: 1100; pointer-events: none; }
    .toast { background: var(--dark); color: #fff; padding: 10px 16px; border-radius: 999px; font-size: 13px; font-weight: 600; animation: up .18s ease-out; }
    .toast.warn { background: var(--red); }
    @keyframes up { from { transform: translateY(24px); opacity: 0; } }
    @keyframes fade { from { opacity: 0; } }
  `,
})
export class DialogHost {
  protected readonly dialog = inject(DialogService);
  private readonly formEl = viewChild<ElementRef<HTMLFormElement>>('formEl');

  constructor() {
    // Foco automático en el primer campo y texto seleccionado para sobrescribir rápido.
    effect(() => {
      this.dialog.current();
      const input = this.formEl()?.nativeElement.querySelector('input');
      if (input) setTimeout(() => { input.focus(); input.select(); });
    });
  }

  protected cancel(): void {
    const d = this.dialog.current();
    if (d && d.cancelLabel !== null) this.dialog.close({ choice: null, values: {} });
  }

  protected submit(): void {
    const form = this.formEl()?.nativeElement;
    if (!form) return;
    const values: Record<string, string> = {};
    new FormData(form).forEach((v, k) => (values[k] = String(v)));
    this.dialog.close({ choice: 'submit', values });
  }
}
