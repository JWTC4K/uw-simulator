/** Odegaard Undergraduate Library inside: where things stand.
 *  The first floor is measured off the architects' furniture plan in the university's 2013 report; the second and third floors follow the building guide that UW Libraries publish, fitted to the same column grid.
 *  Local frame, in metres: the world's own axes, moved so that x = 0 is the west wall and z = 0 the north wall. y goes up from the first floor, which is level with Red Square. */
import { Edge } from '../parts';
import type { V3 } from '../suzzallo/mesh';

export const ORIGIN = [-389.9, 137.2] as const;
/** Plan drawing to metres. */
export const X = (p: number) => (p - 33) * .0578, Z = (p: number) => (p - 78) * .0594;
/** Floors, and the ceiling over each. */
export const FLOORS = [0, 5.9, 10.5], CEIL = [4.55, 9.42, 14], TOP = 16.4, SKY = 17.6;
/** The atrium: opening in the second floor, and the longer one in the third, which leaves room for the upper stair. */
export const VOID = { x0: X(386), x1: X(713), z0: Z(549), z1: Z(830), z2: Z(877) };
/** Glass front in the porch, and the inner doors of the vestibule. */
export const FRONT = 53.25, INNER = X(850), DOORS = [Z(738), Z(785)], DW = 1.9;
/** Service cores as [west, north, east, south] on the plan drawing: solid brick boxes on every floor. */
export const CORES: Record<string, [number, number, number, number]> = { n1: [287, 78, 384, 337], n2: [716, 78, 813, 337], e: [813, 452, 1210, 550], se: [808, 832, 1068, 930], s2: [716, 1010, 813, 1185], s1: [287, 1010, 384, 1185], sw: [33, 832, 210, 930], w: [33, 452, 210, 550] };
export const COLS: [number, number][] = [[288, 453], [383, 453], [715, 453], [808, 453], [288, 548], [808, 548], [288, 833], [808, 833], [288, 929], [383, 929], [715, 929], [808, 929]];
/** Corners of the building in the world, clockwise seen from above with north up; wall n runs from corner n to the next. */
const C: [number, number][] = [[-375.44, 137.08], [-375.48, 143.54], [-386.94, 143.49], [-387.04, 160.77], [-389.84, 160.77], [-389.97, 186.2], [-386.05, 186.22], [-386.12, 200.24], [-374.58, 200.31], [-374.59, 202.88], [-346.16, 203.02], [-346.14, 200.02], [-333.87, 200.09], [-333.81, 188.29], [-330.25, 188.3], [-330.13, 165.55], [-321.95, 165.59], [-321.86, 148.52], [-343.89, 148.41], [-343.82, 137.25]];
export const EDGES: Edge[] = (() => { const n = C.length, A = C.reduce((a, p, i) => { const q = C[(i + 1) % n]; return a + p[0] * q[1] - q[0] * p[1]; }, 0), s = A > 0 ? 1 : -1, d = C.map((p, i) => { const q = C[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }), t = (i: number) => { const a = d[(i + n - 1) % n], b = d[i % n]; return (a[0] * b[1] - a[1] * b[0]) * s > 0 ? 1 : -1; }; return C.map((p, i) => { const q = C[(i + 1) % n]; return new Edge(p[0], p[1], q[0], q[1], d[i][1] * s, -d[i][0] * s, t(i), t(i + 1)); }); })();
/** Outline of the rooms, just inside the glass. */
export const OUTLINE: [number, number][] = (() => { const k = .98, n = C.length; return C.map((_, i) => { const a = EDGES[(i + n - 1) % n], b = EDGES[i]; return [C[i][0] - (Math.round(a.nx) + Math.round(b.nx)) * k - ORIGIN[0], C[i][1] - (Math.round(a.nz) + Math.round(b.nz)) * k - ORIGIN[1]]; }); })();
/** Boxes that share one light volume. */
export const ZONES: { n: string; a: V3; b: V3; s: number }[] = [
  { n: 'first', a: [0, .1, 0], b: [68, 4.5, 66], s: 1.3 }, { n: 'atrium', a: [VOID.x0 - .9, .1, VOID.z0 - .9], b: [VOID.x1 + .9, TOP + .8, VOID.z2 + .9], s: 1.25 }, { n: 'second', a: [0, 6, 0], b: [68, 9.4, 66], s: 1.3 }, { n: 'third', a: [0, 10.6, 0], b: [68, 14, 66], s: 1.3 }
];
export const zoneAt = (x: number, y: number, z: number) => y > 4.7 && x > VOID.x0 && x < VOID.x1 && z > VOID.z0 && z < (y > 9.5 ? VOID.z2 : VOID.z1) ? 1 : y < 5.2 ? 0 : y < 9.8 ? 2 : 3;
export const cells = (z: { a: V3; b: V3; s: number }) => [0, 1, 2].map(i => Math.max(2, Math.round((z.b[i] - z.a[i]) / z.s) + 1)) as V3;
