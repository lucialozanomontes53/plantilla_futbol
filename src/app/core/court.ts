// Geometría de media pista de fútbol sala (40 x 20 m) en metros.
// La usan el SVG interactivo y el PDF para dibujar exactamente lo mismo.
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

/** Líneas de la pista como polilíneas. */
export const COURT_LINES: Pt[][] = [
  // bandas y línea de gol
  [[0, L], [0, 0], [W, 0], [W, L]],
  // línea de medio campo
  [[0, COURT.half], [W, COURT.half]],
  // área de penalti: dos cuartos de círculo de 6 m unidos por una recta
  [...arc(post1, 0, COURT.area, 180, 90), ...arc(post2, 0, COURT.area, 90, 0)],
  // círculo central (3 m)
  arc(W / 2, COURT.half, 3, 0, 360, 48),
  // esquinas
  arc(0, 0, 0.25, 0, 90, 6),
  arc(W, 0, 0.25, 90, 180, 6),
];

/** Portería (3 x 1 m detrás de la línea). */
export const GOAL: Pt[] = [[post1, 0], [post1, -1], [post2, -1], [post2, 0]];

/** Puntos: penalti (6 m), doble penalti (10 m) y centro. */
export const COURT_SPOTS: Pt[] = [[W / 2, 6], [W / 2, 10], [W / 2, COURT.half]];

export const toSvgPoints = (pts: Pt[]): string => pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
