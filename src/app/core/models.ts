// Modelos de datos del partido. Se mantienen compatibles con el formato
// que guardaba la plantilla HTML original (clave "unionSantaColomaProV1").

export type Period = 1 | 2;
export type TeamSide = 'home' | 'away';
export type TacticalSide = 'own' | 'rival';
export type PerPeriod = Record<Period, number>;
export type StatName = 'recuperaciones' | 'perdidas';

export interface MatchInfo {
  jornada: string;
  rival: string;
  fecha: string;
  hora: string;
  lugar: 'Casa' | 'Fuera';
  arbitro1: string;
  arbitro2: string;
  mesa: string;
}

export interface TimerState {
  secondsLeft: number;
  period: Period;
  running: boolean;
  /** Marca de tiempo (ms) del último segundo contabilizado; permite recuperar el crono tras segundo plano. */
  lastTickAt: number | null;
}

export interface Timeouts {
  home: Record<Period, string | null>;
  rival: Record<Period, string | null>;
}

export interface HomePlayer {
  name: string;
  pos: string;
  num: string;
  conv: boolean;
  starter: boolean;
  onCourt: boolean;
  p1Seconds: number;
  p2Seconds: number;
  recuperaciones: PerPeriod;
  perdidas: PerPeriod;
}

export interface MatchEvent {
  period: Period;
  time: string;
  team: TeamSide;
  player: string;
  type: string;
}

export interface TacticalAction {
  period: Period;
  time: string;
  finishingType: string;
  origin: string;
  player: string;
}

export type ShotResult = 'gol' | 'puerta' | 'fuera' | 'bloqueado';

/**
 * Tiro a portería. La posición se guarda en metros sobre la media pista atacada:
 * x = 0..20 (ancho, de izquierda a derecha mirando a la portería), y = 0..24 (distancia a la línea de gol).
 */
export interface Shot {
  id: number;
  team: TeamSide;
  player: string;
  result: ShotResult;
  x: number;
  y: number;
  period: Period;
  time: string;
}

export interface MatchState {
  match: MatchInfo;
  timer: TimerState;
  timeouts: Timeouts;
  teamsList: string[];
  home: HomePlayer[];
  events: MatchEvent[];
  tacticalActions: Record<TacticalSide, TacticalAction[]>;
  shots: Shot[];
}
