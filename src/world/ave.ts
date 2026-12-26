/** Builds the shop fronts, theatre marquees and street furniture of the Ave inside the chunk worker. What stands where is in avedata.ts. */
import { atFront } from '../game/front/keep';
import { Terrain, hash, pts, type BData, type ChunkData } from './types';
import { Geo, Col, rgb, type V3 } from './geo';
import { PLAIN, GLASS, SIGN, layer } from './spec';
import { AVE, T as X, WH, BK, YE, RE, TE, BL, type Dir } from './avedata';

type Mat = Parameters<typeof layer>[0];
type P2 = [number, number];
const P = (l: Mat) => PLAIN + layer(l), shade = (c: V3, k: number): V3 => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
const NORM: Record<Dir, P2> = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] }, PANE: V3 = [60, 62, 64];

/** Facade types and storeys of the landmark fronts, before anything is built from the data. */
export function looks(d: ChunkData) { for (const b of d.b ?? []) { const a = AVE[b.i]; if (!a) continue; if (a.s) b.s = a.s; if (a.f) b.f = a.f; } }

/** A straight piece of wall, measured from its middle. u runs to the reader's right when facing the wall. */
interface Face { x: number; z: number; L: number; ux: number; uz: number; nx: number; nz: number }
function faces(b: BData, d: Dir): Face[] {
  const [nx, nz] = NORM[d], q = pts(b.p), ux = nz, uz = -nx, out: (Face & { o: number })[] = []; let far = -1e9, area = 0;
  q.forEach((p, i) => { const r = q[(i + 1) % q.length]; area += p[0] * r[1] - r[0] * p[1]; }); const s = area > 0 ? 1 : -1;
  q.forEach(([ax, az], i) => {
    const [bx, bz] = q[(i + 1) % q.length], L = Math.hypot(bx - ax, bz - az); if (L < 1.6 || (bz - az) / L * s * nx - (bx - ax) / L * s * nz < .9) return;
    const o = (ax + bx) / 2 * nx + (az + bz) / 2 * nz; far = Math.max(far, o); out.push({ x: (ax + bx) / 2, z: (az + bz) / 2, L, ux, uz, nx, nz, o });
  });
  return out.filter(f => f.o > far - 4.5).sort((a, e) => a.x * ux + a.z * uz - e.x * ux - e.z * uz);
}
const longest = (b: BData, d: Dir) => faces(b, d).sort((p, q) => q.L - p.L)[0];

export class Dresser {
  constructor(private T: Terrain, private g: Geo, private col: Col | null, private off: number) { }
  private pt(f: Face, s: number, o: number): P2 { return [f.x + f.ux * s + f.nx * o, f.z + f.uz * s + f.nz * o]; }
  private v(f: Face, s: number, o: number, y: number): V3 { const [x, z] = this.pt(f, s, o); return [x, y, z]; }
  private gy(f: Face, s = 0, o = 1) { const [x, z] = this.pt(f, s, o); return this.T.at(x, z) + .03; }
  /** A box on the wall: s along it, o from the wall to the middle of the box. */
  private bx(f: Face, s: number, o: number, y: number, w: number, h: number, d: number, m: Mat, c: V3) { const [x, z] = this.pt(f, s, o); this.g.set(P(m), c); this.g.box(x, y, z, w, h, d, f.ux, f.uz, true); }
  /** A window or door: kind 3 a lit shop window, 2 plain glass, 1 a glazed door. */
  private win(f: Face, s: number, o: number, y: number, w: number, h: number, kind = 3, c: V3 = PANE) { const [a, b] = this.pt(f, s - w / 2, o), [d, e] = this.pt(f, s + w / 2, o); this.g.set(GLASS, c, w, h, kind); this.g.wall(a, b, d, e, y, y + h, f.nx, f.nz, y); }
  /** Lettering facing straight out. The atlas cells are six times as wide as they are high. */
  private text(f: Face, i: number, s: number, o: number, y: number, w: number, h: number, bg: V3, fg: number) { const tw = Math.min(w, h * 6), [a, b] = this.pt(f, s - tw / 2, o), [c, d] = this.pt(f, s + tw / 2, o); this.g.set(SIGN, bg, tw, h, this.off + i, fg); this.g.wall(a, b, c, d, y, y + h, f.nx, f.nz, y); }
  /** A sign that sticks out over the pavement, readable from both sides. up turns the lettering on its side. */
  private blade(f: Face, i: number, s: number, y: number, w: number, h: number, bg: V3, fg: number, up = false) {
    const g = this.g, c = this.pt(f, s, .35 + w / 2); g.set(P('metal'), shade(bg, .7)); g.box(c[0], y, c[1], w, h, .12, f.nx, f.nz, true); const tw = up ? w : Math.min(w, h * 6), th = up ? Math.min(h, w * 6) : Math.min(h, tw / 3), y0 = y + (h - th) / 2;
    for (const e of [1, -1]) {
      const n: V3 = [f.ux * e, 0, f.uz * e], p = (k: number, yy: number) => this.v(f, s + e * .065, .35 + w / 2 - e * k * tw / 2, yy);
      g.set(SIGN, bg, up ? th : tw, up ? tw : th, this.off + i, fg); g.quad(p(-1, y0), p(1, y0), p(1, y0 + th), p(-1, y0 + th), n, up ? [0, tw, 0, 0, th, 0, th, tw] : [0, 0, tw, 0, tw, th, 0, th]);
    }
    this.bx(f, s, .2, y + h - .1, .05, .05, .5, 'metal', [40, 42, 44]);
  }
  building(b: BData) {
    const a = AVE[b.i]; if (!a?.x) return;
    const f: Record<string, (b: BData) => void> = { varsity: this.varsity, bank: this.bank, books: this.books, hmart: this.hmart, post: this.post, chapel: this.chapel, solstice: this.solstice, jones: this.jones, tudor: this.tudor, inn: this.inn, neptune: this.neptune, station: this.station, graduate: this.graduate }; f[a.x].call(this, b);
  }

  /** Varsity Theatre: stepped white front, yellow-framed reader boards, green edge, red letters. */
  private varsity(b: BData) {
    const F = faces(b, 'E'), L = F.reduce((s, q) => s + q.L, 0), f: Face = { ...F[0], L, x: Math.max(...F.map(q => q.x)) + .3, z: F.reduce((s, q) => s + q.z * q.L, 0) / L }, y = this.gy(f), lo = y - .7, top = b.g + b.e, W: V3 = [240, 237, 226], G = rgb('#1f6a4a'), Y = rgb('#d9a53a'), B: V3 = [246, 244, 236];
    this.bx(f, 0, -.2, lo, L, top - lo + .6, .5, 'plaster', W); [[.98, 1.2], [.8, 2.2], [.62, 3], [.44, 3.6]].forEach(([w, h], i) => this.bx(f, 0, -.4, top, L * w, h, .6 + i * .05, 'plaster', shade(W, .98 - i * .02))); for (let i = 0; i < 4; i++) this.bx(f, 0, .06, top - 1.2 - i * .55, L * (.96 - i * .04), .12, .16, 'concrete', shade(W, .8));
    this.bx(f, 0, .12, y + 5.6, L * .96, .5, .3, 'concrete', shade(W, .86)); for (let i = 0; i < 22; i++) this.bx(f, ((i + .5) / 22 - .5) * L * .94, .3, y + 5.66, .2, .3, .14, 'concrete', shade(W, .75));
    this.bx(f, 0, .95, y + 2.95, L - .5, .38, 1.9, 'metal', G); this.bx(f, 0, .8, y + 3.33, L * .36, 1.45, 1.5, 'metal', [226, 214, 176]); this.text(f, X.varsity, 0, 1.57, y + 3.45, L * .36, 1.1, [236, 226, 196], RE);
    for (const e of [-1, 1]) {
      const s = e * L * .325, bw = L * .3; this.bx(f, s, 1.05, y + 3.33, bw, 1.75, 2, 'metal', Y); this.bx(f, s, 2.06, y + 3.45, bw - .3, 1.5, .05, 'plaster', B); [X.now1, X.now2, X.now3].forEach((t, i) => this.text(f, t, s, 2.1, y + 4.42 - i * .46, bw - .4, .42, B, i ? BK : RE));
      const [x, z] = this.pt(f, s + e * bw / 2, 1.05), nx = f.ux * e, nz = f.uz * e, q: Face = { x, z, L: 2, nx, nz, ux: nz, uz: -nx }; this.bx(q, 0, .02, y + 3.5, 1.8, 1.4, .04, 'plaster', B); this.text(q, X.varsity, 0, .05, y + 3.9, 1.75, .5, B, RE);
    }
    for (const s of [-4.8, -3.2, 3.2, 4.8]) { this.bx(f, s, .1, y + .75, 1.15, 1.7, .1, 'metal', [30, 32, 36]); this.bx(f, s, .155, y + .85, 1, 1.5, .02, 'plaster', ({ '-4.8': [44, 74, 126], '-3.2': [128, 40, 36], '3.2': [58, 44, 92], '4.8': [34, 84, 78] } as Record<string, V3>)[s]); }
    for (const s of [-1.4, 0, 1.4]) { this.win(f, s, .08, y, 1.2, 2.4, 1, [40, 32, 26]); for (const e of [-.66, .66]) this.bx(f, s + e, .1, y, .1, 2.5, .12, 'metal', [60, 50, 40]); }
  }
  /** University State Bank: white glazed blocks, tall dark windows, a clock over the corner door. */
  private bank(b: BData) {
    const W: V3 = [243, 242, 236], top = b.g + b.e;
    for (const d of ['W', 'S'] as Dir[]) for (const f of faces(b, d)) { if (f.L < 8) continue; const y = this.gy(f), n = Math.round(f.L / 4.2); for (let i = 0; i <= n; i++) { const s = (i / n - .5) * (f.L - .8); if (d === 'W' && i / n < .3) continue; this.bx(f, s, .2, y - 1.2, .75, top - y + .9, .4, 'plaster', W); this.bx(f, s, .26, top - .95, 1, .5, .55, 'plaster', shade(W, 1.04)); this.bx(f, s, .24, y - 1.2, .95, 2, .5, 'plaster', shade(W, .95)); } this.bx(f, 0, .3, top - .42, f.L, .5, .6, 'plaster', W); }
    const q = pts(b.p), k = Math.SQRT1_2, f: Face = { x: Math.min(...q.map(p => p[0])) + 1.05, z: Math.max(...q.map(p => p[1])) - 1.05, L: 3, nx: -k, nz: k, ux: k, uz: k }, y = this.gy(f, 0, 1.6); this.bx(f, 0, .1, y - 1, 3.4, top - y + 1.3, .9, 'plaster', W);
    for (const e of [-1, 1]) { const [x, z] = this.pt(f, e * 1.35, .72); this.g.set(P('plaster'), shade(W, 1.03)); for (let a = 0; a < 3; a++) { const c = Math.cos(a * Math.PI / 6), s = Math.sin(a * Math.PI / 6); this.g.box(x, y - 1, z, .42, top - y - .2, .42, c * f.ux - s * f.uz, s * f.ux + c * f.uz); } this.bx(f, e * 1.35, .72, top - 1.5, .75, .5, .75, 'plaster', W); }
    this.bx(f, 0, .6, y + 3.35, 2.3, .62, .6, 'plaster', shade(W, .9)); this.text(f, X.bank, 0, .915, y + 3.48, 2.2, .36, shade(W, .9), BK); this.win(f, 0, .57, y, 1.9, 3, 1, [52, 40, 30]); this.win(f, 0, .57, y + 6.1, 1.8, Math.max(1.2, top - y - 7.9));
    for (const [r, t, c] of [[.66, .5, [150, 120, 60]], [.55, .56, [246, 244, 234]]] as [number, number, V3][]) for (let a = 0; a < 9; a++) { const h = r * (1 - 2 * a / 9), h2 = r * (1 - 2 * (a + 1) / 9), m = (h + h2) / 2; this.bx(f, 0, .6, y + 4.95 + h2, 2 * Math.sqrt(r * r - m * m), h - h2 + .002, t, 'plaster', c); }
    this.bx(f, 0, .89, y + 4.95, .05, .42, .03, 'metal', [20, 20, 22]); this.bx(f, .14, .89, y + 4.93, .3, .05, .03, 'metal', [20, 20, 22]);
  }
  /** University Book Store: brick piers under a wide white canopy with a purple edge, display windows behind. */
  private books(b: BData) {
    const f = longest(b, 'W'), y = this.gy(f), n = 9, pu = rgb('#4b2e83'), br: V3 = [150, 132, 118], bay = f.L / n; this.bx(f, 0, .08, y - 1.8, f.L, 6.1, .16, 'panel', [58, 56, 60]);
    for (let i = 0; i < n; i++) {
      const s = (i + .5) * bay - f.L / 2, w = bay - .9, g0 = this.gy(f, s), door = i === 4; for (let k = 0; k < 3; k++) { const c = s + (k - 1) * w / 3; this.win(f, c, .18, g0 + (door ? 0 : .45), w / 3, door ? 2.6 : 2.75, door ? 1 : 3, door ? [150, 150, 148] : PANE); this.bx(f, c - w / 6, .2, g0, .07, 3.2, .08, 'metal', [190, 190, 188]); }
      if (door) this.bx(f, s, .9, g0 - 1, w, 1.02, 1.8, 'concrete', [150, 130, 112]); else { this.bx(f, s, .2, g0 + .5, w, .5, .03, 'plaster', i % 2 ? pu : rgb('#d9b23a')); this.bx(f, s, .25, g0 - 1.2, w, 1.62, .3, 'brick', br); }
    }
    for (let i = 0; i <= n; i++) { const s = i * bay - f.L / 2, g0 = this.gy(f, s), [x, z] = this.pt(f, s, .55); this.bx(f, s, .55, g0 - 1.4, .8, y + 4.9 - g0, .9, 'brick', br); this.col?.box(x, g0 - 1, z, .8, 4.4, .9, f.ux, f.uz); }
    this.bx(f, 0, 1.25, y + 3.5, f.L + .3, .62, 2.5, 'plaster', [226, 222, 214]); this.bx(f, 0, 2.53, y + 3.42, f.L + .34, .78, .08, 'metal', pu); this.bx(f, 0, 2.58, y + 3.25, 7.4, 1.2, .1, 'metal', shade(pu, .8)); this.text(f, X.ubook, 0, 2.645, y + 3.3, 7.2, 1.1, shade(pu, .85), WH);
    for (const e of [-.36, 0, .36]) this.blade(f, X.ubook, e * f.L, y + 5.2, 1, 5.4, pu, WH, true); this.bx(f, 0, .3, b.g + b.e - .5, f.L, 1.2, .6, 'plaster', [224, 212, 188]);
  }
  private hmart(b: BData) {
    const f = longest(b, 'W'), top = b.g + b.e, W: V3 = [214, 211, 202], blue = rgb('#2b63b5'); this.bx(f, .4, -.1, top - .2, f.L * .66, 1.9, .45, 'plaster', W); this.bx(f, -2.6, .16, top + .12, 1.15, 1.25, .12, 'metal', rgb('#c9202c')); this.text(f, X.hmart, 1.2, .14, top + .25, 6, 1, W, BL); this.bx(f, 1.2, .2, top - .42, 4, .5, .1, 'metal', blue); this.text(f, X.asian, 1.2, .26, top - .39, 3.8, .44, blue, WH);
  }
  /** Post office: white wall, big steel windows, plain lettering along the top. */
  private post(b: BData) {
    const f = longest(b, 'W'), y = this.gy(f), top = b.g + b.e, W: V3 = [238, 236, 228], F: V3 = [38, 42, 52], h = 4.1, w = 3.1; this.bx(f, 0, .06, y - 1.5, f.L, top - y + 1.5, .12, 'plaster', W); this.text(f, X.post, 0, .13, top - 1.3, f.L * .8, .95, W, BK); this.text(f, X.post2, 0, .13, top - 1.95, f.L * .4, .55, W, BK); this.bx(f, 0, .12, y - 1.5, f.L, 2.4, .24, 'stone', shade(W, .93));
    for (let i = 0; i < 4; i++) { const s = (i - 1.5) * f.L / 4.3; this.bx(f, s, .14, y + 1.3, w + .3, h + .3, .1, 'metal', shade(W, .85)); this.win(f, s, .2, y + 1.45, w, h, 2, [40, 44, 50]); for (let k = 0; k <= 5; k++) this.bx(f, s + (k / 5 - .5) * w, .22, y + 1.45, .05, h, .04, 'metal', F); for (let k = 0; k <= 6; k++) this.bx(f, s, .22, y + 1.42 + k * h / 6, w, .05, .04, 'metal', F); }
  }
  /** Chapel on the Ave: tan brick, a deep covered entrance, a purple upright sign. */
  private chapel(b: BData) {
    const f = longest(b, 'W'), y = this.gy(f), br = rgb(b.c), pu = rgb('#5a35a0'), s = f.L * .22; this.bx(f, -f.L * .2, .5, y - 1, f.L * .4, 1.75, 1, 'concrete', [172, 168, 160]); this.bx(f, s, 1, y + 3.4, f.L * .42, 1.1, 2, 'brick', br); this.bx(f, s, .12, y, f.L * .36, 3.3, .1, 'panel', [46, 38, 32]);
    for (let i = 0; i < 4; i++) this.win(f, s + (i - 1.5) * 1.5, .19, y, 1.3, 2.6, i === 1 || i === 2 ? 1 : 3, [96, 58, 32]); for (const e of [-1, 1]) this.bx(f, s + e * f.L * .2, 1, y - 1, .7, 4.4, 2, 'brick', br); this.blade(f, X.chapel, -1.2, y + 1.2, 1, 5, pu, WH, true); this.bx(f, s, 2.06, y + 3.6, 4.4, .7, .06, 'metal', pu); this.text(f, X.chapel, s, 2.1, y + 3.62, 4.2, .66, pu, WH);
  }
  /** Cafe Solstice: a steel and glass awning on timber posts over the terrace. */
  private solstice(b: BData) {
    const f = longest(b, 'W'), y = this.gy(f), st: V3 = [150, 154, 156], o = 2.6, g = this.g; g.set(P('metal'), st); for (let i = 0; i <= 8; i++) { const s = (i / 8 - .5) * (f.L - .4); g.beam(this.v(f, s, .2, y + 4.2), this.v(f, s, o, y + 3.3), .07); } for (const d of [.9, 1.75, o]) g.beam(this.v(f, -f.L / 2 + .2, d, y + 4.2 - d * .36), this.v(f, f.L / 2 - .2, d, y + 4.2 - d * .36), .06); for (const e of [-1, 1]) this.bx(f, e * (f.L / 2 - .3), o, y - .5, .28, 3.8, .28, 'planks', [86, 62, 44]);
  }
  /** Jones Playhouse: brown brick with a dark seamed metal roof leaning back over the street side. */
  private jones(b: BData) {
    const f = longest(b, 'E'), y = this.gy(f), M: V3 = [92, 90, 88], L = f.L / 2 - .2, g = this.g; g.set(P('metal'), M); g.quad(this.v(f, -L, .9, y + 4), this.v(f, L, .9, y + 4), this.v(f, L, .1, y + 8.2), this.v(f, -L, .1, y + 8.2), [f.nx * .96, .28, f.nz * .96], [0, 0, 2 * L, 0, 2 * L, 4.3, 0, 4.3]); g.set(P('metal'), shade(M, .75)); for (let i = 0; i <= 24; i++) { const s = (i / 12 - 1) * L; g.beam(this.v(f, s, .93, y + 4), this.v(f, s, .13, y + 8.2), .05); }
    this.bx(f, 0, .5, y + 3.75, 2 * L, .28, 1, 'metal', shade(M, .7)); this.text(f, X.jones, 0, .16, y + 2.8, 8, .8, rgb(b.c), WH); for (const s of [-8, -5.6, 5.6, 8]) if (Math.abs(s) < L - 1) this.win(f, s, .1, y + .4, 2, 2.4); for (const s of [-1, 1]) this.win(f, s, .1, y, 1.8, 2.5, 1, [44, 40, 38]);
  }
  /** Black beams on pale plaster over Thai Tim. */
  private tudor(b: BData) {
    const f = longest(b, 'E'), y = this.gy(f) + 3.9, top = b.g + b.e, L = f.L * .3, s0 = f.L / 2 - L / 2, D: V3 = [38, 32, 28]; this.bx(f, s0, .1, y, L, top - y + .5, .14, 'plaster', [226, 219, 200]); for (let i = 0; i <= 8; i++) this.bx(f, s0 + (i / 8 - .5) * L, .2, y, .16, top - y + .5, .08, 'planks', D); for (const t of [0, .5, 1]) this.bx(f, s0, .21, y + t * (top - y + .3), L, .18, .08, 'planks', D); for (const t of [-.25, .25]) this.win(f, s0 + t * L, .25, y + .7, 1, 1.3, 2);
  }
  /** College Inn: cream plaster with dark half-timbering, a row of steep gables, a dark roof. */
  private inn(b: BData) {
    const top = b.g + b.e, D: V3 = [66, 46, 36], R: V3 = [78, 76, 76], g = this.g;
    for (const [d, n] of [['S', 4], ['W', 1], ['N', 4]] as [Dir, number][]) {
      const f = longest(b, d), gw = f.L / n, y = this.gy(f) + 3.9, hh = Math.min(4.6, gw * .62), dp = 6.8, w = gw * .46, b0 = top + .1, nb = Math.max(2, Math.round(f.L / 3.6));
      for (let i = 0; i <= nb; i++) this.bx(f, (i / nb - .5) * (f.L - .2), .06, y, .2, top - y + .1, .14, 'planks', D); for (const yy of [y, (y + top) / 2 + .2, top]) this.bx(f, 0, .07, yy, f.L, .2, .16, 'planks', D);
      for (let i = 0; i < n; i++) {
        const s = (i + .5) * gw - f.L / 2, q = (t: number, o: number, yy: number) => this.v(f, s + t, o, yy), l = Math.hypot(w + .3, hh + .4); g.set(P('plaster'), rgb(b.c)); g.tri(q(-w, .04, b0), q(w, .04, b0), q(0, .04, b0 + hh), [f.nx, 0, f.nz], [0, 0, 2 * w, 0, w, hh]);
        g.set(P('planks'), D); for (const t of [-.5, 0, .5]) g.beam(q(t * w, .08, b0), q(t * w, .08, b0 + hh * (1 - Math.abs(t)) - .1), .18); g.beam(q(-w * .62, .08, b0 + hh * .38), q(w * .62, .08, b0 + hh * .38), .18); for (const e of [-1, 1]) g.beam(q(e * (w + .3), .45, b0 - .35), q(0, .45, b0 + hh + .12), .26);
        g.set(P('shingle'), R); for (const e of [-1, 1]) { const a = q(e * (w + .35), .5, b0 - .4), c = q(e * (w + .35), -dp, b0 - .4), u = q(0, -dp, b0 + hh + .15), v = q(0, .5, b0 + hh + .15); g.quad(a, c, u, v, [f.ux * e * hh / l, (w + .3) / l, f.uz * e * hh / l], [0, 0, dp, 0, dp, l, 0, l]); this.col?.quad(a, c, u, v); }
        for (const t of [-.25, .25]) this.win(f, s + t * w, .1, b0 + .3, .8, 1.15, 2);
      }
    }
  }
  /** Neptune Theatre: the blue-green curved reader board with its lettering on top. */
  private neptune(b: BData) {
    const f: Face = { ...faces(b, 'N').reduce((p, q) => Math.abs(q.x + 634) < Math.abs(p.x + 634) ? q : p), x: -634, z: -352.2, L: 9 }, y = this.gy(f, 0, 2), te = rgb('#3fa58c'), bl = rgb('#274a86'), K: V3 = [24, 26, 30], w = 8.6;
    this.bx(f, 0, .6, y - 1, w + .2, 4.6, 1.2, 'plaster', [138, 59, 42]); this.bx(f, 0, 2, y + 3.3, w, .3, 2.4, 'metal', bl); this.bx(f, 0, 2, y + 3.6, w - .2, .3, 2.5, 'metal', rgb('#d8b048')); this.bx(f, 0, 1.9, y + 3.9, w - 1, 2.6, 2.2, 'metal', K); for (let i = 0; i < 5; i++) for (const e of [-1, 1]) this.bx(f, e * (w / 2 - .35), 1.92, y + 3.95 + i * .52, .75, .42, 2.3, 'metal', te);
    this.bx(f, 0, 1.95, y + 6.5, w, .35, 2.35, 'metal', bl); for (let i = 0; i < 3; i++) this.text(f, X.live, 0, 3.01, y + 4.1 + i * .78, w - 1.6, .74, K, i === 1 ? YE : RE); this.bx(f, 0, 3.06, y + 6.82, 7.2, 1.3, .1, 'metal', te); this.text(f, X.neptune, 0, 3.12, y + 6.87, 7, 1.2, te, WH);
    for (const e of [-1, 1]) { const [x, z] = this.pt(f, e * (w / 2 + .03), 1.95), nx = f.ux * e, nz = f.uz * e, q: Face = { x, z, L: 2, nx, nz, ux: nz, uz: -nx }; this.text(q, X.neptune, 0, .03, y + 4.9, 2, .5, K, TE); } for (const s of [-2.4, -.8, .8, 2.4]) this.win(f, s, 1.21, y, 1.44, 2.5, 1, [70, 40, 30]);
  }
  /** U District Station: a patchwork of dark slate panels, a glass mouth, the light rail sign. */
  private station(b: BData) {
    for (const d of ['E', 'S', 'W'] as Dir[]) for (const f of faces(b, d)) {
      if (f.L < 4) continue; const top = b.g + b.e, y = this.gy(f), n = Math.round(f.L / 1.25), H = top - y + .4, m = Math.max(1, Math.round(H / .85)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = hash(i * 7 + b.i, j * 13 + (f.L | 0)), c = .62 + k * .8; this.bx(f, (i + .5) * f.L / n - f.L / 2, .04 + k * .05, y - .4 + j * H / m, f.L / n - .03, H / m - .03, .08, 'panel', [78 * c, 82 * c, 84 * c]); }
      if (d === 'E') continue; const w = Math.min(9, f.L * .55); for (let i = 0; i < 6; i++) { this.win(f, ((i + .5) / 6 - .5) * w, .16, y, w / 6, 3.4, i === 2 || i === 3 ? 1 : 3, [60, 64, 66]); this.bx(f, (i / 6 - .5) * w, .2, y, .08, 3.4, .1, 'metal', [180, 184, 186]); }
      this.bx(f, 0, 1.6, y + 3.5, w + 1.4, .28, 3.2, 'metal', [196, 200, 202]); this.bx(f, 0, 3.15, y + 3.76, 4.6, .8, .1, 'metal', [40, 44, 48]); this.text(f, X.station, 0, 3.22, y + 3.78, 4.5, .75, [40, 44, 48], WH); this.blade(f, X.link, w / 2 + 1.6, y + 3, 1.6, .7, rgb('#0b6bb5'), WH);
    }
  }
  private graduate(b: BData) { const f = longest(b, 'E'); this.blade(f, X.grad, f.L / 2 - .8, b.g + 5.5, 1.1, 6.5, rgb('#161b26'), WH, true); for (const d of ['E', 'N'] as Dir[]) for (const q of faces(b, d)) this.bx(q, 0, .1, b.g + b.e - 2.2, q.L, 2.5, .2, 'panel', [30, 38, 52]); }

  /** Overhead trolley wires along the Ave, hung from cross wires. */
  wires(cx: number, cz: number) {
    const x0 = cx * 128, z0 = cz * 128; for (let z = Math.ceil(z0 / 16) * 16; z < z0 + 128; z += 16) {
      const x = aveX(z); if (z < NORTH + 8 || z > 180 || x < x0 || x >= x0 + 128) continue; const y = this.T.at(x, z) + 5.9, e = aveX(z + 16), y2 = this.T.at(e, z + 16) + 5.9;
      this.g.set(P('metal'), [46, 48, 50]); for (const o of [-2.9, -2.3, 2.3, 2.9]) this.g.beam([x + o, y, z], [e + o, y2, z + 16], .028); if (z % 48 === 0) this.g.beam([x - 8.6, y + .9, z], [x + 8.6, y + .9, z], .024);
    }
  }
  /** Power lines between the wooden poles north of 52nd. */
  lines(cz: number) {
    const z0 = cz * 128, S = 32; for (let i = Math.floor((z0 - 9) / S); i * S + 9 < z0 + 128; i++) { const z = i * S + 9, e = z + S; if (z < z0 || z < TOP + 14 || e > NORTH - 12) continue; const X = (q: number) => aveX(q) - HALF - .7, a = this.T.at(X(z), z), b = this.T.at(X(e), e); this.g.set(P('metal'), [38, 39, 41]);
      for (const [o, y] of [[-1.1, 10.95], [-.5, 10.95], [.5, 10.95], [1.1, 10.95], [.9, 9.95], [0, 8.2], [0, 7.7]]) { let p: [number, number, number] = [X(z) + .16, a + y, z + o * 0]; p[0] += o; for (let k = 1; k <= 4; k++) { const t = k / 4, q: [number, number, number] = [X(z) + (X(e) - X(z)) * t + .16 + o, a + (b - a) * t + y - 4 * .55 * t * (1 - t), z + S * t]; this.g.beam(p, q, .022); p = q; } } }
  }
}

// ---------- the street itself
const LINE: P2[] = [[-1441, -570.5], [-1396, -570.2], [-1268, -569.5], [-1140, -568.7], [-1012, -567.9], [-900, -567], [-765, -566.65], [-628, -567.4], [-500, -568.1], [-362, -569.33], [-244, -570], [-116, -571.15], [12, -572.4], [131, -573.46], [201, -574.27], [288, -575.84], [330, -576]];
/** The middle of the Ave at a given z. */
export const aveX = (z: number) => { let i = 1; while (i < LINE.length - 1 && LINE[i][0] < z) i++; const [a, x] = LINE[i - 1], [b, w] = LINE[i]; return x + (w - x) * Math.min(1.2, Math.max(-.2, (z - a) / (b - a))); };
/** Where the Ave ends at Ravenna Boulevard, and where the poles and slanted parking of its north end begin. */
const TOP = -1436, NORTH = -936;
/** Cross streets: middle, and half width of the stretch that stays clear. */
const CROSS: P2[] = [[-1441, 20], [-1270, 12], [-1163, 14], [-936, 12], [-765, 17], [-564, 12], [-362, 17], [-198, 12], [-34, 12], [130, 12], [215, 24], [296, 14]];
const onAve = (x: number, z: number, r: number) => z > TOP && z < 330 && Math.abs(x - aveX(z)) < r, HALF = 5.6;

/** Widens the Ave to its real width and fills the kerbs: parked cars, trees, lamps with banners, sandwich boards. */
export function dress(d: ChunkData, cx: number, cz: number) {
  const x0 = cx * 128, z0 = cz * 128; if (x0 > -540 || x0 + 128 < -600 || z0 > 330 || z0 + 128 < TOP) return;
  for (const r of d.r ?? []) { const p = r.p, n = p.length; if (!r.x && (r.c === 'sec' || r.c === 'ter' && p[1] < -765) && !r.o && onAve(p[0], p[1], 3) && Math.abs(p[n - 1] - p[1]) > Math.abs(p[n - 2] - p[0])) { r.w = HALF * 2; r.m = 1; } }
  { const a = Math.max(z0 - 20, -1148), b = Math.min(z0 + 148, NORTH - 13); if (b > a) { const q: number[] = []; for (let z = a; z <= b; z += 16) q.push(aveX(z) + HALF + .7, z); q.push(aveX(b) + HALF + .7, b); if (q.length > 3) (d.r ??= []).push({ k: 'A', c: 'ser', sv: 'par', w: 3.6, m: 1, p: q } as never); } } // the kerb steps back for cars parked at an angle
  const t = d.t ??= []; for (let i = 0; i < t.length; i += 5) if (onAve(t[i], t[i + 1], 10)) t[i + 3] = 0; // plane trees and locusts, no firs
  for (let i = t.length - 5; i >= 0; i -= 5) if (atFront(t[i], t[i + 1], .6)) t.splice(i, 5);
  const mine = (x: number, z: number) => x >= x0 && x < x0 + 128 && z >= z0 && z < z0 + 128, cross = (z: number, m = 0) => CROSS.some(([c, w]) => Math.abs(z - c) < w + m), each = (step: number, shift: number, f: (z: number) => void) => { for (let i = Math.floor((z0 - shift) / step); i * step + shift < z0 + 128; i++) f(i * step + shift); };
  const p = d.p = (d.p ?? []).filter(q => !(q[0] !== 'busstop' && atFront(q[1], q[2], .4)) && (!onAve(q[1], q[2], 9) || q[0] !== 'lamp' && q[0] !== 'vending' && (q[0] !== 'streetlamp' || cross(q[2], 3))));
  for (const q of p) if (['busstop', 'bin', 'recycle', 'vending', 'hydrant', 'postbox', 'bikerack', 'bench'].includes(q[0]) && onAve(q[1], q[2], 11)) { const a = aveX(q[2]), s = q[1] > a ? 1 : -1, o = HALF + (q[0] === 'busstop' ? 1.5 : 1); if (Math.abs(q[1] - a) < o) q[1] = a + s * o; }
  const stop = (z: number, s: number, r: number) => p.some(q => q[0] === 'busstop' && Math.abs(q[2] - z) < r && (q[1] - aveX(z)) * s > 0), zeb = (d.r ?? []).filter(r => r.x && onAve(r.p[0], r.p[1], 9)).map(r => r.p[1]), clear = (x: number, z: number, r: number) => !p.some(q => Math.hypot(q[1] - x, q[2] - z) < r);
  const v = d.v = (d.v ?? []).filter(c => !onAve(c[0], c[1], 8)), DECK = [-63, -59.6, -56.2, -52.8], EAT: [string, number][] = [['uddeckr', 29], ['uddeckc', -4], ['uddeckp', -74], ['uddecko', -171]], ANG = (z: number) => z < NORTH - 14 && z > -1147, fair = (z: number) => z < -786 && z > NORTH + 16;
  for (const s of [1, -1]) {
    each(5.9, 0, z => { const x = aveX(z) + s * (HALF - 1.08); if (!mine(x, z) || z < TOP + 22 || z > 285 || fair(z) || s > 0 && ANG(z) || s < 0 && EAT.some(q => Math.abs(q[1] - z) < 6.2) || cross(z, 3.5) || zeb.some(q => Math.abs(q - z) < 7) || stop(z, s, 16) || (s > 0 && DECK.some(q => Math.abs(q - z) < 5)) || hash(z * 10 | 0, s + 3) < .17) return; v.push([x, z, s > 0 ? Math.PI : 0]); });
    each(29, s > 0 ? 0 : 14.5, z => { const x = aveX(z) + s * (HALF + .55); if (mine(x, z) && z > NORTH && !cross(z, -2) && !atFront(x, z, -.8)) p.push(['avelamp', x, z, s > 0 ? -Math.PI / 2 : Math.PI / 2]); });
    each(14.5, 7.2, z => { const x = aveX(z) + s * (HALF + .75) + (s > 0 && ANG(z) ? 2.6 : 0); if (!mine(x, z) || atFront(x, z, 1) || cross(z, 1) || !clear(x, z, 2.6) || stop(z, s, 6) || hash(z | 0, s + 9) < .22) return; for (let i = 0; i < t.length; i += 5) if (Math.hypot(t[i] - x, t[i + 1] - z) < 8) return; t.push(x, z, 9.5 + hash(z | 0, 4) * 4, 0, 2.7 + hash(z | 0, 6) * .9); });
    each(17, 3, z => { const x = aveX(z) + s * (HALF + 1.7 + hash(z | 0, 2) * .4); if (mine(x, z) && !atFront(x, z, 1) && z < 120 && z > TOP && !cross(z, 4) && clear(x, z, 1.6) && hash(z | 0, s + 31) > .45) p.push([hash(z | 0, 8) > .5 ? 'aframe' : 'aframe2', x, z, hash(z | 0, 3) > .5 ? 0 : Math.PI]); });
  }
  each(2.9, .8, z => { const x = aveX(z) + HALF - .35; if (mine(x, z) && ANG(z) && hash(z * 10 | 0, 61) > .22 && !cross(z, 5) && !zeb.some(q => Math.abs(q - z) < 6)) v.push([x, z, Math.PI - .95]); });
  each(32, 9, z => { const x = aveX(z) - HALF - .7; if (mine(x, z) && z < NORTH - 12 && z > TOP + 14 && !cross(z, -3)) p.push(['udpole', x, z, Math.PI / 2]); });
  for (const s of [1, -1]) each(3.6, 1, z => { const x = aveX(z) + s * (HALF - 1.7); if (mine(x, z) && fair(z) && hash(z | 0, s + 71) > .16) p.push([hash(z | 0, s + 72) > .4 ? 'udtentw' : 'udtentg', x, z, s > 0 ? Math.PI / 2 : -Math.PI / 2]); }); // Saturday's farmers market, 50th to 52nd
  for (const s of [1, -1]) each(47, s > 0 ? 11 : 33, z => { const x = aveX(z) + s * (HALF + .7) + (s > 0 && ANG(z) ? 2.6 : 0); if (mine(x, z) && !cross(z, 1) && !atFront(x, z, .4) && clear(x, z, 1.2)) p.push(['udmeter', x, z, s > 0 ? Math.PI / 2 : -Math.PI / 2]); const b = z + 7, X = aveX(b) + s * (HALF + .8) + (s > 0 && ANG(b) ? 2.6 : 0); if (mine(X, b) && !cross(b, 1) && !atFront(X, b, .4) && clear(X, b, 1.4) && !p.some(q => /bin|recycle/.test(q[0]) && Math.hypot(q[1] - X, q[2] - b) < 14)) p.push(['udbins', X, b, s > 0 ? Math.PI / 2 : -Math.PI / 2]); });
  for (const [n, z] of EAT) { const x = aveX(z) - HALF + 1.12; if (mine(x, z)) p.push([n, x, z, Math.PI]); }
  for (const q of p) { if (q[0] === 'busstop' && onAve(q[1], q[2], 12)) q[0] = 'udshelter'; if (q[0] === 'bin' && onAve(q[1], q[2], 11)) q[0] = 'udbins'; }
  for (const z of DECK) { const x = aveX(z) + HALF - .9; if (mine(x, z)) p.push(['redtable', x, z, 0]); } // tables outside Bulldog News stand on a deck in the kerb lane
}
