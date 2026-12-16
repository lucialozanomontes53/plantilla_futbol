// Geometría de una pista de fútbol sala completa (40 x 20 m), en metros.
// Coordenadas "de ataque": x = ancho (0..20, izquierda→derecha mirando a la portería rival),
// y = distancia a la portería atacada (0..40). La usan el SVG y el PDF.
import { COURT } from './constants';

export type Pt = readonly [number, number];

const arc = (cx: number, cy: number, r: number, from: number, to: number, steps = 24): Pt[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  });

const W = COURT.width;
const L = COURT.length;
const post1 = W / 2 - COURT.goal / 2;
const post2 = W / 2 + COURT.goal / 2;
const mirror = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [x, L - y] as const);

const area: Pt[] = [...arc(post1, 0, COURT.area, 180, 90), ...arc(post2, 0, COURT.area, 90, 0)];
const goal: Pt[] = [[post1, 0], [post1, -1], [post2, -1], [post2, 0]];

/** Líneas de la pista como polilíneas. */
export const COURT_LINES: Pt[][] = [
  [[0, 0], [W, 0], [W, L], [0, L], [0, 0]],
  [[0, COURT.half], [W, COURT.half]],
  arc(W / 2, COURT.half, 3, 0, 360, 48),
  area,
  mirror(area),
];

/** Porterías: la atacada (y = 0) y la propia. */
export const GOAL: Pt[] = goal;
export const OWN_GOAL: Pt[] = mirror(goal);

/** Puntos de penalti (6 m), doble penalti (10 m) de ambos lados y centro. */
export const COURT_SPOTS: Pt[] = [[W / 2, 6], [W / 2, 10], [W / 2, L - 6], [W / 2, L - 10], [W / 2, COURT.half]];

/** Pasa de coordenadas de ataque a la vista horizontal (portería atacada a la derecha). */
export const toLandscape = ([x, y]: Pt): Pt => [L - y, x];

export const toSvgPoints = (pts: Pt[]): string => pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
