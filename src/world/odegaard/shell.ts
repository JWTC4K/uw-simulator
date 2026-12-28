/** Odegaard Library's outside, modelled wall by wall from photographs: blank brick stair towers, and between them thin brick fins with the windows set a metre back.
 *  Runs in the chunk worker, near and far, for the building with this id. */
import { Edge, face, frust, sweep, tone } from '../parts';
import type { Col, Geo, V3 } from '../geo';
import type { Terrain } from '../types';
import { GLASS, PLAIN, layer, type LAYERS } from '../spec';
import { rgb } from '../geo';

export const ODE = 1;
const P = (l: typeof LAYERS[number]) => PLAIN + layer(l), BRICK = rgb('#a8714e'), FIN = rgb('#9c6746'), CONC = rgb('#aa9e8b'), SOFF = rgb('#b5a894'), CAP = rgb('#746d62'), FRAME = rgb('#2d2a27'), DARK = rgb('#25211e');
/** Concrete bands: underside and top of each, and the lip under the roof. */
export const BANDS = [[48.25, 49.3], [54.15, 55.15], [58.75, 59.75]] as const, LIP = 63.75, D = 1, MOD = 2.74;
/** The Red Square entrance is on wall 14. Behind its fins the ground storey is open for six metres. */
export const DOORWALL = 14, PORCH = 6.4;
/** Middles of the two pairs of entrance doors along that wall, and the width of a pair. */
export const DOORAT = [11.9, 9.1], DOORW = 1.9;
/** Blank brick on each wall, as [from, to] in metres; null for a wall without windows. Read off the architect's plan: these are the stair towers. */
const SOLID: Record<number, [number, number][] | null> = { 0: null, 1: [], 2: [], 3: null, 4: [[0, 4.6], [21.2, 99]], 5: null, 6: [[0, 1.7]], 7: [], 8: null, 9: [[0, 5.1], [24.1, 99]], 10: null, 11: [], 12: [], 13: null, 14: [[0, 5.9]], 15: null, 16: [[0, 6.1]], 17: [], 18: null, 19: [[0, 6.3], [25.9, 99]] };
/** Runs of windows on a wall: [from, to, pier at the start, pier at the end]. */
export function runs(E: Edge, i: number): [number, number, number, number][] {
  const S = SOLID[i]; if (S === null || S === undefined) return []; const o: [number, number, number, number][] = [], end = (m: number) => m > 0 ? 1.05 : .3; let s = 0;
  for (const [a, b] of [...S, [E.L, E.L] as [number, number]]) { const e = Math.min(a, E.L); if (e - s > 4) o.push([s, e, s === 0 ? end(E.m0) : .02, e >= E.L ? end(E.m1) : .02]); s = Math.min(b, E.L); } return o;
}
/** Where the fins of a run stand: the first and last leave a narrow slot beside the tower. */
export function fins([a, b, p, q]: [number, number, number, number]) { const l = b - a - p - q, n = Math.max(1, Math.round((l - 2.9) / MOD)), slot = Math.max(.9, (l - n * MOD) / 2), w = (l - slot * 2) / n; return Array.from({ length: n + 1 }, (_, k) => a + p + slot + k * w); }

export function odeShell(E: Edge, i: number, g: Geo, T: Terrain, near: boolean, foot: number, hi: number) {
  const brick = (s0: number, s1: number, y0: number, y1: number, o = 0) => { if (s1 - s0 < .01 || y1 - y0 < .01) return; g.set(P('brick'), BRICK, s1 - s0, 3); const a = E.p(s0, o, 0), b = E.p(s1, o, 0), u = s0; g.quad([a[0], y0, a[2]], [b[0], y0, b[2]], [b[0], y1, b[2]], [a[0], y1, a[2]], [E.nx, 0, E.nz], [u, y0, u + s1 - s0, y0, u + s1 - s0, y1, u, y1]); };
  const cheek = (s: number, k: number, y0: number, y1: number, o0: number, o1: number, c: V3 = BRICK, m: typeof LAYERS[number] = 'brick') => { g.set(P(m), c, 1, 3); g.quad(E.p(s, o0, y0), E.p(s, o1, y0), E.p(s, o1, y1), E.p(s, o0, y1), E.d(k, 0, 0), [o0, y0, o1, y0, o1, y1, o0, y1]); };
  const glass = (s0: number, s1: number, y0: number, y1: number, o = -D) => { if (s1 - s0 < .05 || y1 - y0 < .05) return; g.set(GLASS, FRAME, s1 - s0, y1 - y0, 2); g.quad(E.p(s0, o, y0), E.p(s1, o, y0), E.p(s1, o, y1), E.p(s0, o, y1), E.d(0, 1, 0), [0, 0, s1 - s0, 0, s1 - s0, y1 - y0, 0, y1 - y0]); };
  /** A concrete bar along the wall: from s0 to s1, y0 to y1, faces at o0 (back) and o1 (front). */
  const bar = (s0: number, s1: number, y0: number, y1: number, o0: number, o1: number, c: V3 = CONC, under = true) => { g.set(P('concrete'), c); face(g, E.p(s0, o1, y0), E.p(s1, o1, y0), E.p(s1, o1, y1), E.p(s0, o1, y1), E.d(0, 1, 0)); face(g, E.p(s0, o0, y1), E.p(s1, o0, y1), E.p(s1, o1, y1), E.p(s0, o1, y1), [0, 1, 0]); if (under) face(g, E.p(s0, o0, y0), E.p(s1, o0, y0), E.p(s1, o1, y0), E.p(s0, o1, y0), [0, -1, 0]); };
  const R = runs(E, i); let at = 0;
  for (const r of R) {
    const [a, b, p, q] = r, door = i === DOORWALL, L = a + p, Q = b - q; brick(at, L, foot, LIP); at = Q; cheek(L, 1, foot, LIP, -D, 0); cheek(Q, -1, foot, LIP, -D, 0);
    const F = fins(r), w = .42, top = LIP + .02; for (const s of F) { g.set(P('brick'), FIN, 1, 3); frust(g, E, s, w, D + .02, foot, top, w, D + .02, false, -D); }
    const cuts = [L, ...F.flatMap(s => [s - w / 2, s + w / 2]), Q], ground = Math.min(T.at(...xz(E.p(a, .6, 0))), T.at(...xz(E.p((a + b) / 2, .6, 0))), T.at(...xz(E.p(b, .6, 0))));
    const storeys = BANDS.map(([, y], k) => [y, k < 2 ? BANDS[k + 1][0] : LIP] as [number, number]); if (ground < BANDS[0][0] - 1) storeys.unshift([ground - .4, BANDS[0][0]]);
    for (const [k, [y0, y1]] of storeys.entries()) {
      const low = storeys.length === 4 && k === 0, open = door && k === 0, band = BANDS[k - (storeys.length === 4 ? 1 : 0)];
      for (let c = 0; c < cuts.length; c += 2) {
        const s0 = cuts[c], s1 = cuts[c + 1], slot = c === 0 || c === cuts.length - 2, W = s1 - s0, m = (s0 + s1) / 2; if (W < .05) continue;
        if (band && !low && !open) { bar(s0, s1, band[0], band[1], -D - .02, -.1); if (near && !slot) { g.set(P('concrete'), tone(CONC, .9)); sweep(g, E, band[1] - .1, [[-.1, 0], [-.06, .02], [-.06, .1], [-.12, .12]], s0, s1, false); } }
        if (open) { if (slot) { brick(s0, s1, foot, y1 + .02, -D); } continue; }
        const head = y1 - .78; g.set(P('concrete'), SOFF); face(g, E.p(s0, -D, head), E.p(s1, -D, head), E.p(s1, -.1, y1 + .01), E.p(s0, -.1, y1 + .01), E.d(0, .6, -.8)); // the underside slopes down to the head of the window
        if (low) { glass(s0, s1, y0, head); if (near) { g.set(P('metal'), DARK); if (!slot) frust(g, E, m, .09, .08, y0, head, .09, .08, false, -D); bar(s0, s1, head - .95, head - .83, -D, -D + .1, DARK); } brick(s0, s1, foot, y0 + .75, -D + .04); continue; }
        if (slot) { glass(s0, s1, y0, head); if (near) { g.set(P('metal'), DARK); bar(s0, s1, y0 + 1.5, y0 + 1.57, -D, -D + .06, DARK); } continue; }
        const st = head - (y1 - y0 > 4.5 ? .95 : .78); glass(s0, s1, st, head);
        if (door) { // the glazed front: two square panes between concrete posts
          bar(s0, s1, st - .14, st, -D, -.34, CONC); const h = st - .14; glass(s0, s1, y0, h, -D + .02); for (const x of [s0 + .1, m, s1 - .1]) { g.set(P('concrete'), CONC); frust(g, E, x, x === m ? .2 : .16, .5, y0, h, x === m ? .2 : .16, .5, false, -D); } if (near) { bar(s0, s1, y0, y0 + .08, -D, -.4, CONC, false); g.set(P('metal'), DARK); for (const x of [m - W * .25, m + W * .25]) frust(g, E, x, .04, .05, y0, h, .04, .05, false, -D + .02); } continue;
        }
        const sl = .27, pz = -.42; glass(s0, s0 + sl + .05, y0, st); glass(s1 - sl - .05, s1, y0, st); // brick infill with a slit of glass down each side
        brick(s0 + sl, s1 - sl, y0 - .02, st - .1, pz); cheek(s0 + sl, -1, y0, st - .1, -D, pz); cheek(s1 - sl, 1, y0, st - .1, -D, pz); bar(s0 + sl - .03, s1 - sl + .03, st - .1, st, -D, pz + .05, CONC); if (near) for (const [x, k2] of [[s0 + sl - .03, -1], [s1 - sl + .03, 1]] as const) cheek(x, k2, st - .1, st, -D, pz + .05, CONC, 'concrete');
      }
    }
    if (door) { const [y0, y1] = BANDS[1]; bar(L, Q, y0, y1, -D, -.1); }
  }
  brick(at, E.L, foot, LIP);
  // the concrete roof edge: a short upright, then a slope back to the roof
  g.set(P('concrete'), CAP); sweep(g, E, LIP, [[-.12, 0], [.05, 0], [.05, .5], [-.62, hi - LIP], [-1, hi - LIP]]);
  if (near) { g.set(P('concrete'), tone(CAP, .82)); sweep(g, E, LIP + .47, [[.05, 0], [.075, .015], [.075, .05], [.04, .07]]); }
}
const xz = (p: V3): [number, number] => [p[0], p[2]];

/** What stands behind the fins of the entrance: floor, side walls and ceiling of the porch, and a glass front. The doors in it are a mesh of their own, taken away once the rooms are ready. */
export function porch(E: Edge, T: Terrain, g: Geo, shut: Geo, col: Col) {
  const r = runs(E, DOORWALL)[0], F = fins(r), [a, b] = [r[0] + r[2], r[1] - r[3]], y = T.at(...xz(E.p((a + b) / 2, .8, 0))) + .04, top = BANDS[1][0], m = (a + b) / 2, O = -PORCH, s0 = F[0] - .21, s1 = F[F.length - 1] + .21;
  g.set(P('brick'), [150, 92, 74]); face(g, E.p(a, O - .1, y), E.p(b, O - .1, y), E.p(b, .05, y), E.p(a, .05, y), [0, 1, 0]); g.set(P('concrete'), [92, 86, 78]); face(g, E.p(a, O - .1, top), E.p(b, O - .1, top), E.p(b, -.1, top), E.p(a, -.1, top), [0, -1, 0]);
  g.set(P('brick'), BRICK, 1, 3); for (const [s, k] of [[s0, 1], [s1, -1]] as const) { face(g, E.p(s, O - .1, y - 1), E.p(s, -D, y - 1), E.p(s, -D, top), E.p(s, O - .1, top), E.d(k, 0, 0)); const p = E.p(s, O, 0), q = E.p(s, -D, 0); col.wall(p[0], p[2], q[0], q[2], y - 1, top); }
  g.set(P('plaster'), [255, 244, 220], 1, 3, 0, 1, 1); for (let k = 0; k + 1 < F.length; k++) for (const o of [-2.2, -4.6]) { const q = E.p((F[k] + F[k + 1]) / 2, o, 0); g.box(q[0], top - .03, q[2], .24, .04, .24, E.ux, E.uz, true); }
  for (const s of F) { const q = E.p(s, -D / 2, 0); col.box(q[0], y - 1, q[2], .42, 6, D, E.ux, E.uz); }
  // the glass front, with openings for the two pairs of doors
  const D0 = DOORAT.map(d => [d - DOORW / 2, d + DOORW / 2]).sort((p, q) => p[0] - q[0]), cuts = [s0, ...D0.flat(), s1], HD = 2.4;
  const pane = (q: Geo, u0: number, u1: number, v0: number, v1: number, kd: number) => { q.set(GLASS, FRAME, u1 - u0, v1 - v0, kd); q.quad(E.p(u0, O, v0), E.p(u1, O, v0), E.p(u1, O, v1), E.p(u0, O, v1), E.d(0, 1, 0), [0, 0, u1 - u0, 0, u1 - u0, v1 - v0, 0, v1 - v0]); };
  g.set(P('metal'), DARK); for (let k = 0; k + 1 < cuts.length; k++) { const door = k % 2 === 1, y0 = door ? y + HD + .06 : y; face(g, E.p(cuts[k], O - .03, y0), E.p(cuts[k + 1], O - .03, y0), E.p(cuts[k + 1], O - .03, top), E.p(cuts[k], O - .03, top), E.d(0, 1, 0)); }
  for (let k = 0; k + 1 < cuts.length; k++) { const door = k % 2 === 1, W = cuts[k + 1] - cuts[k], n = Math.max(1, Math.round(W / 1.45)), w = W / n; for (let i = 0; i < n; i++) { const x = cuts[k] + i * w; pane(g, x + .03, x + w - .03, y + HD + .08, top, 2); if (!door) pane(g, x + .03, x + w - .03, y + .06, y + HD, 2); } if (door) { shut.set(P('metal'), DARK); face(shut, E.p(cuts[k], O - .03, y), E.p(cuts[k + 1], O - .03, y), E.p(cuts[k + 1], O - .03, y + HD + .1), E.p(cuts[k], O - .03, y + HD + .1), E.d(0, 1, 0)); for (let i = 0; i < 2; i++) pane(shut, cuts[k] + i * W / 2 + .02, cuts[k] + (i + 1) * W / 2 - .02, y + .02, y + HD, 1); } else { const p = E.p(cuts[k], O, 0), q = E.p(cuts[k + 1], O, 0); col.wall(p[0], p[2], q[0], q[2], y - 1, top); } }
  { const p = E.p(s0, .05, 0), q = E.p(s1, .05, 0), p1 = E.p(s0, O, 0), q1 = E.p(s1, O, 0); col.quad([p[0], y, p[2]], [q[0], y, q[2]], [q1[0], y, q1[2]], [p1[0], y, p1[2]]); col.quad([p[0], top, p[2]], [q[0], top, q[2]], [q1[0], top, q1[2]], [p1[0], top, p1[2]]); for (const s of [[a, s0], [s1, b]]) { const u = E.p(s[0], -D, 0), v = E.p(s[1], -D, 0); col.wall(u[0], u[2], v[0], v[2], y - 1, top); } }
  return { y, m, s0, s1 };
}

/** Wall 14 as surveyed, for whoever needs the entrance without the whole footprint. */
export const doorEdge = () => new Edge(-330.25, 188.3, -330.13, 165.55, 1, .0053, 1, -1);
/** The part of the entrance wall that stands open: [from, to, underside of the storey above]. */
export const gap = (E: Edge) => { const F = fins(runs(E, DOORWALL)[0]); return [F[0] - .21, F[F.length - 1] + .21, BANDS[1][0]] as const; };
