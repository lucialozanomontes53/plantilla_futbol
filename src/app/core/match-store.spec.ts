import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MatchStore } from './match-store';
import { EV, STORAGE_KEY } from './constants';

describe('MatchStore', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-16T10:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('el crono usa el tiempo real (aguanta segundo plano)', () => {
    const store = TestBed.inject(MatchStore);
    store.toggleCourt(0);
    store.start();
    // Simula 90 s con la app en segundo plano (sin ticks intermedios)
    vi.setSystemTime(Date.now() + 90_000);
    store.tick();
    expect(store.clock()).toBe('18:30');
    expect(store.roster()[0].p1Seconds).toBe(90);
    store.pause();
    expect(store.running()).toBe(false);
  });

  it('avisa del final del periodo y se detiene', () => {
    const store = TestBed.inject(MatchStore);
    store.setClock(3);
    store.start();
    vi.advanceTimersByTime(4000);
    expect(store.clock()).toBe('00:00');
    expect(store.running()).toBe(false);
    expect(store.periodEnded()?.period).toBe(1);
  });

  it('persiste en localStorage mediante effect', () => {
    const store = TestBed.inject(MatchStore);
    store.addRivalEvent(EV.foul);
    TestBed.tick();
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    expect(saved.events).toHaveLength(1);
    expect(store.rivalFouls()).toBe(1);
  });

  it('lista en vivo: solo convocados y primero los que están en pista', () => {
    const store = TestBed.inject(MatchStore);
    store.updatePlayer(1, 'conv', false);
    store.toggleCourt(5);
    const list = store.liveList();
    expect(list).toHaveLength(11);
    expect(list[0].index).toBe(5);
  });
});
