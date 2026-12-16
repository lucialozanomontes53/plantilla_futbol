import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './app';
import { MatchStore } from './core/match-store';
import { provideServiceWorker } from '@angular/service-worker';

/** Prueba de integración: flujo +REC → Gol mediante el diálogo propio. */
describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideServiceWorker('ngsw-worker.js', { enabled: false })] });
  });

  const click = (el: Element | null | undefined) => (el as HTMLElement).click();
  const byText = (root: HTMLElement, sel: string, text: string) =>
    [...root.querySelectorAll(sel)].find((b) => b.textContent?.trim().includes(text));

  it('registra una recuperación que acaba en gol', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const store = TestBed.inject(MatchStore);

    click(byText(root, 'app-live-panel button', '+REC'));
    await fixture.whenStable();
    click(byText(root, '.sheet button', 'Gol'));
    await fixture.whenStable();
    // Segundo diálogo: quién marca (por defecto el propio jugador)
    const input = root.querySelector('.sheet input') as HTMLInputElement;
    expect(input.value).toBe('Gael');
    click(byText(root, '.sheet button', 'Aceptar'));
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));

    expect(store.homeGoals()).toBe(1);
    expect(store.roster()[0].recuperaciones[1]).toBe(1);
    await fixture.whenStable();
    expect(root.querySelector('app-top-bar .score')?.textContent?.trim()).toBe('1 — 0');
  });
});
