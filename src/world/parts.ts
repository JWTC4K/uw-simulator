/** Masonry and metalwork for building exteriors: swept mouldings, buttresses, gables, portals, oriels, parapets, doors and canopies.
 *  Everything is measured along one wall: s metres from its first corner, o metres out from its face, y up. */
import type { Geo, V3, Col } from './geo';
import { PLAIN, GLASS, SID, layer, LAYERS } from './spec';

export type Mat = typeof LAYERS[number];
const P = (l: Mat) => PLAIN + layer(l);
export const tone = (c: V3, k: number): V3 => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];

/** One wall of a footprint. m0 and m1 are the mitres at its ends: how far a moulding that stands 1 m proud runs past the corner. */
export class Edge {
  L: number; ux: number; uz: number;
  constructor(public ax: number, public az: number, public bx: number, public bz: number, public nx: number, public nz: number, public m0 = 0, public m1 = 0) { this.L = Math.hypot(bx - ax, bz - az); this.ux = (bx - ax) / this.L; this.uz = (bz - az) / this.L; }
  p(s: number, o: number, y: number): V3 { return [this.ax + this.ux * s + this.nx * o, y, this.az + this.uz * s + this.nz * o]; }
  /** A direction given along the wall, out of it, and up. */
  d(s: number, o: number, y: number): V3 { const l = Math.hypot(s, o, y) || 1; return [(this.ux * s + this.nx * o) / l, y / l, (this.uz * s + this.nz * o) / l]; }
}
/** Four corners in order; the side named by hint faces out. Texture runs along the first side. */
export function face(g: Geo, a: V3, b: V3, c: V3, d: V3, hint: V3) {
  const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], e2 = Math.hypot(e[0], e[1], e[2]) < 1e-3 ? [c[0] - d[0], c[1] - d[1], c[2] - d[2]] : e, f2 = Math.hypot(f[0], f[1], f[2]) < 1e-3 ? [c[0] - b[0], c[1] - b[1], c[2] - b[2]] : f;
  let n: V3 = [e2[1] * f2[2] - e2[2] * f2[1], e2[2] * f2[0] - e2[0] * f2[2], e2[0] * f2[1] - e2[1] * f2[0]]; const l = Math.hypot(...n) || 1, k = (n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] < 0 ? -1 : 1) / l; n = [n[0] * k, n[1] * k, n[2] * k];
  const w = Math.hypot(e2[0], e2[1], e2[2]), h = Math.hypot(f2[0], f2[1], f2[2]); g.quad(a, b, c, d, n, [0, 0, w, 0, w, h, 0, h]);
}
/** A moulding: the profile lists [out, up] from bottom to top. Mitred round corners, or closed at its ends when it stops short of them. */
export function sweep(g: Geo, E: Edge, y: number, prof: number[][], s0 = 0, s1 = E.L, mitre = true) {
  const a = (o: number) => s0 - (mitre ? o * E.m0 : 0), b = (o: number) => s1 + (mitre ? o * E.m1 : 0); let v = 0;
  for (let i = 0; i + 1 < prof.length; i++) {
    const [o0, h0] = prof[i], [o1, h1] = prof[i + 1], l = Math.hypot(o1 - o0, h1 - h0); if (l < 1e-4) continue;
    g.quad(E.p(a(o0), o0, y + h0), E.p(b(o0), o0, y + h0), E.p(b(o1), o1, y + h1), E.p(a(o1), o1, y + h1), E.d(0, h1 - h0, -(o1 - o0)), [a(o0), v, b(o0), v, b(o1), v + l, a(o1), v + l]); v += l;
    if (!mitre && h1 > h0) for (const [s, k] of [[s0, -1], [s1, 1]]) g.quad(E.p(s, 0, y + h0), E.p(s, o0, y + h0), E.p(s, o1, y + h1), E.p(s, 0, y + h1), E.d(k, 0, 0), [0, h0, o0, h0, o1, h1, 0, h1]);
  }
}
/** Named mouldings. Scale stretches them. */
const PROF: Record<string, number[][]> = {
  string: [[0, 0], [.07, .02], [.12, .1], [.12, .17], [0, .24]],
  sill: [[0, 0], [.1, .03], [.1, .13], [0, .2]],
  cap: [[0, 0], [.1, 0], [.1, .24], [.04, .32], [-.3, .32]],
  drip: [[0, 0], [.05, .03], [.05, .1], [.16, .22], [.2, .3], [.2, .38], [0, .56]],
  cornice: [[0, 0], [.06, 0], [.06, .22], [.14, .3], [.14, .42], [.34, .56], [.42, .72], [.42, .84], [.36, .92], [-.3, .96]],
  eave: [[0, 0], [.55, .02], [.62, .08], [.62, .26], [.5, .3], [-.2, .34]],
  slab: [[0, 0], [1.1, .02], [1.1, .5], [-.3, .52]],
  float: [[0, 0], [1.9, .06], [1.9, .3], [-.3, .34]],
  fascia: [[0, 0], [.16, 0], [.16, .7], [-.3, .72]],
  frieze: [[0, 0], [.1, .04], [.1, .16], [.05, .2], [.05, .92], [.12, .98], [.12, 1.14], [0, 1.2]],
  plinth: [[.16, -4], [.16, .5], [.1, .62], [0, .68]],
};
export const mould = (g: Geo, E: Edge, y: number, name: string, k = 1, s0?: number, s1?: number) => sweep(g, E, y, PROF[name].map(([o, h]) => [o * k, h * k]), s0, s1, s0 === undefined);

/** A block against the wall that may taper: w wide and d deep at y0, w1 by d1 at y1. */
export function frust(g: Geo, E: Edge, s: number, w: number, d: number, y0: number, y1: number, w1 = w, d1 = d, top = true, o0 = 0) {
  const a = E.p(s - w / 2, o0 + d, y0), b = E.p(s + w / 2, o0 + d, y0), c = E.p(s + w1 / 2, o0 + d1, y1), e = E.p(s - w1 / 2, o0 + d1, y1), a0 = E.p(s - w / 2, o0, y0), b0 = E.p(s + w / 2, o0, y0), c0 = E.p(s + w1 / 2, o0, y1), e0 = E.p(s - w1 / 2, o0, y1);
  face(g, a, b, c, e, E.d(0, 1, .01)); face(g, b, b0, c0, c, E.d(1, 0, .01)); face(g, a0, a, e, e0, E.d(-1, 0, .01)); if (top) face(g, e, c, c0, e0, [0, 1, 0]); else if (o0 || d) face(g, a, b, b0, a0, [0, -1, 0]);
}
/** A free-standing pinnacle: square shaft, four gablets and a crocketed spirelet with a finial. */
export function pinnacle(g: Geo, x: number, z: number, y: number, r: number, h: number, ux = 1, uz = 0) {
  const c = (a: number, b: number, k: number, yy: number): V3 => [x + (ux * a - uz * b) * k, yy, z + (uz * a + ux * b) * k], sh = h * .34, S = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) {
    const [a, b] = S[i], [e, f] = S[(i + 1) % 4], out: V3 = [ux * (a + e) - uz * (b + f), 0, uz * (a + e) + ux * (b + f)];
    face(g, c(a, b, r, y), c(e, f, r, y), c(e, f, r, y + sh), c(a, b, r, y + sh), out);
    const m = c((a + e) / 2, (b + f) / 2, r * 1.12, y + sh + r * 1.3), A = c(a, b, r * 1.12, y + sh - r * .3), B = c(e, f, r * 1.12, y + sh - r * .3); face(g, A, B, m, m, out);
    face(g, c(a, b, r * .82, y + sh), c(e, f, r * .82, y + sh), c(e, f, r * .1, y + h * .93), c(a, b, r * .1, y + h * .93), out);
    for (const t of [.5, .68, .84]) { const k = r * .82 * (1 - (t - .34) / .6), yy = y + h * t, q = c(a, b, k * .92, yy); g.box(q[0], yy, q[2], r * .3, r * .3, r * .3, ux, uz, true); }
  }
  g.box(x, y + h * .9, z, r * .5, r * .28, r * .5, (ux - uz) * .7071, (uz + ux) * .7071, true); g.box(x, y + h * .96, z, r * .2, h * .06, r * .2, ux, uz, true);
}
/** A buttress in set-offs with sloped weatherings, running up to a pinnacle, a gabled cap or a plain slope. */
export function buttress(g: Geo, E: Edge, s: number, w: number, d: number, y0: number, y1: number, mat: Mat, c: V3, stone: V3, end: 'pin' | 'slope' | 'cap', rise = 1.6) {
  const h = y1 - y0, a = y0 + h * .42, b = y0 + h * .78; g.set(P(mat), c); frust(g, E, s, w, d, y0, a, w, d, false); frust(g, E, s, w * .92, d * .68, a, b, w * .92, d * .68, false); frust(g, E, s, w * .84, d * .4, b, y1, w * .84, d * .4, end !== 'pin');
  g.set(P('stone'), stone); frust(g, E, s, w * 1.08, d * 1.08, a - .1, a + d * .55, w * .92, d * .66); frust(g, E, s, w, d * .74, b - .1, b + d * .4, w * .84, d * .38); frust(g, E, s, w * 1.12, d + .1, y0 + 1.1, y0 + 1.3, w, d);
  if (end === 'pin') { const q = E.p(s, d * .1, 0); frust(g, E, s, w, d * .55, y1 - .12, y1 + .1); pinnacle(g, q[0], q[2], y1 + .1, w * .34, rise, E.ux, E.uz); }
  else if (end === 'cap') { frust(g, E, s, w * 1.05, d * .55, y1 - .1, y1 + .1); frust(g, E, s, w * .95, d * .5, y1 + .1, y1 + rise * .45, .06, d * .2); }
  else frust(g, E, s, w, d * .5, y1 - .08, y1 + d * .5, w * .8, .04);
}
/** Battlements: merlons with sloped copings and a coping in each gap. */
export function battlements(g: Geo, E: Edge, y: number, mat: Mat, c: V3, stone: V3, step = 1.9, h = .75) {
  const n = Math.max(1, Math.round(E.L / step)), w = E.L / n; for (let k = 0; k < n; k++) { const s = (k + .5) * w; g.set(P(mat), c); frust(g, E, s, w * .56, .34, y, y + h, w * .56, .34, false, -.26); g.set(P('stone'), stone); frust(g, E, s, w * .62, .46, y + h, y + h + .1, w * .62, .46, false, -.32); frust(g, E, s, w * .62, .46, y + h + .1, y + h + .26, w * .5, .1, true, -.32); }
}
/** Railing of turned balusters between a base and a handrail. */
export function balustrade(g: Geo, E: Edge, y: number, stone: V3, s0 = 0, s1 = E.L, o = -.1) {
  g.set(P('stone'), stone); const n = Math.max(1, Math.round((s1 - s0) / 3.2)), w = (s1 - s0) / n; const m = (s0 + s1) / 2; frust(g, E, m, s1 - s0, .3, y, y + .16, s1 - s0, .3, true, o - .15); frust(g, E, m, s1 - s0, .36, y + .82, y + .98, s1 - s0, .3, false, o - .18); frust(g, E, m, s1 - s0, .3, y + .98, y + 1.02, s1 - s0, .2, true, o - .15);
  for (let k = 0; k <= n; k++) { const q = E.p(s0 + k * w, o, 0); g.box(q[0], y, q[2], .4, 1.12, .4, E.ux, E.uz); if (k < n) for (let j = 1; j < 7; j++) { const u = E.p(s0 + (k + j / 7) * w, o, 0); g.box(u[0], y + .16, u[2], .1, .68, .1, E.ux, E.uz); g.box(u[0], y + .26, u[2], .17, .2, .17, E.ux, E.uz, true); } }
}

type Arch = 'round' | 'tudor' | 'gothic' | 'flat';
/** Outline of an opening from its left foot over the head to its right foot: [across, up]. */
export function arch(kind: Arch, hw: number, h: number, n = 9): [number, number][] {
  const o: [number, number][] = [[-hw, 0]]; if (kind === 'flat') { o.push([-hw, h], [hw, h]); } else if (kind === 'round') for (let i = 0; i <= n; i++) { const a = Math.PI * (1 - i / n); o.push([Math.cos(a) * hw, h - hw + Math.sin(a) * hw]); }
  else { const R = kind === 'gothic' ? hw * 2 : hw * 1.16, rise = kind === 'gothic' ? hw * 1.732 : hw * .62; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, x = t * hw, k = Math.abs(t); let u: number; if (kind === 'gothic') u = Math.sqrt(Math.max(0, R * R - (k * hw + hw) ** 2)) / 1.732 / hw; else u = 1 - .55 * k - .45 * k ** 6; o.push([x, h - rise + rise * Math.min(1, u)]); } }
  o.push([hw, 0]); return o;
}
/** Face of a slab w wide and H high at depth o, with an arched opening cut out of it. */
function pierced(g: Geo, E: Edge, s: number, w: number, y: number, H: number, o: number, q: [number, number][], N = E.d(0, 1, 0)) {
  const h = w / 2, L = q[0][0], R = q[q.length - 1][0], uv = (a: [number, number][]) => a.flat() as [number, number, number, number, number, number, number, number], at = (a: [number, number]) => E.p(s + a[0], o, y + a[1]);
  const quad = (...a: [number, number][]) => g.quad(at(a[0]), at(a[1]), at(a[2]), at(a[3]), N, uv(a)); quad([-h, 0], [L, 0], [L, H], [-h, H]); quad([R, 0], [h, 0], [h, H], [R, H]);
  for (let i = 1; i + 2 < q.length; i++) if (q[i + 1][0] - q[i][0] > 1e-4) quad(q[i], q[i + 1], [q[i + 1][0], H], [q[i][0], H]);
}
export interface Portal { w: number; h: number; kind: Arch; stone: V3; wood?: V3; proud?: number; jamb?: number; top?: 'gable' | 'crenel' | 'flat' | 'pins'; steps?: number }
/** A stone porch: stepped arch mouldings, panelled doors with lights over them, and a gable, battlements or cornice on top. */
export function portal(g: Geo, col: Col | null, E: Edge, s: number, y: number, a: Portal, foot: number, near = true) {
  const d = a.proud ?? .9, j = a.jamb ?? 1, W = a.w + j * 2, H = a.h + j * .9, n = a.steps ?? 3, st = (d - .12) / n, shrink = Math.min(.17, a.w * .06), q = Array.from({ length: n + 1 }, (_, i) => arch(a.kind, a.w / 2 + (n - i) * shrink, a.h + (n - i) * shrink));
  g.set(P('stone'), a.stone); pierced(g, E, s, W, y, H, d, q[0]); for (const k of [-1, 1]) { face(g, E.p(s + k * W / 2, 0, y), E.p(s + k * W / 2, d, y), E.p(s + k * W / 2, d, y + H), E.p(s + k * W / 2, 0, y + H), E.d(k, 0, 0)); } face(g, E.p(s - W / 2, 0, y + H), E.p(s + W / 2, 0, y + H), E.p(s + W / 2, d, y + H), E.p(s - W / 2, d, y + H), [0, 1, 0]);
  frust(g, E, s, W, d, foot, y, W, d, true);
  for (let i = 0; i <= n; i++) { const o0 = d - i * st, o1 = i < n ? o0 - st : .08, c = q[i]; for (let k = 0; k + 1 < c.length; k++) { const A = c[k], B = c[k + 1], m = [-(A[0] + B[0]) / 2, a.h * .45 - (A[1] + B[1]) / 2]; face(g, E.p(s + A[0], o0, y + A[1]), E.p(s + B[0], o0, y + B[1]), E.p(s + B[0], o1, y + B[1]), E.p(s + A[0], o1, y + A[1]), E.d(m[0], 0, m[1])); if (i < n) { const C = q[i + 1][k], D = q[i + 1][k + 1]; face(g, E.p(s + A[0], o1, y + A[1]), E.p(s + B[0], o1, y + B[1]), E.p(s + D[0], o1, y + D[1]), E.p(s + C[0], o1, y + C[1]), E.d(0, 1, 0)); } } }
  // doors: two panelled leaves, a transom, and leaded lights in the head of the arch
  const wood = a.wood ?? [104, 66, 38], dh = Math.min(a.h * .66, 2.7), hw = a.w / 2, o = .1; g.set(P('plaster'), [30, 30, 32]); const c = q[n]; for (let k = 1; k + 2 < c.length; k++) { const A = c[k], B = c[k + 1]; if (B[0] - A[0] > 1e-4) { g.set(GLASS, [70, 66, 58], 1, 3, 2); g.quad(E.p(s + A[0], o, y + dh), E.p(s + B[0], o, y + dh), E.p(s + B[0], o, y + B[1]), E.p(s + A[0], o, y + A[1]), E.d(0, 1, 0), [.5, .5, .5, .5, .5, .5, .5, .5]); } }
  if (near) { const m = Math.max(2, Math.round(a.w / .8)); for (let k = 1; k < m; k++) { const x = -hw + a.w * k / m; let top = a.h; for (let i = 1; i + 1 < c.length; i++) if (x >= c[i][0] && x <= c[i + 1][0]) top = c[i][1] + (c[i + 1][1] - c[i][1]) * (x - c[i][0]) / (c[i + 1][0] - c[i][0] || 1); g.set(P('stone'), a.stone); frust(g, E, s + x, .09, .1, y + dh, y + top, .09, .1, false, o); } }
  g.set(P('stone'), a.stone); frust(g, E, s, a.w, .16, y + dh, y + dh + .16, a.w, .12, true, o - .02);
  const lv = Math.max(2, Math.round(a.w / 1.05)), lw = a.w / lv; for (let k = 0; k < lv; k++) { const x = s - hw + (k + .5) * lw; g.set(P('planks'), wood); frust(g, E, x, lw - .03, .06, y, y + dh, lw - .03, .06, false, o); if (!near) continue; g.set(GLASS, [50, 50, 48], 1, 3, 2); const wl = [x - lw * .3, x + lw * .3]; g.quad(E.p(wl[0], o + .07, y + dh * .52), E.p(wl[1], o + .07, y + dh * .52), E.p(wl[1], o + .07, y + dh * .9), E.p(wl[0], o + .07, y + dh * .9), E.d(0, 1, 0), [.5, .5, .5, .5, .5, .5, .5, .5]); g.set(P('planks'), tone(wood, .8)); frust(g, E, x, .05, .03, y + dh * .52, y + dh * .9, .05, .03, false, o + .06); frust(g, E, x, lw * .6, .03, y + dh * .7, y + dh * .73, lw * .6, .03, true, o + .06); frust(g, E, x, lw * .62, .03, y + .22, y + dh * .42, lw * .58, .02, true, o + .06); g.set(P('metal'), [178, 150, 92]); frust(g, E, x + (k % 2 ? -1 : 1) * lw * .4, .05, .09, y + .95, y + 1.3, .05, .09, true, o + .06); }
  g.set(P('stone'), a.stone); const t = a.top ?? 'flat'; mould(g, E, y + H - .16, 'drip', 1, s - W / 2, s + W / 2);
  if (near) { const E2 = new Edge(...[E.p(s - W / 2, d, 0), E.p(s + W / 2, d, 0)].flatMap(v => [v[0], v[2]]) as [number, number, number, number], E.nx, E.nz); mould(g, E2, y + H - .12, 'drip', .8, 0, W); for (const k of [-1, 1]) { frust(g, E2, W / 2 + k * (W / 2 - .28), .5, .3, foot, y + a.h * .62, .5, .3, false); frust(g, E2, W / 2 + k * (W / 2 - .28), .5, .3, y + a.h * .62, y + a.h * .62 + .4, .42, .1); frust(g, E2, W / 2 + k * (W / 2 - .28), .42, .12, y + a.h * .62 + .3, y + H, .42, .12, false); }
    if (t === 'crenel') battlements(g, E2, y + H + .3, 'stone', a.stone, a.stone, 1.1, .5); if (t === 'pins' || t === 'gable') for (const k of [-1, 1]) { const u = E2.p(W / 2 + k * (W / 2 - .28), 0, 0); g.set(P('stone'), a.stone); pinnacle(g, u[0], u[2], y + H + .25, .22, 1.9, E.ux, E.uz); } }
  if (t === 'gable') { const r = W * .5; g.set(P('stone'), a.stone); const A = E.p(s - W / 2, d, y + H + .2), B = E.p(s + W / 2, d, y + H + .2), C = E.p(s, d, y + H + .2 + r); face(g, A, B, C, C, E.d(0, 1, 0)); const A0 = E.p(s - W / 2, 0, y + H + .2), B0 = E.p(s + W / 2, 0, y + H + .2), C0 = E.p(s, 0, y + H + .2 + r); face(g, A, C, C0, A0, E.d(-1, 0, 1)); face(g, B, C, C0, B0, E.d(1, 0, 1)); if (near) { g.beam(A, C, .24); g.beam(B, C, .24); const u = E.p(s, d, 0); pinnacle(g, u[0], u[2], C[1] - .1, .16, 1.1, E.ux, E.uz); } }
  if (col) { col.wall(...xz(E.p(s - W / 2, d, 0)), ...xz(E.p(s - hw - .1, d, 0)), foot, y + H); col.wall(...xz(E.p(s + hw + .1, d, 0)), ...xz(E.p(s + W / 2, d, 0)), foot, y + H); for (const k of [-1, 1]) col.wall(...xz(E.p(s + k * W / 2, 0, 0)), ...xz(E.p(s + k * W / 2, d, 0)), foot, y + H); }
}
const xz = (v: V3): [number, number] => [v[0], v[2]];
/** Glass doors in a steel frame, with an optional canopy on tie rods. */
export function glassDoor(g: Geo, col: Col | null, E: Edge, s: number, y: number, w: number, h: number, c: V3, canopy: number, foot: number, near = true) {
  const n = Math.max(2, Math.round(w / 1.05)), lw = w / n, o = .1, dh = Math.min(2.35, h - .3); g.set(P('concrete'), [170, 167, 160]); frust(g, E, s, w + .5, 1.1, foot, y, w + .5, 1.1); g.set(P('metal'), c); for (const k of [-1, 1]) frust(g, E, s + k * (w / 2 + .06), .14, .2, y, y + h, .14, .2); frust(g, E, s, w + .26, .2, y + h, y + h + .14, w + .26, .2, true); frust(g, E, s, w, .16, y + dh, y + dh + .1, w, .16);
  for (let k = 0; k < n; k++) { const x = s - w / 2 + (k + .5) * lw; g.set(GLASS, c, lw - .04, dh, 1); g.quad(E.p(x - lw / 2 + .02, o, y), E.p(x + lw / 2 - .02, o, y), E.p(x + lw / 2 - .02, o, y + dh), E.p(x - lw / 2 + .02, o, y + dh), E.d(0, 1, 0), [0, 0, lw - .04, 0, lw - .04, dh, 0, dh]); g.set(GLASS, c, lw - .04, h - dh - .1, 2); g.quad(E.p(x - lw / 2 + .02, o, y + dh + .1), E.p(x + lw / 2 - .02, o, y + dh + .1), E.p(x + lw / 2 - .02, o, y + h), E.p(x - lw / 2 + .02, o, y + h), E.d(0, 1, 0), [0, 0, lw - .04, 0, lw - .04, h - dh - .1, 0, h - dh - .1]); if (near) { g.set(P('metal'), [170, 174, 176]); frust(g, E, x + (k % 2 ? -1 : 1) * lw * .36, .04, .07, y + .8, y + 1.45, .04, .07, true, o + .02); } }
  if (canopy > 0) { const cw = w + 1.6, yy = y + h + .35; g.set(P('metal'), tone(c, 1.15)); face(g, E.p(s - cw / 2, 0, yy), E.p(s + cw / 2, 0, yy), E.p(s + cw / 2, canopy, yy + .08), E.p(s - cw / 2, canopy, yy + .08), [0, -1, 0]); face(g, E.p(s - cw / 2, 0, yy + .26), E.p(s + cw / 2, 0, yy + .26), E.p(s + cw / 2, canopy, yy + .26), E.p(s - cw / 2, canopy, yy + .26), [0, 1, 0]); face(g, E.p(s - cw / 2, canopy, yy + .08), E.p(s + cw / 2, canopy, yy + .08), E.p(s + cw / 2, canopy, yy + .26), E.p(s - cw / 2, canopy, yy + .26), E.d(0, 1, 0)); for (const k of [-1, 1]) { face(g, E.p(s + k * cw / 2, 0, yy), E.p(s + k * cw / 2, canopy, yy + .08), E.p(s + k * cw / 2, canopy, yy + .26), E.p(s + k * cw / 2, 0, yy + .26), E.d(k, 0, 0)); if (near) g.beam(E.p(s + k * cw * .4, 0, yy + 1.5), E.p(s + k * cw * .4, canopy * .85, yy + .26), .045); }
    if (near) { g.set(P('plaster'), [255, 246, 222], 1, 3, 0, 1, 1); for (let k = 0; k < 3; k++) { const q = E.p(s + (k - 1) * cw * .3, canopy * .5, 0); g.box(q[0], yy + .0, q[2], .22, .03, .22, E.ux, E.uz, true); } } col?.quad(E.p(s - cw / 2, 0, yy + .26), E.p(s + cw / 2, 0, yy + .26), E.p(s + cw / 2, canopy, yy + .26), E.p(s - cw / 2, canopy, yy + .26)); }
}
/** A steep gable standing on a wall: face, coping on kneelers, finial, a traceried window, and a slate roof running back from it. */
export function gablet(g: Geo, col: Col | null, E: Edge, s: number, w: number, y: number, h: number, o: number, back: number, mat: Mat, c: V3, stone: V3, slate: V3, near: boolean, a: { win?: number; pins?: boolean; round?: boolean; skirt?: number } = {}) {
  const A = E.p(s - w / 2, o, y), B = E.p(s + w / 2, o, y), C = E.p(s, o, y + h), A0 = E.p(s - w / 2, -back, y), B0 = E.p(s + w / 2, -back, y), C0 = E.p(s, -back, y + h), sk = a.skirt ?? 0; g.set(P(mat), c);
  g.tri(A, B, C, E.d(0, 1, 0), [0, 0, w, 0, w / 2, h]); if (sk || o > .02) { frust(g, E, s, w, o, y - sk, y, w, o, false); } g.tri(A0, B0, C0, E.d(0, -1, 0), [0, 0, w, 0, w / 2, h]);
  g.set(P('shingle'), slate); face(g, A, A0, C0, C, E.d(-1, 0, 1)); face(g, B, B0, C0, C, E.d(1, 0, 1)); col?.quad(A, A0, C0, C); col?.quad(B, B0, C0, C);
  g.set(P('stone'), stone); const t = Math.min(.34, w * .07), up = (v: V3, k: number): V3 => [v[0], v[1] + k, v[2]], q = (v: V3): V3 => [v[0] + E.nx * .04, v[1], v[2] + E.nz * .04]; g.beam(up(q(A), t * .3), up(q(C), t * .3), t); g.beam(up(q(B), t * .3), up(q(C), t * .3), t); if (!near) return;
  for (const k of [-1, 1]) { frust(g, E, s + k * w / 2, t * 1.7, o + .2, y - t * 1.4, y + t * .8, t * 1.7, o + .14); if (a.pins) { const u = E.p(s + k * w / 2, o * .5, 0); pinnacle(g, u[0], u[2], y + t, .24, 2, E.ux, E.uz); } } { const u = E.p(s, o, 0); pinnacle(g, u[0], u[2], y + h - .1, t * .55, Math.max(.9, h * .22), E.ux, E.uz); }
  const ww = a.win ?? Math.min(2.2, w * .34), wh = Math.min(h * .4, 2.3), wy = y + h * .1; if (ww < .4) return;
  if (a.round) { const R = Math.min(ww * .62, h * .2), cy = y + h * .36; for (let i = 0; i < 16; i++) { const t0 = i / 16 * 6.2832, t1 = (i + 1) / 16 * 6.2832, r = (R2: number, t: number, oo: number) => E.p(s + Math.cos(t) * R2, o + oo, cy + Math.sin(t) * R2); g.set(P('stone'), stone); face(g, r(R, t0, .08), r(R, t1, .08), r(R * 1.3, t1, .08), r(R * 1.3, t0, .08), E.d(0, 1, 0)); g.set(GLASS, [40, 42, 42], 1, 3, 2); g.tri(r(0, 0, .04), r(R, t0, .04), r(R, t1, .04), E.d(0, 1, 0), [.5, .5, .5, .5, .5, .5]); } g.set(P('stone'), stone); frust(g, E, s, .1, .06, cy - R, cy + R, .1, .06, false, o + .02); frust(g, E, s, R * 2, .06, cy - .05, cy + .05, R * 2, .06, true, o + .02); return; }
  const pc = arch('gothic', ww / 2, wh, 6); g.set(P('stone'), stone); pierced(g, E, s, ww + .5, wy, wh + .3, o + .1, pc); for (let k = 1; k + 2 < pc.length; k++) { g.set(GLASS, [40, 42, 42], 1, 3, 2); g.quad(E.p(s + pc[k][0], o + .04, wy), E.p(s + pc[k + 1][0], o + .04, wy), E.p(s + pc[k + 1][0], o + .04, wy + pc[k + 1][1]), E.p(s + pc[k][0], o + .04, wy + pc[k][1]), E.d(0, 1, 0), [.5, .5, .5, .5, .5, .5, .5, .5]); } g.set(P('stone'), stone); const m = Math.max(2, Math.round(ww / .7)); for (let k = 1; k < m; k++) frust(g, E, s - ww / 2 + ww * k / m, .08, .06, wy, wy + wh * .72, .08, .06, false, o + .05); mould(g, E, wy - .2, 'sill', 1.4 + o * 9, s - ww / 2 - .3, s + ww / 2 + .3);
}
/** A canted bay window on a stone corbel, with mullioned lights on every floor and a battlement on top. */
export function oriel(g: Geo, E: Edge, s: number, w: number, d: number, y0: number, y1: number, fh: number, style: string, c: V3, stone: V3, near: boolean, top: 'crenel' | 'flat' = 'crenel') {
  const k = Math.min(d, w * .3), q: [number, number][] = [[s - w / 2, 0], [s - w / 2 + k, d], [s + w / 2 - k, d], [s + w / 2, 0]], nf = Math.max(1, Math.round((y1 - y0) / fh));
  for (let i = 0; i < 3; i++) {
    const A = E.p(q[i][0], q[i][1], 0), B = E.p(q[i + 1][0], q[i + 1][1], 0), v = E.d(-(q[i + 1][1] - q[i][1]) * 1, q[i + 1][0] - q[i][0], 0), e = new Edge(A[0], A[2], B[0], B[2], v[0], v[2], i ? .4 : 0, i < 2 ? .4 : 0); g.set(SID.indexOf(style), c, e.L, (y1 - y0) / nf, .3, nf, 1); g.wall(e.ax, e.az, e.bx, e.bz, y0, y1, e.nx, e.nz, y0); g.set(P('stone'), stone);
    const z0 = E.p(s, 0, y0 - d * 1.5); face(g, [A[0], y0, A[2]], [B[0], y0, B[2]], z0, z0, E.d(0, 1, -1)); for (let f = 0; f <= nf; f++) mould(g, e, y0 + (y1 - y0) * f / nf - .12, f === nf ? 'drip' : 'string', 1); if (near && top === 'crenel') battlements(g, e, y1 + .3, 'stone', stone, stone, 1, .45); g.set(P('stone'), stone); for (const t of [.06, e.L - .06]) frust(g, e, t, .2, .08, y0, y1, .2, .08, false);
  }
  g.set(P('metal'), [96, 112, 106]); const T = q.map(([a, o]) => E.p(a, o, y1 + .35)); face(g, T[0], T[1], T[2], T[3], [0, 1, 0]);
}
/** Blades standing off a wall. */
export function blades(g: Geo, E: Edge, step: number, w: number, d: number, y0: number, y1: number, mat: Mat, c: V3, o = 0, jitter = 0) { g.set(P(mat), c); const n = Math.max(1, Math.round(E.L / step)); for (let k = 0; k <= n; k++) { const s = Math.min(E.L - w, Math.max(w, k / n * E.L + (jitter ? Math.sin(k * 12.9898) * jitter * step : 0))); frust(g, E, s, w, d, y0, y1, w, d, true, o); } }
/** Canted metal hoods over a row of windows. */
export function hoods(g: Geo, E: Edge, bay: number, w: number, d: number, y: number, h: number, c: V3) { g.set(P('metal'), c); const n = Math.max(1, Math.round(E.L / bay)); for (let k = 0; k < n; k++) { const s = (k + .5) * E.L / n; frust(g, E, s, w + .2, d, y, y + .12, w + .2, d * .8); for (const t of [-1, 1]) { const x = s + t * (w / 2 + .06); face(g, E.p(x, 0, y - h), E.p(x, d * .35, y - h), E.p(x, d, y), E.p(x, 0, y), E.d(t, 0, 0)); face(g, E.p(x - t * .06, 0, y - h), E.p(x - t * .06, d * .35, y - h), E.p(x - t * .06, d, y), E.p(x - t * .06, 0, y), E.d(-t, 0, 0)); } } }
/** A long half-round roof over a rectangle, with ribs and closed ends. */
export function barrel(g: Geo, col: Col | null, x: number, z: number, w: number, l: number, a: number, y: number, h: number, c: V3, endMat: Mat, end: V3) {
  const ux = Math.cos(a), uz = Math.sin(a), n = 14, R = (l * l / 4 + h * h) / (2 * h), A = Math.asin(Math.min(1, l / 2 / R)), q = Array.from({ length: n + 1 }, (_, i) => { const t = -A + 2 * A * i / n; return [Math.sin(t) * R, y + h - R + Math.cos(t) * R, Math.sin(t), Math.cos(t)]; }), p = (s: number, t: number, yy: number): V3 => [x + ux * s - uz * t, yy, z + uz * s + ux * t];
  for (let i = 0; i < n; i++) { const [t0, y0, a0, b0] = q[i], [t1, y1, a1, b1] = q[i + 1], m = (a0 + a1) / 2, k = (b0 + b1) / 2; g.set(P('metal'), c); g.quad(p(-w / 2, t0, y0), p(w / 2, t0, y0), p(w / 2, t1, y1), p(-w / 2, t1, y1), [-uz * m, k, ux * m], [0, i, w, i, w, i + 1, 0, i + 1]); col?.quad(p(-w / 2, t0, y0), p(w / 2, t0, y0), p(w / 2, t1, y1), p(-w / 2, t1, y1)); g.set(P(endMat), end); for (const s of [-1, 1]) g.quad(p(s * w / 2, t0, y), p(s * w / 2, t1, y), p(s * w / 2, t1, y1), p(s * w / 2, t0, y0), [ux * s, 0, uz * s], [t0, 0, t1, 0, t1, y1 - y, t0, y0 - y]); }
}

/** A square Gothic tower standing at one end of a wall: plain shaft with slit windows, a tall louvred belfry, battlements and four corner pinnacles. */
export function tower(g: Geo, col: Col | null, E: Edge, s0: number, w: number, foot: number, y0: number, hi: number, wall: string, c: V3, stone: V3, near: boolean, seed = .3) {
  const o = .35, q = [E.p(s0 - w / 2, o, 0), E.p(s0 + w / 2, o, 0), E.p(s0 + w / 2, o - w, 0), E.p(s0 - w / 2, o - w, 0)], n = [[E.nx, E.nz], [E.ux, E.uz], [-E.nx, -E.nz], [-E.ux, -E.uz]], bel = hi - Math.min(9.5, (hi - y0) * .34);
  for (let k = 0; k < 4; k++) {
    const a = q[k], b = q[(k + 1) % 4], S = new Edge(a[0], a[2], b[0], b[2], n[k][0], n[k][1], 1, 1);
    g.set(SID.indexOf(wall), c, w, 5.2, seed, Math.max(1, Math.floor((bel - y0) / 5.2)), 1); g.wall(a[0], a[2], b[0], b[2], foot, bel, S.nx, S.nz, y0); g.set(SID.indexOf('belfry'), c, w, hi - bel, seed, 1, 1); g.wall(a[0], a[2], b[0], b[2], bel, hi, S.nx, S.nz, bel); col?.wall(a[0], a[2], b[0], b[2], foot, hi);
    g.set(P('stone'), stone); mould(g, S, bel - .4, 'drip', 1); mould(g, S, y0 + (bel - y0) * .5, 'string', 1.1); mould(g, S, hi - .5, 'drip', 1.1);
    if (near) { for (const s of [.55, w - .55]) buttress(g, S, s, 1, .55, foot, hi - .1, 'stone', c, stone, 'cap', .3); battlements(g, S, hi, 'stone', c, stone, w / 5, .8); }
    const f = S.p(.35, -.35, 0); pinnacle(g, f[0], f[2], hi, .5, near ? 5 : 4.6, E.ux, E.uz);
  }
  g.set(P('gravelroof'), [120, 124, 120]); g.flat(q.flatMap(v => [v[0], v[2]]), undefined, hi - .15); col?.flat(q.flatMap(v => [v[0], v[2]]), undefined, hi - .15);
}
/** An eight-sided spire of copper plates in herringbone courses with a cross, for a square tower w metres wide. */
export function steeple(g: Geo, E: Edge, s: number, w: number, y: number, h: number, near: boolean) {
  const c = E.p(s, .35 - w / 2, 0), N = 8, R = w * .47, rows = near ? 14 : 3, at = (k: number, r: number, v: number): V3 => { const t = (k + .5) / N * Math.PI * 2; return [c[0] + Math.cos(t) * r, v, c[2] + Math.sin(t) * r]; };
  for (let j = 0; j < rows; j++) { const a = j / rows, b = (j + 1) / rows, ra = R * (1 - a) + .05, rb = R * (1 - b) + .05, lip = near ? .035 : 0; for (let k = 0; k < N; k++) { const t = (k + 1) / N * Math.PI * 2, v = ((j * 5 + k * 3) % 7 - 3) * 2.2; g.set(P('metal'), [112 + v, 150 + v, 134 + v]); face(g, at(k, ra + lip, y + a * h), at(k + 1, ra + lip, y + a * h), at(k + 1, rb, y + b * h), at(k, rb, y + b * h), [Math.cos(t), R / h, Math.sin(t)]); } }
  g.set(P('metal'), [126, 164, 146]); if (near) for (let k = 0; k < N; k++) g.beam(at(k, R + .05, y), at(k, .07, y + h), .09);
  const T = y + h; g.beam([c[0], T - .2, c[2]], [c[0], T + 2.3, c[2]], .13); g.beam([c[0] - E.ux * .7, T + 1.5, c[2] - E.uz * .7], [c[0] + E.ux * .7, T + 1.5, c[2] + E.uz * .7], .13);
}
/** A folded parapet: thin plates in peaks and valleys that stand out over the wall. */
export function folds(g: Geo, E: Edge, y: number, step: number, h: number, d: number, c: V3) {
  const n = Math.max(1, Math.round(E.L / step)), w = E.L / n; g.set(P('concrete'), c); for (let k = 0; k < n; k++) { const a = k * w, m = a + w / 2, b = a + w, A0 = E.p(a, .1, y - h * .5), A1 = E.p(a, d, y + h), M0 = E.p(m, .1, y), M1 = E.p(m, d * .5, y + h * .45), B0 = E.p(b, .1, y - h * .5), B1 = E.p(b, d, y + h); face(g, A0, M0, M1, A1, E.d(.4, 1, -.3)); face(g, M0, B0, B1, M1, E.d(-.4, 1, -.3)); const Ab = E.p(a, -.3, y + h), Mb = E.p(m, -.3, y + h * .45), Bb = E.p(b, -.3, y + h); face(g, A1, M1, Mb, Ab, [0, 1, 0]); face(g, M1, B1, Bb, Mb, [0, 1, 0]); face(g, Ab, Mb, E.p(m, -.3, y - .1), E.p(a, -.3, y - .1), E.d(0, -1, 0)); face(g, Mb, Bb, E.p(b, -.3, y - .1), E.p(m, -.3, y - .1), E.d(0, -1, 0)); }
}
/** A cloth banner on two rods, hung flat in front of the wall. */
export function banner(g: Geo, E: Edge, s: number, w: number, y0: number, y1: number, c: V3) {
  g.set(P('metal'), [60, 60, 64]); for (const y of [y0 + .04, y1 - .04]) g.beam(E.p(s - w / 2 - .1, .3, y), E.p(s + w / 2 + .1, .3, y), .06); for (const y of [y0, y1]) g.beam(E.p(s, 0, y), E.p(s, .3, y), .05); g.set(P('plaster'), c); g.quad(E.p(s - w / 2, .3, y0), E.p(s + w / 2, .3, y0), E.p(s + w / 2, .3, y1), E.p(s - w / 2, .3, y1), E.d(0, 1, 0), [0, 0, w, 0, w, y1 - y0, 0, y1 - y0]);
  g.set(P('plaster'), [214, 196, 150]); const h = y1 - y0; for (const t of [.12, .78]) g.quad(E.p(s - w * .32, .31, y0 + h * t), E.p(s + w * .32, .31, y0 + h * t), E.p(s + w * .32, .31, y0 + h * t + w * .1), E.p(s - w * .32, .31, y0 + h * t + w * .1), E.d(0, 1, 0), [0, 0, 1, 0, 1, .1, 0, .1]);
}
/** The slender eight-sided tower of the Art and Music buildings: a panelled shaft, a tall open lantern with a pinnacle at each corner, a smaller drum and a bell-shaped copper roof. */
export function spire(g: Geo, col: Col | null, x: number, z: number, r: number, foot: number, y0: number, eave: number, hi: number, wall: V3, stone: V3, near: boolean) {
  const N = 8, H = hi - eave, y1 = eave + 1.2, y2 = eave + H * .55, y3 = eave + H * .72, at = (k: number, R: number, y: number): V3 => [x + Math.cos((k + .5) / N * Math.PI * 2) * R, y, z + Math.sin((k + .5) / N * Math.PI * 2) * R];
  const drum = (R: number, a: number, b: number, st: number, c: V3, fh: number, n: number) => { for (let k = 0; k < N; k++) { const A = at(k, R, a), B = at(k + 1, R, a), L = Math.hypot(B[0] - A[0], B[2] - A[2]), t = (k + 1) / N * Math.PI * 2; g.set(st, c, L, fh, .3, n, 1); g.wall(A[0], A[2], B[0], B[2], a, b, Math.cos(t), Math.sin(t), a); } };
  const ring = (R: number, y: number, h: number, o: number) => { g.set(P('stone'), stone); for (let k = 0; k < N; k++) { const t = (k + 1) / N * Math.PI * 2, n: V3 = [Math.cos(t), 0, Math.sin(t)]; face(g, at(k, R + o, y), at(k + 1, R + o, y), at(k + 1, R + o, y + h), at(k, R + o, y + h), n); face(g, at(k, R, y - o), at(k + 1, R, y - o), at(k + 1, R + o, y), at(k, R + o, y), [n[0], -1, n[2]]); face(g, at(k, R + o, y + h), at(k + 1, R + o, y + h), at(k + 1, R * .4, y + h + .1), at(k, R * .4, y + h + .1), [0, 1, 0]); } };
  drum(r, foot, y1, P('brick'), wall, 3, 1); ring(r, y0 + (y1 - y0) * .45, .3, .14); ring(r, y1 - .2, .45, .24); drum(r * .95, y1, y2, SID.indexOf('belfry'), stone, y2 - y1, 1); ring(r * .95, y2, .45, .26); drum(r * .62, y2, y3, SID.indexOf('belfry'), stone, y3 - y2, 1); ring(r * .62, y3, .3, .2);
  for (let k = 0; k < N; k++) { const c = at(k, r * .98, 0), t = (k + .5) / N * Math.PI * 2; g.set(P('stone'), stone); if (near) g.beam([c[0], y1, c[2]], [c[0], y2 + .3, c[2]], .42); pinnacle(g, c[0], c[2], y2 + .45, .24, H * .2, Math.cos(t), Math.sin(t)); }
  const prof = [[.74, 0], [.7, .12], [.52, .3], [.36, .52], [.2, .76], [.06, 1]], D = hi - y3 - .3; g.set(P('metal'), [116, 158, 142]); for (let i = 0; i + 1 < prof.length; i++) for (let k = 0; k < N; k++) { const [a, h] = prof[i], [b, h2] = prof[i + 1], t = (k + 1) / N * Math.PI * 2, A = y3 + .3 + h * D, B = y3 + .3 + h2 * D; face(g, at(k, r * a, A), at(k + 1, r * a, A), at(k + 1, r * b, B), at(k, r * b, B), [Math.cos(t), .5, Math.sin(t)]); }
  g.beam([x, hi - .1, z], [x, hi + 1.5, z], .1); if (col) for (let k = 0; k < N; k++) { const A = at(k, r, 0), B = at(k + 1, r, 0); col.wall(A[0], A[2], B[0], B[2], foot, y2); }
}
