import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { EV, FOULS_LIMIT, HOME_NAME, STORAGE_KEY, TOTAL_PERIOD_SECONDS } from './constants';
import * as L from './match-logic';
import { HomePlayer, MatchInfo, MatchState, Period, ShotResult, StatName, TacticalSide, TeamSide } from './models';

/**
 * Estado global del partido basado en signals.
 * - Un único signal `state` como fuente de verdad.
 * - `computed` para marcador, faltas, listas, etc.
 * - `effect` para persistir en localStorage en cada cambio.
 */
@Injectable({ providedIn: 'root' })
export class MatchStore {
  private readonly _state = signal<MatchState>(this.load());
  readonly state = this._state.asReadonly();

  /** Se emite cuando termina un periodo (lo escucha la UI para avisar). */
  readonly periodEnded = signal<{ period: Period; at: number } | null>(null);

  private intervalId: ReturnType<typeof setInterval> | null = null;

  // ---- Derivados ----
  readonly match = computed(() => this._state().match);
  readonly timer = computed(() => this._state().timer);
  readonly period = computed(() => this._state().timer.period);
  readonly clock = computed(() => L.formatTime(this._state().timer.secondsLeft));
  readonly running = computed(() => this._state().timer.running);
  readonly rivalName = computed(() => L.rivalName(this._state()));
  readonly isAway = computed(() => this._state().match.lugar === 'Fuera');
  readonly homeGoals = computed(() => L.countEvents(this._state(), 'home', EV.goal));
  readonly rivalGoals = computed(() => L.countEvents(this._state(), 'away', EV.goal));
  readonly homeFouls = computed(() => L.countEvents(this._state(), 'home', EV.foul));
  readonly rivalFouls = computed(() => L.countEvents(this._state(), 'away', EV.foul));
  readonly homeFoulsLimit = computed(() => this.homeFouls() >= FOULS_LIMIT);
  readonly rivalFoulsLimit = computed(() => this.rivalFouls() >= FOULS_LIMIT);
  readonly scoreLine = computed(() => L.scoreLine(this._state()));
  /** Marcador compacto "0 — 0" ordenado según Casa/Fuera. */
  readonly compactScore = computed(() =>
    this.isAway() ? `${this.rivalGoals()} — ${this.homeGoals()}` : `${this.homeGoals()} — ${this.rivalGoals()}`,
  );
  readonly events = computed(() => this._state().events);
  readonly timeouts = computed(() => this._state().timeouts);
  readonly roster = computed(() => this._state().home);
  readonly teamsList = computed(() => this._state().teamsList);
  readonly shots = computed(() => this._state().shots);
  readonly convCount = computed(() => this._state().home.filter((p) => p.conv).length);

  /** Convocados con su índice real, primero los que están en pista. */
  readonly liveList = computed(() => {
    const s = this._state();
    const period = s.timer.period;
    return s.home
      .map((p, index) => ({
        index,
        player: p,
        isGk: p.pos.toUpperCase().includes('POR'),
        totalTime: L.formatTime(p.p1Seconds + p.p2Seconds),
        goals: L.countPlayerEvents(s, p.name, EV.goal),
        yellows: L.countPlayerEvents(s, p.name, EV.yellow),
        reds: L.countPlayerEvents(s, p.name, EV.red),
        rec: p.recuperaciones[period] || 0,
        per: p.perdidas[period] || 0,
      }))
      .filter((x) => x.player.conv)
      .sort((a, b) => Number(b.player.onCourt) - Number(a.player.onCourt));
  });

  constructor() {
    // Persistencia automática
    effect(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this._state()));
      } catch {
        /* almacenamiento lleno o no disponible: se ignora */
      }
    });

    // Si la app se cerró con el crono en marcha, se reanuda recuperando el tiempo perdido.
    if (this._state().timer.running) this.startInterval();

    // Al volver de segundo plano, ponemos el crono al día inmediatamente.
    const onVisible = () => document.visibilityState === 'visible' && this.tick();
    document.addEventListener('visibilitychange', onVisible);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('visibilitychange', onVisible);
      this.stopInterval();
    });
  }

  private load(): MatchState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return L.normalizeState(raw ? JSON.parse(raw) : null);
    } catch {
      return L.createInitialState();
    }
  }

  private update(fn: (s: MatchState) => MatchState): void {
    this._state.update(fn);
  }

  // ---- Crono ----
  toggleTimer(): void {
    if (this.running()) this.pause();
    else this.start();
  }

  start(): void {
    if (this._state().timer.secondsLeft === 0) return;
    this.update((s) => ({ ...s, timer: { ...s.timer, running: true, lastTickAt: Date.now() } }));
    this.startInterval();
  }

  pause(): void {
    this.tick();
    this.stopInterval();
    this.update((s) => ({ ...s, timer: { ...s.timer, running: false, lastTickAt: null } }));
  }

  resetTimer(): void {
    this.stopInterval();
    this.update((s) => ({ ...s, timer: { ...s.timer, running: false, lastTickAt: null, secondsLeft: TOTAL_PERIOD_SECONDS } }));
  }

  setClock(seconds: number): void {
    this.stopInterval();
    this.update((s) => ({ ...s, timer: { ...s.timer, running: false, lastTickAt: null, secondsLeft: seconds } }));
  }

  switchPeriod(): void {
    this.stopInterval();
    this.update((s) => ({
      ...s,
      timer: { secondsLeft: TOTAL_PERIOD_SECONDS, period: s.timer.period === 1 ? 2 : 1, running: false, lastTickAt: null },
    }));
  }

  /** Contabiliza los segundos reales transcurridos desde el último tick (robusto ante pausas del sistema). */
  tick(now: number = Date.now()): void {
    const t = this._state().timer;
    if (!t.running || t.lastTickAt === null) return;
    const elapsed = Math.floor((now - t.lastTickAt) / 1000);
    if (elapsed < 1) return;
    const { state, ended } = L.advanceClock(this._state(), elapsed);
    if (ended) {
      this.stopInterval();
      this._state.set({ ...state, timer: { ...state.timer, running: false, lastTickAt: null } });
      this.periodEnded.set({ period: state.timer.period, at: now });
    } else {
      this._state.set({ ...state, timer: { ...state.timer, lastTickAt: t.lastTickAt + elapsed * 1000 } });
    }
  }

  private startInterval(): void {
    this.stopInterval();
    this.tick();
    this.intervalId = setInterval(() => this.tick(), 250);
  }

  private stopInterval(): void {
    if (this.intervalId !== null) clearInterval(this.intervalId);
    this.intervalId = null;
  }

  // ---- Datos del partido ----
  setMatchField<K extends keyof MatchInfo>(key: K, value: MatchInfo[K]): void {
    this.update((s) => ({ ...s, match: { ...s.match, [key]: value } }));
  }

  addRival(name: string): void {
    this.update((s) => L.addRival(s, name));
  }

  // ---- Incidencias ----
  addEvent(team: TeamSide, player: string, type: string): void {
    this.update((s) => L.addEvent(s, team, player, type));
  }

  removeLatestEvent(team: TeamSide, player: string, type: string): void {
    this.update((s) => L.removeLatestEvent(s, team, player, type));
  }

  removeEventAt(idx: number): void {
    this.update((s) => L.removeEventAt(s, idx));
  }

  addHomeFoul(): void { this.addEvent('home', HOME_NAME, EV.foul); }
  removeHomeFoul(): void { this.removeLatestEvent('home', HOME_NAME, EV.foul); }
  addRivalEvent(type: string): void { this.addEvent('away', this.rivalName(), type); }
  removeRivalEvent(type: string): void { this.removeLatestEvent('away', this.rivalName(), type); }

  toggleTimeout(team: 'home' | 'rival', period: Period): void {
    this.update((s) => L.toggleTimeout(s, team, period));
  }

  registerTactical(side: TacticalSide, finishingType: string, origin: string, player: string): void {
    this.update((s) => L.addTacticalAction(s, side, finishingType, origin, player));
  }

  // ---- Tiros ----
  addShot(team: TeamSide, player: string, result: ShotResult, x: number, y: number): void {
    this.update((s) => L.addShot(s, team, player, result, x, y));
  }

  removeShot(id: number): void {
    this.update((s) => L.removeShot(s, id));
  }

  // ---- Jugadores ----
  toggleCourt(idx: number): void {
    this.update((s) => L.updatePlayer(s, idx, 'onCourt', !s.home[idx].onCourt));
  }

  clearCourt(): void {
    this.update((s) => ({ ...s, home: s.home.map((p) => ({ ...p, onCourt: false })) }));
  }

  setAllConv(value: boolean): void {
    this.update((s) => ({ ...s, home: s.home.map((p) => ({ ...p, conv: value })) }));
  }

  updatePlayer<K extends keyof HomePlayer>(idx: number, field: K, value: HomePlayer[K]): void {
    this.update((s) => L.updatePlayer(s, idx, field, value));
  }

  addPlayer(name: string, num: string, pos: string): void {
    this.update((s) => ({ ...s, home: [...s.home, L.blankPlayer(name.trim(), pos.trim() || 'ALA', num.trim())] }));
  }

  removePlayer(idx: number): void {
    this.update((s) => ({ ...s, home: s.home.filter((_, i) => i !== idx) }));
  }

  incrementStat(idx: number, stat: StatName): void {
    this.update((s) => L.setStat(s, idx, stat, s.home[idx][stat][s.timer.period] + 1));
  }

  setStat(idx: number, stat: StatName, value: number): void {
    this.update((s) => L.setStat(s, idx, stat, value));
  }

  // ---- Reinicios ----
  newMatchKeepRoster(): void {
    this.stopInterval();
    this._state.set(L.createNextMatchState(this._state()));
  }

  resetAll(): void {
    this.stopInterval();
    this._state.set(L.createInitialState());
  }
}
