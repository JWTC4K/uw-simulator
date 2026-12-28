/** Odegaard Library's fabric: outer walls seen from inside, floors, ceilings, brick cores and columns, partitions and glass. */
import { Board, Mesh, Work, prism, rect, sign, DAY, LAMP, type P2, type V3, type Chair } from '../suzzallo/parts';
import type { Edge } from '../parts';
import type { Tex } from '../suzzallo/mesh';
import { D, fins, runs, DOORWALL } from './shell';
import { BRICK, CREAM, WHITE, DWOOD, GREY, ORANGE } from './props';
import { CEIL, COLS, CORES, EDGES, FLOORS, FRONT, ORIGIN, OUTLINE, VOID, X, Z } from './plan';

/** Someone's place: at a desk, in a lounge chair, on a bench, on the floor, or on their feet. */
export interface Place extends Chair { k: 'desk' | 'lounge' | 'bench' | 'floor' | 'stand'; /** Held by a jacket or a bag, not by a person. */ saved?: boolean; /** What they are doing, when it is not one of the usual things. */ clip?: string; /** Number of the machine they are on. */ rig?: number }
export class Ode extends Work {
  /** Clear panes: rails, room fronts. Drawn after everything else. */
  clear: Mesh[] = []; places: Place[] = []; /** What stands on each floor, as circles, so that nobody is put into a table. */ busy: [number, number, number, number][] = []; f = 0;
  constructor(n: number) { super(n); for (let i = 0; i < n; i++) this.clear.push(new Mesh()); }
  get cl() { return this.clear[this.z]; } get y() { return FLOORS[this.f]; }
  take(x: number, z: number, r: number) { this.busy.push([this.f, x, z, r]); }
}
const flip = (p: [number, number][]): P2[] => p.map(([x, z]) => [x, -z]);
const vis = '#6f7678';
type O = { col?: string; tex?: Tex; /** Openings: from, to, height. */ open?: [number, number, number][]; glass?: boolean; y0?: number; hit?: boolean; back?: string };
/** Partition from a to b, given on the plan drawing. */
export function wall(w: Ode, a: [number, number], b: [number, number], h: number, o: O = {}) { run(w, [X(a[0]), Z(a[1])], [X(b[0]), Z(b[1])], h, o); }
export function run(w: Ode, a: [number, number], b: [number, number], h: number, o: O = {}) {
  const { g, hit } = w, y = w.y, L = Math.hypot(b[0] - a[0], b[1] - a[1]), u: V3 = [(b[0] - a[0]) / L, 0, (b[1] - a[1]) / L], B = new Board([a[0], y, a[1]], u), t = .06, y0 = o.y0 ?? 0, op = (o.open ?? []).slice().sort((p, q) => p[0] - q[0]), ry = Math.atan2(-u[2], u[0]);
  const solid = (s0: number, s1: number, v0: number, v1: number) => { if (s1 - s0 < .02 || v1 - v0 < .02) return; for (const s of [1, -1]) { g.ink(o.tex ?? 'plaster', s < 0 && o.back ? o.back : o.col ?? WHITE, .85); g.face(B, rect(s0, v0, s1, v1), [], s * t, s < 0); } g.ink(o.tex ?? 'plaster', o.col ?? WHITE, .85); for (const [e, k] of [[s0, -1], [s1, 1]]) g.quad(B.at(e, v0, -t), B.at(e, v0, t), B.at(e, v1, t), B.at(e, v1, -t), [u[0] * k, 0, u[2] * k]); g.quad(B.at(s0, v0, -t), B.at(s1, v0, -t), B.at(s1, v0, t), B.at(s0, v0, t), [0, -1, 0]); g.quad(B.at(s0, v1, -t), B.at(s1, v1, -t), B.at(s1, v1, t), B.at(s0, v1, t), [0, 1, 0]); if (v0 < .05) { g.ink('metal', '#3d3a36', .6); for (const s of [1, -1]) g.sweep([B.at(s0, 0, s * t), B.at(s1, 0, s * t)], [[.01, 0], [.01, .1], [0, .11]], [0, 1, 0], -s); } };
  const pane = (s0: number, s1: number, v0: number, v1: number) => { if (s1 - s0 < .02) return; w.cl.ink('metal', '#ffffff', .05); w.cl.quad(B.at(s0, v0), B.at(s1, v0), B.at(s1, v1), B.at(s0, v1)); g.ink('metal', vis, .35, .6); for (const v of [v0, v1 - .05]) g.slab(...B.at((s0 + s1) / 2, v), s1 - s0, .05, .05, .004, ry); const n = Math.max(1, Math.round((s1 - s0) / 1.35)); for (let i = 0; i <= n; i++) g.slab(...B.at(s0 + (s1 - s0) * i / n, v0), i % n ? .008 : .05, v1 - v0, i % n ? .014 : .05, 0, ry); };
  const part = o.glass ? pane : solid; let at = 0; for (const [s0, s1, k] of op) { part(at, s0, y0, h); if (k < h - .03) part(s0, s1, k, h); at = s1; if (o.hit !== false && s0 > 0) void 0; } part(at, L, y0, h);
  if (o.hit !== false && y0 < 1.2) { at = 0; for (const [s0, s1] of [...op, [L, L, 0]]) { if (s0 - at > .02) hit.wall([...xz(B.at(at, 0)), ...xz(B.at(s0, 0))], y - .1, y + h); at = s1; } }
}
const xz = (p: V3): [number, number] => [p[0], p[2]];
/** Outer walls of one storey from inside: brick piers, brick panels with a slit of glass on each side, a strip of windows above and a sloped concrete head. */
export function skin(w: Ode, f: number) {
  const { g, gl, hit } = w, y = FLOORS[f], c = CEIL[f], head = [4.12, 8.72, 13.72][f], st = [3.17, 7.94, 12.94][f];
  EDGES.forEach((E, i) => {
    if (i === DOORWALL && f === 0) return; const at = (s: number, o: number, v: number): V3 => { const p = E.p(s, o, v); return [p[0] - ORIGIN[0], v, p[2] - ORIGIN[1]]; }, IN: V3 = [-E.nx, 0, -E.nz], sd = (k: number): V3 => [E.ux * k, 0, E.uz * k], q = (s0: number, s1: number, v0: number, v1: number, o: number) => { if (s1 - s0 > .01 && v1 - v0 > .01) g.quad(at(s0, o, v0), at(s1, o, v0), at(s1, o, v1), at(s0, o, v1), IN); };
    const cheek = (s: number, k: number, v0: number, v1: number, o0: number, o1: number) => g.quad(at(s, o0, v0), at(s, o1, v0), at(s, o1, v1), at(s, o0, v1), sd(k)), glass = (s0: number, s1: number, v0: number, v1: number) => { if (s1 - s0 < .04) return; gl.ink('perf', '#e9f0f2', .1, 0, DAY); gl.quad(at(s0, -D - .03, v0), at(s1, -D - .03, v0), at(s1, -D - .03, v1), at(s0, -D - .03, v1), IN); g.ink('metal', '#2e2c2a', .5, .4); for (const [a, b, m, n] of [[s0, s0 + .04, v0, v1], [s1 - .04, s1, v0, v1], [s0, s1, v0, v0 + .04], [s0, s1, v1 - .04, v1]]) q(a, b, m, n, -D - .06); };
    const R = runs(E, i); if (!R.length) return;
    for (const r of R) {
      const [a, b, p, k] = r, F = fins(r), fw = .21, cut = [a + p, ...F.flatMap(s => [s - fw, s + fw]), b - k]; const A = at(a + p, -D - .08, 0), Q = at(b - k, -D - .08, 0); hit.wall([A[0], A[2], Q[0], Q[2]], y - .1, c);
      for (const s of F) { g.ink('brick', BRICK, .85); q(s - fw, s + fw, y, c, -D - .74); cheek(s - fw, -1, y, c, -D, -D - .74); cheek(s + fw, 1, y, c, -D, -D - .74); const m = at(s, -D - .37, 0); hit.box(m[0], y, m[2], Math.abs(E.ux) > .5 ? .42 : .74, 2.6, Math.abs(E.ux) > .5 ? .74 : .42); }
      for (let j = 0; j < cut.length; j += 2) { const s0 = cut[j], s1 = cut[j + 1]; if (s1 - s0 < .06) continue; const slot = j === 0 || j === cut.length - 2;
        g.ink('stone', '#c9bda6', .9); g.quad(at(s0, -D - .02, head), at(s1, -D - .02, head), at(s1, -D - 1.25, c), at(s0, -D - 1.25, c), [IN[0] * .3, -1, IN[2] * .3]); glass(s0, s1, slot ? y + .02 : st, head); if (slot) continue; const sl = .29; glass(s0, s0 + sl, y + .02, st); glass(s1 - sl, s1, y + .02, st);
        g.ink('brick', BRICK, .85); q(s0 + sl, s1 - sl, y, st - .1, -D - .2); cheek(s0 + sl, -1, y, st - .1, -D, -D - .2); cheek(s1 - sl, 1, y, st - .1, -D, -D - .2); g.ink('stone', '#c9bda6', .85); q(s0, s1, st - .1, st, -D - .24); g.quad(at(s0, -D, st), at(s1, -D, st), at(s1, -D - .24, st), at(s0, -D - .24, st), [0, 1, 0]); g.quad(at(s0, -D, st - .1), at(s1, -D, st - .1), at(s1, -D - .24, st - .1), at(s0, -D - .24, st - .1), [0, -1, 0]); }
    }
  });
}
/** Floor and ceiling. The third floor's opening is longer than the second's. */
export function slabs(w: Ode, f: number) {
  const { g, hit } = w, y = FLOORS[f], c = CEIL[f], B = new Board([0, y, 0], [1, 0, 0], [0, 0, -1]), V = VOID, hole = (z: number): [number, number][] => [[V.x0, V.z0], [V.x1, V.z0], [V.x1, z], [V.x0, z]], up = f === 0 ? [hole(V.z1)] : [hole(V.z2)], down = f === 0 ? [] : [hole(f === 1 ? V.z1 : V.z2)];
  const out: [number, number][] = OUTLINE.map(([a, b], i) => f === 0 && (i === 14 || i === 15) ? [FRONT, b] : [a, b]); if (f === 0) for (const p of out) if (p[0] > 58 && p[1] > 27.4) p[0] = Math.min(p[0], 60);
  const i0 = g.idx.length; g.ink('plank', '#a2a5a3', .95); g.face(B, flip(out), down.map(flip)); const CB = new Board([0, c, 0], [1, 0, 0], [0, 0, -1]);
  if (f === 0) { g.ink('plaster', '#ddd8cc', .9); g.face(CB, flip(out), up.map(flip), 0, true); g.ink('slat', DWOOD, .7); g.face(new Board([0, c - .03, 0], [1, 0, 0], [0, 0, -1]), flip([[X(290), Z(340)], [X(810), Z(340)], [X(810), Z(1008)], [X(290), Z(1008)]]), up.map(flip), 0, true); } else { g.ink('plaster', '#efe5cd', .9); g.face(CB, flip(out), up.map(flip), 0, true); g.ink('metal', '#8d857a', .7); for (let z = 2.4; z < 66; z += 2.74) for (const [a, b] of z > V.z0 - .2 && z < V.z2 + .2 ? [[1.2, V.x0 - .1], [V.x1 + .1, 60]] : [[1.2, 67]]) if (z > 11 || z < 11) g.quad([a, c - .004, z], [b, c - .004, z], [b, c - .004, z + .03], [a, c - .004, z + .03], [0, -1, 0]); }
  const at = new Map<number, number>(); for (const k of g.idx.slice(i0)) { let n = at.get(k); if (n === undefined) { n = hit.v.length / 3; at.set(k, n); hit.v.push(g.pos[k * 3], g.pos[k * 3 + 1], g.pos[k * 3 + 2]); } hit.i.push(n); }
}
/** Brick cores and the clustered brick columns. */
export function cores(w: Ode, f: number) {
  const { g, hit } = w, y = FLOORS[f], c = CEIL[f]; g.ink('brick', BRICK, .85);
  for (const k in CORES) { const [a, b, d, e] = CORES[k], x0 = Math.max(X(a), .4), x1 = Math.min(X(d), 67.5), z0 = Math.max(Z(b), .4), z1 = Math.min(Z(e), 65.4), q: [number, number][] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]]; g.ink('brick', BRICK, .85); for (let i = 0; i < 4; i++) { const [p, r] = [q[i], q[i + 1]]; g.quad([p[0], y, p[1]], [r[0], y, r[1]], [r[0], c, r[1]], [p[0], c, p[1]], [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]][i] as V3); } g.ink('metal', '#3d3a36', .6); prism(g, q.slice(0, 4), [[.012, y], [.012, y + .1], [0, y + .11]], true, -1); hit.wall(q.flat(), y - .1, c); w.busy.push([f, (x0 + x1) / 2, (z0 + z1) / 2, -1]); }
  for (const [px, pz] of COLS) { const x = X(px), z = Z(pz), a = .6, b = .33, n = .2, o: P2[] = []; for (let i = 0; i < 4; i++) { const cs = [1, 0, -1, 0][i], sn = [0, 1, 0, -1][i]; for (const [p, q] of [[a, -b], [a, -.07], [a - .09, -.07], [a - .09, .07], [a, .07], [a, b], [b + n * .2, b + n * .2]]) o.push([x + p * cs - q * sn, z + p * sn + q * cs]); } g.ink('brick', BRICK, .85); prism(g, o, [[0, y], [0, c]], true, -1); hit.box(x, y, z, 1.2, c - y, 1.2); w.take(x, z, .75); }
}
const G: Record<string, number[][][]> = { W: [[[0, 6], [1, 0], [2, 4], [3, 0], [4, 6]]], R: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]], [[2, 3], [4, 0]]], I: [[[1, 0], [1, 6]]], T: [[[0, 6], [4, 6]], [[2, 6], [2, 0]]], E: [[[4, 6], [0, 6], [0, 0], [4, 0]], [[0, 3], [3, 3]]], S: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 4], [1, 3], [3, 3], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]]], A: [[[0, 0], [0, 4], [2, 6], [4, 4], [4, 0]], [[0, 2.4], [4, 2.4]]], C: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1]]], H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]], N: [[[0, 0], [0, 6], [4, 0], [4, 6]]], O: [[[1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0]]], M: [[[0, 0], [0, 6], [2, 3], [4, 6], [4, 0]]], P: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]]], U: [[[0, 6], [0, 1], [1, 0], [3, 0], [4, 1], [4, 6]]], 1: [[[0, 5], [1, 6], [1, 0]]], 2: [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [0, 0], [4, 0]]], 3: [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [1.5, 3]], [[3, 3], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]]], 4: [[[3, 0], [3, 6], [0, 2], [4, 2]]], 6: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0, 3]]], 0: [[[1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0]]] };
/** Large lettering on glass or on a wall, h metres tall, starting at a, b on the board. */
export function letters(g: Mesh, B: Board, s: string, a: number, b: number, h: number, c = '#f4f4f0', c0 = .012, t = .075) { g.ink('plaster', c, .6); const k = h / 6; for (const ch of s) { const L = G[ch]; if (L) for (const p of L) for (const m of [1, -1]) { const q = p.map(([x, y]): V3 => B.at(a + x * k, b + y * k, c0 * m)); g.sweep(m > 0 ? q : q.slice().reverse(), [[-t * h, 0], [-t * h, .006], [t * h, .006], [t * h, 0]], [B.n[0] * m, 0, B.n[2] * m], 1); } a += (ch === 'I' || ch === '1' ? 2.4 : ch === ' ' ? 3 : 5.4) * k; } }
export const hang = (w: Ode, px: number, py: number, r: number, s: string, wide: number, v = 2.75) => sign(w, X(px), w.y + v, Z(py), r, w.label(s), wide, CEIL[w.f] - w.y - v - .3);
export { X, Z, CEIL, FLOORS, VOID, CREAM, GREY, ORANGE, LAMP }; export type { Edge };
