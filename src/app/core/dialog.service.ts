import { Injectable, signal } from '@angular/core';

/**
 * Sustituye a prompt/alert/confirm nativos con una hoja inferior propia:
 * se ve igual en Android e iOS y no bloquea el crono.
 */
export interface DialogField {
  key: string;
  label: string;
  value?: string;
  placeholder?: string;
  inputMode?: 'text' | 'numeric';
}

export interface DialogChoice {
  value: string;
  label: string;
  tone?: 'primary' | 'danger' | 'neutral';
}

export interface DialogRequest {
  title: string;
  message?: string;
  fields: DialogField[];
  choices: DialogChoice[];
  /** Si hay campos, el botón de confirmación devuelve sus valores. */
  submitLabel?: string;
  cancelLabel?: string | null;
  resolve: (r: DialogResult) => void;
}

export type DialogResult = { choice: string | null; values: Record<string, string> };

export interface Toast { id: number; text: string; tone: 'ok' | 'warn' }

@Injectable({ providedIn: 'root' })
export class DialogService {
  readonly current = signal<DialogRequest | null>(null);
  readonly toasts = signal<Toast[]>([]);
  private toastSeq = 0;

  private open(req: Omit<DialogRequest, 'resolve'>): Promise<DialogResult> {
    // Si ya hay un diálogo abierto, se cancela para no apilar ventanas.
    this.current()?.resolve({ choice: null, values: {} });
    return new Promise((resolve) => this.current.set({ ...req, resolve }));
  }

  close(result: DialogResult): void {
    const req = this.current();
    this.current.set(null);
    req?.resolve(result);
  }

  /** Pide un texto. Devuelve null si se cancela. */
  async prompt(title: string, opts: { message?: string; value?: string; placeholder?: string; numeric?: boolean } = {}): Promise<string | null> {
    const r = await this.open({
      title,
      message: opts.message,
      fields: [{ key: 'v', label: '', value: opts.value ?? '', placeholder: opts.placeholder, inputMode: opts.numeric ? 'numeric' : 'text' }],
      choices: [],
      submitLabel: 'Aceptar',
      cancelLabel: 'Cancelar',
    });
    return r.choice === 'submit' ? (r.values['v'] ?? '') : null;
  }

  /** Formulario de varios campos. */
  async form(title: string, fields: DialogField[], submitLabel = 'Guardar'): Promise<Record<string, string> | null> {
    const r = await this.open({ title, fields, choices: [], submitLabel, cancelLabel: 'Cancelar' });
    return r.choice === 'submit' ? r.values : null;
  }

  /** Elegir entre varias opciones. Devuelve null si se cancela. */
  async choose(title: string, choices: DialogChoice[], message?: string): Promise<string | null> {
    const r = await this.open({ title, message, fields: [], choices, cancelLabel: 'Cancelar' });
    return r.choice;
  }

  async confirm(title: string, message?: string, okLabel = 'Aceptar', danger = false): Promise<boolean> {
    const r = await this.choose(title, [{ value: 'ok', label: okLabel, tone: danger ? 'danger' : 'primary' }], message);
    return r === 'ok';
  }

  async alert(title: string, message?: string): Promise<void> {
    await this.open({ title, message, fields: [], choices: [{ value: 'ok', label: 'Entendido', tone: 'primary' }], cancelLabel: null });
  }

  /** Aviso discreto que desaparece solo. */
  toast(text: string, tone: Toast['tone'] = 'ok'): void {
    const id = ++this.toastSeq;
    this.toasts.update((t) => [...t, { id, text, tone }]);
    setTimeout(() => this.toasts.update((t) => t.filter((x) => x.id !== id)), 2600);
  }
}
