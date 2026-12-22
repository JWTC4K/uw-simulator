/** Houses: Seattle bungalows, foursquares and the chapter houses north of campus. Porches, stoops, steps, doors and trim, chosen by the building's number.
 *  The Sigma Alpha Epsilon house is a model of its own (sae.ts) and never comes through here. */
import type { BData, Terrain } from './types';
import { levels, areaOf, hash } from './types';
import { type Geo, type Col, type V3, rgb } from './geo';
import { PLAIN, GLASS, layer } from './spec';
import { type Edge, type Mat, face, tone, mould, frust } from './parts';

const P = (l: Mat) => PLAIN + layer(l);
export type HomeKind = 'porch' | 'portico' | 'hood' | 'columns' | 'timber';
export interface Home { kind: HomeKind; wall: 'clap' | 'shing' | 'stucw' | 'punchw'; up: 'clap' | 'shing' | 'stucw' | 'punchw'; c: string; c2: string; t: string; door: string }
/** Paint seen on the streets around campus: greys, greens, blues, creams and a few reds, mostly quiet. */
const PAINT = ['#8b9690', '#6f7d86', '#b9b5a4', '#5e6d66', '#d3cdbc', '#9a8f7c', '#76859a', '#e2ded1', '#7f8a78', '#a7a093', '#4f5f6b', '#c5b695', '#8a5b4c', '#aab4b6', '#6b6257', '#dcd3bd'], SHINGLE = ['#7b6a58', '#8d7a63', '#6c6f69', '#94897a'];
const BRICK = ['#96604c', '#86584a', '#a97a5e', '#7b5146'], TRIM = ['#ecebe3', '#ecebe3', '#e4dcc8', '#f0efe9', '#4a4d4b'], DOORS = ['#7a2f2a', '#2f4a5c', '#38523f', '#5b3a26', '#2c2e30', '#a5782f'];
const pick = <T,>(a: T[], h: number) => a[(h * a.length) | 0];
/** Greek Row: the blocks north of 45th Street where most large houses belong to a chapter. */
const row = (b: BData) => b.p[0] > -440 && b.p[0] < 280 && b.p[1] > -1080 && b.p[1] < -240;
const memo = new Map<number, Home>();
export function homeOf(b: BData): Home {
  let m = memo.get(b.i); if (m) return m; const h = (k: number) => hash(b.i, k), big = Math.abs(areaOf(b.p)) > 210 && b.f >= 2 && row(b), t = pick(TRIM, h(63));
  if (big) { const k = h(61); m = k < .4 ? { kind: 'columns', wall: 'punchw', up: 'punchw', c: pick(BRICK, h(62)), c2: pick(BRICK, h(62)), t: '#ecebe3', door: pick(DOORS, h(64)) } : k < .72 ? { kind: 'timber', wall: 'punchw', up: 'stucw', c: pick(BRICK, h(62)), c2: '#d9cfb8', t: '#4b3a2e', door: '#5b3a26' } : { kind: 'columns', wall: 'clap', up: 'clap', c: '#e2ded1', c2: '#e2ded1', t: '#ecebe3', door: pick(DOORS, h(64)) }; }
  else { const k = h(61), q = h(65), c = pick(PAINT, h(62)), w = q < .68 ? 'clap' : q < .8 ? 'shing' : q < .9 ? 'punchw' : 'stucw', cc = w === 'shing' ? pick(SHINGLE, h(62)) : w === 'punchw' ? pick(BRICK, h(62)) : c; m = { kind: k < .46 ? 'porch' : k < .76 ? 'portico' : 'hood', wall: w, up: w === 'clap' && h(66) < .35 ? 'shing' : w === 'punchw' && h(66) < .5 ? 'clap' : w, c: cc, c2: w === 'clap' && h(66) < .35 ? pick(SHINGLE, h(67)) : w === 'punchw' && h(66) < .5 ? c : cc, t, door: pick(DOORS, h(64)) }; }
  memo.set(b.i, m); return m;
}
/** A free-standing post or column with n sides, wider at the foot when w0 > w1. */
function shaft(g: Geo, x: number, z: number, ux: number, uz: number, w0: number, w1: number, y0: number, y1: number, n = 4) {
  const r = n === 4 ? .7071 : .5, at = (k: number, w: number, y: number): V3 => { const a = (k + .5) / n * Math.PI * 2, c = Math.cos(a) * w * r, s = Math.sin(a) * w * r; return [x + ux * c - uz * s, y, z + uz * c + ux * s]; };
  for (let k = 0; k < n; k++) { const a = (k + 1) / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); face(g, at(k, w0, y0), at(k + 1, w0, y0), at(k + 1, w1, y1), at(k, w1, y1), [ux * c - uz * s, 0, uz * c + ux * s]); }
}
/** The front of one house, with trim round every wall. es are its walls; near ones only. */
export function home(b: BData, g: Geo, col: Col | null, T: Terrain, es: Edge[]) {
  const m = homeOf(b), { y0, fh, nf } = levels(b, T), top = b.g + b.e, foot = b.g - 1.6, trim = rgb(m.t), rc = tone(rgb(b.rc), .95), wood = P('plaster');
  for (const E of es) {
    if (E.L < 1.2) continue; g.set(wood, trim); g.quad(E.p(0, .035, top - .26), E.p(E.L, .035, top - .26), E.p(E.L, .035, top), E.p(0, .035, top), [E.nx, 0, E.nz], [0, 0, E.L, 0, E.L, .26, 0, .26]);
    if (m.wall !== 'punchw' && m.wall !== 'stucw') { if (E.m0 > .3) frust(g, E, .06, .13, .035, y0, top, .13, .035, false); if (E.m1 > .3) frust(g, E, E.L - .06, .13, .035, y0, top, .13, .035, false); }
    if (nf > 1 && m.wall !== m.up) mould(g, E, y0 + fh - .08, 'string', .8);
    if (m.kind === 'timber' && nf > 1) { // dark oak over plaster, with braces at the corners
      g.set(P('planks'), trim); const a = y0 + fh, k = Math.max(1, Math.round(E.L / 1.7)); for (let f = 1; f <= nf; f++) { const y = Math.min(top - .22, y0 + f * fh - .1); g.quad(E.p(0, .05, y), E.p(E.L, .05, y), E.p(E.L, .05, y + .22), E.p(0, .05, y + .22), [E.nx, 0, E.nz], [0, 0, E.L, 0, E.L, .22, 0, .22]); }
      const nb = Math.max(1, Math.floor(E.L / 3.4 + .5)); for (let j = 0; j <= nb; j++) { const s = Math.min(E.L - .11, Math.max(.11, j / nb * E.L)); g.quad(E.p(s - .1, .045, a), E.p(s + .1, .045, a), E.p(s + .1, .045, top), E.p(s - .1, .045, top), [E.nx, 0, E.nz], [0, 0, .2, 0, .2, top - a, 0, top - a]); } void k;
      if (E.L > 5) for (const [s, d] of [[.2, 1], [E.L - .2, -1]]) for (let f = 1; f < nf; f++) { const y = y0 + f * fh + .15; g.beam(E.p(s, .03, y), E.p(s + d * .9, .03, y + fh - .5), .16); }
    }
  }
  const main = b.en?.find(e => e[4]) ?? b.en?.[0]; if (!main) return; let E: Edge | null = null, s = 0, bd = 2.5;
  for (const e of es) { const t = Math.max(0, Math.min(e.L, (main[0] - e.ax) * e.ux + (main[1] - e.az) * e.uz)), d = Math.hypot(main[0] - e.ax - e.ux * t, main[1] - e.az - e.uz * t); if (d < bd && e.L > 1.5) { bd = d; E = e; s = t; } } if (!E) return;
  const h = (k: number) => hash(b.i, k), dw = 1.02, dh = 2.12; s = Math.min(E.L - .75, Math.max(.75, s)); let kind = m.kind; if (kind === 'porch' && E.L < 4.6) kind = 'portico'; if (kind === 'timber') kind = 'portico'; const big = m.kind === 'columns' || m.kind === 'timber';
  const depth = kind === 'columns' ? 2.6 : kind === 'porch' ? 2.2 : 1.5, w = kind === 'porch' ? Math.min(E.L - .3, 5.2 + h(68) * 2.6) : kind === 'columns' ? Math.min(E.L - .4, 8.4) : big ? 3.4 : 2.3, c = kind === 'porch' || kind === 'columns' ? Math.min(E.L - w / 2, Math.max(w / 2, kind === 'columns' ? s : E.L / 2)) : Math.min(E.L - .3, Math.max(.3, s)), deck = y0 + .1, g0 = T.at(...((q: V3) => [q[0], q[2]] as [number, number])(E.p(s, depth + .7, 0)));
  // door, frame, sidelights and the lamp
  const dy = deck + .02; g.set(wood, trim); for (const k of [-1, 1]) frust(g, E, s + k * (dw / 2 + .08), .15, .07, dy, dy + dh + .02, .15, .07, false); frust(g, E, s, dw + .46, .09, dy + dh, dy + dh + .2, dw + .46, .09); g.set(GLASS, rgb(m.door), dw, dh, 0); g.quad(E.p(s - dw / 2, .045, dy), E.p(s + dw / 2, .045, dy), E.p(s + dw / 2, .045, dy + dh), E.p(s - dw / 2, .045, dy + dh), [E.nx, 0, E.nz], [0, 0, dw, 0, dw, dh, 0, dh]);
  { const l = E.p(s + dw / 2 + .32, .1, 0); g.set(P('metal'), [40, 40, 42]); g.box(l[0], dy + 1.75, l[2], .11, .26, .13, E.ux, E.uz, true); g.set(P('plaster'), [255, 226, 170], 1, 3, 0, 1, 1); g.box(l[0] + E.nx * .02, dy + 1.79, l[2] + E.nz * .02, .08, .16, .12, E.ux, E.uz); }
  if (deck - g0 > 2.4) return; // a drop here means the entrance is not really on this side
  // floor of the porch and the steps down from it
  const PL: V3 = big ? [168, 164, 155] : [126, 118, 106]; g.set(P(big ? 'concrete' : 'planks'), PL); face(g, E.p(c - w / 2, 0, deck), E.p(c + w / 2, 0, deck), E.p(c + w / 2, depth, deck), E.p(c - w / 2, depth, deck), [0, 1, 0]); g.set(wood, tone(trim, .92)); frust(g, E, c, w, depth, deck - .2, deck - .01, w, depth, false); g.set(P('concrete'), [142, 138, 130]); frust(g, E, c, w - .1, depth - .05, foot, deck - .2, w - .1, depth - .05, false); col?.quad(E.p(c - w / 2, 0, deck), E.p(c + w / 2, 0, deck), E.p(c + w / 2, depth, deck), E.p(c - w / 2, depth, deck));
  const sx = Math.min(c + w / 2 - .7, Math.max(c - w / 2 + .7, s)), rise = deck - g0, n = Math.max(1, Math.min(12, Math.ceil(rise / .18))), sw = big ? 2.6 : 1.4; if (rise > .06) { g.set(P('concrete'), [160, 156, 147]); for (let i = 1; i < n; i++) frust(g, E, sx, sw, .3, foot, deck - i * rise / n, sw, .3, true, depth + (i - 1) * .3); if (n > 3) { g.set(P('metal'), [44, 46, 48]); for (const k of [-1, 1]) { const A = E.p(sx + k * (sw / 2 - .05), depth + .05, deck + .9), B = E.p(sx + k * (sw / 2 - .05), depth + (n - 1) * .3, g0 + 1); g.beam(A, B, .05); for (const q of [A, B]) g.beam([q[0], q[1] - 1, q[2]], q, .045); } } col?.quad(E.p(sx - sw / 2, depth, deck), E.p(sx + sw / 2, depth, deck), E.p(sx + sw / 2, depth + n * .3, g0 - .05), E.p(sx - sw / 2, depth + n * .3, g0 - .05)); }
  // what stands over the door
  const rl = kind === 'columns' ? Math.min(top - .5, y0 + Math.min(nf, 2) * fh - .3) : Math.min(top - .55, deck + 2.62), post = (q: number, w0: number, w1: number, yb: number, sides = 4) => { const v = E!.p(q, depth - .22, 0); shaft(g, v[0], v[2], E!.ux, E!.uz, w0, w1, yb, rl, sides); col?.box(v[0], deck, v[2], w0, rl - deck, w0, E!.ux, E!.uz); return v; };
  if (kind === 'hood') { g.set(wood, trim); const y = Math.min(top - .3, dy + 2.5); for (const k of [-1, 1]) g.beam(E.p(s + k * .75, .03, y - .75), E.p(s + k * .75, .85, y - .04), .09); frust(g, E, s, 1.9, 1.05, y - .02, y + .1, 1.9, 1.05, false); g.set(P('shingle'), rc); face(g, E.p(s - 1, .02, y + .5), E.p(s + 1, .02, y + .5), E.p(s + 1, 1.12, y + .1), E.p(s - 1, 1.12, y + .1), [E.nx, 2, E.nz]); for (const k of [-1, 1]) g.tri(E.p(s + k, .02, y + .5), E.p(s + k, 1.12, y + .1), E.p(s + k, .02, y + .1), E.d(k, 0, 0), [0, .4, 1.1, 0, 0, 0]); return; }
  const np = kind === 'columns' ? 4 : kind === 'porch' ? w > 5.8 ? 4 : 3 : 2, xs = Array.from({ length: np }, (_, i) => c - w / 2 + .26 + i / (np - 1) * (w - .52)); // the middle posts step aside for the door
  for (let i = 0; i < np; i++) if (i && i < np - 1 && Math.abs(xs[i] - sx) < .95) xs[i] = sx + (xs[i] < sx ? -1 : 1) * .95;
  for (const x of xs) {
    if (kind === 'columns') { g.set(wood, [232, 230, 222]); const v = post(x, .52, .42, deck + .14, 12); g.box(v[0], deck, v[2], .68, .14, .68, E.ux, E.uz); g.box(v[0], rl - .16, v[2], .62, .16, .62, E.ux, E.uz, true); }
    else if (kind === 'porch') { const br = h(69) < .55; g.set(P(br ? 'brick' : 'stone'), br ? [142, 92, 74] : [150, 145, 135]); const v = E.p(x, depth - .22, 0), ph = .95; shaft(g, v[0], v[2], E.ux, E.uz, .5, .46, foot + 1, deck + ph); g.set(P('concrete'), [178, 174, 165]); g.box(v[0], deck + ph, v[2], .56, .08, .56, E.ux, E.uz, true); g.set(wood, trim); post(x, .34, .22, deck + ph + .08); }
    else { g.set(wood, trim); post(x, .15, .15, deck); }
  }
  if (kind !== 'columns') for (let i = 0; i + 1 < np; i++) { // railings, open where the steps are
    const a = xs[i] + .16, e = xs[i + 1] - .16; if (sx > a - .3 && sx < e + .3) continue; g.set(wood, trim); const o = depth - .22; g.beam(E.p(a, o, deck + .86), E.p(e, o, deck + .86), .07); g.beam(E.p(a, o, deck + .14), E.p(e, o, deck + .14), .05); const k = Math.max(2, Math.round((e - a) / .2)); for (let j = 1; j < k; j++) { const q = a + (e - a) * j / k, A = E.p(q - .02, o, deck + .14), B = E.p(q + .02, o, deck + .14); for (const d of [1, -1]) g.quad(A, B, [B[0], B[1] + .7, B[2]], [A[0], A[1] + .7, A[2]], [E.nx * d, 0, E.nz * d], [0, 0, .04, 0, .04, .7, 0, .7]); } col?.wall(...([E.p(a, o, 0), E.p(e, o, 0)].flatMap(v => [v[0], v[2]]) as [number, number, number, number]), deck, deck + .9);
  }
  // beam, ceiling and roof
  const ov = .3, bh = kind === 'columns' ? .62 : .26, W = w + ov * 2, Dp = depth + ov, yr = rl + bh; g.set(wood, trim); frust(g, E, c, w, depth, rl, yr, w, depth, false); face(g, E.p(c - W / 2, 0, yr), E.p(c + W / 2, 0, yr), E.p(c + W / 2, Dp, yr), E.p(c - W / 2, Dp, yr), [0, -1, 0]); frust(g, E, c, W, Dp, yr, yr + .14, W, Dp, true);
  const gab = kind !== 'porch' || h(70) < .4; if (gab) { const H = Math.min(W * (kind === 'columns' ? .19 : .3), Math.max(.4, top + (big ? .6 : 1.6) - yr)), y = yr + .14, A = E.p(c - W / 2, Dp, y), B = E.p(c + W / 2, Dp, y), C = E.p(c, Dp, y + H), A0 = E.p(c - W / 2, 0, y), B0 = E.p(c + W / 2, 0, y), C0 = E.p(c, 0, y + H); g.set(P(kind === 'columns' ? 'plaster' : 'siding'), kind === 'columns' ? tone(trim, .97) : rgb(m.c2)); g.tri(E.p(c - W / 2, Dp - .12, y), E.p(c + W / 2, Dp - .12, y), E.p(c, Dp - .12, y + H), [E.nx, 0, E.nz], [0, 0, W, 0, W / 2, H]); g.set(P('shingle'), rc); const up = (p: V3): V3 => [p[0], p[1] + .1, p[2]]; face(g, up(A), up(A0), up(C0), up(C), E.d(-1, 0, 1)); face(g, up(B), up(B0), up(C0), up(C), E.d(1, 0, 1)); g.set(wood, trim); g.beam(A, C, .17); g.beam(B, C, .17); col?.quad(A, A0, C0, C); col?.quad(B, B0, C0, C); }
  else { const H = Math.min(.85, Math.max(.25, top + .1 - yr)), y = yr + .14; g.set(P('shingle'), rc); face(g, E.p(c - W / 2, 0, y + H), E.p(c + W / 2, 0, y + H), E.p(c + W / 2, Dp, y), E.p(c - W / 2, Dp, y), [E.nx, 2, E.nz]); g.set(wood, trim); for (const k of [-1, 1]) g.tri(E.p(c + k * W / 2, 0, y + H), E.p(c + k * W / 2, Dp, y), E.p(c + k * W / 2, 0, y), E.d(k, 0, 0), [0, H, Dp, 0, 0, 0]); col?.quad(E.p(c - W / 2, 0, y + H), E.p(c + W / 2, 0, y + H), E.p(c + W / 2, Dp, y), E.p(c - W / 2, Dp, y)); }
}
