/** Mesh builder for the library interior. Everything is made of swept mouldings, turned shafts, pierced plates and chamfered boards; one vertex format feeds one shader (shade.ts) and the light bake (tools/bake_library.mjs). */
import { Matrix4, ShapeUtils, Vector2, Vector3 } from 'three';

export type V3 = [number, number, number];
export type P2 = [number, number];
/** Texture layers drawn in paint.ts, in order. */
export const TEX = ['ashlar', 'stone', 'plaster', 'oak', 'flag', 'travertine', 'carpet', 'vinyl', 'coffer', 'web', 'books', 'frieze', 'metal', 'lantern', 'tile', 'sign', 'art', 'stud', 'globe', 'wave', 'plank', 'perf', 'brick', 'slat', 'maple', 'rubber', 'mosaic', 'rock', 'net', 'corr', 'tact', 'strata', 'slate', 'lime', 'mark', 'step'] as const;
export type Tex = typeof TEX[number];
/** What a surface gives off: nothing, daylight through glass, or lamp light. */
export const DAY = 1, LAMP = 2, GLOW = 3;
export interface Raw { pos: Float32Array; nor: Int8Array; uv: Float32Array; mat: Uint8Array; col: Uint8Array; idx: Uint32Array }

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const mix3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const T = new Vector3();

/** A flat drawing board in space: a runs along u, b along v, c out along n. */
export class Board {
  n: V3; constructor(public o: V3, public u: V3, public v: V3 = [0, 1, 0]) { this.u = unit(u); this.v = unit(v); this.n = cross(this.u, this.v); }
  at(a: number, b: number, c = 0): V3 { return [0, 1, 2].map(i => this.o[i] + this.u[i] * a + this.v[i] * b + this.n[i] * c) as V3; }
}
/** Pointed arch, from the left springing over the top to the right, feet at y0. */
export function pointed(c: number, hw: number, y0: number, ys: number, rise: number, n = 7): P2[] {
  const xc = (hw * hw - rise * rise) / (2 * hw), R = hw - xc, e = Math.asin(Math.min(1, rise / R)), up: P2[] = []; for (let i = 0; i <= n; i++) { const a = e * i / n; up.push([xc + Math.cos(a) * R, ys + Math.sin(a) * R]); } up[n][0] = 0;
  const o: P2[] = [[c - hw, y0], ...up.map(([x, y]): P2 => [c - x, y]), ...up.slice(0, -1).reverse().map(([x, y]): P2 => [c + x, y]), [c + hw, y0]]; return o.filter((q, i) => !i || Math.hypot(q[0] - o[i - 1][0], q[1] - o[i - 1][1]) > 1e-4);
}
/** A foil: k lobes of radius r on a circle of radius d. */
export function foil(cx: number, cy: number, k: number, d: number, r: number, a0 = 0, n = 5): P2[] { const o: P2[] = [], w = Math.PI / k, h = Math.sqrt(Math.max(1e-6, r * r - (d * Math.sin(w)) ** 2)), e = Math.atan2(d * Math.sin(w), d * Math.cos(w) + h - d); for (let i = 0; i < k; i++) { const a = a0 + i * 2 * w; for (let j = 0; j < n; j++) { const b = a - e + 2 * e * j / n; o.push([cx + Math.cos(a) * d + Math.cos(b) * r, cy + Math.sin(a) * d + Math.sin(b) * r]); } } return o; }
export const rect = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x0, y1], [x1, y1], [x1, y0]];
/** Smooth curve through points. */
export function spline(p: V3[], n = 6): V3[] { const o: V3[] = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let j = 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t; o.push([0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)) as V3); } } o.push(p[p.length - 1]); return o; }
const rgb = (h: string): V3 => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

export class Mesh {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; mat: number[] = []; col: number[] = []; idx: number[] = [];
  private L = 0; private C: V3 = [255, 255, 255]; private R = 200; private S = 0; private K = 0; M: Matrix4 | null = null; private flip = false;
  /** Picks the material: texture layer, tint, roughness 0 to 1, metalness 0 to 1, and what it gives off. */
  ink(t: Tex, c = '#ffffff', rough = .8, metal = 0, glow = 0) { this.L = TEX.indexOf(t); this.C = rgb(c); this.R = Math.round(rough * 255); this.S = Math.round(metal * 255); this.K = glow; return this; }
  /** Runs f with everything it draws moved by a matrix. */
  put(m: Matrix4, f: () => void) { const o = this.M, fl = this.flip; this.M = o ? o.clone().multiply(m) : m; this.flip = this.M.determinant() < 0; f(); this.M = o; this.flip = fl; return this; }
  move(x: number, y: number, z: number, ry: number, f: () => void) { return this.put(new Matrix4().makeRotationY(ry).setPosition(x, y, z), f); }
  v(p: V3, n: V3, u: number, w: number) { let q = p, m = n; if (this.M) { T.set(...p).applyMatrix4(this.M); q = [T.x, T.y, T.z]; T.set(...n).transformDirection(this.M); m = [T.x, T.y, T.z]; } this.pos.push(q[0], q[1], q[2]); this.nor.push(m[0] * 127, m[1] * 127, m[2] * 127, 0); this.uv.push(u, w); this.mat.push(this.L, this.R, this.S, this.K); this.col.push(this.C[0], this.C[1], this.C[2], 255); return this.pos.length / 3 - 1; }
  i3(a: number, b: number, c: number) { if (this.flip) this.idx.push(a, c, b); else this.idx.push(a, b, c); }
  /** Four corners in order; seen from the side that hint points to, or from where they run counterclockwise. */
  quad(a: V3, b: V3, c: V3, d: V3, hint?: V3, uv?: number[]) { let n = unit(cross(sub(c, a), sub(d, b))); const bad = hint && dot(n, hint) < 0; if (bad) n = [-n[0], -n[1], -n[2]]; const w = Math.hypot(...sub(b, a)), h = Math.hypot(...sub(d, a)), q = uv ?? (this.L === 3 && h > w ? [0, 0, 0, w, h, w, h, 0] : [0, 0, w, 0, w, h, 0, h]), k = [this.v(a, n, q[0], q[1]), this.v(b, n, q[2], q[3]), this.v(c, n, q[4], q[5]), this.v(d, n, q[6], q[7])]; if (bad) { this.i3(k[0], k[2], k[1]); this.i3(k[0], k[3], k[2]); } else { this.i3(k[0], k[1], k[2]); this.i3(k[0], k[2], k[3]); } }
  tri(a: V3, b: V3, c: V3, hint?: V3, uv = [0, 0, .1, 0, .1, .1]) { let n = unit(cross(sub(b, a), sub(c, a))); const bad = hint && dot(n, hint) < 0; if (bad) n = [-n[0], -n[1], -n[2]]; const k = [this.v(a, n, uv[0], uv[1]), this.v(b, n, uv[2], uv[3]), this.v(c, n, uv[4], uv[5])]; if (bad) this.i3(k[0], k[2], k[1]); else this.i3(k[0], k[1], k[2]); }
  /** Smooth sheet through a grid of points; hint tells which side shows. uv defaults to lengths in metres. */
  sheet(g: V3[][], hint: V3 | ((p: V3) => V3), uv?: (i: number, j: number) => P2, close = false) {
    const R = g.length, C = g[0].length, at = (i: number, j: number) => g[Math.max(0, Math.min(R - 1, i))][close ? (j + C - 1) % (C - 1) : Math.max(0, Math.min(C - 1, j))], id: number[][] = []; const m = g[R >> 1][C >> 1], N = (i: number, j: number) => unit(cross(sub(at(i, j + 1), at(i, j - 1)), sub(at(i + 1, j), at(i - 1, j)))), h0 = typeof hint === 'function' ? hint(m) : hint, bad = dot(N(R >> 1, C >> 1), h0) < 0;
    let V = 0; for (let i = 0; i < R; i++) { let U = 0; if (i) V += Math.hypot(...sub(g[i][C >> 1], g[i - 1][C >> 1])); id.push(g[i].map((p, j) => { if (j) U += Math.hypot(...sub(p, g[i][j - 1])); let n = N(i, j); if (bad) n = [-n[0], -n[1], -n[2]]; const q = uv ? uv(i, j) : [U, V]; return this.v(p, n, q[0], q[1]); })); }
    for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < C; j++) { const a = id[i][j], b = id[i][j + 1], c = id[i + 1][j + 1], d = id[i + 1][j]; if (bad) { this.i3(a, c, b); this.i3(a, d, c); } else { this.i3(a, b, c); this.i3(a, c, d); } }
  }
  /** Moulding: carries a profile of (out, up) points along a path that lies in the plane with normal up. out points to the left of travel seen from the tip of up; s = -1 swaps it. Corners are mitred. */
  sweep(path: V3[], prof: P2[], up: V3 | ((i: number) => V3) = [0, 1, 0], s = 1, close = false) {
    const n = path.length, seg = (i: number) => unit(sub(path[(i + 1) % n], path[i % n])), fr: { b: V3; u: V3; k: number; t: V3 }[] = []; for (let i = 0; i < n; i++) { const U = typeof up === 'function' ? up(i) : up, t0 = i || close ? seg((i + n - 1) % n) : seg(0), t1 = i < n - 1 || close ? seg(i) : t0, b0 = unit(cross(U, t0)), b1 = unit(cross(U, t1)), b = unit(add(b0, b1)); fr.push({ b: [b[0] * s, b[1] * s, b[2] * s], u: U, k: 1 / Math.max(.4, dot(b, b1)), t: t1 }); }
    let w = 0; for (let j = 0; j + 1 < prof.length; j++) {
      const [a, b] = [prof[j], prof[j + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-5) continue; const no = (b[1] - a[1]) / l, nu = -(b[0] - a[0]) / l; let U = 0; const row: [number, number][] = [], soft = (i: number) => (i > 0 && i < n - 1 || close) && dot(seg((i + n - 1) % n), seg(i)) > .8;
      const pt = (i: number, q: P2) => add(add(path[i], fr[i].b, q[0] * fr[i].k), fr[i].u, q[1]), nn = (i: number, t: V3): V3 => { const B = unit(cross(fr[i].u, t)); return unit(add([B[0] * s * no, B[1] * s * no, B[2] * s * no], fr[i].u, nu)); };
      const m = close ? n : n - 1; for (let i = 0; i < m; i++) { const e = (i + 1) % n, L = Math.hypot(...sub(path[e], path[i])), t = seg(i), n0 = soft(i) ? unit(add(nn(i, t), nn(i, seg((i + n - 1) % n)))) : nn(i, t), n1 = soft(e) ? unit(add(nn(e, t), nn(e, seg(e)))) : nn(e, t), A = pt(i, a), B = pt(e, a), C = pt(e, b), D = pt(i, b), q = [this.v(A, n0, U, w), this.v(B, n1, U + L, w), this.v(C, n1, U + L, w + l), this.v(D, n0, U, w + l)]; if (dot(cross(sub(C, A), sub(D, B)), n0) < 0) { this.i3(q[0], q[2], q[1]); this.i3(q[0], q[3], q[2]); } else { this.i3(q[0], q[1], q[2]); this.i3(q[0], q[2], q[3]); } U += L; } void row; w += l;
    }
  }
  /** Flat face on a board with holes. uv in metres from the board origin plus a shift. */
  face(B: Board, out: P2[], holes: P2[][] = [], c = 0, back = false, uv?: (a: number, b: number) => P2) {
    const v2 = (r: P2[]) => r.map(q => new Vector2(...q)), O = v2(out), H = holes.map(v2); if (ShapeUtils.isClockWise(O)) O.reverse(); for (const h of H) if (!ShapeUtils.isClockWise(h)) h.reverse(); const all = [...O, ...H.flat()], n: V3 = back ? [-B.n[0], -B.n[1], -B.n[2]] : B.n, k = this.pos.length / 3; for (const q of all) { const t = uv ? uv(q.x, q.y) : [q.x, q.y]; this.v(B.at(q.x, q.y, c), n, t[0], t[1]); }
    for (const [i, j, l] of ShapeUtils.triangulateShape(O, H)) if (back) this.i3(k + i, k + l, k + j); else this.i3(k + i, k + j, k + l);
  }
  /** Inside faces of an opening between two depths. */
  reveal(B: Board, loop: P2[], c0: number, c1: number, close = true, inward = 1) { const r = close ? loop : loop, n = r.length; let A = 0; for (let i = 0; i < n; i++) { const [p, q] = [r[i], r[(i + 1) % n]]; A += p[0] * q[1] - q[0] * p[1]; } const s = (A > 0 ? 1 : -1) * inward; this.sweep(r.map(q => B.at(q[0], q[1], 0)), [[0, c0], [0, c1]], B.n, s, close); }
  /** Pierced plate: front and back faces and chamfered edges round every hole. */
  plate(B: Board, out: P2[], holes: P2[][], c0: number, c1: number, ch = .03, back = true, edge = true) {
    const grow = (r: P2[], d: number): P2[] => { const n = r.length; let A = 0; r.forEach((p, i) => { const q = r[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; }); const s = A > 0 ? 1 : -1; return r.map((p, i) => { const a = r[(i + n - 1) % n], b = r[(i + 1) % n], u = unit([p[0] - a[0], p[1] - a[1], 0]), v = unit([b[0] - p[0], b[1] - p[1], 0]), m = unit([u[1] + v[1], -u[0] - v[0], 0]), k = d * s / Math.max(.5, m[0] * v[1] - m[1] * v[0]); return [p[0] + m[0] * k, p[1] + m[1] * k]; }); };
    this.face(B, out, holes.map(h => grow(h, ch)), c1); if (back) this.face(B, out, holes.map(h => grow(h, ch)), c0, true);
    for (const h of holes) { let A = 0; h.forEach((p, i) => { const q = h[(i + 1) % h.length]; A += p[0] * q[1] - q[0] * p[1]; }); const s = A > 0 ? 1 : -1; this.sweep(h.map(q => B.at(q[0], q[1], 0)), back ? [[-ch, c0], [0, c0 + ch], [0, c1 - ch], [-ch, c1]] : [[0, c0], [0, c1 - ch], [-ch, c1]], B.n, s, true); }
    if (edge) this.reveal(B, out, c0, c1, true, -1);
  }
  /** Turned shape: profile of (radius, height), n sides. Creases where the profile turns sharply. */
  lathe(c: V3, prof: P2[], n = 16, a0 = 0, arc = Math.PI * 2, facet = false) {
    let w = 0; for (let j = 0; j + 1 < prof.length; j++) { const [a, b] = [prof[j], prof[j + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-5) continue; const d = (p: P2, q: P2): P2 => { const m = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / m, -(q[0] - p[0]) / m]; }, N = d(a, b), pr = j ? d(prof[j - 1], a) : N, nx = j + 2 < prof.length ? d(b, prof[j + 2]) : N, sm = (q: P2): P2 => q[0] * N[0] + q[1] * N[1] > .75 ? [(q[0] + N[0]) / 2, (q[1] + N[1]) / 2] : N, n0 = sm(pr), n1 = sm(nx);
      for (let i = 0; i < n; i++) { const p = a0 + arc * i / n, q = a0 + arc * (i + 1) / n, m = (p + q) / 2, P = (r: P2, t: number): V3 => [c[0] + Math.cos(t) * r[0], c[1] + r[1], c[2] + Math.sin(t) * r[0]], O = (r: P2, t: number): V3 => { const e = facet ? m : t; return unit([Math.cos(e) * r[0], r[1], Math.sin(e) * r[0]]); }, R = Math.max(a[0], b[0]) * arc / n, k = [this.v(P(a, p), O(n0, p), i * R, w), this.v(P(a, q), O(n0, q), (i + 1) * R, w), this.v(P(b, q), O(n1, q), (i + 1) * R, w + l), this.v(P(b, p), O(n1, p), i * R, w + l)]; if (a[0] > 1e-4) this.i3(k[0], k[2], k[1]); if (b[0] > 1e-4) this.i3(k[0], k[3], k[2]); } w += l; }
  }
  /** Board with chamfered edges, standing on (x, y, z), size w by h by d, turned by ry. */
  slab(x: number, y: number, z: number, w: number, h: number, d: number, ch = .012, ry = 0, open = '') {
    const c = Math.min(ch, w / 3, h / 3, d / 3), X = w / 2, Z = d / 2, cs = Math.cos(ry), sn = Math.sin(ry), P = (a: number, b: number, e: number): V3 => [x + a * cs + e * sn, y + b, z - a * sn + e * cs], H: (a: number, b: number, e: number) => V3 = (a, b, e) => [a * cs + e * sn, b, -a * sn + e * cs], q = (a: number[], b: number[], g: number[], e: number[], n: number[], uv?: number[]) => this.quad(P(a[0], a[1], a[2]), P(b[0], b[1], b[2]), P(g[0], g[1], g[2]), P(e[0], e[1], e[2]), H(n[0], n[1], n[2]), uv);
    const x0 = X - c, z0 = Z - c, h0 = h - c; if (!open.includes('t')) q([-x0, h, z0], [x0, h, z0], [x0, h, -z0], [-x0, h, -z0], [0, 1, 0]); if (!open.includes('b')) q([-x0, 0, -z0], [x0, 0, -z0], [x0, 0, z0], [-x0, 0, z0], [0, -1, 0]);
    for (const s of [1, -1]) { q([-x0, c, s * Z], [x0, c, s * Z], [x0, h0, s * Z], [-x0, h0, s * Z], [0, 0, s]); q([s * X, c, z0], [s * X, c, -z0], [s * X, h0, -z0], [s * X, h0, z0], [s, 0, 0]); q([-x0, h0, s * Z], [x0, h0, s * Z], [x0, h, s * z0], [-x0, h, s * z0], [0, 1, s]); q([s * X, h0, -z0], [s * X, h0, z0], [s * x0, h, z0], [s * x0, h, -z0], [s, 1, 0]); if (!open.includes('b')) { q([-x0, 0, s * z0], [x0, 0, s * z0], [x0, c, s * Z], [-x0, c, s * Z], [0, -1, s]); q([s * x0, 0, -z0], [s * x0, 0, z0], [s * X, c, z0], [s * X, c, -z0], [s, -1, 0]); } for (const t of [1, -1]) q([s * x0, c, t * Z], [s * X, c, t * z0], [s * X, h0, t * z0], [s * x0, h0, t * Z], [s, 0, t]); }
  }
  /** Square or round bar between two points. */
  rod(a: V3, b: V3, r: number, n = 6) { const t = unit(sub(b, a)), u = unit(cross(Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0], t)), w = cross(t, u), L = Math.hypot(...sub(b, a)); for (let i = 0; i < n; i++) { const p = i / n * Math.PI * 2, q = (i + 1) / n * Math.PI * 2, N = (e: number): V3 => [0, 1, 2].map(k => u[k] * Math.cos(e) + w[k] * Math.sin(e)) as V3, A = N(p), B = N(q), k = [this.v(add(a, A, r), A, 0, i * r), this.v(add(a, B, r), B, 0, i * r + r), this.v(add(b, B, r), B, L, i * r + r), this.v(add(b, A, r), A, L, i * r)]; this.i3(k[0], k[1], k[2]); this.i3(k[0], k[2], k[3]); } }
  out(): Raw { return { pos: new Float32Array(this.pos), nor: Int8Array.from(this.nor, Math.round), uv: new Float32Array(this.uv), mat: Uint8Array.from(this.mat), col: Uint8Array.from(this.col), idx: new Uint32Array(this.idx) }; }
}
