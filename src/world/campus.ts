/** Exteriors of the north campus buildings, set from photographs and the university's published design drawings.
 *  Corner and edge numbers index the footprint in public/data/c: edge n runs from corner n to corner n + 1. */
import type { BData, ChunkData, Terrain } from './types';
import { levels, pts, areaOf } from './types';
import { type Geo, type Col, rgb, type V3 } from './geo';
import { PLAIN, SID, layer } from './spec';
import { FAC } from './facades';

interface Look { s?: string; c?: string; rc?: string; /** Flat roof where the survey guessed a pitched one. */ flat?: 1;
  /** Other styles for single walls: [edges, style, colour]. */ side?: [number[], string, string][];
  /** Glazed corner bays hung off the upper floors: [corner, metres back along the previous wall, metres along the next]. */ lantern?: [number, number, number][];
  /** Turrets with pointed roofs, each named by the corners around it. */ turret?: number[][]; /** Front gable between the turrets, on this edge. */ front?: [number, number];
  /** Steep gables with stone copings along the walls, one for about this many metres. */ gables?: number; /** Brick chimney stacks on the gables. */ stacks?: 1;
  /** A tall block with traceried windows: corners, metres inward, metres above the eaves. */ tower?: [number, number, number, number]; }
export const CAMPUS: Record<number, Look> = {
  10: { s: 'oak', c: '#6b5148', rc: '#8c8f8c', lantern: [[4, 13, 9], [10, 9, 12], [20, 9, 8]] },
  3923: { s: 'slats', c: '#97846e', rc: '#9b9a94', lantern: [[8, 8, 8], [2, 7, 8]] },
  3924: { s: 'slats', c: '#97846e', rc: '#a69c8b', flat: 1, lantern: [[17, 8, 8], [12, 8, 9], [3, 9, 8]] },
  4244: { s: 'slats', c: '#97846e', rc: '#9c957e', lantern: [[3, 8, 8], [6, 8, 9], [24, 7, 7]] },
  2085: { s: 'brickmod', c: '#a4603f', flat: 1 },
  13: { s: 'pier', c: '#a8623f' },
  102: { s: 'roman', c: '#a9705c', rc: '#3b434b', turret: [[12, 13, 14, 15, 16], [20, 21, 22, 23, 24, 25]], front: [17, 20] },
  103: { s: 'roman', c: '#a9705c', rc: '#3f464c', turret: [[8, 9, 10, 11, 12], [17, 18, 19, 20, 21]], front: [13, 16] },
  17: { s: 'tudor', c: '#9c6f57', gables: 11, stacks: 1 }, 2063: { s: 'tudor', c: '#8f786a', gables: 17, tower: [31, 33, 13, 5] },
  4: { s: 'tudor', c: '#96785f', gables: 13 }, 5: { s: 'tudor', gables: 16 }, 242: { s: 'tudor', gables: 17 }, 15: { s: 'tudor', gables: 18 }, 212: { s: 'tudor', gables: 19 }, 3: { s: 'tudor', gables: 18 }, 14: { s: 'tudor', c: '#9a6248', gables: 22 },
  6: { s: 'tudor', gables: 17, side: [[[27, 26], 'finhall', '#a2613f']] },
  213: { side: [[[0, 1, 2, 5, 6, 7, 8, 9], 'brickmod', '#b0623a']] },
};
export function campusLooks(d: ChunkData) { for (const b of d.b ?? []) { const a = CAMPUS[b.i]; if (!a) continue; if (a.s) b.s = a.s; if (a.c) b.c = a.c; if (a.rc) b.rc = a.rc; if (a.flat && b.r.t !== 'f') { b.r = { t: 'f', u: [] } as BData['r']; b.e = Math.max(b.e, b.tp - 1.2); } } }
/** The style and colour of one wall of a building, where it differs from the rest. */
export const sideOf = (id: number, edge: number) => CAMPUS[id]?.side?.find(s => s[0].includes(edge));

const P = (l: Parameters<typeof layer>[0]) => PLAIN + layer(l), K = (c: V3, k: number): V3 => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)], STONE: V3 = [206, 196, 172], BLACK: V3 = [34, 36, 39];
export function extrasOf(b: BData, g: Geo, col: Col | null, T: Terrain, near: boolean) {
  const a = CAMPUS[b.i]; if (!a) return; const q = pts(b.p), n = q.length, sgn = areaOf(b.p) > 0 ? 1 : -1, { y0, fh, nf } = levels(b, T), top = b.g + b.e, c = rgb(b.c), rc = rgb(b.rc), foot = b.g - 1.6;
  const out = (p: number[], r: number[]) => { const L = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1; return [(r[1] - p[1]) / L * sgn, -(r[0] - p[0]) / L * sgn]; };
  const roofTop = b.r.t === 'f' ? Math.max(top, ...b.r.u.map(u => b.g + u.y1)) : top;
  for (const [i, la, lb] of a.lantern ?? []) {
    const C = q[i], A = q[(i + n - 1) % n], B = q[(i + 1) % n], nA = out(A, C), nB = out(C, B), dA = [-nA[1] * -sgn, nA[0] * -sgn], dB = [-nB[1] * sgn, nB[0] * sgn], o = .8, lo = y0 + fh, hi = Math.min(roofTop, top + 6) + .7, f = Math.max(1, Math.round((hi - lo) / fh)), h = (hi - lo - .5) / f;
    const p: [number, number][] = [[C[0] + dA[0] * la, C[1] + dA[1] * la], [C[0] + dA[0] * la + nA[0] * o, C[1] + dA[1] * la + nA[1] * o], [C[0] + nA[0] * o + nB[0] * o, C[1] + nA[1] * o + nB[1] * o], [C[0] + dB[0] * lb + nB[0] * o, C[1] + dB[1] * lb + nB[1] * o], [C[0] + dB[0] * lb, C[1] + dB[1] * lb]];
    for (let k = 0; k < 4; k++) {
      const [ax, az] = p[k], [bx, bz] = p[k + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, nx = uz * sgn, nz = -ux * sgn; g.set(SID.indexOf('lantern'), BLACK, L, h, .37 + k * .1, f); g.wall(ax, az, bx, bz, lo, hi, nx, nz, lo); col?.wall(ax, az, bx, bz, lo, hi);
      if (near && L > 3) { g.set(P('metal'), [42, 40, 39]); const m = Math.round(L / 1.55); for (let j = 0; j <= m; j++) { const t = j / m, x = ax + (bx - ax) * t, z = az + (bz - az) * t; g.box(x + nx * .16, lo - .1, z + nz * .16, .09, hi - lo + (j % 2 ? .25 : .7), .34, ux, uz); } for (let j = 0; j <= f; j++) g.box((ax + bx) / 2 + nx * .06, lo + j * h - .14, (az + bz) / 2 + nz * .06, L, .3, .16, ux, uz, true); }
    }
    const ring = p.flat(), s = [...ring, C[0] - nA[0] * .1 - nB[0] * .1, C[1] - nA[1] * .1 - nB[1] * .1]; g.set(P('metal'), [58, 60, 62]); g.flat(s, undefined, hi); col?.flat(s, undefined, hi); g.set(P('plaster'), [214, 210, 202]); g.flat(s, undefined, lo, -1); col?.flat(s, undefined, lo);
  }
  for (const t of a.turret ?? []) {
    const w = t.map(i => q[i]), p0 = w[0], p1 = w[w.length - 1], mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2; let r = 0; for (const v of w) r = Math.max(r, Math.hypot(v[0] - mx, v[1] - mz)); r = Math.max(r, 2.2) + .12; const hi = top + 2.1, N = 8, at = (k: number, R: number): [number, number] => [mx + Math.cos((k + .5) / N * Math.PI * 2) * R, mz + Math.sin((k + .5) / N * Math.PI * 2) * R];
    for (let k = 0; k < N; k++) {
      const A = at(k, r), B = at(k + 1, r), m = [(A[0] + B[0]) / 2 - mx, (A[1] + B[1]) / 2 - mz], l = Math.hypot(m[0], m[1]), L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      g.set(SID.indexOf('roman'), c, L, fh, .2, nf); g.wall(A[0], A[1], B[0], B[1], foot, top, m[0] / l, m[1] / l, y0); g.set(P('stone'), STONE); g.wall(A[0], A[1], B[0], B[1], top, top + .5, m[0] / l, m[1] / l); g.set(P('brick'), c); g.wall(A[0], A[1], B[0], B[1], top + .5, hi, m[0] / l, m[1] / l);
      const E = at(k, r + .45), F = at(k + 1, r + .45), sl = Math.hypot(6.2, r), ny = r / sl, nh = 6.2 / sl; g.set(P('shingle'), K(rc, .95)); g.tri([E[0], hi - .1, E[1]], [F[0], hi - .1, F[1]], [mx, hi + 6.2, mz], [m[0] / l * nh, ny, m[1] / l * nh], [0, 0, L, 0, L / 2, sl]); g.set(P('stone'), STONE); g.quad([E[0], hi - .45, E[1]], [F[0], hi - .45, F[1]], [F[0], hi - .08, F[1]], [E[0], hi - .08, E[1]], [m[0] / l, 0, m[1] / l], [0, 0, L, 0, L, .4, 0, .4]);
      col?.wall(A[0], A[1], B[0], B[1], foot, hi); col?.tri([E[0], hi, E[1]], [F[0], hi, F[1]], [mx, hi + 6.2, mz]);
    }
  }
  /** A steep gable standing on a wall: brick face, stone coping, slate behind it running back into the roof. */
  const gable = (ax: number, az: number, ux: number, uz: number, nx: number, nz: number, mid: number, w: number, rise: number, o: number, back: number, style: string, stack = false) => {
    const X = (s: number, d: number): [number, number] => [ax + ux * (mid + s) + nx * d, az + uz * (mid + s) + nz * d], h = w / 2, A = X(-h, o), B = X(h, o), A0 = X(-h, 0), B0 = X(h, 0), M = X(0, o), pk = top + rise;
    g.set(SID.indexOf(style), c, w, fh, .3, nf); g.wall(A[0], A[1], B[0], B[1], foot, top, nx, nz, y0); g.set(P('brick'), c); g.wall(A0[0], A0[1], A[0], A[1], foot, top, -ux, -uz, y0); g.wall(B[0], B[1], B0[0], B0[1], foot, top, ux, uz, y0);
    g.tri([A[0], top, A[1]], [B[0], top, B[1]], [M[0], pk, M[1]], [nx, 0, nz], [0, 0, w, 0, h, rise]);
    const Ab = X(-h, -back), Bb = X(h, -back), Mb = X(0, -back), sl = Math.hypot(h, rise), k = rise / sl, y = h / sl; g.set(P('shingle'), K(rc, .85));
    g.quad([A[0], top, A[1]], [Ab[0], top, Ab[1]], [Mb[0], pk, Mb[1]], [M[0], pk, M[1]], [-ux * k, y, -uz * k], [0, 0, back, 0, back, sl, 0, sl]); g.quad([B[0], top, B[1]], [Bb[0], top, Bb[1]], [Mb[0], pk, Mb[1]], [M[0], pk, M[1]], [ux * k, y, uz * k], [0, 0, back, 0, back, sl, 0, sl]); g.set(P('brick'), c); g.tri([Ab[0], top, Ab[1]], [Bb[0], top, Bb[1]], [Mb[0], pk, Mb[1]], [-nx, 0, -nz], [0, 0, w, 0, h, rise]);
    if (col) { col.wall(A0[0], A0[1], A[0], A[1], foot, top); col.wall(A[0], A[1], B[0], B[1], foot, top); col.wall(B[0], B[1], B0[0], B0[1], foot, top); col.quad([A[0], top, A[1]], [Ab[0], top, Ab[1]], [Mb[0], pk, Mb[1]], [M[0], pk, M[1]]); col.quad([B[0], top, B[1]], [Bb[0], top, Bb[1]], [Mb[0], pk, Mb[1]], [M[0], pk, M[1]]); }
    g.set(P('stone'), STONE); const f = X(-h - .1, o + .02), e = X(h + .1, o + .02), pT = X(0, o + .02); g.beam([f[0], top - .05, f[1]], [pT[0], pk + .12, pT[1]], .32); g.beam([e[0], top - .05, e[1]], [pT[0], pk + .12, pT[1]], .32);
    if (near) { const ww = Math.min(1.7, w * .3), wc = X(0, o + .03), wy = top + rise * .16, wh = Math.min(1.7, rise * .42); g.box(wc[0], wy - .18, wc[1], ww + .4, wh + .36, .1, ux, uz); g.set(90, [60, 64, 66], ww, wh, 2); const d = X(0, o + .1), l = [d[0] - ux * ww / 2, d[1] - uz * ww / 2], r = [d[0] + ux * ww / 2, d[1] + uz * ww / 2]; g.wall(l[0], l[1], r[0], r[1], wy, wy + wh, nx, nz, wy); g.set(P('stone'), STONE); g.box(d[0], wy, d[1], .1, wh, .1, ux, uz); }
    if (stack) { const s = X(h * .5, -1.6); g.set(P('brick'), c); g.box(s[0], top, s[1], 1.5, rise + 3.4, .9, ux, uz); g.set(P('stone'), STONE); g.box(s[0], top + rise + 3.4, s[1], 1.75, .28, 1.1, ux, uz); g.set(P('brick'), K(c, .8)); for (const t of [-.42, .42]) g.box(s[0] + ux * t, top + rise + 3.68, s[1] + uz * t, .42, .8, .42, ux, uz); col?.box(s[0], top, s[1], 1.5, rise + 4, .9, ux, uz); }
  };
  if (a.gables && !FAC[b.i]) for (let i = 0; i < n; i++) {
    if (sideOf(b.i, i)) continue; const A = q[i], B = q[(i + 1) % n], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 9) continue; const ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, [nx, nz] = out(A, B), m = Math.max(1, Math.round(L / a.gables)), big = L < a.gables * 1.4 && L < 18, w = big ? Math.min(L - .5, 12) : 5.2;
    for (let k = 0; k < m; k++) gable(A[0], A[1], ux, uz, nx, nz, L * (k + .5) / m, w, big ? w * .56 : 3.7, .45, big ? w * .5 : 4.5, b.s, !!a.stacks && (i + k) % 3 === 0);
  }
  if (a.front) {
    const t = a.turret!, o1 = q[t[0][t[0].length - 1]], o2 = q[t[1][0]], L = Math.hypot(o2[0] - o1[0], o2[1] - o1[1]), ux = (o2[0] - o1[0]) / L, uz = (o2[1] - o1[1]) / L, [nx, nz] = out(o1, o2); gable(o1[0], o1[1], ux, uz, nx, nz, L / 2, L - .3, L * .5, .25, 7, 'roman');
    // the stone porch: the survey counts it as part of the building, so columns and a cornice are laid over its walls
    const p = [q[a.front[0]], q[a.front[0] + 1], q[a.front[0] + 2], q[a.front[1]]], W = Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]), cx = (p[1][0] + p[2][0]) / 2, cz = (p[1][1] + p[2][1]) / 2, py = y0 + 4.3; g.set(P('stone'), STONE); g.box(cx - nx * .9, py, cz - nz * .9, W + .9, .9, 3, ux, uz, true); g.box(cx - nx * .9, py + .9, cz - nz * .9, W + 1.3, .25, 3.5, ux, uz, true);
    for (const s of [-.46, -.2, .2, .46]) { const x = cx + ux * W * s + nx * .25, z = cz + uz * W * s + nz * .25; g.box(x, y0 - 1, z, .42, 5.3, .42, ux, uz); g.box(x, y0 + 4, z, .62, .3, .62, ux, uz); g.box(x, y0 - .1, z, .62, .3, .62, ux, uz); col?.box(x, y0 - 1, z, .42, 5.3, .42, ux, uz); }
  }
  if (a.tower) {
    const [i, j, inn, up] = a.tower, A = q[i], B = q[j], [nx, nz] = out(A, B), o = .6, hi = top + up, w = [[A[0] + nx * o, A[1] + nz * o], [B[0] + nx * o, B[1] + nz * o], [B[0] - nx * inn, B[1] - nz * inn], [A[0] - nx * inn, A[1] - nz * inn]];
    for (let k = 0; k < 4; k++) { const p = w[k], r = w[(k + 1) % 4], l = Math.hypot(r[0] - p[0], r[1] - p[1]), vx = (r[0] - p[0]) / l, vz = (r[1] - p[1]) / l, m = out(p, r); g.set(SID.indexOf('hall'), c, l, hi - y0 - 1, .4, 1); g.wall(p[0], p[1], r[0], r[1], foot, hi, m[0], m[1], y0); col?.wall(p[0], p[1], r[0], r[1], foot, hi);
      g.set(P('stone'), STONE); for (const y of [y0 + 4.4, hi - 2.2, hi]) g.box((p[0] + r[0]) / 2 + m[0] * .1, y, (p[1] + r[1]) / 2 + m[1] * .1, l + .3, .3, .3, vx, vz, true); g.set(P('brick'), c); g.box(p[0], foot, p[1], 1.5, hi - foot + .9, 1.5, vx, vz); g.set(P('stone'), STONE); g.box(p[0], hi + .9, p[1], 1.7, .3, 1.7, vx, vz); g.box(p[0], hi + 1.2, p[1], .7, .8, .7, vx, vz); }
    g.set(P('gravelroof'), [150, 148, 142]); g.flat(w.flat(), undefined, hi - .2); col?.flat(w.flat(), undefined, hi);
  }
}
