import { describe, expect, it } from 'vitest';
import { EV, HOME_NAME, TOTAL_PERIOD_SECONDS } from './constants';
import * as L from './match-logic';

describe('match-logic', () => {
  it('formatea y parsea el crono', () => {
    expect(L.formatTime(1200)).toBe('20:00');
    expect(L.formatTime(65)).toBe('01:05');
    expect(L.parseClock('12:30')).toBe(750);
    expect(L.parseClock('21:00')).toBeNull();
    expect(L.parseClock('20:30')).toBeNull();
    expect(L.parseClock('abc')).toBeNull();
  });

  it('crea el estado inicial con 12 jugadores y 15 rivales', () => {
    const s = L.createInitialState();
    expect(s.home).toHaveLength(12);
    expect(s.teamsList).toHaveLength(15);
    expect(s.timer.secondsLeft).toBe(TOTAL_PERIOD_SECONDS);
  });

  it('suma minutos solo a los jugadores en pista', () => {
    let s = L.createInitialState();
    s = L.updatePlayer(s, 0, 'onCourt', true);
    const { state, ended } = L.advanceClock(s, 30);
    expect(state.timer.secondsLeft).toBe(TOTAL_PERIOD_SECONDS - 30);
    expect(state.home[0].p1Seconds).toBe(30);
    expect(state.home[1].p1Seconds).toBe(0);
    expect(ended).toBe(false);
  });

  it('no baja de 0 y marca el final del periodo', () => {
    let s = L.createInitialState();
    s = { ...s, timer: { ...s.timer, secondsLeft: 5, period: 2 } };
    s = L.updatePlayer(s, 2, 'onCourt', true);
    const { state, ended } = L.advanceClock(s, 60);
    expect(state.timer.secondsLeft).toBe(0);
    expect(state.home[2].p2Seconds).toBe(5);
    expect(ended).toBe(true);
  });

  it('añade y quita la última incidencia coincidente', () => {
    let s = L.createInitialState();
    s = L.addEvent(s, 'home', 'Gael', EV.goal);
    s = L.addEvent(s, 'home', 'Moha', EV.goal);
    s = L.addEvent(s, 'home', 'Gael', EV.goal);
    expect(L.countEvents(s, 'home', EV.goal)).toBe(3);
    s = L.removeLatestEvent(s, 'home', 'Gael', EV.goal);
    expect(s.events.map((e) => e.player)).toEqual(['Gael', 'Moha']);
  });

  it('tiempo muerto: registra y al deshacer borra la incidencia', () => {
    let s = L.createInitialState();
    s = L.toggleTimeout(s, 'home', 1);
    expect(s.timeouts.home[1]).toBe('1ªP (20:00)');
    expect(s.events[0]).toMatchObject({ team: 'home', player: HOME_NAME, type: '⏱️ T.M. 1ªP (20:00)' });
    s = L.toggleTimeout(s, 'home', 1);
    expect(s.timeouts.home[1]).toBeNull();
    expect(s.events).toHaveLength(0);
  });

  it('acción táctica con Gol suma un gol al marcador', () => {
    let s = L.createInitialState();
    s = L.addTacticalAction(s, 'rival', 'Gol', 'Corner', 'Rival');
    s = L.addTacticalAction(s, 'own', 'Ocasion de Gol', 'Banda', 'Moha');
    expect(s.tacticalActions.rival).toHaveLength(1);
    expect(L.countEvents(s, 'away', EV.goal)).toBe(1);
    expect(L.countEvents(s, 'home', EV.goal)).toBe(0);
  });

  it('el marcador se invierte jugando fuera', () => {
    let s = L.addRival(L.createInitialState(), 'Lleida');
    s = L.addEvent(s, 'home', 'Moha', EV.goal);
    expect(L.scoreLine(s)).toBe(`${HOME_NAME} 1 — 0 Lleida`);
    s = { ...s, match: { ...s.match, lugar: 'Fuera' } };
    expect(L.scoreLine(s)).toBe(`Lleida 0 — 1 ${HOME_NAME}`);
  });

  it('añadir rival no duplica y lo deja seleccionado', () => {
    let s = L.addRival(L.createInitialState(), '  Nuevo FS ');
    s = L.addRival(s, 'Nuevo FS');
    expect(s.teamsList.filter((t) => t === 'Nuevo FS')).toHaveLength(1);
    expect(s.match.rival).toBe('Nuevo FS');
  });

  it('las estadísticas son por periodo', () => {
    let s = L.createInitialState();
    s = L.setStat(s, 3, 'recuperaciones', 2);
    s = { ...s, timer: { ...s.timer, period: 2 } };
    s = L.setStat(s, 3, 'recuperaciones', 1);
    expect(s.home[3].recuperaciones).toEqual({ 1: 2, 2: 1 });
    expect(L.totalStat(s.home[3], 'recuperaciones')).toBe(3);
  });

  it('normaliza datos antiguos de la plantilla HTML', () => {
    const old = { timeouts: { home: true }, home: [{ name: 'X', num: 7 }], match: { rival: 'Andorra' } };
    const s = L.normalizeState(old);
    expect(s.timeouts.home).toEqual({ 1: null, 2: null });
    expect(s.home[0]).toMatchObject({ name: 'X', num: '7', conv: true, recuperaciones: { 1: 0, 2: 0 } });
    expect(s.match).toMatchObject({ rival: 'Andorra', lugar: 'Casa' });
    expect(s.timer.running).toBe(false);
  });

  it('nuevo partido conserva plantilla y rivales pero limpia estadísticas', () => {
    let s = L.addRival(L.createInitialState(), 'Nuevo FS');
    s = L.updatePlayer(s, 0, 'conv', false);
    s = L.setStat(s, 1, 'perdidas', 4);
    s = L.addEvent(s, 'home', 'Gael', EV.goal);
    const n = L.createNextMatchState(s);
    expect(n.teamsList).toContain('Nuevo FS');
    expect(n.home[0].conv).toBe(false);
    expect(n.home[1].perdidas).toEqual({ 1: 0, 2: 0 });
    expect(n.events).toHaveLength(0);
    expect(n.match.rival).toBe('');
  });
});

describe('mapa de tiros', () => {
  it('un tiro con gol suma al marcador y al borrarlo se quita', () => {
    let s = L.createInitialState();
    s = L.addShot(s, 'home', 'Moha', 'gol', 10, 5);
    s = L.addShot(s, 'home', 'Dani', 'puerta', 3, 12);
    expect(s.shots).toHaveLength(2);
    expect(L.countEvents(s, 'home', EV.goal)).toBe(1);
    expect(L.countEvents(s, 'away', EV.goal)).toBe(0);
    s = L.removeShot(s, s.shots[0].id);
    expect(s.shots).toHaveLength(1);
    expect(L.countEvents(s, 'home', EV.goal)).toBe(0);
  });

  it('limita la posición a la pista y calcula la distancia', () => {
    const s = L.addShot(L.createInitialState(), 'home', 'Gael', 'puerta', -3, 55);
    expect(s.shots[0]).toMatchObject({ x: 0, y: 40 });
    expect(L.shotDistance({ x: 10, y: 6 })).toBe(6);
  });

  it('nuevo partido borra los tiros', () => {
    const s = L.addShot(L.createInitialState(), 'home', 'Gael', 'puerta', 5, 5);
    expect(L.createNextMatchState(s).shots).toHaveLength(0);
  });
});
