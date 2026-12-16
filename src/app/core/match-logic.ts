// Lógica pura del partido (sin Angular). Todas las funciones devuelven un
// estado nuevo para que los signals detecten el cambio y sea fácil de testear.
import {
  DEFAULT_TEAMS, EV, HOME_NAME, INITIAL_HOME, TOTAL_PERIOD_SECONDS,
} from './constants';
import {
  HomePlayer, MatchEvent, MatchInfo, MatchState, Period, Shot, ShotResult, StatName,
  TacticalAction, TacticalSide, TeamSide,
} from './models';
import { COURT } from './constants';

export function formatTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Convierte "MM:SS" en segundos; null si no es válido (máx. 20:00 como el original). */
export function parseClock(input: string): number | null {
  const parts = input.trim().split(':');
  if (parts.length !== 2) return null;
  const m = Number.parseInt(parts[0], 10);
  const s = Number.parseInt(parts[1], 10);
  if (Number.isNaN(m) || Number.isNaN(s) || m < 0 || m > 20 || s < 0 || s > 59) return null;
  const total = m * 60 + s;
  return total > TOTAL_PERIOD_SECONDS ? null : total;
}

export function blankPlayer(name: string, pos: string, num: string): HomePlayer {
  return {
    name, pos, num,
    conv: true, starter: false, onCourt: false,
    p1Seconds: 0, p2Seconds: 0,
    recuperaciones: { 1: 0, 2: 0 },
    perdidas: { 1: 0, 2: 0 },
  };
}

export function blankMatchInfo(): MatchInfo {
  return { jornada: 'Liga', rival: '', fecha: '', hora: '', lugar: 'Casa', arbitro1: '', arbitro2: '', mesa: '' };
}

export function createInitialState(): MatchState {
  return {
    match: blankMatchInfo(),
    timer: { secondsLeft: TOTAL_PERIOD_SECONDS, period: 1, running: false, lastTickAt: null },
    timeouts: { home: { 1: null, 2: null }, rival: { 1: null, 2: null } },
    teamsList: [...DEFAULT_TEAMS],
    home: INITIAL_HOME.map(([name, pos, num]) => blankPlayer(name, pos, num)),
    events: [],
    tacticalActions: { own: [], rival: [] },
    shots: [],
  };
}

/** Nuevo partido conservando plantilla (nombres, dorsales, convocatoria) y lista de rivales. */
export function createNextMatchState(prev: MatchState): MatchState {
  const fresh = createInitialState();
  return {
    ...fresh,
    teamsList: [...prev.teamsList],
    home: prev.home.map((p) => ({ ...blankPlayer(p.name, p.pos, p.num), conv: p.conv })),
  };
}

const asPerPeriod = (v: unknown): Record<Period, number> => {
  const o = (v ?? {}) as Partial<Record<Period, unknown>>;
  return { 1: Number(o[1]) || 0, 2: Number(o[2]) || 0 };
};

/** Repara/normaliza datos guardados (equivalente a normalizeState del original). */
export function normalizeState(raw: unknown): MatchState {
  const base = createInitialState();
  if (!raw || typeof raw !== 'object') return base;
  const s = raw as Partial<MatchState> & Record<string, unknown>;

  const t = s.timer as Partial<MatchState['timer']> | undefined;
  const timer: MatchState['timer'] =
    t && typeof t.secondsLeft === 'number'
      ? {
          secondsLeft: Math.min(TOTAL_PERIOD_SECONDS, Math.max(0, t.secondsLeft)),
          period: t.period === 2 ? 2 : 1,
          running: !!t.running && typeof t.lastTickAt === 'number',
          lastTickAt: typeof t.lastTickAt === 'number' ? t.lastTickAt : null,
        }
      : base.timer;

  const to = s.timeouts as Partial<MatchState['timeouts']> | undefined;
  const timeouts: MatchState['timeouts'] =
    to && typeof to === 'object' && typeof to.home === 'object' && to.home !== null
      ? {
          home: { 1: to.home[1] ?? null, 2: to.home[2] ?? null },
          rival: { 1: to.rival?.[1] ?? null, 2: to.rival?.[2] ?? null },
        }
      : base.timeouts;

  const home =
    Array.isArray(s.home) && s.home.length > 0
      ? s.home.map((p: Partial<HomePlayer>) => ({
          name: String(p.name ?? ''),
          pos: String(p.pos ?? ''),
          num: String(p.num ?? ''),
          conv: p.conv !== undefined ? !!p.conv : true,
          starter: !!p.starter,
          onCourt: !!p.onCourt,
          p1Seconds: Number(p.p1Seconds) || 0,
          p2Seconds: Number(p.p2Seconds) || 0,
          recuperaciones: asPerPeriod(p.recuperaciones),
          perdidas: asPerPeriod(p.perdidas),
        }))
      : base.home;

  const ta = s.tacticalActions as Partial<MatchState['tacticalActions']> | undefined;

  return {
    match: { ...base.match, ...(s.match ?? {}) },
    timer,
    timeouts,
    teamsList: Array.isArray(s.teamsList) ? s.teamsList.map(String) : base.teamsList,
    home,
    events: Array.isArray(s.events) ? (s.events as MatchEvent[]) : [],
    tacticalActions: {
      own: Array.isArray(ta?.own) ? ta.own : [],
      rival: Array.isArray(ta?.rival) ? ta.rival : [],
    },
    shots: Array.isArray(s.shots) ? (s.shots as Shot[]).filter((x) => x.result === 'gol' || x.result === 'puerta') : [],
  };
}

export const rivalName = (s: MatchState): string => s.match.rival || 'Rival';

export const countEvents = (s: MatchState, team: TeamSide, type: string): number =>
  s.events.filter((e) => e.team === team && e.type === type).length;

export const countPlayerEvents = (s: MatchState, player: string, type: string): number =>
  s.events.filter((e) => e.player === player && e.type === type).length;

export function addEvent(s: MatchState, team: TeamSide, player: string, type: string): MatchState {
  const ev: MatchEvent = {
    period: s.timer.period,
    time: formatTime(s.timer.secondsLeft),
    team, player, type,
  };
  return { ...s, events: [...s.events, ev] };
}

/** Elimina la última incidencia que coincida (equipo + protagonista + tipo). */
export function removeLatestEvent(s: MatchState, team: TeamSide, player: string, type: string): MatchState {
  const idx = s.events.findLastIndex((e) => e.team === team && e.player === player && e.type === type);
  return idx === -1 ? s : removeEventAt(s, idx);
}

export function removeEventAt(s: MatchState, idx: number): MatchState {
  return { ...s, events: s.events.filter((_, i) => i !== idx) };
}

/**
 * Avanza el crono los segundos indicados y suma minutos a los jugadores en pista.
 * Devuelve además si el periodo ha terminado en este avance.
 */
export function advanceClock(s: MatchState, seconds: number): { state: MatchState; ended: boolean } {
  const step = Math.min(Math.max(0, Math.floor(seconds)), s.timer.secondsLeft);
  if (step === 0) return { state: s, ended: s.timer.secondsLeft === 0 };
  const key = s.timer.period === 1 ? 'p1Seconds' : 'p2Seconds';
  const secondsLeft = s.timer.secondsLeft - step;
  return {
    state: {
      ...s,
      timer: { ...s.timer, secondsLeft },
      home: s.home.map((p) => (p.onCourt ? { ...p, [key]: p[key] + step } : p)),
    },
    ended: secondsLeft === 0,
  };
}

export function toggleTimeout(s: MatchState, team: 'home' | 'rival', period: Period): MatchState {
  const teamName = team === 'home' ? HOME_NAME : rivalName(s);
  const used = s.timeouts[team][period];
  if (!used) {
    const clock = formatTime(s.timer.secondsLeft);
    const withTo: MatchState = {
      ...s,
      timeouts: { ...s.timeouts, [team]: { ...s.timeouts[team], [period]: `${period}ªP (${clock})` } },
    };
    return addEvent(withTo, team === 'home' ? 'home' : 'away', teamName, `⏱️ T.M. ${period}ªP (${clock})`);
  }
  return {
    ...s,
    timeouts: { ...s.timeouts, [team]: { ...s.timeouts[team], [period]: null } },
    events: s.events.filter((e) => !(e.type.includes(`T.M. ${period}ªP`) && e.player === teamName)),
  };
}

export function updatePlayer<K extends keyof HomePlayer>(s: MatchState, idx: number, field: K, value: HomePlayer[K]): MatchState {
  return { ...s, home: s.home.map((p, i) => (i === idx ? { ...p, [field]: value } : p)) };
}

export function setStat(s: MatchState, idx: number, stat: StatName, value: number): MatchState {
  const period = s.timer.period;
  return {
    ...s,
    home: s.home.map((p, i) => (i === idx ? { ...p, [stat]: { ...p[stat], [period]: Math.max(0, value) } } : p)),
  };
}

export function addTacticalAction(s: MatchState, side: TacticalSide, finishingType: string, origin: string, player: string): MatchState {
  const action: TacticalAction = {
    period: s.timer.period,
    time: formatTime(s.timer.secondsLeft),
    finishingType, origin, player,
  };
  const next: MatchState = {
    ...s,
    tacticalActions: { ...s.tacticalActions, [side]: [...s.tacticalActions[side], action] },
  };
  return finishingType === 'Gol' ? addEvent(next, side === 'own' ? 'home' : 'away', player, EV.goal) : next;
}

export function addRival(s: MatchState, name: string): MatchState {
  const trimmed = name.trim();
  if (!trimmed) return s;
  const teamsList = s.teamsList.includes(trimmed)
    ? s.teamsList
    : [...s.teamsList, trimmed].sort((a, b) => a.localeCompare(b, 'es'));
  return { ...s, teamsList, match: { ...s.match, rival: trimmed } };
}

export function totalStat(p: HomePlayer, stat: StatName): number {
  return (p[stat][1] || 0) + (p[stat][2] || 0);
}

/** Texto del marcador respetando el orden Casa/Fuera. */
export function scoreLine(s: MatchState): string {
  const h = countEvents(s, 'home', EV.goal);
  const r = countEvents(s, 'away', EV.goal);
  return s.match.lugar === 'Fuera'
    ? `${rivalName(s)} ${r} — ${h} ${HOME_NAME}`
    : `${HOME_NAME} ${h} — ${r} ${rivalName(s)}`;
}

export const fileSafe = (txt: string): string => txt.replace(/\s+/g, '_').replace(/[\\/:*?"<>|]/g, '');

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Registra un tiro. Si es gol, también suma el gol al marcador (como las acciones tácticas). */
export function addShot(s: MatchState, team: TeamSide, player: string, result: ShotResult, x: number, y: number): MatchState {
  const shot: Shot = {
    id: (s.shots.at(-1)?.id ?? 0) + 1,
    team, player, result,
    x: round1(Math.min(COURT.width, Math.max(0, x))),
    y: round1(Math.min(COURT.length, Math.max(0, y))),
    period: s.timer.period,
    time: formatTime(s.timer.secondsLeft),
  };
  const next: MatchState = { ...s, shots: [...s.shots, shot] };
  return result === 'gol' ? addEvent(next, team, player, EV.goal) : next;
}

/** Borra un tiro; si era gol, quita también el último gol de ese jugador. */
export function removeShot(s: MatchState, id: number): MatchState {
  const shot = s.shots.find((x) => x.id === id);
  if (!shot) return s;
  const next: MatchState = { ...s, shots: s.shots.filter((x) => x.id !== id) };
  return shot.result === 'gol' ? removeLatestEvent(next, shot.team, shot.player, EV.goal) : next;
}

/** Distancia (m) del tiro al centro de la portería. */
export const shotDistance = (sh: Pick<Shot, 'x' | 'y'>): number => round1(Math.hypot(sh.x - COURT.width / 2, sh.y));
