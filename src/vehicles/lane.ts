/** The line a car follows: its lane along each street, joined by arcs through the junctions. Both axles run on that line, so a car turns the way its front wheels point and never spins on the spot. No game state in here: the tests use it too. */
import { angDiff, clamp, lerp } from '../core/ctx';
export interface NavEdge { a: number; b: number; p: number[]; l: number; w: number; c: string; o?: number; la?: number; n?: string; y?: number[]; s?: number }
/** A street and the way it is driven: 1 from a to b, -1 back. */
export type Leg = [number, 1 | -1];
/** Where a car is: s metres along its street, the street it came from and the next two. */
export interface Course { e: number; d: 1 | -1; s: number; prev?: Leg | null; next: Leg | null; then?: Leg | null }
export interface Spot { x: number; z: number; dx: number; dz: number; y?: number }
/** Point and direction at distance s along an edge polyline. */
export function along(e: NavEdge, s: number, o: Spot) {
  const p = e.p; for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], l = Math.hypot(dx, dz) || 1e-6; if (s <= l || i + 5 >= p.length) { const t = clamp(s / l, 0, 1); o.x = p[i] + dx * t; o.z = p[i + 1] + dz * t; o.dx = dx / l; o.dz = dz / l; o.y = e.y ? lerp(e.y[i / 2] ?? e.y[0], e.y[i / 2 + 1] ?? e.y[0], t) : undefined; return o; } s -= l; } return o;
}
/** Metres from the middle of the street to the middle of the lane. */
export const laneOff = (E: NavEdge) => E.o ? 0 : Math.min(E.w / 4, 3);
const A: Spot = { x: 0, z: 0, dx: 0, dz: 0 }, B: Spot = { x: 0, z: 0, dx: 0, dz: 0 };
/** The middle of the lane s metres along a leg, straight on past either end. */
function lane(E: NavEdge, d: 1 | -1, s: number, o: Spot) { const q = clamp(s, 0, E.l), x = s - q, f = laneOff(E); along(E, d > 0 ? q : E.l - q, o); o.dx *= d; o.dz *= d; o.x += o.dx * x - o.dz * f; o.z += o.dz * x + o.dx * f; return o; }
/** How far from a junction the arc through it starts and ends. Turning around takes less. */
const reach = (E: NavEdge, F: NavEdge) => Math.min(E === F ? 6 : 11, E.l * .45, F.l * .45);
/** The arc from the end of one leg to the start of another, t from 0 to 1. */
function arc(E: NavEdge, d: 1 | -1, F: NavEdge, f: 1 | -1, r: number, t: number, o: Spot) {
  lane(E, d, E.l - r, A); lane(F, f, r, B); const c = Math.hypot(B.x - A.x, B.z - A.z), th = Math.acos(clamp(A.dx * B.dx + A.dz * B.dz, -1, 1)), h = c * (th < .1 ? 1 / 3 : 2 / 3 * Math.tan(th / 4) / Math.sin(th / 2)), u = 1 - t, a = u * u * u, b = 3 * u * u * t, g = 3 * u * t * t, k = t * t * t;
  o.x = a * A.x + b * (A.x + A.dx * h) + g * (B.x - B.dx * h) + k * B.x; o.z = a * A.z + b * (A.z + A.dz * h) + g * (B.z - B.dz * h) + k * B.z;
}
/** The line m metres ahead of a course (behind it below 0). */
export function line(E: NavEdge[], c: Course, m: number, o: Spot) {
  const legs = [c.prev, [c.e, c.d] as Leg, c.next, c.then]; let i = 1, s = c.s + m; while (s > E[legs[i]![0]].l && legs[i + 1]) { s -= E[legs[i]![0]].l; i++; } if (s < 0 && legs[0] && i === 1) { i = 0; s += E[legs[0][0]].l; }
  const [e, d] = legs[i]!, q = E[e], n = legs[i + 1], p = i ? legs[i - 1] : null; if (n) { const r = reach(q, E[n[0]]); if (s > q.l - r) { arc(q, d, E[n[0]], n[1], r, (s - q.l + r) / (2 * r), o); return o; } } if (p) { const r = reach(E[p[0]], q); if (s < r) { arc(E[p[0]], p[1], q, d, r, (s + r) / (2 * r), o); return o; } } return lane(q, d, s, o);
}
const T: Spot = { x: 0, z: 0, dx: 0, dz: 0 };
/** The same line with the corners of the map's polylines rounded off. */
export function smooth(E: NavEdge[], c: Course, m: number, o: { x: number; z: number }) { let x = 0, z = 0; for (let i = -2; i <= 2; i++) { const w = (3 - Math.abs(i)) / 9; line(E, c, m + i * 1.3, T); x += T.x * w; z += T.z * w; } o.x = x; o.z = z; return o; }
const F = { x: 0, z: 0 }, R = { x: 0, z: 0 };
export interface Stance { x: number; z: number; yaw: number; /** Metres driven per metre of course: less on the inside of a turn. */ k: number }
/** A vehicle on its line, front axle zf and rear axle zr metres from its middle. side: metres further to the right at a point m metres ahead. exact: with rounded corners. */
export function stand(E: NavEdge[], c: Course, m: number, zf: number, zr: number, o: Stance, exact = true, side?: (m: number) => number) {
  const f = exact ? smooth : line; f(E, c, m + zf, F as Spot); f(E, c, m + zr, R as Spot); let dx = F.x - R.x, dz = F.z - R.z, l = Math.hypot(dx, dz) || 1e-6; o.k = clamp(l / (zf - zr), .35, 1.7); if (side) { dx /= l; dz /= l; const a = side(m + zf), b = side(m + zr); F.x -= dz * a; F.z += dx * a; R.x -= dz * b; R.z += dx * b; dx = F.x - R.x; dz = F.z - R.z; l = Math.hypot(dx, dz) || 1e-6; }
  dx /= l; dz /= l; o.x = R.x - dx * zr; o.z = R.z - dz * zr; o.yaw = Math.atan2(dx, dz); return o;
}
/** Which way the line runs m metres ahead. */
export function bearing(E: NavEdge[], c: Course, m: number) { smooth(E, c, m + .9, F); smooth(E, c, m - .9, R); return Math.atan2(F.x - R.x, F.z - R.z); }
const X = new Float64Array(12), Z = new Float64Array(12);
/** The fastest a driver may go here to take the bends of the next forty metres without throwing the groceries around. */
export function bends(E: NavEdge[], c: Course) {
  for (let i = 0; i < 12; i++) { line(E, c, i * 4 - 8, T); X[i] = T.x; Z[i] = T.z; } let v = 99; for (let i = 2; i < 10; i++) { const t = Math.abs(angDiff(Math.atan2(X[i] - X[i - 2], Z[i] - Z[i - 2]), Math.atan2(X[i + 2] - X[i], Z[i + 2] - Z[i]))); if (t < .06) continue; const r = Math.max(2.6, Math.sqrt(2.5 * 8 / t)); v = Math.min(v, Math.sqrt(r * r + 4.4 * Math.max(0, i * 4 - 10))); } return v;
}
/** Legs a car should not take, as street * 2 + 1 (towards b) or + 0: the ones that lead nowhere but into dead ends, where it would have to turn on the spot. */
export function deadEnds(E: NavEdge[], adj: number[][], usable: (e: NavEdge) => boolean) {
  const dead = new Set<number>(), onward = (i: number, d: number) => { const n = d ? E[i].b : E[i].a; return adj[n].some(j => { const to = E[j].a === n ? 1 : 0; return j !== i && usable(E[j]) && (!E[j].o || to) && !dead.has(j * 2 + to); }); };
  for (let more = true; more;) { more = false; E.forEach((e, i) => { for (const d of e.o ? [1] : [0, 1]) if (!dead.has(i * 2 + d) && !onward(i, d)) { dead.add(i * 2 + d); more = true; } }); } return dead;
}
