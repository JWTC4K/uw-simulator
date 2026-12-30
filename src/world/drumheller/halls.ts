/** The halls round Drumheller Fountain, set by eye from photographs: what facades.ts cannot say in a line, such as twin gables, copper stacks, a glass corner tower and an arcade.
 *  Edge numbers index the footprints in public/data/c. */
import type { BData, ChunkData, Terrain } from '../types';
import { levels, pts, areaOf } from '../types';
import { type Geo, type Col, type V3, rgb } from '../geo';
import { GLASS, PLAIN, SID, layer } from '../spec';
import { Edge, type Mat, battlements, buttress, face, frust, mould, oriel, pinnacle, portal, tone } from '../parts';

const P = (l: Mat) => PLAIN + layer(l), ST: V3 = [211, 204, 193], MARY = 4354, JOHNSON = 4355, ECE = 7, CHEM = 22;
/** The electrical engineering building carries two slate ridges side by side over its long wing and a wider one over the east wing. Rows are centre, length, depth, heading, ridge height, hipped. */
const A8 = 2.7026, U8 = [Math.cos(A8), Math.sin(A8)], IN8 = [-U8[1] * -1, U8[0] * -1], strip = (s0: number, s1: number, d: number): number[] => [-58.6 + U8[0] * (s0 + s1) / 2 + IN8[0] * d, 468.5 + U8[1] * (s0 + s1) / 2 + IN8[1] * d, s1 - s0, 14.5, A8, 31.6, 1];
export function hallLooks(d: ChunkData) { for (const b of d.b ?? []) if (b.i === ECE) b.r = { t: 'g', r: [strip(-3, 47.5, 7.25), strip(-3, 40, 21.75), [-24.4, 488, 58, 23, Math.atan2(-.331, -.944), 31.6, 0]] } as unknown as BData['r']; }

/** A flush brick gable: wall from the ground up, peak, stone coping, and slate running back to meet the main roof. */
function gable(g: Geo, col: Col | null, E: Edge, s: number, w: number, o: number, foot: number, y0: number, top: number, rise: number, back: number, style: string, fh: number, nf: number, c: V3, slate: V3, steps: boolean) {
  const q = (t: number, out: number, y: number) => E.p(s + t, out, y), h = w / 2, A = q(-h, o, 0), B = q(h, o, 0), C = q(0, o, top + rise), t0 = q(-h, o, top), t1 = q(h, o, top); g.set(SID.indexOf(style), c, w, fh, .3, nf, 0); g.wall(A[0], A[2], B[0], B[2], foot, top, E.nx, E.nz, Math.max(foot, y0)); col?.wall(A[0], A[2], B[0], B[2], foot, top);
  g.set(P('brick'), c); for (const e of [-1, 1]) face(g, q(e * h, -.6, foot), q(e * h, o, foot), q(e * h, o, top), q(e * h, -.6, top), E.d(e, 0, 0)); g.tri(t0, t1, C, E.d(0, 1, 0), [0, 0, w, 0, h, rise]);
  g.set(P('shingle'), slate); for (const [e, a] of [[-1, t0], [1, t1]] as const) { const b = q(e * h, -back, top), m = q(0, -back, top + rise); face(g, a, b, m, C, E.d(e, 0, h / rise)); col?.quad(a, b, m, C); }
  g.set(P('stone'), ST); const n = 9; for (const e of [-1, 1]) if (steps) for (let k = 0; k < n; k++) { const a = h * (1 - k / n), y = top + rise * k / n; frust(g, E, s + e * (a - h / n / 2), h / n + .12, .62, y + rise / n * .55, y + rise / n + .34, h / n + .12, .62, true, o - .42); } else { const a = q(e * h, o + .04, top + .1), b = q(0, o + .04, top + rise + .12); g.beam(a, b, .34); }
  const u = E.p(s, o - .1, 0); pinnacle(g, u[0], u[2], top + rise + (steps ? .3 : 0), .2, 1.7, E.ux, E.uz);
}
/** A battlemented block that rises out of the building over its entrance. */
function keep(g: Geo, col: Col | null, E: Edge, s: number, w: number, dep: number, foot: number, y0: number, hi: number, fh: number, c: V3, near: boolean) {
  const o = .3, q = [E.p(s - w / 2, o, 0), E.p(s + w / 2, o, 0), E.p(s + w / 2, o - dep, 0), E.p(s - w / 2, o - dep, 0)], n = [[E.nx, E.nz], [E.ux, E.uz], [-E.nx, -E.nz], [-E.ux, -E.uz]], nf = Math.max(1, Math.round((hi - y0 - 1) / fh));
  for (let k = 0; k < 4; k++) { const a = q[k], b = q[(k + 1) % 4], S = new Edge(a[0], a[2], b[0], b[2], n[k][0], n[k][1], 1, 1); g.set(SID.indexOf('cg'), c, S.L, (hi - y0) / nf, .4, nf, 0); g.wall(a[0], a[2], b[0], b[2], foot, hi, S.nx, S.nz, y0); col?.wall(a[0], a[2], b[0], b[2], foot, hi); g.set(P('stone'), ST); mould(g, S, hi - .45, 'drip', 1); mould(g, S, hi - fh - .5, 'string', 1); if (near) { battlements(g, S, hi + .1, 'brick', c, ST, 1.8, .95); for (const e of [.5, S.L - .5]) buttress(g, S, e, 1, .5, foot, hi - .2, 'brick', c, ST, 'cap', .4); } }
  const r = q.flatMap(v => [v[0], v[2]]); g.set(P('gravelroof'), [120, 122, 118]); g.flat(r, undefined, hi - .1); col?.flat(r, undefined, hi - .1);
}
/** A round copper flue with collars and a louvred head. */
function stack(g: Geo, col: Col | null, x: number, z: number, y: number, r: number, h: number) {
  const n = 18, V: [number, number, V3][] = [[r * 1.25, 0, [96, 128, 114]], [r * 1.25, .5, [96, 128, 114]], [r, .7, [104, 142, 126]], [r, h * .58, [104, 142, 126]], [r * 1.18, h * .6, [84, 116, 104]], [r * 1.18, h * .66, [84, 116, 104]], [r * .94, h * .67, [58, 74, 68]], [r * .94, h * .84, [58, 74, 68]], [r * 1.3, h * .85, [104, 142, 126]], [r * 1.22, h * .92, [104, 142, 126]], [.05, h, [112, 150, 134]]];
  for (let j = 0; j + 1 < V.length; j++) { const [r0, y0, c] = V[j], [r1, y1] = V[j + 1]; g.set(P('metal'), c); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, p = (u: number, R: number, yy: number): V3 => [x + Math.cos(u) * R, y + yy, z + Math.sin(u) * R], m = (a + b) / 2, up = r0 > r1 ? 1 : r0 < r1 ? -1 : 0; face(g, p(a, r0, y0), p(b, r0, y0), p(b, r1, y1), p(a, r1, y1), [Math.cos(m), up, Math.sin(m)]); } }
  col?.box(x, y, z, r * 1.8, h, r * 1.8);
}
export function hallExtras(b: BData, g: Geo, col: Col | null, T: Terrain, near: boolean) {
  if (b.i !== MARY && b.i !== JOHNSON && b.i !== ECE && b.i !== CHEM) return; const q = pts(b.p), sgn = areaOf(b.p) > 0 ? 1 : -1, { y0, fh, nf } = levels(b, T), top = b.g + b.e, foot = b.g - 1.6, c = rgb(b.c), rc = rgb(b.rc), slate = tone(rc, .8);
  const chord = (i: number, j: number) => { const [ax, az] = q[i], [bx, bz] = q[j], L = Math.hypot(bx - ax, bz - az); return new Edge(ax, az, bx, bz, (bz - az) / L * sgn, -(bx - ax) / L * sgn); }, ground = (E: Edge, s: number) => { const p = E.p(s, 1.4, 0); return T.at(p[0], p[2]) + .08; };
  if (b.i === ECE) {
    let hiG = -99; for (const o of b.ov?.o ?? []) for (const [x, z] of pts(o.p)) hiG = Math.max(hiG, T.at(x, z)); const under = Math.max(y0 + fh - .3, hiG + 2.9);
    const E = chord(11, 20), teal: V3 = [150, 84, 58], w = E.L / 2; for (const k of [0, 1]) { const s = w * (k + .5); gable(g, col, E, s, w - .15, .14, under, y0, top, 9.7, 12, 'brickblank', fh, nf, c, slate, true); oriel(g, E, s, 5.4, 1.75, y0 + fh * 1.05, top + 2.6, fh, 'tealori', teal, [196, 182, 156], near, 'flat');
      if (near) { g.set(P('stone'), [207, 192, 164]); mould(g, new Edge(...(E.p(s - w / 2 + .1, .14, 0).filter((_, i) => i !== 1) as [number, number]), ...(E.p(s + w / 2 - .1, .14, 0).filter((_, i) => i !== 1) as [number, number]), E.nx, E.nz), y0 + fh - .1, 'drip', 1); for (const e of [-1, 1]) for (let f = 1; f < nf; f++) { const x = s + e * w * .33, y = y0 + f * fh + 1; g.set(P('stone'), [207, 192, 164]); frust(g, E, x, 1.7, .08, y - .15, y + 2.1, 1.7, .08, true, .14); g.set(GLASS, [44, 62, 62], 1.4, 1.9, 2); g.quad(E.p(x - .7, .25, y), E.p(x + .7, .25, y), E.p(x + .7, .25, y + 1.9), E.p(x - .7, .25, y + 1.9), E.d(0, 1, 0), [0, 0, 1, 0, 1, 1, 0, 1]); } } }
    g.set(P('brick'), c); for (const s of [.7, w * .5 - 2.6, w * .5 + 2.6, w, w * 1.5 - 2.6, w * 1.5 + 2.6, E.L - .7]) { const v = E.p(s, -.55, 0); g.box(v[0], foot, v[2], 1.25, under - foot + .05, 1.3, E.ux, E.uz); col?.box(v[0], foot, v[2], 1.25, under - foot, 1.3, E.ux, E.uz); }
    // stair tower where the two wings meet
    const S = chord(6, 7), m = S.L / 2, hi = top + 5.2, o = .25, r = [S.p(m - 3.4, o, 0), S.p(m + 3.4, o, 0), S.p(m + 3.4, o - 6.8, 0), S.p(m - 3.4, o - 6.8, 0)], N = [[S.nx, S.nz], [S.ux, S.uz], [-S.nx, -S.nz], [-S.ux, -S.uz]]; for (let k = 0; k < 4; k++) { const a = r[k], e = r[(k + 1) % 4], W = new Edge(a[0], a[2], e[0], e[2], N[k][0], N[k][1], 1, 1); g.set(P('brick'), c); g.wall(a[0], a[2], e[0], e[2], foot, hi, W.nx, W.nz); col?.wall(a[0], a[2], e[0], e[2], foot, hi); g.set(P('stone'), [207, 192, 164]); mould(g, W, hi - .5, 'cornice', .8); const A = W.p(-.5, .5, hi + .2), B = W.p(W.L + .5, .5, hi + .2), C = S.p(m, o - 3.4, hi + 5); g.set(P('shingle'), slate); face(g, A, B, C, C, W.d(0, 1, .8)); }
  } else if (b.i === CHEM) {
    // the glass tower at the corner nearest the fountain has a hipped metal roof with a wide eave
    const R = [q[20], q[21], q[22], [q[20][0] + q[22][0] - q[21][0], q[20][1] + q[22][1] - q[21][1]]], cx = (R[0][0] + R[2][0]) / 2, cz = (R[0][1] + R[2][1]) / 2, y = top + .95, at = (i: number, k: number, yy: number): V3 => [cx + (R[i % 4][0] - cx) * k, yy, cz + (R[i % 4][1] - cz) * k], H = 6.4, M: V3 = [66, 84, 78];
    g.set(P('metal'), M); for (let i = 0; i < 4; i++) { const A = at(i, 1.1, y), B = at(i + 1, 1.1, y), C = at(i + 1, .16, y + H), D = at(i, .16, y + H), n: V3 = [(A[0] + B[0]) / 2 - cx, 6, (A[2] + B[2]) / 2 - cz]; g.set(P('metal'), M); face(g, A, B, C, D, n); col?.quad(A, B, C, D); face(g, at(i, 1.1, y - .35), at(i + 1, 1.1, y - .35), B, A, [n[0], 0, n[2]]); face(g, at(i, 1.1, y - .35), at(i + 1, 1.1, y - .35), at(i + 1, .97, y - .35), at(i, .97, y - .35), [0, -1, 0]); if (near) { g.set(P('metal'), tone(M, 1.18)); for (let k = 1; k < 14; k++) { const t = k / 14, l = (a: V3, e: V3): V3 => [a[0] + (e[0] - a[0]) * t, a[1] + .04, a[2] + (e[2] - a[2]) * t]; g.beam(l(A, B), l(D, C), .07); } g.beam(A, D, .16); } }
    g.set(P('metal'), M); g.flat([0, 1, 2, 3].flatMap(i => { const v = at(i, .16, 0); return [v[0], v[2]]; }), undefined, y + H);
    // plant room with the fume hood stacks
    const px = -201.5, pz = 560, u = [.95, .3]; g.set(P('brick'), c); g.box(px, top - .1, pz, 9, 5.4, 15, u[0], u[1]); col?.box(px, top - .1, pz, 9, 5.4, 15, u[0], u[1]); g.set(P('stone'), ST); g.box(px, top + 5.3, pz, 9.4, .35, 15.4, u[0], u[1], true); for (const e of [-1, 1]) stack(g, col, px - u[1] * e * 3.6, pz + u[0] * e * 3.6, top + 5.6, 1.45, 7.6);
  } else if (b.i === JOHNSON) {
    const E = chord(19, 20), hi = top + 6.2; keep(g, col, E, E.L / 2, 11.6, 9.5, foot, y0, hi, fh, c, near); const F = new Edge(...(E.p(-3, .3, 0).filter((_, i) => i !== 1) as [number, number]), ...(E.p(E.L + 3, .3, 0).filter((_, i) => i !== 1) as [number, number]), E.nx, E.nz); portal(g, col, F, F.L / 2, ground(E, E.L / 2), { w: 3.4, h: 6.2, kind: 'gothic', stone: ST, wood: [150, 92, 44], proud: 1.1, jamb: 1.5, top: 'crenel' }, foot, near); oriel(g, F, F.L / 2, 4.4, 1.1, y0 + fh * 2.1, y0 + fh * 3.7, fh, 'cgstone', ST, ST, near);
  } else {
    // the arcade between the two south wings, three arches under pinnacles
    const E = chord(12, 13), s = E.L / 2, y = ground(E, s), w = 4, jb = .55, W = w + jb * 2; for (const k of [-1, 0, 1]) portal(g, col, E, s + k * (W + .02), y, { w, h: 4.9, kind: 'tudor', stone: ST, wood: [92, 60, 38], proud: 2.1, jamb: jb, top: 'flat' }, foot, near);
    if (near) { g.set(P('stone'), ST); for (let k = 0; k <= 3; k++) { const t = s + (k - 1.5) * (W + .02), v = E.p(t, 1.75, 0); g.set(P('stone'), ST); frust(g, E, t, .85, .5, foot, y + 5.7, .7, .3, true, 2.08); pinnacle(g, v[0], v[2], y + 5.5, .42, 3.2, E.ux, E.uz); } }
    const L = chord(2, 9); gable(g, col, L, L.L / 2 - .4, L.L - 1.2, 1.3, foot, y0, top, 7, 9, 'cg', fh, nf, c, slate, false);
  }
}
