/** Pieces used all over the library, and the bookkeeping for one build: a mesh per zone, copies of furniture, collision, lamps. */
import { Matrix4 } from 'three';
import { Board, Mesh, pointed, foil, rect, spline, add, type P2, type V3, DAY, LAMP } from './mesh';

export const STONE = '#c8b596', DARKST = '#b09c7e', PALE = '#d9d2c2', OAK = '#c08a4a', DOAK = '#7d5231', BRONZE = '#5b4a35', GOLD = '#c79a45', TAUPE = '#a59a8a', IRON = '#23211f';
export interface Hit { v: number[]; i: number[] }
/** Collision triangles in the local frame. */
export class Solid implements Hit {
  v: number[] = []; i: number[] = [];
  quad(a: V3, b: V3, c: V3, d: V3) { const k = this.v.length / 3; this.v.push(...a, ...b, ...c, ...d); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  /** Upright sheet along a run of (x, z) points. */
  wall(p: number[], y0: number, y1: number) { for (let i = 0; i + 3 < p.length; i += 2) this.quad([p[i], y0, p[i + 1]], [p[i + 2], y0, p[i + 3]], [p[i + 2], y1, p[i + 3]], [p[i], y1, p[i + 1]]); }
  box(x: number, y: number, z: number, w: number, h: number, d: number, ry = 0) { const c = Math.cos(ry), s = Math.sin(ry), p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2 * c + b * d / 2 * s, z - a * w / 2 * s + b * d / 2 * c]); this.wall([...p.flat(), ...p[0]], y, y + h); this.quad([p[0][0], y + h, p[0][1]], [p[1][0], y + h, p[1][1]], [p[2][0], y + h, p[2][1]], [p[3][0], y + h, p[3][1]]); }
  floor(x0: number, z0: number, x1: number, z1: number, y: number, y2 = y, alongX = true) { const f = (x: number, z: number) => alongX ? y + (y2 - y) * (x - x0) / (x1 - x0) : y + (y2 - y) * (z - z0) / (z1 - z0); this.quad([x0, f(x0, z0), z0], [x1, f(x1, z0), z0], [x1, f(x1, z1), z1], [x0, f(x0, z1), z1]); }
}
export interface Copies { m: number[]; }
/** A door that swings or slides: hinge line, width, height, closed turn, swing. look picks the leaf. */
export interface Leaf { zone: number; look: 'oak' | 'studded' | 'front' | 'lift'; x: number; y: number; z: number; w: number; h: number; ry: number; swing: number; group: number }
export interface Lampost { zone: number; p: V3 }
export interface Chair { zone: number; p: V3; r: number }
export class Work {
  mesh: Mesh[] = []; glass: Mesh[] = []; hit = new Solid(); copies: Record<string, { zone: number; m: number[] }[]> = {}; leaves: Leaf[] = []; chairs: Chair[] = []; z = 0; private seed = 7; /** Texts on signs, in the order they are drawn on the sign sheet. */ labels: string[] = [];
  constructor(n: number) { for (let i = 0; i < n; i++) { this.mesh.push(new Mesh()); this.glass.push(new Mesh()); } }
  get g() { return this.mesh[this.z]; } get gl() { return this.glass[this.z]; }
  label(s: string) { const i = this.labels.indexOf(s); return i >= 0 ? i : this.labels.push(s) - 1; }
  rnd() { this.seed = Math.imul(this.seed, 1103515245) + 12345 & 0x7fffffff; return this.seed / 0x7fffffff; }
  copy(n: string, x: number, y: number, z: number, ry = 0, s = 1, mirror = false) { const m = new Matrix4().makeRotationY(ry).setPosition(x, y, z); if (s !== 1 || mirror) m.scale({ x: mirror ? -s : s, y: s, z: s } as never); const L = this.copies[n] ??= []; let c = L.find(q => q.zone === this.z); if (!c) L.push(c = { zone: this.z, m: [] }); c.m.push(...m.elements); }
  /** Draws in both meshes with the same shift. */
  move(x: number, y: number, z: number, ry: number, f: () => void) { this.g.move(x, y, z, ry, () => this.gl.move(x, y, z, ry, f)); }
}
/** Upright prism over a run of (x, z) points. Closed runs always face out; for open ones left of travel is out. */
export const prism = (g: Mesh, p: P2[], prof: P2[], close = false, s = 1) => g.sweep(p.map(([x, z]): V3 => [x, 0, z]), prof, [0, 1, 0], close ? Math.sign(p.reduce((a, [x, z], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * z; }, 0)) : s, close);
/** Half circle bulge between two points of an outline, for engaged shafts. */
export const bulge = (a: P2, b: P2, n = 5, k = 1): P2[] => { const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, dx = (b[0] - a[0]) / 2, dz = (b[1] - a[1]) / 2; return Array.from({ length: n + 1 }, (_, i): P2 => { const t = Math.PI * i / n; return [cx - dx * Math.cos(t) + dz * Math.sin(t) * k, cz - dz * Math.cos(t) - dx * Math.sin(t) * k]; }); };
export const WINDOW: P2[] = [[.3, 0], [.3, .05], [.22, .09], [.17, .05], [.12, .08], [.04, .06], [0, 0], [0, -.08], [-.06, -.1], [-.06, -.22]];
/** How much daylight a pane passes on, as a tint. */
export const grey = (k: number) => '#' + Math.round(255 * k ** (1 / 2.2)).toString(16).padStart(2, '0').repeat(3);
/** Bays of leaded glass: two lancets and a foiled head behind stone tracery. B lies on the wall, its origin at the middle of the window at floor level. c0 is how deep the glass sits. */
export function lancets(w: Work, B: Board, y0: number, ys: number, hw: number, rise: number, c0: number, seed: number, two = true, col = STONE, day = 1, bothSides = false) {
  const { g, gl } = w, top = ys + rise, out = pointed(0, hw, y0, ys, rise, 9), y1 = y0 + .12; const lw = two ? hw * .43 : hw - .13, lx = two ? hw * .5 : 0, lt = two ? ys - .15 : ys, lr = two ? lw * 1.7 : rise - .16, L = (e: number) => pointed(e * lx, lw, y1, lt, lr, 6), holes: P2[][] = two ? [L(-1), L(1)] : [L(0)];
  if (two) { const cy = lt + lr + (top - lt - lr) * .42 - .12, r = hw * .27; holes.push(foil(0, cy, 4, r * .82, r * .8, Math.PI / 4, 5)); for (const e of [-1, 1]) holes.push([[e * hw * .55, lt + lr * 1.02], [e * hw * .8, lt + lr * .62], [e * hw * .83, lt + lr * .95], [e * hw * .66, lt + lr * 1.35]]); }
  g.ink('stone', col, .85); g.plate(B, out, holes, c0 + .05, c0 + .24, .05, bothSides, false); if (two) { const b = B.at(0, 0, c0 + .24); void b; g.sweep([B.at(0, y1, c0 + .24), B.at(0, lt + lr * .7, c0 + .24)], [[.05, 0], [.035, .05], [-.035, .05], [-.05, 0]], B.n, 1); }
  g.ink('metal', IRON, .6, .3); for (const e of two ? [-1, 1] : [0]) for (let y = y1 + 1.25; y < lt; y += 1.25) g.rod(B.at(e * lx - lw, y, c0 + .02), B.at(e * lx + lw, y, c0 + .02), .018, 4);
  const v = (k: number) => ((seed + k) * 5 & 7), H = lt + lr - y1; gl.ink('plaster', grey(day), .2, 0, DAY); (two ? [-1, 1] : [0]).forEach((e, k) => { const u = v(k * 3), q = [e * lx - lw - .04, e * lx + lw + .04]; gl.quad(B.at(q[0], y1 - .05, c0), B.at(q[1], y1 - .05, c0), B.at(q[1], y1 + H, c0), B.at(q[0], y1 + H, c0), B.n, [u / 8, 0, (u + 1) / 8, 0, (u + 1) / 8, .75, u / 8, .75]); if (bothSides) gl.quad(B.at(q[0], y1 - .05, c0 - .01), B.at(q[1], y1 - .05, c0 - .01), B.at(q[1], y1 + H, c0 - .01), B.at(q[0], y1 + H, c0 - .01), [-B.n[0], 0, -B.n[2]], [u / 8, 0, (u + 1) / 8, 0, (u + 1) / 8, .75, u / 8, .75]); });
  if (two) { const u = v(1), a = lt + lr * .5; gl.quad(B.at(-hw, a, c0 - .004), B.at(hw, a, c0 - .004), B.at(hw, top, c0 - .004), B.at(-hw, top, c0 - .004), B.n, [u / 8, .76, (u + 1) / 8, .76, (u + 1) / 8, 1, u / 8, 1]); }
}
/** Carved surround of a pointed doorway, with a hood ending in stops. path is the arch outline. */
export function surround(g: Mesh, B: Board, path: P2[], col = STONE, k = 1) { g.ink('stone', col, .82); g.sweep(path.map(q => B.at(q[0], q[1])), ([[.42, 0], [.42, .07], [.36, .11], [.3, .06], [.24, .06], [.2, .12], [.13, .12], [.09, .05], [.04, .03], [0, -.04]] as P2[]).map(([a, b]) => [a * k, b]), B.n); const f = path[0], l = path[path.length - 1]; for (const [q, s] of [[f, -1], [l, 1]] as const) g.sweep([B.at(q[0] + s * .44 * k, 0, 0), B.at(q[0] + s * .44 * k, 0, .14), B.at(q[0] - s * .05, 0, .14), B.at(q[0] - s * .05, 0, -.05)], [[0, 0], [.03, 0], [.03, .28], [.0, .34]], [0, 1, 0], s); }
/** Oak panelling along a run on a board: stiles, sunk panels, cap. */
export function wainscot(g: Mesh, B: Board, a0: number, a1: number, h: number, col = DOAK, pw = .8) { const n = Math.max(1, Math.round((a1 - a0) / pw)), s = (a1 - a0) / n; g.ink('oak', col, .45); for (const a of [a0 - .029, a1 + .029]) { const q = B.at(a, 0, .03); g.slab(q[0], q[1], q[2], .064, h, .064, .004, Math.atan2(-B.u[2], B.u[0])); } const holes: P2[][] = []; for (let i = 0; i < n; i++) for (const [y0, y1] of h > 1.6 ? [[.22, h * .42], [h * .47, h - .16]] : [[.22, h - .14]]) holes.push(rect(a0 + i * s + .07, y0, a0 + (i + 1) * s - .07, y1)); g.plate(B, rect(a0, 0, a1, h), holes, .02, .06, .018, false, false); g.face(B, rect(a0, .1, a1, h - .05), [], .025); g.sweep([B.at(a0, 0, .05), B.at(a1, 0, .05)], [[0, 0], [.03, 0], [.03, .12], [0, .16]], [0, 1, 0], -1); g.sweep([B.at(a0, h, .02), B.at(a1, h, .02)], [[.03, -.05], [.06, -.02], [.08, 0], [.08, .03], [0, .03]], [0, 1, 0], -1); }
/** Leaves for a pair of doors in the opening on B, hinged at the jambs. swing is the turn when open, positive away from the side B faces. */
export function pair(w: Work, B: Board, a: number, y: number, wide: number, h: number, look: Leaf['look'], group: number, swing = 1.45, c = -.1) { const ry = Math.atan2(-B.u[2], B.u[0]); for (const e of [-1, 1]) { const p = B.at(a + e * wide / 2, y, c); w.leaves.push({ zone: w.z, look, x: p[0], y: p[1], z: p[2], w: wide / 2 - .008, h, ry: e < 0 ? ry : ry + Math.PI, swing: e < 0 ? swing : -swing, group }); } }
/** Sign hung on two rods or fixed flat. */
export function sign(w: Work, x: number, y: number, z: number, r: number, row: number, wide: number, hang: number) { const g = w.g; g.move(x, y, z, r, () => { g.ink('metal', '#2b2140', .5, .1); g.slab(0, 0, 0, wide, .3, .04, .008); g.ink('sign', '#ffffff', .6); const show = Math.min(wide * .97, 2.32), v = 1 - Math.floor(row / 4) / 32, um = (row % 4 + .5) / 4, uh = show / .29 / 8 / 8; for (const s of hang ? [1, -1] : [1]) g.quad([-s * show / 2, .005, s * .022], [s * show / 2, .005, s * .022], [s * show / 2, .295, s * .022], [-s * show / 2, .295, s * .022], [0, 0, s], [um - uh, v - 1 / 32, um + uh, v - 1 / 32, um + uh, v, um - uh, v]); if (hang) { g.ink('metal', '#777777', .5, .6); for (const e of [-.4, .4]) g.rod([e * wide, .3, 0], [e * wide, .3 + hang, 0], .008, 5); } }); }
export { Board, Mesh, pointed, foil, rect, spline, add, DAY, LAMP };
export type { P2, V3 };
