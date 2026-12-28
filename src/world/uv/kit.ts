/** Building parts for University Village, all measured along a wall: walls with real openings, framed glass, canopies, awnings, solid letters, lamps. */
import { ShapeUtils, Vector2 } from 'three';
import type { Terrain } from '../types';
import { rgb, type Col, type Geo, type V3 } from '../geo';
import { GLASS, LIT, PLAIN, layer } from '../spec';
import FONTS from './letters.json';

/** A wall texture; metal is smooth paint or steel, rib is standing-seam cladding. */
export type Mat = Parameters<typeof layer>[0] | 'rib';
/** A material and its colour. */
export type M = [Mat, string];
/** A straight piece of wall seen from outside: x, z is its left end, u runs to the viewer's right, n points at the viewer, y is the ground in front of it. */
export interface Face { x: number; z: number; ux: number; uz: number; nx: number; nz: number; L: number; y: number; foot: number }
export type Hole = [number, number, number, number];
/** Lettering: text, font, height of a capital, height of the baseline, colour, place along the wall 0..1, distance from the wall, extra spacing. */
export type Sign = { t: string; f: string; h: number; y: number; c: string; at: number; o: number; k: number };
export const L = (t: string, f: string, h: number, y: number, c = '#f4f3ee', at = .5, o = 0, k = 0): Sign => ({ t, f, h, y, c, at, o, k });

const COLS = new Map<string, V3>(), hex = (c: string) => COLS.get(c) ?? COLS.set(c, rgb(c)).get(c)!;
export const shade = (c: V3, k: number): V3 => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
type Glyph = [number, number[][]]; interface Cut { w: number; p: Vector2[]; t: number[][]; c: Vector2[][] }
const CUTS = new Map<string, Cut>(), FT = FONTS as unknown as Record<string, Record<string, Glyph | number>>;
/** A letter cut into triangles, kept for the next time. */
function cut(f: string, ch: string): Cut {
  const k = f + ch, had = CUTS.get(k); if (had) return had; const g = (FT[f]?.[ch] ?? [.6, []]) as Glyph, cs = g[1].map(c => { const o: Vector2[] = []; for (let i = 0; i < c.length; i += 2) o.push(new Vector2(c[i], c[i + 1])); return o; });
  const inside = (p: Vector2, c: Vector2[]) => { let r = false; for (let i = 0, j = c.length - 1; i < c.length; j = i++) if (c[i].y > p.y !== c[j].y > p.y && p.x < (c[j].x - c[i].x) * (p.y - c[i].y) / (c[j].y - c[i].y) + c[i].x) r = !r; return r; };
  const depth = cs.map((c, i) => cs.filter((d, j) => j !== i && inside(c[0], d)).length), P: Vector2[] = [], t: number[][] = [];
  cs.forEach((c, i) => { if (depth[i] % 2) return; const hs = cs.filter((d, j) => depth[j] === depth[i] + 1 && inside(d[0], c)), b = P.length; for (const q of ShapeUtils.triangulateShape(c, hs)) t.push(q.map(n => n + b)); P.push(...c, ...hs.flat()); });
  const r = { w: g[0], p: P, t, c: cs }; CUTS.set(k, r); return r;
}
export const wide = (t: string, f: string, k = 0) => { let w = 0; for (const c of t) w += (c === ' ' ? FT[f]?.[''] as number ?? .4 : cut(f, c).w) + k; return w - k; };

/** Where a shop front ended up: left end, direction, way out, width and its doorways. */
export interface Front { n: string; x: number; y: number; z: number; ux: number; uz: number; nx: number; nz: number; w: number; d: [number, number][] }
export class Kit { /** When set, fronts are only listed, not built. */ log?: Front[];
  constructor(public T: Terrain, public g: Geo, public col: Col | null, public near: boolean, public cx: number, public cz: number) { }
  /** Whether a point belongs to the chunk being built, so nothing is built twice. */
  own(x: number, z: number) { return Math.floor(x / 128) === this.cx && Math.floor(z / 128) === this.cz; }
  face(x0: number, z0: number, x1: number, z1: number, y?: number): Face {
    const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, nx = -uz, nz = ux; let hi = -99, lo = 99; for (let i = 0; i <= 6; i++) { const q = this.T.at(x0 + ux * l * i / 6 + nx * 1.1, z0 + uz * l * i / 6 + nz * 1.1); hi = Math.max(hi, q); lo = Math.min(lo, q); }
    return { x: x0, z: z0, ux, uz, nx, nz, L: l, y: y ?? hi + .04, foot: y !== undefined ? y - .1 : lo - .7 };
  }
  mat(m: Mat, c: V3 | string, k = 1) { const v = typeof c === 'string' ? hex(c) : c, q = k === 1 ? v : shade(v, k); if (m === 'metal') this.g.set(LIT, q, 1, 1, 0); else this.g.set(PLAIN + layer(m === 'rib' ? 'metal' : m), q); }
  lit(c: V3 | string, k = 1) { this.g.set(LIT, typeof c === 'string' ? hex(c) : c, 1, 1, k); }
  p(f: Face, s: number, o: number, y: number): V3 { return [f.x + f.ux * s + f.nx * o, y, f.z + f.uz * s + f.nz * o]; }
  /** An upright rectangle facing the viewer, with the texture running on across the whole wall. */
  pan(f: Face, s0: number, s1: number, y0: number, y1: number, o: number) { if (s1 - s0 < .004 || y1 - y0 < .004) return; const b = f.y; this.g.quad(this.p(f, s0, o, y0), this.p(f, s1, o, y0), this.p(f, s1, o, y1), this.p(f, s0, o, y1), [f.nx, 0, f.nz], [s0, y0 - b, s1, y0 - b, s1, y1 - b, s0, y1 - b]); }
  /** A box on the wall without its back. sides: 1 front, 2 ends, 4 top, 8 underside. */
  bx(f: Face, s0: number, s1: number, y0: number, y1: number, o0: number, o1: number, sides = 15) {
    const g = this.g, w = s1 - s0, h = y1 - y0, d = o1 - o0, P = (s: number, o: number, y: number) => this.p(f, s, o, y);
    if (sides & 1) this.pan(f, s0, s1, y0, y1, o1);
    if (sides & 2) { g.quad(P(s0, o0, y0), P(s0, o1, y0), P(s0, o1, y1), P(s0, o0, y1), [-f.ux, 0, -f.uz], [0, y0 - f.y, d, y0 - f.y, d, y1 - f.y, 0, y1 - f.y]); g.quad(P(s1, o1, y0), P(s1, o0, y0), P(s1, o0, y1), P(s1, o1, y1), [f.ux, 0, f.uz], [0, y0 - f.y, d, y0 - f.y, d, y1 - f.y, 0, y1 - f.y]); }
    if (sides & 4) g.quad(P(s0, o1, y1), P(s1, o1, y1), P(s1, o0, y1), P(s0, o0, y1), [0, 1, 0], [0, 0, w, 0, w, d, 0, d]);
    if (sides & 8) g.quad(P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0), [0, -1, 0], [0, 0, w, 0, w, d, 0, d]); void h;
  }
  /** A wall with openings: the wall itself, and the sides of every opening back to depth d. Openings do not overlap. */
  wall(f: Face, s0: number, s1: number, y0: number, y1: number, o: number, holes: Hole[], d: number) {
    const X = [s0, s1]; for (const h of holes) X.push(Math.max(s0, h[0]), Math.min(s1, h[1])); X.sort((a, b) => a - b); let from = s0, was = ''; const strip = (a: number, b: number) => holes.filter(h => h[0] < b - .002 && h[1] > a + .002).sort((p, q) => p[2] - q[2]);
    const put = (a: number, b: number) => { let y = y0; for (const h of strip(a, b)) { this.pan(f, a, b, y, Math.max(y, h[2]), o); y = h[3]; } this.pan(f, a, b, y, y1, o); };
    for (let i = 0; i + 1 < X.length; i++) { if (X[i + 1] - X[i] < .002) continue; const k = strip(X[i], X[i + 1]).map(h => h[2] + ',' + h[3]).join(';'); if (i && k !== was && X[i] > from) { put(from, X[i]); from = X[i]; } was = k; } put(from, s1);
    if (!this.near) return; const P = (s: number, q: number, y: number) => this.p(f, s, q, y), g = this.g, i = o - d;
    for (const [a, b, c, e] of holes) { g.quad(P(a, i, c), P(a, o, c), P(a, o, e), P(a, i, e), [f.ux, 0, f.uz], [0, 0, d, 0, d, e - c, 0, e - c]); g.quad(P(b, o, c), P(b, i, c), P(b, i, e), P(b, o, e), [-f.ux, 0, -f.uz], [0, 0, d, 0, d, e - c, 0, e - c]); g.quad(P(a, i, e), P(a, o, e), P(b, o, e), P(b, i, e), [0, -1, 0], [0, 0, 0, d, b - a, d, b - a, 0]); if (c > f.y + .1) g.quad(P(a, o, c), P(a, i, c), P(b, i, c), P(b, o, c), [0, 1, 0], [0, d, 0, 0, b - a, 0, b - a, d]); }
  }
  /** Glass that looks into the shop: every pane of one shop sees the same room, room.w wide from room.s, floor at room.y. */
  pane(f: Face, s0: number, s1: number, y0: number, y1: number, o: number, room: Room) { const g = this.g, r = room; g.set(GLASS, r.c, r.w, r.h, 4, r.k, r.i); g.quad(this.p(f, s0, o, y0), this.p(f, s1, o, y0), this.p(f, s1, o, y1), this.p(f, s0, o, y1), [f.nx, 0, f.nz], [s0 - r.s, y0 - r.y, s1 - r.s, y0 - r.y, s1 - r.s, y1 - r.y, s0 - r.s, y1 - r.y]); }
  /** A framed window: panes no wider than mu, with a bar at height tr that splits off small lights every tm above it. */
  window(f: Face, h: Hole, o: number, room: Room, fr: string, mu = 1.7, tr = 0, tm = 0, bar = .06) {
    const [a, b, c, d] = h; this.pane(f, a, b, c, d, o, room); if (!this.near) return; this.mat('metal', fr); const t = bar, F = o + .06, v = (s: number, y0: number, y1: number, w = t) => this.bx(f, s - w / 2, s + w / 2, y0, y1, o, F, 3), z = (y: number, s0: number, s1: number, w = t) => this.bx(f, s0, s1, y - w / 2, y + w / 2, o, F, 13);
    v(a + t / 2, c, d); v(b - t / 2, c, d); z(c + t / 2, a, b, t * 1.3); z(d - t / 2, a, b); const n = Math.max(1, Math.ceil((b - a) / mu - .05)), T = tr && tr < d - .15 && tr > c + .3 ? tr : 0; for (let i = 1; i < n; i++) v(a + (b - a) * i / n, c, T || d, t * .8);
    if (T) { z(T, a, b); const m = tm ? Math.max(1, Math.round((b - a) / tm)) : n; for (let i = 1; i < m; i++) v(a + (b - a) * i / m, T, d, t * .7); }
  }
  /** Glazed doors in a frame, one leaf per 1.05 m or so, with a light over them up to the head of the opening. */
  door(f: Face, h: Hole, o: number, room: Room, fr: string, solid = 0, bar = .06) {
    const [a, b, c, d] = h, dh = Math.min(d, c + 2.45), n = Math.max(1, Math.round((b - a) / 1.02)), w = (b - a) / n; this.pane(f, a, b, c, d, o, room); if (!this.near) return; this.mat('metal', fr);
    const F = o + .07; for (const s of [a + bar / 2, b - bar / 2]) this.bx(f, s - bar / 2, s + bar / 2, c, d, o, F, 3); if (d - dh > .12) { this.bx(f, a, b, dh, dh + bar, o, F, 13); } this.bx(f, a, b, d - bar, d, o, F, 9);
    for (let i = 0; i < n; i++) { const p = a + i * w + (i ? .012 : bar), q = a + (i + 1) * w - (i < n - 1 ? .012 : bar), st = solid ? .14 : .075; this.mat(solid === 2 ? 'planks' : 'metal', fr, solid ? 1 : 1.15); for (const s of [p, q - st]) this.bx(f, s, s + st, c + .02, dh, o, F - .015, 3); this.bx(f, p, q, dh - .1, dh, o, F - .015, 9); this.bx(f, p, q, c + .02, c + (solid ? .62 : .24), o, F - .015, 5); const hs = i % 2 ? p + st + .05 : q - st - .05, one = n === 1 ? q - st - .05 : hs; this.mat('metal', '#c9ccce'); this.bx(f, one - .014, one + .014, c + .85, c + 1.35, F + .02, F + .05, 3); }
  }
  /** Solid letters standing off the wall. */
  text(f: Face, t: string, font: string, h: number, s: number, y: number, o: number, c: string, k = 0, deep = .07, glow = 1.1, back = false) {
    const g = this.g, W = wide(t, font, k) * h, dir = back ? -1 : 1; let x = s - W / 2; const O = o + (this.near ? deep : .02); this.lit(c, glow); const V = (u: number, q: number, v: number) => this.p(f, back ? 2 * s - u : u, q, v), n: V3 = [f.nx * dir, 0, f.nz * dir], A = o * 1, B = back ? 2 * o - O : O;
    for (const ch of t) {
      if (ch === ' ') { x += ((FT[font]?.[''] as number ?? .4) + k) * h; continue; } const q = cut(font, ch), i0 = g.pos.length / 3; for (const p of q.p) g.v(V(x + p.x * h, B, y + p.y * h), n, .5, .5);
      for (const [a, b, d] of q.t) { const pa = q.p[a], pb = q.p[b], pd = q.p[d], cr = (pb.x - pa.x) * (pd.y - pa.y) - (pb.y - pa.y) * (pd.x - pa.x); if (cr > 0) g.idx.push(i0 + a, i0 + b, i0 + d); else g.idx.push(i0 + a, i0 + d, i0 + b); }
      if (this.near && h > .13) for (const c of q.c) { let ar = 0; c.forEach((p, i) => { const r = c[(i + 1) % c.length]; ar += p.x * r.y - r.x * p.y; }); c.forEach((p, i) => { const r = c[(i + 1) % c.length], dx = r.x - p.x, dy = r.y - p.y, l = Math.hypot(dx, dy) || 1; const e = this.outer(q, p, r, dx / l, dy / l), N: V3 = [f.ux * dir * e[0], e[1], f.uz * dir * e[0]], a = V(x + p.x * h, A, y + p.y * h), b = V(x + r.x * h, A, y + r.y * h), a2 = V(x + p.x * h, B, y + p.y * h), b2 = V(x + r.x * h, B, y + r.y * h); g.quad(a, b, b2, a2, N, [0, 0, 1, 0, 1, 1, 0, 1]); }); void ar; }
      x += (q.w + k) * h;
    }
    return W;
  }
  /** Which side of an outline edge is outside the letter. TrueType outlines keep the ink on their right. */
  private outer(_q: Cut, _p: Vector2, _r: Vector2, dx: number, dy: number): [number, number] { return [-dy, dx]; }
  sign(f: Face, q: Sign, o: number, s0 = 0, s1 = f.L) { const w = wide(q.t, q.f, q.k) * q.h, m = (s1 - s0) * .94, h = w > m ? q.h * m / w : q.h; this.text(f, q.t, q.f, h, s0 + (s1 - s0) * q.at, f.y + q.y, o + q.o, q.c, q.k); }
  /** A sign on a bracket that sticks out over the pavement, read from both sides. shape: 0 square, 1 round. */
  blade(f: Face, s: number, y: number, w: number, h: number, bg: string, t: string, font: string, fg: string, round = 0) {
    const c = this.p(f, s, .5 + w / 2, y); this.mat('metal', '#26282a'); this.g.beam(this.p(f, s, .1, y + h + .1), this.p(f, s, .56 + w, y + h + .1), .05); if (!this.near) { this.mat('metal', bg); this.g.box(c[0], y, c[2], w, h, .08, f.nx, f.nz, true); return; }
    for (const e of [.62, .38 + w]) this.g.beam(this.p(f, s, e, y + h - .05), this.p(f, s, e, y + h + .1), .025);
    const F: Face = { x: c[0] - f.nx * w / 2, z: c[2] - f.nz * w / 2, ux: f.nx, uz: f.nz, nx: -f.nz, nz: f.nx, L: w, y, foot: y }; this.lit(bg, .25);
    if (round) { const n = 22, r = Math.min(w, h) / 2, R = (i: number, o: number) => this.p(F, w / 2 + Math.cos(i / n * 6.2832) * r * w / Math.min(w, h), o, y + h / 2 + Math.sin(i / n * 6.2832) * r * h / Math.min(w, h)); for (let i = 0; i < n; i++) { for (const e of [1, -1]) this.g.tri(this.p(F, w / 2, e * .05, y + h / 2), R(i, e * .05), R(i + 1, e * .05), [F.nx * e, 0, F.nz * e], [0, 0, 0, 0, 0, 0]); const a = (i + .5) / n * 6.2832; this.g.quad(R(i, -.05), R(i + 1, -.05), R(i + 1, .05), R(i, .05), [F.ux * Math.cos(a), Math.sin(a), F.uz * Math.cos(a)], [0, 0, 1, 0, 1, 1, 0, 1]); } }
    else this.g.box(c[0], y, c[2], w, h, .1, f.nx, f.nz, true);
    const ls = t.split('|'), m = Math.max(...ls.map(q => wide(q, font))), lh = Math.min(h * .62 / ls.length / 1.25, w * (round ? .72 : .84) / m); ls.forEach((q, i) => { const yy = y + h / 2 + ((ls.length - 1) / 2 - i) * lh * 1.55 - lh / 2; this.text(F, q, font, lh, w / 2, yy, .05, fg, 0, .015, .7); this.text(F, q, font, lh, w / 2, yy, -.05, fg, 0, .015, .7, true); });
  }
  /** Cloth awning on a frame, from height hi at the wall to lo at distance d, with a hanging edge. Stripes when a second colour is given. */
  awning(f: Face, s0: number, s1: number, hi: number, lo: number, d: number, c: string, c2?: string, o = .35, drop = .24) {
    const g = this.g, n = c2 ? Math.max(2, Math.round((s1 - s0) / .32)) : 1, sl = Math.hypot(d, hi - lo), N: V3 = [f.nx * (hi - lo) / sl, d / sl, f.nz * (hi - lo) / sl], P = (s: number, q: number, y: number) => this.p(f, s, q, y);
    for (let i = 0; i < n; i++) { const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n, w = b - a; this.mat('carpet', i % 2 && c2 ? c2 : c); g.quad(P(a, o + d, lo), P(b, o + d, lo), P(b, o, hi), P(a, o, hi), N, [0, 0, w, 0, w, sl, 0, sl]); g.quad(P(a, o + d, lo - .015), P(b, o + d, lo - .015), P(b, o, hi - .015), P(a, o, hi - .015), [0, -1, 0], [0, 0, w, 0, w, sl, 0, sl]); if (drop) g.quad(P(a, o + d, lo - drop), P(b, o + d, lo - drop), P(b, o + d, lo), P(a, o + d, lo), [f.nx, 0, f.nz], [0, 0, w, 0, w, drop, 0, drop]); }
    this.mat('carpet', c); for (const [s, e] of [[s0, -1], [s1, 1]]) g.tri(P(s, o, lo - drop), P(s, o + d, lo - drop), P(s, o, hi), [f.ux * e, 0, f.uz * e], [0, 0, d, 0, 0, sl]); this.col?.quad(P(s0, o, hi), P(s1, o, hi), P(s1, o + d, lo), P(s0, o + d, lo));
  }
  /** Steel and glass canopy: beams that rise outwards, frosted glass on top, tie rods back to the wall. tilt: rise over the depth. */
  glassCanopy(f: Face, s0: number, s1: number, y: number, d: number, c = '#2a2d2f', o = .35, tilt = .25, glass = '#b9cbc4', rods = true) {
    const g = this.g, P = (s: number, q: number, v: number) => this.p(f, s, o + q, v), n = Math.max(1, Math.round((s1 - s0) / 1.55)); this.mat('panel', glass); const u: [number, number, number, number, number, number, number, number] = [0, 0, s1 - s0, 0, s1 - s0, d, 0, d]; g.quad(P(s0, .05, y + .1), P(s1, .05, y + .1), P(s1, d, y + tilt + .1), P(s0, d, y + tilt + .1), [0, 1, 0], u); g.quad(P(s0, .05, y + .08), P(s1, .05, y + .08), P(s1, d, y + tilt + .08), P(s0, d, y + tilt + .08), [0, -1, 0], u); this.col?.quad(P(s0, 0, y + .1), P(s1, 0, y + .1), P(s1, d, y + tilt + .1), P(s0, d, y + tilt + .1));
    this.mat('metal', c); const E = (s0: number, s1: number, q: number, t = .1) => { const v = y + tilt * q / d; g.beam(P(s0, q, v + .02), P(s1, q, v + .02), t); }; E(s0, s1, d, .13); E(s0, s1, .06, .1); if (!this.near) return; E(s0, s1, d * .5, .06);
    for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n; g.beam(P(s, 0, y), P(s, d, y + tilt), .085); if (rods && i % 2 === 0) { g.beam(P(s, .02, y + 1.15), P(s, d * .82, y + tilt * .82 + .1), .03); this.bx(f, s - .06, s + .06, y + 1.02, y + 1.28, o, o + .04, 7); } }
  }
  /** Flat canopy, solid, with a fascia and small lights underneath. */
  slab(f: Face, s0: number, s1: number, y: number, d: number, h: number, m: M, o = .35, lights = true) { this.mat(m[0], m[1]); this.bx(f, s0, s1, y, y + h, o, o + d); const P = (s: number, q: number) => this.p(f, s, o + q, y + h); this.col?.quad(P(s0, 0), P(s1, 0), P(s1, d), P(s0, d)); if (!this.near) return; this.mat(m[0], m[1], 1.25); this.bx(f, s0 - .03, s1 + .03, y + h - .07, y + h + .015, o, o + d + .03); if (lights) { const n = Math.max(1, Math.round((s1 - s0) / 2.2)); for (let i = 0; i < n; i++) { const c = this.p(f, s0 + (s1 - s0) * (i + .5) / n, o + d * .6, y - .012); this.lit('#fff0cf', 2.2); this.g.box(c[0], c[1], c[2], .13, .013, .13, f.ux, f.uz, true); } } }
  /** Open frame of beams, as over the walks: rafters on two rails, on posts when post is set. */
  trellis(f: Face, s0: number, s1: number, y: number, d: number, c: string, o = .35, step = .55, post = false, m: Mat = 'metal', t = .09) { const P = (s: number, q: number, v: number) => this.p(f, s, o + q, v), g = this.g; this.mat(m, c); for (const q of [.12, d - .18]) g.beam(P(s0, q, y), P(s1, q, y), t * 1.6); const n = Math.max(1, Math.round((s1 - s0) / (this.near ? step : step * 3))); for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n; g.beam(P(s, 0, y + t * 1.2), P(s, d, y + t * 1.2), t); } if (post) for (const s of [s0 + .1, (s0 + s1) / 2, s1 - .1]) this.post(f, s, o + d - .18, f.y, y, t * 1.7, c, m); }
  post(f: Face, s: number, o: number, y0: number, y1: number, t: number, c: string, m: Mat = 'metal') { const p = this.p(f, s, o, 0); this.mat(m, c); this.g.box(p[0], y0 - .3, p[2], t, y1 - y0 + .3, t, f.ux, f.uz); this.mat('concrete', '#a5a29a'); if (this.near) this.g.box(p[0], y0 - .3, p[2], t * 1.9, .4, t * 1.9, f.ux, f.uz); this.col?.box(p[0], y0 - .3, p[2], t, y1 - y0 + .3, t, f.ux, f.uz); }
  /** Moulded cornice in steps, highest and widest at the top. */
  cornice(f: Face, s0: number, s1: number, y: number, h: number, d: number, m: M, o = .35, back = .35) { this.mat(m[0], m[1]); const st = this.near ? [[0, .3, .28], [.3, .62, .55], [.62, 1, 1]] : [[0, 1, .8]]; for (const [a, b, q] of st) this.bx(f, s0 - d * q * .8, s1 + d * q * .8, y + a * h, y + b * h, o - back, o + d * q); }
  gooseneck(f: Face, s: number, y: number, c = '#1f2224', o = .35) { const P = (q: number, v: number) => this.p(f, s, o + q, v), g = this.g; this.mat('metal', c); g.beam(P(0, y), P(.25, y + .22), .035); g.beam(P(.25, y + .22), P(.62, y + .16), .035); g.beam(P(.62, y + .16), P(.7, y - .02), .035); this.cone(P(.7, y - .2), .19, .05, .19); this.lit('#ffe2ad', 2.6); const q = P(.7, y - .205); g.box(q[0], q[1], q[2], .22, .012, .22, f.ux, f.uz, true); }
  /** Wall lantern: a glazed box in a black frame. */
  lantern(f: Face, s: number, y: number, k = 1, c = '#1d2022', o = .35) { this.mat('metal', c); const a = .11 * k; this.bx(f, s - .04, s + .04, y - .1, y + .55 * k, o, o + .05, 7); this.bx(f, s - a * 1.25, s + a * 1.25, y + .42 * k, y + .5 * k, o + .04, o + .06 + 2.4 * a); this.bx(f, s - a, s + a, y - .03, y + .02, o + .06, o + .04 + 2.2 * a); this.lit('#ffdf9e', 2.4); this.bx(f, s - a * .82, s + a * .82, y + .02, y + .42 * k, o + .08, o + .04 + 2 * a, 3); }
  /** Up and down light on a wall. */
  sconce(f: Face, s: number, y: number, c = '#1d2022', o = .35) { this.mat('metal', c); this.bx(f, s - .055, s + .055, y, y + .42, o, o + .13, 3); this.lit('#ffe0aa', 3); this.bx(f, s - .045, s + .045, y - .008, y + .428, o + .01, o + .12, 12); }
  cone(p: V3, r0: number, r1: number, h: number, n = 10) { const g = this.g; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, m = (a + b) / 2, P = (t: number, r: number, y: number): V3 => [p[0] + Math.cos(t) * r, y, p[2] + Math.sin(t) * r]; g.quad(P(a, r0, p[1]), P(b, r0, p[1]), P(b, r1, p[1] + h), P(a, r1, p[1] + h), [Math.cos(m), .35, Math.sin(m)], [0, 0, 1, 0, 1, h, 0, h]); } }
  /** Upright cylinder with a lid. */
  drum(x: number, y: number, z: number, r: number, h: number, n = 20, lid = true) { this.cone([x, y, z], r, r, h, n); if (lid) for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; this.g.tri([x, y + h, z], [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r], [x + Math.cos(b) * r, y + h, z + Math.sin(b) * r], [0, 1, 0], [0, 0, 1, 0, 1, 1]); } }
  /** Steel railing between two points, following their heights. kind: 0 pickets, 1 cables, 2 glass. */
  rail(a: V3, b: V3, kind = 0, c = '#1f2224', h = 1.07) {
    const g = this.g, l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (l < .2) return; const P = (t: number, y: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t], n = Math.max(1, Math.round(l / 1.6)), ux = (b[0] - a[0]) / l, uz = (b[2] - a[2]) / l; this.mat('metal', c); g.beam(P(0, h), P(1, h), .055); this.col?.quad(P(0, -.2), P(1, -.2), P(1, h), P(0, h)); if (!this.near) return;
    for (let i = 0; i <= n; i++) { const p = P(i / n, 0); g.box(p[0], p[1] - .1, p[2], .045, h + .1, .045, ux, uz); } if (kind === 0) { g.beam(P(0, .12), P(1, .12), .035); const m = Math.round(l / .14); for (let i = 1; i < m; i++) { const p = P(i / m, .12); g.quad([p[0] - ux * .008, p[1], p[2] - uz * .008], [p[0] + ux * .008, p[1], p[2] + uz * .008], [p[0] + ux * .008, p[1] + h - .14, p[2] + uz * .008], [p[0] - ux * .008, p[1] + h - .14, p[2] - uz * .008], [-uz, 0, ux], [0, 0, 1, 0, 1, 1, 0, 1]); g.quad([p[0] - ux * .008, p[1], p[2] - uz * .008], [p[0] + ux * .008, p[1], p[2] + uz * .008], [p[0] + ux * .008, p[1] + h - .14, p[2] + uz * .008], [p[0] - ux * .008, p[1] + h - .14, p[2] - uz * .008], [uz, 0, -ux], [0, 0, 1, 0, 1, 1, 0, 1]); } } else if (kind === 1) for (let i = 1; i < 7; i++) g.beam(P(0, h * i / 7), P(1, h * i / 7), .012);
  }
  /** Ground-level point on the terrain. */
  at(x: number, z: number, up = 0): V3 { return [x, this.T.at(x, z) + up, z]; }
}
/** What is behind the glass: left end s, width w, ceiling h, floor y, kind k, a seed i and the colour of the walls. */
export interface Room { s: number; w: number; h: number; y: number; k: number; i: number; c: V3 }
