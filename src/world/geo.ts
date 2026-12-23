import { ShapeUtils, Vector2 } from 'three';

export type V3 = [number, number, number];
export interface GeoOut { pos: Float32Array; nor: Float32Array; uv: Float32Array; a: Float32Array; f: Float32Array; col: Uint8Array; idx: Uint32Array }
export const rgb = (h: string): V3 => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** Mesh builder for the single architecture material. a = (wall length, floor height, style, seed), f = (floors, flag). */
export class Geo {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; a: number[] = []; f: number[] = []; col: number[] = []; idx: number[] = [];
  constructor(public ox = 0, public oz = 0) { }
  A: [number, number, number, number] = [1, 3, 100, 0]; F: [number, number] = [1, 0]; C: V3 = [200, 200, 200];
  set(style: number, c: V3, L = 1, fh = 3, seed = 0, nf = 1, flag = 0) { this.A = [L, fh, style, seed]; this.F = [nf, flag]; this.C = c; return this; }
  v(p: V3, n: V3, u: number, v: number) {
    this.pos.push(p[0] - this.ox, p[1], p[2] - this.oz); this.nor.push(...n); this.uv.push(u, v); this.a.push(...this.A); this.f.push(...this.F); this.col.push(...this.C, 255);
    return this.pos.length / 3 - 1;
  }
  quad(p: V3, q: V3, r: V3, s: V3, n: V3, uv: [number, number, number, number, number, number, number, number]) {
    const a = this.v(p, n, uv[0], uv[1]), b = this.v(q, n, uv[2], uv[3]), c = this.v(r, n, uv[4], uv[5]), d = this.v(s, n, uv[6], uv[7]);
    const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], e2 = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    const dot = (e1[1] * e2[2] - e1[2] * e2[1]) * n[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * n[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * n[2];
    if (dot >= 0) this.idx.push(a, b, c, a, c, d); else this.idx.push(a, c, b, a, d, c);
  }
  tri(p: V3, q: V3, r: V3, n: V3, uv: [number, number, number, number, number, number]) {
    const a = this.v(p, n, uv[0], uv[1]), b = this.v(q, n, uv[2], uv[3]), c = this.v(r, n, uv[4], uv[5]);
    const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], e2 = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    const dot = (e1[1] * e2[2] - e1[2] * e2[1]) * n[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * n[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * n[2];
    if (dot >= 0) this.idx.push(a, b, c); else this.idx.push(a, c, b);
  }
  /** Vertical wall a->b with outward normal n, v measured from base. */
  wall(ax: number, az: number, bx: number, bz: number, y0: number, y1: number, nx: number, nz: number, base = 0) {
    const L = Math.hypot(bx - ax, bz - az);
    this.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [nx, 0, nz], [0, y0 - base, L, y0 - base, L, y1 - base, 0, y1 - base]);
  }
  /** Box oriented by unit axis (ux,uz); w along axis, d across. */
  box(cx: number, y0: number, cz: number, w: number, h: number, d: number, ux = 1, uz = 0, bottom = false) {
    const vx = -uz, vz = ux, p = (a: number, b: number, y: number): V3 => [cx + ux * a * w / 2 + vx * b * d / 2, y, cz + uz * a * w / 2 + vz * b * d / 2], y1 = y0 + h;
    this.quad(p(-1, 1, y0), p(1, 1, y0), p(1, 1, y1), p(-1, 1, y1), [vx, 0, vz], [0, 0, w, 0, w, h, 0, h]);
    this.quad(p(1, -1, y0), p(-1, -1, y0), p(-1, -1, y1), p(1, -1, y1), [-vx, 0, -vz], [0, 0, w, 0, w, h, 0, h]);
    this.quad(p(1, 1, y0), p(1, -1, y0), p(1, -1, y1), p(1, 1, y1), [ux, 0, uz], [0, 0, d, 0, d, h, 0, h]);
    this.quad(p(-1, -1, y0), p(-1, 1, y0), p(-1, 1, y1), p(-1, -1, y1), [-ux, 0, -uz], [0, 0, d, 0, d, h, 0, h]);
    this.quad(p(-1, -1, y1), p(1, -1, y1), p(1, 1, y1), p(-1, 1, y1), [0, 1, 0], [0, 0, w, 0, w, d, 0, d]);
    if (bottom) this.quad(p(-1, -1, y0), p(1, -1, y0), p(1, 1, y0), p(-1, 1, y0), [0, -1, 0], [0, 0, w, 0, w, d, 0, d]);
  }
  /** Square bar between two points at any slope. */
  beam(a: V3, b: V3, t: number) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz), f = Math.hypot(dx, dz) || 1e-6, h = t / 2, s: V3 = [-dz / f, 0, dx / f], n: V3 = [-dx * dy / (l * f), f / l, -dz * dy / (l * f)];
    const p = (q: V3, i: number, j: number): V3 => [q[0] + (s[0] * i + n[0] * j) * h, q[1] + (s[1] * i + n[1] * j) * h, q[2] + (s[2] * i + n[2] * j) * h], uv: [number, number, number, number, number, number, number, number] = [0, 0, l, 0, l, t, 0, t], m = (k: V3): V3 => [-k[0], -k[1], -k[2]];
    this.quad(p(a, -1, 1), p(b, -1, 1), p(b, 1, 1), p(a, 1, 1), n, uv); this.quad(p(a, -1, -1), p(b, -1, -1), p(b, 1, -1), p(a, 1, -1), m(n), uv); this.quad(p(a, 1, -1), p(b, 1, -1), p(b, 1, 1), p(a, 1, 1), s, uv); this.quad(p(a, -1, -1), p(b, -1, -1), p(b, -1, 1), p(a, -1, 1), m(s), uv);
  }
  /** Horizontal polygon. */
  flat(p: number[], holes: number[][] | undefined, y: number, up = 1) {
    const tv = (q: number[]) => { const o: Vector2[] = []; for (let i = 0; i < q.length; i += 2) o.push(new Vector2(q[i], q[i + 1])); return o; };
    const c = tv(p), h = (holes ?? []).map(tv), all = [...c, ...h.flat()], k = this.pos.length / 3;
    const T = ShapeUtils.triangulateShape(c, h);
    for (const q of all) this.v([q.x, y, q.y], [0, up, 0], q.x, q.y);
    for (const [a, b, d] of T) {
      const A = all[a], B = all[b], D = all[d], cr = (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x);
      if ((cr < 0) === (up > 0)) this.idx.push(k + a, k + b, k + d); else this.idx.push(k + a, k + d, k + b);
    }
  }
  out(): GeoOut { return { pos: new Float32Array(this.pos), nor: new Float32Array(this.nor), uv: new Float32Array(this.uv), a: new Float32Array(this.a), f: new Float32Array(this.f), col: new Uint8Array(this.col), idx: new Uint32Array(this.idx) }; }
}
/** The triangles worth drawing into the shadow map: slivers narrower than a hand span, which is most mouldings and bars, leave no mark there. */
export function casters(pos: Float32Array, idx: Uint32Array, thin = .2): Uint32Array {
  const o = new Uint32Array(idx.length); let n = 0; for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], wx = vx - ux, wy = vy - uy, wz = vz - uz, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, m = Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, wx * wx + wy * wy + wz * wz); if (x * x + y * y + z * z > m * thin * thin) { o[n++] = idx[i]; o[n++] = idx[i + 1]; o[n++] = idx[i + 2]; } } return o.slice(0, n);
}
/** Collision triangles (world space). */
export class Col {
  v: number[] = []; i: number[] = [];
  quad(a: V3, b: V3, c: V3, d: V3) { const k = this.v.length / 3; this.v.push(...a, ...b, ...c, ...d); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  tri(a: V3, b: V3, c: V3) { const k = this.v.length / 3; this.v.push(...a, ...b, ...c); this.i.push(k, k + 1, k + 2); }
  /** A level cap over a footprint, holes left open. */
  flat(p: number[], holes: number[][] | undefined, y: number) {
    const tv = (q: number[]) => Array.from({ length: q.length / 2 }, (_, i) => new Vector2(q[i * 2], q[i * 2 + 1])), c = tv(p), h = (holes ?? []).map(tv), all = [...c, ...h.flat()];
    for (const [i, j, k] of ShapeUtils.triangulateShape(c, h)) this.tri([all[i].x, y, all[i].y], [all[j].x, y, all[j].y], [all[k].x, y, all[k].y]);
  }
  wall(ax: number, az: number, bx: number, bz: number, y0: number, y1: number) { this.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]); }
  box(cx: number, y0: number, cz: number, w: number, h: number, d: number, ux = 1, uz = 0) {
    const vx = -uz, vz = ux, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + ux * a * w / 2 + vx * b * d / 2, cz + uz * a * w / 2 + vz * b * d / 2]);
    for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; this.wall(p[0], p[1], q[0], q[1], y0, y0 + h); }
    this.quad([c[0][0], y0 + h, c[0][1]], [c[1][0], y0 + h, c[1][1]], [c[2][0], y0 + h, c[2][1]], [c[3][0], y0 + h, c[3][1]]);
  }
}
