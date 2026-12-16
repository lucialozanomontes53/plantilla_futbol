export const STORAGE_KEY = 'unionSantaColomaProV1';
export const TOTAL_PERIOD_SECONDS = 20 * 60;
export const HOME_NAME = 'Union Santa Coloma';
export const FOULS_LIMIT = 5;

// Tipos de incidencia (mismos textos que la plantilla original)
export const EV = {
  goal: '⚽ Gol',
  foul: '🟨 Falta',
  yellow: '🟨 Amarilla',
  red: '🟥 Roja',
  rivalYellow: '🟨 Tarjeta Amarilla',
  rivalRed: '🟥 Tarjeta Roja',
  chanceRec: 'Ocasión de gol (Recuperación)',
  chanceLoss: 'Ocasión de gol (Pérdida)',
} as const;

export const INITIAL_HOME: ReadonlyArray<readonly [name: string, pos: string, num: string]> = [
  ['Gael', 'POR', '28'],
  ['Lluis', 'POR', '19'],
  ['Moha', 'ALA', '11'],
  ['Dani', 'ALA', '4'],
  ['Ivan', 'ALA', '6'],
  ['Juanjo', 'ALA', '16'],
  ['Marc', 'ALA', '7'],
  ['Mario', 'ALA', '5'],
  ['Meneses', 'ALA', '9'],
  ['Rakib', 'ALA', '10'],
  ['Ruben', 'ALA', '21'],
  ['Erik Picas', 'ALA', '23'],
];

export const DEFAULT_TEAMS: readonly string[] = [
  'Vilomara', "Comptat d'Urgell", 'Andorra', 'Atletic la Seu',
  'Castelldefels Xbuyer', 'Esparraguerra', 'Montbui', 'Alforja',
  'Sant Sadurní', 'Mistral', 'Barri Riera', 'Eixample',
  'Lleida', 'Vilatorrada', 'Solsona',
];

export const JORNADA_OPTIONS = [
  { value: 'Liga', label: 'Partido de Liga' },
  { value: 'Amistoso', label: 'Partido Amistoso' },
  { value: 'Copa', label: 'Copa' },
] as const;

export const FINISHING_OPTIONS = [
  { value: 'Gol', label: 'Gol' },
  { value: 'Ocasion de Gol', label: 'Ocasión de Gol' },
] as const;

export const ORIGIN_OPTIONS = [
  { value: 'Incorporacion del Portero', label: 'Incorporación Portero' },
  { value: 'Ataque Rapido desde Portero', label: 'Ataque Rápido Portero' },
  { value: 'Ataque Rapido tras Robo', label: 'Ataque Rápido Robo' },
  { value: 'Robo en Pista Contraria', label: 'Robo Pista Contraria' },
  { value: 'Ataque Posicional', label: 'Ataque Posicional' },
  { value: 'Corner', label: 'Córner' },
  { value: 'Banda', label: 'Banda' },
  { value: 'Falta', label: 'Falta' },
  { value: '10 metros', label: '10 Metros' },
  { value: 'Penalti', label: 'Penalti' },
] as const;

export const SHOT_RESULTS = [
  { value: 'gol', label: 'Gol' },
  { value: 'puerta', label: 'A puerta' },
  { value: 'fuera', label: 'Fuera' },
  { value: 'bloqueado', label: 'Bloqueado' },
] as const;

/** Medidas (m) de la pista de fútbol sala que se dibuja: media pista + 4 m. */
export const COURT = { width: 20, length: 24, half: 20, goal: 3, area: 6 } as const;
