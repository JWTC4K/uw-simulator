/** What the two Loop stations look like from the street: the black granite headhouses of U District with their coloured canopies, and the glass house beside the stadium. Modelled from photographs and the published plans (docs/THE_LOOP.md). The rooms behind the glass are drawn by station.ts; until those are ready a closed front stands in for them (the Geo called shut). */
import type { Col, Geo, V3 } from '../geo';
import type { Terrain } from '../types';
import { GLASS, LIT, PLAIN, SIGN, layer, type LAYERS } from '../spec';
import { rgb } from '../geo';
import { hash } from '../types';
import { WH, T as TXT } from '../avedata';
import { face } from '../parts';
import { UD, UW, toLocal, toWorld, type Halt } from './line';
import * as D from '../loopud/plan';
import * as U from '../loopuw/plan';

/** 'panel' stands for smooth paint here: the plain colour of a lamp that is off. */
const P = (l: typeof LAYERS[number]) => l === 'panel' ? LIT : PLAIN + layer(l), STONE = rgb('#3b3e42'), JOINT = rgb('#1b1d1f'), STEEL = rgb('#23262a'), TEAL = rgb('#7fcfcb'), RED = rgb('#d8452f'), WHITE = rgb('#e9ebea'), FRAME = rgb('#d5d9da'), PAVE = rgb('#bdbab2'), PURPLE = rgb('#4b2e83'), NAVY = rgb('#14233f');
type Door = { ax: 'x' | 'z'; at: number; c: number; w: number; y: number; n: 1 | -1 };
type Box = [number, number, number, number];
const inb = (b: readonly number[], x: number, z: number, e = 0) => x > b[0] - e && x < b[2] + e && z > b[1] - e && z < b[3] + e;

/** Ground that is not there: the stations' street floors are open to the levels below. */
const GONE: [Halt, number[][]][] = [[UD, [D.SLOB, D.NLOB]], [UW, [U.BAR, U.TOWER, U.WING]]];
/** Discards those rectangles in the ground shader of a chunk that has any; '' for all others. */
export function holes(cx: number, cz: number, ch: number) {
  let s = ''; for (const [h, L] of GONE) for (const b of L) {
    const q = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(([x, z]) => toWorld(h, x, z)), xs = q.map(p => p[0]), zs = q.map(p => p[1]); if (Math.max(...xs) < cx * ch || Math.min(...xs) > cx * ch + ch || Math.max(...zs) < cz * ch || Math.min(...zs) > cz * ch + ch) continue;
    const f = (v: number) => v.toFixed(4), c = Math.cos(h.turn), t = Math.sin(h.turn); s += `{vec2 d=vWP.xz-vec2(${f(h.origin[0])},${f(h.origin[1])});vec2 l=vec2(d.x*${f(c)}-d.y*${f(t)},d.x*${f(t)}+d.y*${f(c)});if(l.x>${f(b[0] + .03)}&&l.x<${f(b[2] - .03)}&&l.y>${f(b[1] + .03)}&&l.y<${f(b[3] - .03)})discard;}`;
  } return s;
}
/** Paving, for the grass. */
export const paved = (x: number, z: number) => { for (const [h, L] of GONE) { if (Math.abs(x - h.origin[0]) > 70 || Math.abs(z - h.origin[1]) > 90) continue; const [a, b] = toLocal(h, x, z); if (L.some(r => inb(r, a, b, 3.2))) return true; } return false; };

/** Draws in a station's own frame. */
class Kit {
  readonly ux: number; readonly uz: number;
  constructor(readonly h: Halt, readonly T: Terrain, public g: Geo, readonly shut: Geo, readonly col: Col, readonly sign: number) { this.ux = Math.cos(h.turn); this.uz = -Math.sin(h.turn); }
  at(x: number, y: number, z: number): V3 { const [a, b] = toWorld(this.h, x, z); return [a, y + this.h.y, b]; }
  dir(x: number, y: number, z: number): V3 { const c = this.ux, s = -this.uz; return [x * c + z * s, y, -x * s + z * c]; }
  /** Height of the ground in the station's frame. */
  ground(x: number, z: number) { const [a, b] = toWorld(this.h, x, z); return this.T.at(a, b) - this.h.y; }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: typeof LAYERS[number], c: V3, g = this.g) { const q = this.at((x0 + x1) / 2, y0, (z0 + z1) / 2); g.set(P(m), c, 1, 3); g.box(q[0], q[1], q[2], x1 - x0, y1 - y0, z1 - z0, this.ux, this.uz, true); }
  /** A point on a wall: c along it, y up, o out from it. */
  on(d: { ax: 'x' | 'z'; at: number; n: 1 | -1 }, c: number, y: number, o = 0): V3 { return d.ax === 'x' ? this.at(c, y, d.at + d.n * o) : this.at(d.at + d.n * o, y, c); }
  out(d: { ax: 'x' | 'z'; n: 1 | -1 }): V3 { return d.ax === 'x' ? this.dir(0, 0, d.n) : this.dir(d.n, 0, 0); }
  quad(d: { ax: 'x' | 'z'; at: number; n: 1 | -1 }, a: number, b: number, y0: number, y1: number, o: number, g = this.g) { const w = b - a, h = y1 - y0, f = d.ax === 'x' ? d.n > 0 : d.n < 0, [p, q] = f ? [a, b] : [b, a]; g.quad(this.on(d, p, y0, o), this.on(d, q, y0, o), this.on(d, q, y1, o), this.on(d, p, y1, o), this.out(d), [0, 0, w, 0, w, h, 0, h]); }
  bar(d: { ax: 'x' | 'z'; at: number; n: 1 | -1 }, a: number, b: number, y0: number, y1: number, o0: number, o1: number, m: typeof LAYERS[number], c: V3, g = this.g) { const p = d.at + d.n * o0, q = d.at + d.n * o1, lo = Math.min(p, q), hi = Math.max(p, q); if (d.ax === 'x') this.box(a, y0, lo, b, y1, hi, m, c, g); else this.box(lo, y0, a, hi, y1, b, m, c, g); }
  text(d: { ax: 'x' | 'z'; at: number; n: 1 | -1 }, i: number, c: number, y: number, o: number, w: number, h: number, bg: V3, fg = WH) { this.g.set(SIGN, bg, w, h, this.sign + i, fg); this.quad(d, c - w / 2, c + w / 2, y, y + h, o); }
  solid(d: { ax: 'x' | 'z'; at: number }, a: number, b: number, y0: number, y1: number) { if (b - a < .01) return; const p = d.ax === 'x' ? this.at(a, 0, d.at) : this.at(d.at, 0, a), q = d.ax === 'x' ? this.at(b, 0, d.at) : this.at(d.at, 0, b); this.col.wall(p[0], p[2], q[0], q[2], y0 + this.h.y, y1 + this.h.y); }
  /** Closed doors and glass until the lobby behind them is ready. */
  front(d: { ax: 'x' | 'z'; at: number; n: 1 | -1 }, a: number, b: number, y0: number, y1: number, door?: Door) {
    const g = this.shut, pane = (p: number, q: number, u: number, v: number, k: number) => { if (q - p < .05 || v - u < .05) return; const n = Math.max(1, Math.round((q - p) / (k === 1 ? 1.75 : 1.62))), w = (q - p) / n; for (let i = 0; i < n; i++) { g.set(GLASS, STEEL, w, v - u, k); this.quad(d, p + i * w, p + i * w + w, u, v, .02, g); } };
    if (!door) { pane(a, b, y0, y1, 2); return; } const [p, q] = [door.c - door.w / 2, door.c + door.w / 2]; pane(a, p, y0, y1, 2); pane(q, b, y0, y1, 2); pane(p, q, door.y, door.y + 2.5, 1); pane(p, q, door.y + 2.5, y1, 2); if (door.y > y0) pane(p, q, y0, door.y, 2);
  }
  /** Granite in running bond: blocks of slightly different greys standing a little proud of dark joints. */
  ashlar(d: { ax: 'x' | 'z'; at: number; n: 1 | -1 }, a: number, b: number, y0: number, y1: number) {
    if (b - a < .05 || y1 - y0 < .05) return; this.g.set(P('panel'), JOINT, b - a, 3); this.quad(d, a, b, y0, y1, 0); const H = .61, W = 1.52, j = .012;
    for (let r = Math.floor(y0 / H); r * H < y1; r++) { const u = Math.max(y0, r * H + j), v = Math.min(y1, r * H + H - j); if (v - u < .04) continue; const s = hash(r, d.at * 10 | 0) * W; for (let k = Math.floor((a - s) / W); k * W + s < b; k++) { const p = Math.max(a, k * W + s + j), q = Math.min(b, k * W + s + W - j); if (q - p < .04) continue; const t = .78 + hash(k * 7 + 3, r * 13 + (d.at | 0)) * .5; this.g.set(P('concrete'), [STONE[0] * t, STONE[1] * t, STONE[2] * t * 1.02], q - p, 3); this.quad(d, p, q, u, v, .02); } }
  }
  /** Paving from a door down, or up, to the pavement, and a step's worth of floor just inside. */
  apron(d: Door, w: number, len: number, hi = d.w) {
    const g = this.g, N = 6, a = d.c - w / 2, b = d.c + w / 2, end = (c: number) => { const q = d.ax === 'x' ? [c, d.at + d.n * len] : [d.at + d.n * len, c]; return this.ground(q[0], q[1]) + .02; }, ya = end(a), yb = end(b), Y = (c: number, t: number) => { const e = c === a ? ya : yb, x = c === a ? d.c - hi / 2 : d.c + hi / 2, q = d.ax === 'x' ? [x, d.at + d.n * len * t] : [d.at + d.n * len * t, x]; return Math.max(d.y + (e - d.y) * t, this.ground(q[0], q[1]) + .025) + .01; };
    const M = 5, V: V3[][] = Array.from({ length: N + 1 }, (_, i) => Array.from({ length: M + 1 }, (_, j) => { const t = i / N, c = a + w * j / M, q = d.ax === 'x' ? [c, d.at + d.n * len * t] : [d.at + d.n * len * t, c], l = ya + (yb - ya) * j / M; return this.on(d, c, Math.max(d.y + (l - d.y) * t, this.ground(q[0], q[1]) + .025), t * len); }));
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = [V[i][j], V[i][j + 1], V[i + 1][j + 1], V[i + 1][j]]; g.set(P('concrete'), PAVE, 1, 3); face(g, q[0], q[1], q[2], q[3], [0, 1, 0]); this.col.quad(q[0], q[1], q[2], q[3]); if (j === 0 || j === M - 1) { const [p, r, k] = j ? [q[1], q[2], 1] : [q[0], q[3], -1]; g.set(P('concrete'), [150, 147, 140], 1, 3); face(g, [p[0], p[1] - .8, p[2]], [r[0], r[1] - .8, r[2]], r, p, d.ax === 'x' ? this.dir(k, 0, 0) : this.dir(0, 0, k)); } }
    // yellow warning strip before the doors
    g.set(P('panel'), [214, 170, 38], 1, 3); face(g, this.on(d, d.c - hi / 2, Y(a, .12) + .012, .12 * len), this.on(d, d.c + hi / 2, Y(b, .12) + .012, .12 * len), this.on(d, d.c + hi / 2, Y(b, .12 + .6 / len) + .012, .12 * len + .6), this.on(d, d.c - hi / 2, Y(a, .12 + .6 / len) + .012, .12 * len + .6), [0, 1, 0]);
    this.col.quad(this.on(d, d.c - d.w / 2, d.y, 0), this.on(d, d.c + d.w / 2, d.y, 0), this.on(d, d.c + d.w / 2, d.y, -2.2), this.on(d, d.c - d.w / 2, d.y, -2.2));
  }
  /** A flat roof with an upstand along its edges. */
  roof(b: Box, y: number, c: V3, edge = .35) { const q = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(([x, z]) => this.at(x, y, z)); this.g.set(P('gravelroof'), c, 6, 3); face(this.g, q[0], q[1], q[2], q[3], [0, 1, 0]); this.col.quad(q[0], q[1], q[2], q[3]); if (!edge) return; const m: V3 = [96, 99, 102]; this.box(b[0], y, b[1], b[2], y + edge, b[1] + .22, 'panel', m); this.box(b[0], y, b[3] - .22, b[2], y + edge, b[3], 'panel', m); this.box(b[0], y, b[1] + .22, b[0] + .22, y + edge, b[3] - .22, 'panel', m); this.box(b[2] - .22, y, b[1] + .22, b[2], y + edge, b[3] - .22, 'panel', m); }
  /** Glass canopy on black steel with a coloured edge. Runs along wall d from a to b; reach is how far it stands out. y is its underside. */
  canopy(d: { ax: 'x' | 'z'; at: number; n: 1 | -1 }, a: number, b: number, y: number, reach: number, c: V3) {
    const g = this.g, n = Math.max(2, Math.round((b - a) / 1.9)); this.bar(d, a, b, y - .1, y + .62, reach - .16, reach, 'panel', c); g.set(LIT, [255, 246, 226], 1, 1, 1); this.quad({ ...d }, a + .1, b - .1, y - .13, y - .1, reach - .08);
    for (const e of [a, b - .16]) this.bar(d, e, e + .16, y - .1, y + .62, 0, reach - .16, 'panel', c); this.bar(d, a + .16, b - .16, y + .5, y + .56, 0, reach - .16, 'panel', [186, 208, 208]); this.bar(d, a + .16, b - .16, y + .1, y + .42, .02, .2, 'panel', STEEL);
    for (let i = 0; i <= n; i++) { const s = a + .24 + (b - a - .48) * i / n; g.set(P('panel'), STEEL, 1, 3); g.beam(this.on(d, s, y + .3, .1), this.on(d, s, y + .4, reach - .16), .13); } this.bar(d, a + .16, b - .16, y + .32, y + .42, reach * .5 - .05, reach * .5 + .05, 'panel', STEEL);
  }
  /** Name of the station on a lit panel. */
  board(d: { ax: 'x' | 'z'; at: number; n: 1 | -1 }, i: number, c: number, y: number, o: number, w: number, h: number, bg: V3) { this.bar(d, c - w / 2, c + w / 2, y, y + h, o - .16, o, 'panel', bg); this.text(d, i, c, y + h * .08, o + .012, w - .2, h * .84, bg); }
  /** Pylon at the kerb with the system's name. */
  pylon(x: number, z: number, i: number, bg: V3) { const y = this.ground(x, z); this.box(x - .17, y - .3, z - .5, x + .17, y + 4.1, z + .5, 'panel', bg); this.box(x - .2, y - .3, z - .53, x + .2, y + .35, z + .53, 'panel', STEEL); for (const n of [1, -1] as const) { const d = { ax: 'z' as const, at: x, n }; this.text(d, TXT.loop, z, y + 3.25, .182, .96, .3, bg); this.g.set(LIT, [240, 242, 244], 1, 1, 1); const N = 22, q = (k: number, r: number): V3 => { const t = .5 + k / N * (Math.PI * 2 - 1); return this.on(d, z - Math.cos(t) * r * n, y + 2.65 + Math.sin(t) * r, .182); }; for (let k = 0; k < N; k++) face(this.g, q(k, .2), q(k + 1, .2), q(k + 1, .32), q(k, .32), this.out(d)); this.quad(d, n > 0 ? z - .33 : z - .15, n > 0 ? z + .15 : z + .33, y + 2.6, y + 2.7, .186); this.text(d, i, z, y + 1.5, .182, .92, .24, bg); } const p = this.at(x, y, z); this.col.box(p[0], p[1] - 1, p[2], .4, 5, 1.06, this.ux, this.uz); }
}

/** U District: the south headhouse on NE 43rd Street and the north one towards NE 45th, both on Brooklyn Avenue. */
export function udHeads(T: Terrain, g: Geo, shut: Geo, col: Col, sign: number) {
  const k = new Kit(UD, T, g, shut, col, sign), [W, S, N] = D.DOORS as Door[], F = D.SL, [x0, , , z1] = D.SLOB, X1 = 29.4, Z0 = 23.3, TOP = 28.7, C = D.SOUTHTOP, foot = 18.5;
  const west = { ax: 'z' as const, at: x0, n: -1 as const }, south = { ax: 'x' as const, at: z1, n: 1 as const }, east = { ax: 'z' as const, at: X1, n: 1 as const }, north = { ax: 'x' as const, at: Z0, n: -1 as const }, gw = Z0 + 3.6, gx = 8.2;
  k.ashlar(west, Z0, gw, foot, TOP); k.ashlar(west, gw, z1, C, TOP); k.ashlar(west, gw, W.c - W.w / 2 - .02, foot, F); k.ashlar(west, W.c + W.w / 2 + .02, z1, foot, F); k.ashlar(south, x0, gx, C, TOP); k.ashlar(south, x0, S.c - S.w / 2 - .02, foot, F); k.ashlar(south, S.c + S.w / 2 + .02, gx, foot, F); k.ashlar(south, gx, X1, foot, TOP); k.ashlar(east, Z0, z1, foot, TOP); k.ashlar(north, x0, X1, foot, TOP);
  k.roof([x0, Z0, X1, z1], TOP, [92, 94, 96], .3); k.box(14, TOP, 28, 24, TOP + 2.1, 37, 'panel', [104, 107, 110]); for (let i = 0; i < 9; i++) k.box(13.96, TOP + .3 + i * .19, 28.4, 14, TOP + .36 + i * .19, 36.6, 'panel', [70, 73, 76]);
  k.front(west, gw, z1, F, C, W); k.front(south, x0, gx, F, C, S);
  // the station's name, five feet high, etched in the glass
  const etch: V3 = [126, 137, 139], name = (d: typeof west | typeof south, a: number, b: number, y: number) => k.text(d, TXT.udist, (a + b) / 2, y + .42, .05, b - a - .04, 2.06, etch); name(west, gw, W.c - W.w / 2, F); name(west, W.c + W.w / 2, z1, F); name(south, x0, S.c - S.w / 2, F);
  for (const [d, a, b] of [[west, gw, W.c - W.w / 2], [west, W.c + W.w / 2, z1], [south, x0, S.c - S.w / 2], [south, S.c + S.w / 2, gx]] as const) k.bar(d, a, b, F, F + .42, .02, .26, 'concrete', [168, 164, 154]);
  // canopy round the corner
  const cy = F + 3.35, R = 2.7; k.canopy(west, gw - .4, z1 + R, cy, R, TEAL); k.canopy(south, x0 - R + .16, gx + .5, cy + .001, R, TEAL); k.board(west, TXT.loopud, W.c, F + 2.72, .45, 3.3, .52, NAVY); k.board(south, TXT.loopud, S.c, F + 2.72, .45, 3.3, .52, NAVY); k.board(south, TXT.loop, 16.5, F + 3.6, .1, 4.2, .85, NAVY);
  k.apron(W, W.w + 1.6, 2.2); k.apron(S, S.w + 1.6, 3.6);
  { const o = [[west, Z0, z1, W], [south, x0, X1, S]] as const; for (const [d, a, b, q] of o) { k.solid(d, a, q.c - q.w / 2, foot, TOP); k.solid(d, q.c + q.w / 2, b, foot, TOP); k.solid(d, q.c - q.w / 2, q.c + q.w / 2, F + 2.5, TOP); } k.solid(east, Z0, z1, foot, TOP); k.solid(north, x0, X1, foot, TOP); }
  // a louvred service door and two posters in the granite
  k.bar(south, 21.2, 23.2, 20, 23.4, .02, .07, 'panel', [58, 61, 65]); for (let i = 0; i < 12; i++) k.bar(south, 21.3, 23.1, 20.9 + i * .18, 20.98 + i * .18, .07, .1, 'panel', [80, 83, 87]); for (const [q, c] of [[11.2, TEAL], [13, RED]] as const) { k.bar(south, q, q + 1.3, 22.1, 24, .02, .06, 'panel', STEEL); k.bar(south, q + .07, q + 1.23, 22.17, 23.93, .06, .07, 'panel', c); k.text(south, TXT.loop, q + .65, 23.2, .078, 1, .32, c); }
  // north
  const NF = D.NL, [a0, b0, a1, b1] = D.NLOB, NT = 32.1, nf = 21.5, nw = { ax: 'z' as const, at: a0, n: -1 as const }, ns = { ax: 'x' as const, at: b1, n: 1 as const }, nn = { ax: 'x' as const, at: b0, n: -1 as const }, ne = { ax: 'z' as const, at: a1, n: 1 as const }, g0 = b0 + 1.6, g1 = -36;
  k.ashlar(nw, b0, g0, nf, NT); k.ashlar(nw, g1, b1, nf, NT); k.ashlar(nw, g0, g1, D.NORTHTOP, NT); k.ashlar(nw, g0, N.c - N.w / 2 - .02, nf, NF); k.ashlar(nw, N.c + N.w / 2 + .02, g1, nf, NF); k.ashlar(nn, a0, a1, nf, NT); k.ashlar(ns, a0, a1, nf, NT); k.ashlar(ne, b0, b1, nf, NT); k.roof([a0, b0, a1, b1], NT, [92, 94, 96], .3); k.front(nw, g0, g1, NF, D.NORTHTOP, N);
  k.canopy(nw, g0 - .3, g1 + .5, NF + 3.35, 2.4, RED); k.text(nw, TXT.udist, -56.4, NF + .42, .05, 9.7, 2.06, etch); k.text(nw, TXT.udist, -40.15, NF + .42, .05, 8.2, 2.06, etch); for (const [a, b] of [[g0, N.c - N.w / 2], [N.c + N.w / 2, g1]]) k.bar(nw, a, b, NF, NF + .42, .02, .26, 'concrete', [168, 164, 154]); k.board(nw, TXT.loopud, N.c, NF + 2.72, .45, 3.4, .52, NAVY); k.apron(N, N.w + 1.6, 2.2);
  k.solid(nw, b0, N.c - N.w / 2, nf, NT); k.solid(nw, N.c + N.w / 2, b1, nf, NT); k.solid(nw, N.c - N.w / 2, N.c + N.w / 2, NF + 2.5, NT); k.solid(nn, a0, a1, nf, NT); k.solid(ns, a0, a1, nf, NT); k.solid(ne, b0, b1, nf, NT);
  k.pylon(-5.3, 47.6, TXT.udist, NAVY); k.pylon(-5.1, -42.6, TXT.udist, NAVY);
}

/** University of Washington: two storeys of glass in white steel, entered from the plaza below and from the footbridge above. */
export function uwHead(T: Terrain, g: Geo, shut: Geo, col: Col, sign: number) {
  const k = new Kit(UW, T, g, shut, col, sign), [DS, DW, DE, DN] = U.DOORS as Door[], { ST, BR } = U, R = U.ROOF, WY = 34.4, [x0, z0, x1, z1] = U.BAR, [t0, t1, t2, t3] = U.TOWER, [w0, w1, w2, w3] = U.WING, foot = ST - 1.6;
  const wall = (ax: 'x' | 'z', at: number, n: 1 | -1, a: number, b: number, y0: number, y1: number, door?: Door) => {
    const d = { ax, at, n }, m = Math.max(1, Math.round((b - a) / 1.83)), skip = (c: number, y: number) => !!door && c > door.c - door.w / 2 + .05 && c < door.c + door.w / 2 - .05 && y < door.y + 2.5 && y > door.y - .2;
    for (let i = 0; i <= m; i++) { const c = a + (b - a) * i / m, deep = i % 3 === 0 ? .26 : .16, w = i % 3 === 0 ? .055 : .035; if (skip(c, (door?.y ?? 0) + 1)) { k.bar(d, c - w, c + w, door!.y + 2.55, y1, .03, deep, 'panel', FRAME); if (door!.y - .1 > y0) k.bar(d, c - w, c + w, y0, door!.y - .1, .03, deep, 'panel', FRAME); } else k.bar(d, c - w, c + w, y0, y1, .03, deep, 'panel', FRAME); }
    for (let y = y0 + 2; y < y1 - .6; y += 2) { if (door && y < door.y + 2.5 && y > door.y - .2) { k.bar(d, a, door.c - door.w / 2, y, y + .06, .03, .12, 'panel', FRAME); k.bar(d, door.c + door.w / 2, b, y, y + .06, .03, .12, 'panel', FRAME); } else k.bar(d, a, b, y, y + .06, .03, .12, 'panel', FRAME); }
    if (y0 < ST + .1) for (const [p, q] of door && door.y < ST + .1 ? [[a, door.c - door.w / 2], [door.c + door.w / 2, b]] : [[a, b]]) k.bar(d, p, q, foot, ST + .18, .02, .2, 'concrete', [172, 170, 164]);
    if (door) { const p = door.c - door.w / 2, q = door.c + door.w / 2; for (const c of [p, q]) k.bar(d, c - .06, c + .06, door.y, door.y + 2.6, .03, .28, 'panel', WHITE); k.bar(d, p, q, door.y + 2.5, door.y + 2.68, .03, .28, 'panel', WHITE); k.solid(d, a, p, y0, y1); k.solid(d, q, b, y0, y1); k.solid(d, p, q, door.y + 2.5, y1); if (door.y > y0 + .1) k.solid(d, p, q, y0, door.y - .05); } else k.solid(d, a, b, y0 - .5, y1);
    k.front(d, a, b, y0, y1, door);
  };
  wall('x', z0, -1, x0, x1, ST, R, DN); wall('z', x0, -1, z0, w1, ST, R, DW); wall('z', x0, -1, w1, z1, WY, R); wall('z', x1, 1, z0, t1, ST, R); wall('z', x1, 1, t3, z1, ST, R); wall('x', z1, 1, x0, x1, ST, R); wall('x', t1, -1, t0, t2, ST, R); wall('x', t3, 1, t0, t2, ST, R); wall('z', t2, 1, t1, t3, ST, R, DE); wall('z', w0, -1, w1, w3, ST, WY); wall('x', w1, -1, w0, w2, ST, WY); wall('x', w3, 1, w0, w2, ST, WY, DS); wall('z', w2, 1, z1, w3, ST, WY);
  // edge of the bridge floor shows as a white band along the northern half
  const top = -8.4; for (const [ax, at, n, a, b] of [['z', x0, -1, z0, top], ['z', x1, 1, z0, t1], ['x', z0, -1, x0, x1]] as const) k.bar({ ax, at, n }, a, b, BR - .55, BR - .03, .03, .22, 'panel', WHITE);
  // white roofs with a deep edge, standing out furthest to the north over the bridge
  const slab = (b: Box, y: number, h: number) => { k.box(b[0], y, b[1], b[2], y + h, b[3], 'panel', WHITE); k.roof([b[0] + .25, b[1] + .25, b[2] - .25, b[3] - .25], y + h + .01, [205, 206, 203], 0); }; slab([x0 - .75, z0 - 3.6, x1 + .75, z1 + .75], R + .02, .62); slab([t0 + .76, t1 - .4, t2 + .5, t3 + .4], R + .03, 1.5); slab([w0 - .6, w1 - .6, x0 - .04, w3 + 2.6], WY + .02, .52);
  for (let i = 0; i < 4; i++) k.box(x0 + 1.2 + i * 1.75, R + .64, z0 + 8, x0 + 2.5 + i * 1.75, R + 1.35, z0 + 11, 'panel', [150, 154, 157]); for (const x of [x0 - .1, x1 + .1]) for (const z of [z0 - 3.2]) { k.box(x - .12, BR - .1, z - .12, x + .12, R + .02, z + .12, 'panel', WHITE); }
  for (let i = 0; i < 4; i++) for (const z of [z0 - 1, z0 - 2.4]) { g.set(LIT, [255, 246, 226], 1, 1, 1); const q = k.at(x0 + 1.1 + i * 1.85, R - .02, z); g.box(q[0], q[1], q[2], .26, .04, .26, k.ux, k.uz, true); }
  const hood = (d: Door, w: number, reach: number) => { const y = d.y + 3; k.bar(d, d.c - w / 2, d.c + w / 2, y, y + .34, .03, reach, 'panel', WHITE); for (const e of [-1, 1]) { g.set(P('panel'), FRAME, 1, 3); g.beam(k.on(d, d.c + e * (w / 2 - .3), y + 1.6, .1), k.on(d, d.c + e * (w / 2 - .3), y + .34, reach - .3), .05); } g.set(LIT, [255, 246, 226], 1, 1, 1); for (const e of [-.3, 0, .3]) { const q = k.on(d, d.c + e * w, y - .03, reach * .55); g.box(q[0], q[1], q[2], .24, .04, .24, k.ux, k.uz, true); } };
  hood(DW, 5.4, 2.6); hood(DE, 4, 2.2);
  k.board(DW, TXT.loop, DW.c, DW.y + 3.36, 2.6, 4.2, .85, PURPLE); k.board(DE, TXT.loop, DE.c, DE.y + 3.36, 2.2, 3.4, .7, PURPLE); k.board({ ax: 'x', at: w3, n: 1 }, TXT.loopuw, (w0 + w2) / 2, WY - .62, 2.62, 4.4, .6, PURPLE); k.board({ ax: 'x', at: z0, n: -1 }, TXT.loopuw, DN.c, BR + 3.3, .5, 6, .8, PURPLE); k.board({ ax: 'z', at: x0, n: -1 }, TXT.loopuw, 12.5, R - 1.25, .5, 11, 1.05, PURPLE); k.board({ ax: 'z', at: x1, n: 1 }, TXT.loopuw, 20, R - 1.25, .5, 11, 1.05, PURPLE);
  k.apron(DS, DS.w + 1, 2); k.apron(DW, DW.w + 1.8, 2.6); k.apron(DE, DE.w + 1.4, 2.6);
  // where the footbridge arrives: floor to the doors, glass at both sides, legs under it
  { const a = x0 - 1.7, b = x1 + 1, z = z0 - 2.2, y = BR; k.box(a, y - .5, z, b, y - .01, z0 - .02, 'concrete', [176, 173, 166]); const q = [k.at(a, y, z), k.at(b, y, z), k.at(b, y, z0), k.at(a, y, z0)]; col.quad(q[0], q[1], q[2], q[3]); const w = DN; col.quad(k.on(w, w.c - w.w / 2, y, 0), k.on(w, w.c + w.w / 2, y, 0), k.on(w, w.c + w.w / 2, y, -2.2), k.on(w, w.c - w.w / 2, y, -2.2)); for (const x of [a, b]) { k.box(x - .03, y + 1.08, z, x + .03, y + 1.14, z0, 'panel', FRAME); for (let i = 0; i < 3; i++) k.box(x - .025, y, z + i * 1.05, x + .025, y + 1.08, z + i * 1.05 + .05, 'panel', FRAME); const p = k.at(x, 0, z), r = k.at(x, 0, z0); col.wall(p[0], p[2], r[0], r[2], y + UW.y, y + UW.y + 1.3); k.box(x + (x === a ? .5 : -.9), foot, z + .4, x + (x === a ? .9 : -.5), y - .5, z + .8, 'concrete', [176, 173, 166]); } for (const [p, r] of [[a, x0], [x1, b]]) { k.box(p, y + 1.08, z0 - .06, r, y + 1.14, z0, 'panel', FRAME); k.solid({ ax: 'x', at: z0 }, p, r, y, y + 1.3); } }
  k.pylon(-19.5, -8.4, TXT.uwst, PURPLE); k.pylon(-8.2, 40.6, TXT.uwst, PURPLE);
}
